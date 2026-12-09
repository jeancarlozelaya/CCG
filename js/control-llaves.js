    const DB_NAME = 'PisosBrillantesKeysDB';
    const STORE_NAME = 'imagenes';
    let db;
    let registros = JSON.parse(localStorage.getItem('pb_registros_llaves')) || [];
    let fotoInicioBorrador = null, fotoDuranteBorrador = null, fotoFinBorrador = null, registroSeleccionadoId = null, modalDetalleBS = null;

    // Variables de cámara propia
    let cameraStream = null;
    let currentFacingMode = 'environment';
    let zoomLevel = 1;
    const ZOOM_MIN = 1;
    const ZOOM_MAX = 5;
    let flashOn = false;
    let torchSupported = false;
    let isMobileDevice = false;
    let initialPinchDistance = 0;
    let lastZoomLevel = 1;
    let fotoPendientePreview = null;
    let currentCameraType = null;
    let lastTapTs = 0;

    $(document).ready(function() {
        const modalEl = document.getElementById('modalDetalle');
        if (modalEl) {
            modalDetalleBS = new bootstrap.Modal(modalEl);
            modalEl.addEventListener('hidden.bs.modal', limpiarBorradoresModal);
        }
        initDB().then(() => { restaurarBorrador(); renderizarTabla(); });
        $('#edificio, #nivel').on('input change', function() {
            localStorage.setItem('draft_edificio', $('#edificio').val());
            localStorage.setItem('draft_nivel', $('#nivel').val());
        });

        // Eventos de la cámara propia
        const captureBtn = document.getElementById('capture-btn');
        const flashToggle = document.getElementById('flash-toggle');
        const zoomInBtn = document.getElementById('zoom-in');
        const zoomOutBtn = document.getElementById('zoom-out');
        const btnReintentar = document.getElementById('btn-reintentar-foto');
        const btnAceptar = document.getElementById('btn-aceptar-foto');

        if (captureBtn) captureBtn.addEventListener('click', capturePhoto);
        if (flashToggle) flashToggle.addEventListener('click', toggleFlash);
        if (zoomInBtn) zoomInBtn.addEventListener('click', zoomIn);
        if (zoomOutBtn) zoomOutBtn.addEventListener('click', zoomOut);
        if (btnReintentar) btnReintentar.addEventListener('click', reintentarFotoCapturada);
        if (btnAceptar) btnAceptar.addEventListener('click', aceptarFotoCapturada);
    });

    function initDB() {
        return new Promise((resolve) => {
            const request = indexedDB.open(DB_NAME, 1);
            request.onupgradeneeded = (e) => {
                const d = e.target.result;
                if (!d.objectStoreNames.contains(STORE_NAME)) d.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
            };
            request.onsuccess = (e) => { db = e.target.result; resolve(); };
        });
    }
    function saveImageToDB(base64) {
        return new Promise((resolve) => {
            const tx = db.transaction([STORE_NAME], 'readwrite');
            tx.objectStore(STORE_NAME).add({ image: base64 }).onsuccess = (e) => resolve(e.target.result);
        });
    }
    function getImageFromDB(id) {
        return new Promise((resolve) => {
            if(!id) return resolve(null);
            const tx = db.transaction([STORE_NAME], 'readonly');
            tx.objectStore(STORE_NAME).get(id).onsuccess = (e) => resolve(e.target.result ? e.target.result.image : null);
        });
    }
    function clearDB() {
        return new Promise((resolve) => {
            const tx = db.transaction([STORE_NAME], 'readwrite');
            tx.objectStore(STORE_NAME).clear().onsuccess = resolve;
        });
    }

    function triggerCamera(type) {
        openCameraModal(type);
    }

    function esDispositivoMovil() {
        const ua = navigator.userAgent.toLowerCase();
        return /android|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i.test(ua);
    }
    function esIOS() {
        const ua = navigator.userAgent.toLowerCase();
        return /iphone|ipad|ipod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }
    function estaEnPWAInstalada() {
        return window.matchMedia('(display-mode: standalone)').matches ||
               window.matchMedia('(display-mode: fullscreen)').matches ||
               window.navigator.standalone === true;
    }

    function openCameraModal(type) {
        currentCameraType = type;
        fotoPendientePreview = null;
        zoomLevel = 1;
        flashOn = false;
        torchSupported = false;
        isMobileDevice = esDispositivoMovil();
        currentFacingMode = 'environment';

        if (esIOS() && estaEnPWAInstalada()) {
            dispararInputNativo(type);
            return;
        }

        const loading = document.getElementById('camera-loading-overlay');
        loading.classList.remove('hidden');
        loading.style.display = 'flex';
        document.getElementById('camera-message').style.display = 'none';
        document.getElementById('foto-capturada-preview').style.display = 'none';
        document.getElementById('camera-controls-captura').style.display = 'flex';
        document.getElementById('fotoPreviewControls').style.display = 'none';
        const flashBtn = document.getElementById('flash-toggle');
        flashBtn.classList.remove('active');
        flashBtn.disabled = false;

        document.body.classList.add('camera-active');
        document.documentElement.classList.add('camera-active-html');

        const modalEl = document.getElementById('cameraModal');
        const cameraModal = bootstrap.Modal.getOrCreateInstance(modalEl, { backdrop: 'static', keyboard: false });

        modalEl.addEventListener('hidden.bs.modal', function onHide() {
            stopCamera();
            resetCameraControls();
            resetFotoPreviewState();
            document.body.classList.remove('camera-active');
            document.documentElement.classList.remove('camera-active-html');
            removeTouchZoomEvents();
            document.getElementById('camera-loading-overlay').classList.add('hidden');
            $('#btn-start-cam, #btn-during-cam, #btn-end-cam').removeClass('btn-loading');
            currentCameraType = null;
            const detalleEl = document.getElementById('modalDetalle');
            if (detalleEl && detalleEl.classList.contains('show')) {
                document.body.classList.add('modal-open');
            }
        }, { once: true });

        cameraModal.show();
        setTimeout(async () => {
            await initializeCamera();
            addTouchZoomEvents();
        }, 0);
    }

    function dispararInputNativo(type) {
        let inputId = 'input-inicio';
        if (type === 'durante') inputId = 'input-durante-modal';
        else if (type === 'fin') inputId = 'input-fin-modal';

        const input = document.getElementById(inputId);
        if (input) input.click();
    }

    async function initializeCamera() {
        const loading = document.getElementById('camera-loading-overlay');
        const msgEl = document.getElementById('camera-message');
        msgEl.style.display = 'none';
        loading.classList.remove('hidden');
        loading.style.display = 'flex';

        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                showCameraError('Tu navegador no soporta el acceso a la cámara.');
                loading.classList.add('hidden');
                loading.style.display = 'none';
                return;
            }
            const constraints = {
                video: { facingMode: { ideal: currentFacingMode }, width: { ideal: 4096 }, height: { ideal: 2160 }, frameRate: { ideal: 30, max: 30 } },
                audio: false
            };
            cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
            const videoElement = document.getElementById('camera-video');
            videoElement.srcObject = cameraStream;
            videoElement.style.transform = isMobileDevice ? 'scale(1)' : 'scaleX(-1)';
            await new Promise((resolve) => {
                let resolved = false;
                const done = () => { if (!resolved) { resolved = true; resolve(); } };
                videoElement.onloadeddata = done;
                videoElement.oncanplay = done;
                videoElement.play().then(done).catch(done);
                setTimeout(done, 1500);
            });
            try {
                const track = cameraStream.getVideoTracks()[0];
                const caps = track.getCapabilities ? track.getCapabilities() : {};
                torchSupported = !!caps.torch;
                const flashBtn = document.getElementById('flash-toggle');
                flashBtn.disabled = !torchSupported;
                flashBtn.title = torchSupported ? 'Encender/Apagar linterna' : 'Tu cámara no soporta linterna';
            } catch (e) { torchSupported = false; }
            applyZoom();
            const container = document.querySelector('.camera-container');
            if (container) container.classList.remove('no-camera');
            loading.classList.add('hidden');
            loading.style.display = 'none';
        } catch (error) {
            console.error('Error al acceder a la cámara:', error);
            showCameraError('No se pudo acceder a la cámara. Verifica los permisos.');
            loading.classList.add('hidden');
            loading.style.display = 'none';
        }
    }

    function showCameraError(message) {
        const msgEl = document.getElementById('camera-message');
        msgEl.textContent = message;
        msgEl.style.display = 'block';
        const container = document.querySelector('.camera-container');
        if (container) container.classList.add('no-camera');
    }

    function stopCamera() {
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            cameraStream = null;
        }
        const v = document.getElementById('camera-video');
        if (v) v.srcObject = null;
    }

    function resetCameraControls() {
        zoomLevel = ZOOM_MIN;
        flashOn = false;
        torchSupported = false;
        currentFacingMode = 'environment';
        const flashBtn = document.getElementById('flash-toggle');
        if (flashBtn) flashBtn.classList.remove('active');
        applyZoom();
        updateZoomDisplay();
    }

    function applyZoom() {
        const v = document.getElementById('camera-video');
        if (!v) return;
        const base = isMobileDevice ? '' : 'scaleX(-1) ';
        v.style.transform = `${base}scale(${zoomLevel})`;
        updateZoomDisplay();
    }

    function updateZoomDisplay() {
        const el = document.getElementById('zoom-level-display');
        if (el) el.textContent = zoomLevel.toFixed(1) + 'x';
    }

    async function compressImage(file, quality = 0.92, maxWidth = 2400) {
        if (typeof file === 'string' && file.startsWith('data:image/')) return file;
        if (typeof file === 'string') return file;
        if (typeof createImageBitmap === 'function') {
            try {
                const bitmap = await createImageBitmap(file);
                let w = bitmap.width, h = bitmap.height;
                if (w > maxWidth) { const r = maxWidth / w; w = maxWidth; h = Math.round(h * r); }
                const canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(bitmap, 0, 0, w, h);
                if (bitmap.close) bitmap.close();
                const result = canvas.toDataURL('image/jpeg', quality);
                canvas.width = 0; canvas.height = 0;
                return result;
            } catch (e) {}
        }
        return new Promise((resolve, reject) => {
            if (!(file instanceof Blob)) { reject(new TypeError('El parámetro no es un Blob válido')); return; }
            const reader = new FileReader();
            reader.onload = function(event) {
                const img = new Image();
                img.onload = function() {
                    try {
                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');
                        ctx.imageSmoothingEnabled = true;
                        ctx.imageSmoothingQuality = 'high';
                        let width = img.width, height = img.height;
                        if (width > maxWidth) { const ratio = maxWidth / width; width = maxWidth; height = Math.round(height * ratio); }
                        canvas.width = width; canvas.height = height;
                        ctx.drawImage(img, 0, 0, width, height);
                        const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
                        canvas.width = 0; canvas.height = 0;
                        img.src = '';
                        resolve(compressedBase64);
                    } catch (e) { resolve(event.target.result); }
                };
                img.onerror = () => resolve(event.target.result);
                img.src = event.target.result;
            };
            reader.onerror = (error) => reject(error);
            reader.readAsDataURL(file);
        });
    }

    function normalizarAJPEG(dataUrl) {
        return new Promise((resolve) => {
            if (!dataUrl || typeof dataUrl !== 'string') { resolve(dataUrl); return; }
            if (dataUrl.startsWith('data:image/jpeg')) { resolve(dataUrl); return; }
            const img = new Image();
            img.onload = () => {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d', { alpha: false });
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0);
                    const out = canvas.toDataURL('image/jpeg', 0.95);
                    canvas.width = 0; canvas.height = 0;
                    img.src = '';
                    resolve(out);
                } catch (e) { resolve(dataUrl); }
            };
            img.onerror = () => resolve(dataUrl);
            img.src = dataUrl;
        });
    }

    async function capturePhoto() {
        if (!cameraStream) return;
        const videoElement = document.getElementById('camera-video');
        const canvas = document.getElementById('camera-canvas');
        const context = canvas.getContext('2d', { alpha: false });
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        const vw = videoElement.videoWidth;
        const vh = videoElement.videoHeight;
        if (!vw || !vh) return;
        canvas.width = vw;
        canvas.height = vh;
        const cropW = vw / zoomLevel;
        const cropH = vh / zoomLevel;
        const cropX = (vw - cropW) / 2;
        const cropY = (vh - cropH) / 2;
        if (!isMobileDevice) {
            context.save();
            context.translate(canvas.width, 0);
            context.scale(-1, 1);
            context.drawImage(videoElement, cropX, cropY, cropW, cropH, 0, 0, vw, vh);
            context.restore();
        } else {
            context.drawImage(videoElement, cropX, cropY, cropW, cropH, 0, 0, vw, vh);
        }
        let dataUrl = canvas.toDataURL('image/jpeg', 1.0);
        canvas.width = 0; canvas.height = 0;
        stopCamera();
        if (dataUrl && !dataUrl.startsWith('data:image/jpeg')) {
            dataUrl = await normalizarAJPEG(dataUrl);
        }
        fotoPendientePreview = { base64: dataUrl };
        const imgPreview = document.getElementById('foto-capturada-preview');
        imgPreview.src = dataUrl;
        imgPreview.style.display = 'block';
        document.getElementById('camera-controls-captura').style.display = 'none';
        document.getElementById('fotoPreviewControls').style.display = 'flex';
        const cameraView = document.querySelector('.camera-view');
        if (cameraView) {
            cameraView.style.backgroundColor = 'white';
            setTimeout(() => { cameraView.style.backgroundColor = 'transparent'; }, 100);
        }
    }

    function resetFotoPreviewState() {
        fotoPendientePreview = null;
        const imgPreview = document.getElementById('foto-capturada-preview');
        if (imgPreview) { imgPreview.src = ''; imgPreview.style.display = 'none'; }
        document.getElementById('fotoPreviewControls').style.display = 'none';
        document.getElementById('camera-controls-captura').style.display = 'flex';
    }

    async function aceptarFotoCapturada() {
        if (!fotoPendientePreview || !fotoPendientePreview.base64) return;
        const base64Captura = fotoPendientePreview.base64;
        const type = currentCameraType;
        fotoPendientePreview = null;
        const imgPreview = document.getElementById('foto-capturada-preview');
        imgPreview.src = '';
        imgPreview.style.display = 'none';
        const camModal = bootstrap.Modal.getInstance(document.getElementById('cameraModal'));
        if (camModal) camModal.hide();
        try {
            const base64Data = await compressImage(base64Captura, 0.92, 2400);
            aplicarFotoCapturada(type, base64Data);
        } catch (err) {
            console.error('Error aceptando foto:', err);
            Swal.fire('Error', 'No se pudo guardar la foto capturada.', 'error');
        }
    }

    function aplicarFotoCapturada(type, base64Data) {
        if (!type || !base64Data) return;
        estamparFecha(base64Data, (stampedBase64) => {
            if (type === 'inicio') {
                fotoInicioBorrador = stampedBase64;
                localStorage.setItem('draft_img_inicio', stampedBase64);
                $('#img-inicio').attr('src', stampedBase64);
                sincronizarBloqueInicio(true);
                $('#input-inicio').val('');
            } else if (type === 'durante') {
                fotoDuranteBorrador = stampedBase64;
                $('#imgDurantePreview').attr('src', stampedBase64);
                $('#btnTomarDuranteContainer').hide();
                $('#previewDuranteBorrador').show();
                $('#input-durante-modal').val('');
            } else if (type === 'fin') {
                fotoFinBorrador = stampedBase64;
                $('#imgFinPreview').attr('src', stampedBase64);
                $('#btnTomarFinContainer').hide();
                $('#previewFinBorrador').show();
                $('#input-fin-modal').val('');
            }
        });
    }

    async function reintentarFotoCapturada() {
        fotoPendientePreview = null;
        const imgPreview = document.getElementById('foto-capturada-preview');
        imgPreview.src = '';
        imgPreview.style.display = 'none';
        document.getElementById('fotoPreviewControls').style.display = 'none';
        const loading = document.getElementById('camera-loading-overlay');
        loading.classList.remove('hidden');
        loading.style.display = 'flex';
        await initializeCamera();
        document.getElementById('camera-controls-captura').style.display = 'flex';
    }

    async function toggleFlash() {
        if (!torchSupported || !cameraStream) {
            Swal.fire({ icon: 'info', title: 'Linterna no disponible', text: 'Tu dispositivo no permite encender la linterna desde la web.', toast: true, position: 'top-end', showConfirmButton: false, timer: 2500 });
            return;
        }
        flashOn = !flashOn;
        const flashBtn = document.getElementById('flash-toggle');
        try {
            const track = cameraStream.getVideoTracks()[0];
            await track.applyConstraints({ advanced: [{ torch: flashOn }] });
            if (flashOn) flashBtn.classList.add('active');
            else flashBtn.classList.remove('active');
        } catch (e) {
            flashOn = false;
            flashBtn.classList.remove('active');
            Swal.fire({ icon: 'error', title: 'No se pudo activar la linterna', text: 'El dispositivo rechazó la solicitud.', toast: true, position: 'top-end', showConfirmButton: false, timer: 2500 });
        }
    }

    function zoomIn() { if (zoomLevel < ZOOM_MAX) { zoomLevel = Math.min(ZOOM_MAX, zoomLevel + 0.5); applyZoom(); } }
    function zoomOut() { if (zoomLevel > ZOOM_MIN) { zoomLevel = Math.max(ZOOM_MIN, zoomLevel - 0.5); applyZoom(); } }

    function addTouchZoomEvents() {
        const v = document.querySelector('.camera-view');
        if (!v) return;
        v.addEventListener('touchstart', handleTouchStart, { passive: false });
        v.addEventListener('touchmove', handleTouchMove, { passive: false });
        v.addEventListener('touchend', handleTouchEnd, { passive: false });
    }

    function removeTouchZoomEvents() {
        const v = document.querySelector('.camera-view');
        if (!v) return;
        v.removeEventListener('touchstart', handleTouchStart);
        v.removeEventListener('touchmove', handleTouchMove);
        v.removeEventListener('touchend', handleTouchEnd);
    }

    function handleTouchStart(e) {
        if (e.touches.length === 2) {
            e.preventDefault();
            initialPinchDistance = getPinchDistance(e.touches[0], e.touches[1]);
            lastZoomLevel = zoomLevel;
        } else if (e.touches.length === 1) {
            if (document.getElementById('fotoPreviewControls').style.display === 'flex') return;
            const now = Date.now();
            if (now - lastTapTs < 300) {
                zoomLevel = (zoomLevel > 1) ? 1 : 2;
                applyZoom();
                lastTapTs = 0;
            } else {
                lastTapTs = now;
            }
        }
    }

    function handleTouchMove(e) {
        if (e.touches.length === 2) {
            e.preventDefault();
            const d = getPinchDistance(e.touches[0], e.touches[1]);
            const r = d / initialPinchDistance;
            zoomLevel = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, lastZoomLevel * r));
            applyZoom();
        }
    }

    function handleTouchEnd(e) { if (e.touches.length < 2) initialPinchDistance = 0; }
    function getPinchDistance(t1, t2) { const dx = t1.clientX - t2.clientX; const dy = t1.clientY - t2.clientY; return Math.sqrt(dx * dx + dy * dy); }

    function estamparFecha(source, callback) {
        const procesarDataUrl = (dataUrl) => {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                const maxWidth = 800;
                const scale = maxWidth / img.width;
                canvas.width = maxWidth;
                canvas.height = img.height * scale;
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const fechaStr = new Date().toLocaleDateString('es-HN') + ' ' + new Date().toLocaleTimeString('es-HN', {hour: '2-digit', minute:'2-digit'});
                ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
                ctx.fillRect(0, canvas.height - 50, canvas.width, 50);
                ctx.font = "bold 30px Arial";
                ctx.fillStyle = "#ffffff";
                ctx.textAlign = "right";
                ctx.fillText(fechaStr, canvas.width - 20, canvas.height - 15);
                callback(canvas.toDataURL('image/jpeg', 0.8));
            };
            img.src = dataUrl;
        };

        if (typeof source === 'string') {
            procesarDataUrl(source);
        } else {
            const reader = new FileReader();
            reader.onload = function(e) {
                procesarDataUrl(e.target.result);
            };
            reader.readAsDataURL(source);
        }
    }

    function sincronizarBloqueInicio(tieneFoto) {
        const bloque = document.getElementById('bloque-foto-inicio');
        if (window.PibrisaUI && bloque) window.PibrisaUI.syncEvidenceBlock(bloque, tieneFoto ? 1 : 0);
        if (tieneFoto) {
            $('#camara-container-inicio').hide();
            $('#preview-container-inicio').css('display', 'flex');
        } else {
            $('#preview-container-inicio').hide();
            $('#camara-container-inicio').show();
        }
    }
    function procesarFotoInicio(input) {
        $('#btn-start-cam').removeClass('btn-loading');
        if (input.files && input.files[0]) {
            estamparFecha(input.files[0], (base64) => {
                fotoInicioBorrador = base64;
                localStorage.setItem('draft_img_inicio', base64);
                $('#img-inicio').attr('src', base64);
                sincronizarBloqueInicio(true);
            });
        }
    }
    function eliminarFotoBorrador() {
        fotoInicioBorrador = null;
        localStorage.removeItem('draft_img_inicio');
        $('#input-inicio').val('');
        $('#img-inicio').attr('src', '');
        sincronizarBloqueInicio(false);
    }
    function restaurarBorrador() {
        const ed = localStorage.getItem('draft_edificio');
        const niv = localStorage.getItem('draft_nivel');
        if(ed) $('#edificio').val(ed);
        if(niv) $('#nivel').val(niv);
        const img = localStorage.getItem('draft_img_inicio');
        if (img) {
            fotoInicioBorrador = img;
            $('#img-inicio').attr('src', img);
            sincronizarBloqueInicio(true);
        } else {
            sincronizarBloqueInicio(false);
        }
        const bloqueInicio = document.getElementById('bloque-foto-inicio');
        if (bloqueInicio && window.PibrisaUI && typeof window.PibrisaUI.bindEvidenceDropzone === 'function') {
            window.PibrisaUI.bindEvidenceDropzone(bloqueInicio, (files) => {
                const file = Array.from(files).find(f => f.type && f.type.startsWith('image/'));
                if (file) {
                    estamparFecha(file, (base64) => {
                        fotoInicioBorrador = base64;
                        localStorage.setItem('draft_img_inicio', base64);
                        $('#img-inicio').attr('src', base64);
                        sincronizarBloqueInicio(true);
                    });
                }
            });
        }
    }

    async function guardarInicio() {
        const edificio = $('#edificio').val();
        const nivel = $('#nivel').val();
        if (!edificio || !nivel) return Swal.fire('Error', 'Complete Edificio y Nivel', 'warning');
        if (!fotoInicioBorrador) return Swal.fire('Error', 'Tome la foto de inicio', 'warning');
        Swal.fire({ title: 'Guardando...', didOpen: () => Swal.showLoading() });
        try {
            const idImg = await saveImageToDB(fotoInicioBorrador);
            const nuevo = {
                id: Date.now(),
                fecha: new Date().toLocaleDateString('es-HN'),
                hora: new Date().toLocaleTimeString('es-HN', {hour:'2-digit', minute:'2-digit'}),
                edificio: edificio,
                nivel: nivel,
                fotoInicioId: idImg,
                fotoDuranteId: null,
                fotoFinId: null
            };
            registros.push(nuevo);
            localStorage.setItem('pb_registros_llaves', JSON.stringify(registros));
            eliminarFotoBorrador();
            localStorage.removeItem('draft_edificio');
            localStorage.removeItem('draft_nivel');
            $('#edificio').val('');
            $('#nivel').val('');
            renderizarTabla();
            Swal.close();
            Swal.mixin({toast: true, position: 'top-end', showConfirmButton: false, timer: 2000}).fire({icon: 'success', title: 'Guardado'});
        } catch (e) { Swal.fire('Error', 'No se pudo guardar', 'error'); }
    }

    async function renderizarTabla() {
        const $tbody = $('#tabla-registros');
        $tbody.empty();
        if (registros.length === 0) { $('#empty-msg').show(); return; }
        $('#empty-msg').hide();

        const lista = [...registros].reverse();
        for (const reg of lista) {
            const imgInicio = await getImageFromDB(reg.fotoInicioId);

            let cellDurante = `<span class="badge-pendiente">PENDIENTE</span>`;
            if (reg.fotoDuranteId) {
                const imgDurante = await getImageFromDB(reg.fotoDuranteId);
                if (imgDurante) cellDurante = `<img src="${imgDurante}" class="thumb-img" loading="lazy" decoding="async">`;
            } else if (reg.fotoFinId) {
                cellDurante = `<span class="small text-muted">N/A</span>`;
            }

            let cellFin = `<span class="badge-pendiente">PENDIENTE</span>`;
            if (reg.fotoFinId) {
                const imgFin = await getImageFromDB(reg.fotoFinId);
                if (imgFin) cellFin = `<img src="${imgFin}" class="thumb-img" loading="lazy" decoding="async">`;
            }

            const row = `
                <tr onclick="abrirModalDetalle(${reg.id})">
                    <td>
                        <div class="fw-bold small">${reg.fecha}</div>
                        <div class="small text-muted" style="font-size:0.7rem">${reg.hora}</div>
                    </td>
                    <td>
                        <div class="text-location small">${reg.edificio}</div>
                    </td>
                    <td class="fw-bold">
                         #${reg.nivel}
                    </td>
                    <td class="text-center"><img src="${imgInicio || ''}" class="thumb-img" loading="lazy" decoding="async"></td>
                    <td class="text-center">${cellDurante}</td>
                    <td class="text-center">${cellFin}</td>
                </tr>
            `;
            $tbody.append(row);
        }
    }

    async function abrirModalDetalle(id) {
        registroSeleccionadoId = id;
        limpiarBorradoresModal();
        const reg = registros.find(r => r.id === id);
        if(!reg) return;
        $('#modalUbicacionCompleta').text(`${reg.edificio}, Nivel #${reg.nivel}`);
        $('#modalFecha').text(reg.fecha);
        $('#modalHora').text(reg.hora);
        const galeriaFotos = [];
        const galeriaTitulos = [];
        const abrirGaleriaLlave = (idx) => {
            if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function' && galeriaFotos.length > 0) {
                window.PibrisaUI.openPhotoViewer(galeriaFotos, idx, 'Foto del Registro', {
                    icon: 'fas fa-key',
                    normalize: false,
                    useNativeOverlay: true,
                    titles: galeriaTitulos
                });
            }
        };

        const imgStart = await getImageFromDB(reg.fotoInicioId);
        const $imgStart = $('#modalImgInicio').attr('src', imgStart).off('click.pbVisor');
        if (imgStart) {
            const idxStart = galeriaFotos.length;
            galeriaFotos.push(imgStart);
            galeriaTitulos.push('Foto de Inicio');
            $imgStart.css('cursor', 'zoom-in').on('click.pbVisor', () => abrirGaleriaLlave(idxStart));
        }

        if (reg.fotoDuranteId) {
            const imgDuring = await getImageFromDB(reg.fotoDuranteId);
            const $imgDuring = $('#modalImgDuranteSaved').attr('src', imgDuring).off('click.pbVisor');
            if (imgDuring) {
                const idxDuring = galeriaFotos.length;
                galeriaFotos.push(imgDuring);
                galeriaTitulos.push('Foto Durante');
                $imgDuring.css('cursor', 'zoom-in').on('click.pbVisor', () => abrirGaleriaLlave(idxDuring));
            }
            $('#viewImgDurante').show();
            $('#btnTomarDuranteContainer').hide();
        } else {
            $('#viewImgDurante').hide();
            $('#btnTomarDuranteContainer').show();
        }

        if (reg.fotoFinId) {
            const imgEnd = await getImageFromDB(reg.fotoFinId);
            const $imgEnd = $('#modalImgFinSaved').attr('src', imgEnd).off('click.pbVisor');
            if (imgEnd) {
                const idxEnd = galeriaFotos.length;
                galeriaFotos.push(imgEnd);
                galeriaTitulos.push('Foto de Fin');
                $imgEnd.css('cursor', 'zoom-in').on('click.pbVisor', () => abrirGaleriaLlave(idxEnd));
            }
            $('#viewImgFin').show();
            $('#btnTomarFinContainer').hide();
        } else {
            $('#viewImgFin').hide();
            $('#btnTomarFinContainer').show();
        }

        if (modalDetalleBS) modalDetalleBS.show();
    }

    function procesarFotoDurante(input) {
        $('#btn-during-cam').removeClass('btn-loading');
        if (input.files && input.files[0]) {
            estamparFecha(input.files[0], (base64) => {
                fotoDuranteBorrador = base64;
                $('#imgDurantePreview').attr('src', base64);
                $('#btnTomarDuranteContainer').hide();
                $('#previewDuranteBorrador').show();
                $('#input-durante-modal').val('');
            });
        }
    }

    function cancelarBorradorDurante() {
        fotoDuranteBorrador = null;
        $('#previewDuranteBorrador').hide();
        $('#btnTomarDuranteContainer').show();
    }

    async function confirmarGuardadoDurante() {
        if (!fotoDuranteBorrador || !registroSeleccionadoId) return;
        try {
            const idDurante = await saveImageToDB(fotoDuranteBorrador);
            const idx = registros.findIndex(r => r.id === registroSeleccionadoId);
            if (idx !== -1) {
                registros[idx].fotoDuranteId = idDurante;
                localStorage.setItem('pb_registros_llaves', JSON.stringify(registros));
            }
            renderizarTabla();
            abrirModalDetalle(registroSeleccionadoId);
            Swal.mixin({toast: true, position: 'top-end', showConfirmButton: false, timer: 2000}).fire({icon: 'success', title: 'Durante OK'});
        } catch(e) { Swal.fire('Error', 'No se pudo guardar', 'error'); }
    }

    function procesarFotoFin(input) {
        $('#btn-end-cam').removeClass('btn-loading');
        if (input.files && input.files[0]) {
            estamparFecha(input.files[0], (base64) => {
                fotoFinBorrador = base64;
                $('#imgFinPreview').attr('src', base64);
                $('#btnTomarFinContainer').hide();
                $('#previewFinBorrador').show();
                $('#input-fin-modal').val('');
            });
        }
    }
    function cancelarBorradorFin() {
        fotoFinBorrador = null;
        $('#previewFinBorrador').hide();
        $('#btnTomarFinContainer').show();
    }
    async function confirmarGuardadoFin() {
        if (!fotoFinBorrador || !registroSeleccionadoId) return;
        try {
            const idFin = await saveImageToDB(fotoFinBorrador);
            const idx = registros.findIndex(r => r.id === registroSeleccionadoId);
            if (idx !== -1) {
                registros[idx].fotoFinId = idFin;
                localStorage.setItem('pb_registros_llaves', JSON.stringify(registros));
            }
            renderizarTabla();
            abrirModalDetalle(registroSeleccionadoId);
            Swal.mixin({toast: true, position: 'top-end', showConfirmButton: false, timer: 2000}).fire({icon: 'success', title: 'Cierre OK'});
        } catch(e) { Swal.fire('Error', 'No se pudo guardar', 'error'); }
    }

    function limpiarBorradoresModal() {
        fotoDuranteBorrador = null;
        $('#previewDuranteBorrador').hide();
        $('#btnTomarDuranteContainer').show();
        $('#btn-during-cam').removeClass('btn-loading');

        fotoFinBorrador = null;
        $('#previewFinBorrador').hide();
        $('#btnTomarFinContainer').show();
        $('#btn-end-cam').removeClass('btn-loading');
    }

    async function generarPDFMejorado() {
        if(!registros.length) return Swal.fire('Vacío', 'No hay registros', 'info');

        Swal.fire({title: 'Generando PDF...', didOpen: ()=>Swal.showLoading()});

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFillColor(44, 62, 80);
        doc.rect(0, 0, 210, 25, 'F');
        doc.setFontSize(18);
        doc.setTextColor(255, 255, 255);
        doc.text("Control de Manejo de Llaves", 105, 16, { align: 'center' });
        doc.setTextColor(100);
        doc.setFontSize(10);
        doc.text("Generado: " + new Date().toLocaleString(), 14, 32);

        const rowsWithImages = [];
        for (const r of registros) {
            const imgStart = await getImageFromDB(r.fotoInicioId);
            const imgDuring = r.fotoDuranteId ? await getImageFromDB(r.fotoDuranteId) : null;
            const imgEnd = r.fotoFinId ? await getImageFromDB(r.fotoFinId) : null;
            rowsWithImages.push({
                data: [
                    r.fecha + "\n" + r.hora,
                    r.edificio,
                    "#" + r.nivel,
                    '', // Apertura
                    '', // Durante
                    ''  // Cierre
                ],
                imgStart: imgStart,
                imgDuring: imgDuring,
                imgEnd: imgEnd
            });
        }
        const bodyData = rowsWithImages.map(item => item.data);

        doc.autoTable({
            head: [['Fecha', 'Edificio', 'Nivel', 'Apertura', 'Durante', 'Cierre']],
            body: bodyData,
            startY: 40,
            theme: 'grid',
            styles: { fontSize: 8, valign: 'middle', cellPadding: 2 },
            headStyles: { fillColor: [44, 62, 80], textColor: 255, halign: 'center' },
            bodyStyles: { minCellHeight: 35 },
            rowPageBreak: 'avoid',
            columnStyles: {
                0: { cellWidth: 28, halign: 'center' },
                1: { cellWidth: 30, halign: 'center' },
                2: { cellWidth: 12, halign: 'center' },
                3: { cellWidth: 40, halign: 'center' },
                4: { cellWidth: 40, halign: 'center' },
                5: { cellWidth: 40, halign: 'center' }
            },
            didDrawCell: function(data) {
                if (data.section === 'body') {
                    const rowImages = rowsWithImages[data.row.index];
                    if (!rowImages) return;

                    if (data.column.index === 3 && rowImages.imgStart) {
                        doc.addImage(rowImages.imgStart, 'JPEG', data.cell.x + 2, data.cell.y + 2, 35, 30);
                    }

                    if (data.column.index === 4) {
                        if (rowImages.imgDuring) {
                            doc.addImage(rowImages.imgDuring, 'JPEG', data.cell.x + 2, data.cell.y + 2, 35, 30);
                        } else if (!rowImages.imgEnd) {
                            doc.setFontSize(7);
                            doc.setTextColor(231, 76, 60);
                            doc.text("PENDIENTE", data.cell.x + 20, data.cell.y + 18, {align: 'center'});
                        } else {
                            doc.setFontSize(7);
                            doc.setTextColor(150, 150, 150);
                            doc.text("N/A", data.cell.x + 20, data.cell.y + 18, {align: 'center'});
                        }
                    }

                    if (data.column.index === 5) {
                        if (rowImages.imgEnd) {
                            doc.addImage(rowImages.imgEnd, 'JPEG', data.cell.x + 2, data.cell.y + 2, 35, 30);
                        } else {
                            doc.setFontSize(7);
                            doc.setTextColor(231, 76, 60);
                            doc.text("PENDIENTE", data.cell.x + 20, data.cell.y + 18, {align: 'center'});
                        }
                    }
                }
            }
        });

        Swal.close();

        const nombreArchivo = "Historial de Manejo de Llaves.pdf";

        Swal.fire({
            title: 'Reporte Generado',
            text: '¿Qué desea hacer con el archivo?',
            icon: 'success',
            showDenyButton: true,
            showCancelButton: false,
            showCloseButton: true,
            confirmButtonText: '<i class="fas fa-share-alt"></i> Compartir',
            denyButtonText: '<i class="fas fa-download"></i> Descargar',
            confirmButtonColor: '#2ecc71',
            denyButtonColor: '#3498db'
        }).then(async (result) => {
            if (result.isConfirmed) {
                const pdfBlob = doc.output('blob');
                const file = new File([pdfBlob], nombreArchivo, { type: "application/pdf" });
                if (navigator.share) {
                    try {
                        await navigator.share({
                            files: [file],
                            title: 'Reporte de Llaves',
                            text: 'Adjunto el reporte mensual.'
                        });
                    } catch (err) {
                    }
                } else {
                    Swal.fire('Info', 'Dispositivo no soporta compartir. Se descargará.', 'info');
                    doc.save(nombreArchivo);
                }
            } else if (result.isDenied) {
                doc.save(nombreArchivo);
            }
        });
    }

    function compartirPantalla() {
        const btnShare = document.getElementById('btnShare');
        const btnClose = document.querySelector('#contenidoModal .btn-close');
        btnShare.style.display = 'none';
        if (btnClose) btnClose.style.display = 'none';
        const element = document.getElementById('contenidoModal');

        html2canvas(element, { scale: 2, backgroundColor: "#ffffff", useCORS: true }).then(canvas => {
            btnShare.style.display = 'block';
            if (btnClose) btnClose.style.display = 'block';
            canvas.toBlob(async (blob) => {
                const file = new File([blob], "registro.png", { type: "image/png" });
                if (navigator.share) {
                    try { await navigator.share({ files: [file] }); } catch (e) {}
                } else {
                    const a = document.createElement('a');
                    a.href = canvas.toDataURL("image/png");
                    a.download = 'registro.png';
                    a.click();
                }
            });
        });
    }

    function borrarHistorial() {
        Swal.fire({
            title: 'Acceso Restringido',
            html: 'Ingrese la contraseña para eliminar el historial.',
            input: 'password',
            inputPlaceholder: 'Contraseña',
            confirmButtonText: 'Confirmar',
            showCancelButton: true,
            cancelButtonText: 'Cancelar',
            allowOutsideClick: false,
            allowEscapeKey: false,
            backdrop: `rgba(43, 62, 80, 0.8)`,
            preConfirm: (password) => {
                if (!(window.PibrisaAuth && window.PibrisaAuth.verifyAdminPassword(password))) {
                    Swal.showValidationMessage('Contraseña incorrecta');
                    return false;
                }
                return password;
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                registros = [];
                localStorage.removeItem('pb_registros_llaves');
                await clearDB();
                renderizarTabla();
                Swal.fire('Eliminado', 'El historial ha sido borrado correctamente.', 'success');
            }
        });
    }
