    // =========================================================================
    // CONFIGURACIÓN
    // =========================================================================
    const MOSTRAR_CUADRÍCULA = false;
    const HORA_INICIO_HABIL = 7;
    const HORA_FIN_HABIL = 23;
    const formatImageBase64 = "../../Imágenes/Otros/HojadeLiberación.jpg"; 



    const db = new Dexie("LiberacionDB");
    db.version(3).stores({
        registros: '++id, timestamp, tabId',
        tabs: 'id, nombre, data, timestamp'
    });

    let tabs = [];
    let tabCounter = 0;
    let activeTabId = null;
    let cargandoDatos = true;
    let autosaveTimeout;

    // =========================================================================
    // TOOLTIPS
    // =========================================================================
    const tooltips = {
        fecha: { titulo: '📅 FECHA', descripcion: 'Selecciona la fecha en la que se está generando la hoja de liberación. Esta fecha debe ser la del día actual en que se realiza el registro.' },
        edificio: { titulo: '🏢 EDIFICIO / ÁREA', descripcion: 'Selecciona el edificio o área donde se realizará la restricción del servicio. Si el edificio / área no está en la lista, selecciona "Otro" y escribe el nombre de lugar siendo siempre específico.' },
        nivel: { titulo: '📊 NIVEL', descripcion: 'Selecciona el número de nivel donde se encuentra el área a restringir.' },
        ubicacion: { titulo: '📍 UBICACIÓN', descripcion: 'Selecciona el tipo de espacio o área específica donde se aplicará la restricción dentro del nivel seleccionado.' },
        numero: { titulo: '🔢 NÚMERO', descripcion: 'Ingresa el número de la oficina o sala de juntas. Si el espacio no tiene número asignado, marca la casilla "Sin número".' },
        otroTexto: { titulo: '✏️ ESPECIFIQUE OTRO', descripcion: 'Cuando seleccionas "Otro" en el edificio/área, escribe aquí el nombre completo del área que no aparece en la lista.' },
        folio: { titulo: '📄 FOLIO', descripcion: 'Marca la casilla "Incluir FOLIO" si el servicio tiene un número de folio asignado.' },
        ticket: { titulo: '🎫 TICKET', descripcion: 'Marca la casilla "Incluir TICKET" si el servicio tiene un número de ticket asignado.' },
        descripcion: { titulo: '📝 DESCRIPCIÓN', descripcion: 'Describe el motivo por el cual NO se puede realizar la limpieza en ese momento. Por ejemplo: el usuario está en una reunión, no hay nadie en la oficina, la puerta está cerrada con llave, etc. Explica claramente la situación que impide el acceso.' },
        fechaHoraRestriccion: { titulo: '⏰ INICIO DE RESTRICCIÓN', descripcion: 'Selecciona la fecha y hora exacta en que comenzará la restricción del servicio. Esta es la hora de inicio de la actividad.' },
        fechaHoraReprogramacion: { titulo: '⏰ REPROGRAMACIÓN', descripcion: 'Selecciona la fecha y hora en que se reanudará el servicio normal. Esta es la hora de finalización de la restricción.' },
        usuario: { titulo: '👤 RESPONSABLE', descripcion: 'Escribe el nombre completo de la persona responsable de la restricción. Esta persona será la que autoriza y firma la hoja de liberación.' },
        motivoSinFirma: { titulo: '❌ MOTIVO SIN FIRMA', descripcion: 'Cuando activas la opción "Sin Firma", debes especificar aquí el motivo por el cual no se puede obtener la firma del responsable.', ejemplo: 'Ejemplo: "Oficina cerrada"' },
        firma: { titulo: '✍️ FIRMA', descripcion: 'Firma en el área habilitada. Usa los botones de borrador, deshacer y rehacer si es necesario. La firma es obligatoria a menos que actives "Opción Sin Firma".' },
        fotos: { titulo: '📸 EVIDENCIA FOTOGRÁFICA', descripcion: 'Toma fotos del área donde se origina la restricción. Esto sirve como evidencia del porque no se puede realizar la limpieza.' }
    };

    function mostrarTooltip(campo) {
        const info = tooltips[campo];
        if (!info) return;
        let html = `<div style="text-align:left;padding:5px 0;"><div style="color:#555;line-height:1.6;font-size:0.95rem;">${info.descripcion}</div>`;
        if (info.ejemplo) html += `<div style="margin-top:8px;padding:8px 12px;background:#f0f7ff;border-left:3px solid #3498db;border-radius:4px;font-size:0.9rem;color:#2c3e50;"><strong>💡 Ejemplo:</strong> ${info.ejemplo}</div>`;
        html += `</div>`;
        Swal.fire({
            title: info.titulo, html: html, icon: 'info',
            confirmButtonText: 'Entendido', confirmButtonColor: '#3498db'
        });
    }

    // =========================================================================
    // CÁMARA
    // =========================================================================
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
    let currentPreviewId = null;
    let lastTapTs = 0;

    function esDispositivoMovil() {
        const ua = navigator.userAgent.toLowerCase();
        return /android|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i.test(ua);
    }

    function dispararCamara() {
        const activeForm = document.querySelector('.form-container.active');
        if (activeForm) {
            const previewContainer = activeForm.querySelector('.image-preview');
            if (previewContainer) openCamera(previewContainer.id);
        }
    }

    function openCamera(previewId) {
        currentPreviewId = previewId;
        isMobileDevice = esDispositivoMovil();
        openCameraModal();
    }

    function openCameraModal() {
        fotoPendientePreview = null;
        zoomLevel = 1;
        flashOn = false;
        torchSupported = false;
        isMobileDevice = esDispositivoMovil();
        currentFacingMode = 'environment';

        const $loading = $('#camera-loading-overlay');
        $loading.removeClass('hidden').show();
        $('#camera-message').hide();
        $('#foto-capturada-preview').hide();
        $('#camera-controls-captura').show();
        $('#fotoPreviewControls').hide();
        $('#flash-toggle').removeClass('active').prop('disabled', false);
        $('#cameraContainer').removeClass('no-camera');

        $('body').addClass('camera-active');
        $('#cameraModal').addClass('show');

        setTimeout(async () => {
            await initializeCamera();
            addTouchZoomEvents();
        }, 50);
    }

    function cerrarCamaraModal() {
        stopCamera();
        resetCameraControls();
        resetFotoPreviewState();
        $('body').removeClass('camera-active');
        $('#cameraModal').removeClass('show');
        removeTouchZoomEvents();
        $('#camera-loading-overlay').addClass('hidden');
    }

    async function initializeCamera() {
        const $loading = $('#camera-loading-overlay');
        const $msg = $('#camera-message');
        $msg.hide();
        $loading.removeClass('hidden').show();

        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                showCameraError('Tu navegador no soporta el acceso a la cámara.');
                $loading.addClass('hidden');
                return;
            }
            const constraints = {
                video: {
                    facingMode: { ideal: currentFacingMode },
                    width: { ideal: 4096 },
                    height: { ideal: 2160 },
                    frameRate: { ideal: 30, max: 30 }
                },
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
                $('#flash-toggle').prop('disabled', !torchSupported);
                if (!torchSupported) $('#flash-toggle').attr('title', 'Tu cámara no soporta linterna');
                else $('#flash-toggle').attr('title', 'Encender/Apagar linterna');
            } catch (e) { torchSupported = false; }

            applyZoom();
            $('#cameraContainer').removeClass('no-camera');
            $loading.addClass('hidden');
        } catch (error) {
            console.error('Error al acceder a la cámara:', error);
            showCameraError('No se pudo acceder a la cámara. Verifica los permisos.');
            $loading.addClass('hidden');
        }
    }

    function showCameraError(message) {
        $('#camera-message').text(message).show();
        $('#cameraContainer').addClass('no-camera');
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
        $('#flash-toggle').removeClass('active');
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
        $('#zoom-level-display').text(zoomLevel.toFixed(1) + 'x');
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

        let dataUrl = null;
        if (typeof window.ImageCapture === 'function' && cameraStream) {
            try {
                const track = cameraStream.getVideoTracks()[0];
                if (track) {
                    const imageCapture = new ImageCapture(track);
                    const blob = await imageCapture.takePhoto();
                    dataUrl = await new Promise((res, rej) => {
                        const fr = new FileReader();
                        fr.onload = () => res(fr.result);
                        fr.onerror = rej;
                        fr.readAsDataURL(blob);
                    });
                    if (zoomLevel > 1 && dataUrl) {
                        dataUrl = await recortarImagenConZoom(dataUrl, zoomLevel);
                    }
                }
            } catch (e) { dataUrl = null; }
        }

        if (!dataUrl) {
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
            dataUrl = canvas.toDataURL('image/jpeg', 1.0);
            canvas.width = 0; canvas.height = 0;
        }

        stopCamera();

        if (dataUrl && !dataUrl.startsWith('data:image/jpeg')) {
            dataUrl = await normalizarAJPEG(dataUrl);
        }

        fotoPendientePreview = { base64: dataUrl };
        const imgPreview = document.getElementById('foto-capturada-preview');
        imgPreview.src = dataUrl;
        imgPreview.style.display = 'block';
        $('#camera-controls-captura').hide();
        $('#fotoPreviewControls').css('display', 'flex');

        visualCaptureEffect();
    }

    function recortarImagenConZoom(dataUrl, factor) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const w = img.width, h = img.height;
                const cropW = w / factor;
                const cropH = h / factor;
                const cropX = (w - cropW) / 2;
                const cropY = (h - cropH) / 2;
                const canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, w, h);
                const out = canvas.toDataURL('image/jpeg', 1.0);
                canvas.width = 0; canvas.height = 0;
                img.src = '';
                resolve(out);
            };
            img.onerror = () => resolve(dataUrl);
            img.src = dataUrl;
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

    function visualCaptureEffect() {
        const cameraView = document.querySelector('.camera-view');
        if (!cameraView) return;
        cameraView.style.backgroundColor = 'white';
        setTimeout(() => { cameraView.style.backgroundColor = 'transparent'; }, 100);
    }

    function resetFotoPreviewState() {
        fotoPendientePreview = null;
        const imgPreview = document.getElementById('foto-capturada-preview');
        if (imgPreview) { imgPreview.src = ''; imgPreview.style.display = 'none'; }
        $('#fotoPreviewControls').hide();
        $('#camera-controls-captura').show();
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

    async function aceptarFotoCapturada() {
        if (!fotoPendientePreview || !fotoPendientePreview.base64) return;
        const base64Captura = fotoPendientePreview.base64;
        fotoPendientePreview = null;
        const imgPreview = document.getElementById('foto-capturada-preview');
        imgPreview.src = '';
        imgPreview.style.display = 'none';

        cerrarCamaraModal();

        try {
            const base64Data = await compressImage(base64Captura, 0.88, 2000);
            const tab = tabs.find(t => t.id === activeTabId);
            if (tab) {
                tab.data.fotos.push(base64Data);
                agregarPreview(activeTabId, base64Data, tab.data.fotos.length - 1);
                validarYGuardar(activeTabId);
                triggerAutoSave(activeTabId);
            }
        } catch (err) {
            console.error('Error aceptando foto:', err);
            Swal.fire('Error', 'No se pudo guardar la foto capturada.', 'error');
        }
    }

    async function reintentarFotoCapturada() {
        fotoPendientePreview = null;
        const imgPreview = document.getElementById('foto-capturada-preview');
        imgPreview.src = '';
        imgPreview.style.display = 'none';
        $('#fotoPreviewControls').hide();
        $('#camera-loading-overlay').removeClass('hidden').show();
        await initializeCamera();
        $('#camera-controls-captura').show();
    }

    async function toggleFlash() {
        if (!torchSupported || !cameraStream) {
            Swal.fire({
                icon: 'info', title: 'Linterna no disponible',
                text: 'Tu dispositivo o navegador no permite encender la linterna desde la web.',
                toast: true, position: 'top-end', showConfirmButton: false, timer: 2500
            });
            return;
        }
        flashOn = !flashOn;
        const flashBtn = $('#flash-toggle');
        try {
            const track = cameraStream.getVideoTracks()[0];
            await track.applyConstraints({ advanced: [{ torch: flashOn }] });
            if (flashOn) flashBtn.addClass('active');
            else flashBtn.removeClass('active');
        } catch (e) {
            flashOn = false;
            flashBtn.removeClass('active');
            Swal.fire({
                icon: 'error', title: 'No se pudo activar la linterna',
                text: 'El dispositivo rechazó la solicitud.',
                toast: true, position: 'top-end', showConfirmButton: false, timer: 2500
            });
        }
    }

    function zoomIn() {
        if (zoomLevel < ZOOM_MAX) {
            zoomLevel = Math.min(ZOOM_MAX, zoomLevel + 0.5);
            applyZoom();
        }
    }
    function zoomOut() {
        if (zoomLevel > ZOOM_MIN) {
            zoomLevel = Math.max(ZOOM_MIN, zoomLevel - 0.5);
            applyZoom();
        }
    }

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
            if ($('#fotoPreviewControls').css('display') === 'flex') return;
            const now = Date.now();
            if (now - lastTapTs < 300) {
                zoomLevel = (zoomLevel > 1) ? 1 : 2;
                applyZoom();
                lastTapTs = 0;
            } else { lastTapTs = now; }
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
    function getPinchDistance(t1, t2) {
        const dx = t1.clientX - t2.clientX;
        const dy = t1.clientY - t2.clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    // =========================================================================
    // TABS
    // =========================================================================
    function crearNuevoTab(datos = null) {
        let nuevoNumero = 1;
        const numerosExistentes = tabs.map(t => {
            const match = t.id.match(/tab-(\d+)/);
            return match ? parseInt(match[1]) : 0;
        });
        numerosExistentes.sort((a, b) => a - b);
        for (let i = 1; i <= numerosExistentes.length + 1; i++) {
            if (!numerosExistentes.includes(i)) { nuevoNumero = i; break; }
        }
        const maxNumero = Math.max(...numerosExistentes, 0);
        tabCounter = Math.max(tabCounter, maxNumero + 1);
        const tabId = `tab-${nuevoNumero}`;
        const nombre = `Hoja ${nuevoNumero}`;
        const tabData = {
            id: tabId, nombre: nombre,
            data: datos || {
                fecha: '', edificio: '', nivel: '', ubicacion: '',
                numeroOficina: '', sinNumeroOficina: false, sinNumeroSala: false,
                otroTexto: '', checkFolio: false, folio: '',
                checkTicket: false, ticket: '', descripcion: '',
                fechaHoraRestriccion: '', fechaHoraReprogramacion: '',
                checkSinFirma: false, usuario: '', motivoSinFirma: '',
                firmaData: null, fotos: [], horasRestriccion: '0 hrs 0 min'
            }
        };
        tabs.push(tabData);
        crearFormularioTab(tabData);
        crearBotonTab(tabData);
        activarTab(tabId);
        if (!datos) cargarFechaDefault(tabId);
        else setTimeout(() => { if (!tabData.data.fecha) cargarFechaDefault(tabId); }, 100);
        guardarTabsEnDB();
        actualizarBadge();
        return tabData;
    }

    function crearBotonTab(tabData) {
        const header = document.getElementById('tabsHeader');
        const btn = document.createElement('button');
        btn.className = 'tab-btn';
        btn.id = `tab-btn-${tabData.id}`;
        btn.dataset.tabId = tabData.id;
        btn.innerHTML = `
            <span class="tab-name">${tabData.nombre}</span>
            <span class="tab-close" onclick="event.stopPropagation(); cerrarTab('${tabData.id}')">×</span>
        `;
        btn.onclick = () => activarTab(tabData.id);
        const btnNuevo = header.querySelector('.btn-nuevo-tab');
        header.insertBefore(btn, btnNuevo);
    }

    function crearFormularioTab(tabData) {
        const container = document.getElementById('formulariosContainer');
        const form = document.createElement('div');
        form.className = 'form-container';
        form.id = `form-${tabData.id}`;
        form.dataset.tabId = tabData.id;
        form.innerHTML = `
            <h1>Datos de la Restricción</h1>
            <div class="question-container" id="${tabData.id}-container-fecha">
                <div class="field-with-tip">
                    <label for="${tabData.id}-fecha">FECHA:</label>
                    <span class="tip-icon" onclick="mostrarTooltip('fecha')" title="Ayuda"><i class="fas fa-info"></i></span>
                </div>
                <input type="date" id="${tabData.id}-fecha" oninput="validarYGuardar('${tabData.id}')">
            </div>
            <div class="question-container" id="${tabData.id}-container-dependencia">
                <div class="field-with-tip">
                    <label>EDIFICIO / ÁREA:</label>
                    <span class="tip-icon" onclick="mostrarTooltip('edificio')" title="Ayuda"><i class="fas fa-info"></i></span>
                </div>
                <select id="${tabData.id}-edificio" onchange="cambiarEdificio('${tabData.id}'); validarYGuardar('${tabData.id}');">
                    <option value="">Seleccione un edificio/área</option>
                    <option value="CBA">CBA</option>
                    <option value="CBB">CBB</option>
                    <option value="CBC">CBC</option>
                    <option value="Torre #1">Torre #1</option>
                    <option value="Torre #2">Torre #2</option>
                    <option value="Otro">Otro</option>
                </select>
                <div class="sub-field" id="${tabData.id}-sub-nivel">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-nivel">NIVEL:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('nivel')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <select id="${tabData.id}-nivel" onchange="mostrarUbicacion('${tabData.id}'); validarYGuardar('${tabData.id}');">
                        <option value="">Seleccione un nivel</option>
                    </select>
                </div>
                <div class="sub-field" id="${tabData.id}-sub-ubicacion">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-ubicacion">UBICACIÓN:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('ubicacion')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <select id="${tabData.id}-ubicacion" onchange="mostrarNumero('${tabData.id}'); validarYGuardar('${tabData.id}');">
                        <option value="">Seleccione una ubicación</option>
                        <option value="Baños Públicos">Baños Públicos</option>
                        <option value="Comedor">Comedor</option>
                        <option value="Espacio Abierto">Espacio Abierto</option>
                        <option value="Oficina Privada">Oficina Privada</option>
                        <option value="Sala de Juntas">Sala de Juntas</option>
                    </select>
                </div>
                <div class="sub-field" id="${tabData.id}-sub-numero">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-numero">NÚMERO:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('numero')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <input type="number" id="${tabData.id}-numero" placeholder="Ingrese el número" min="0" step="1" oninput="validarYGuardar('${tabData.id}')">
                    <label class="checkbox-label">
                        <input type="checkbox" id="${tabData.id}-sinNumero" onchange="toggleSinNumero('${tabData.id}'); validarYGuardar('${tabData.id}')">
                        <span>Sin número</span>
                    </label>
                </div>
                <div class="sub-field" id="${tabData.id}-sub-otro">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-otroTexto">ESPECIFIQUE OTRO:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('otroTexto')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <input type="text" id="${tabData.id}-otroTexto" placeholder="Escribe la ubicación personalizada" oninput="validarYGuardar('${tabData.id}')">
                </div>
            </div>
            <div class="question-container neutral" id="${tabData.id}-container-folio">
                <div class="field-with-tip">
                    <label class="checkbox-wrapper" for="${tabData.id}-checkFolio">
                        <input type="checkbox" id="${tabData.id}-checkFolio" onchange="toggleFolio('${tabData.id}')">
                        <span>Incluir FOLIO</span>
                    </label>
                    <span class="tip-icon" onclick="mostrarTooltip('folio')" title="Ayuda"><i class="fas fa-info"></i></span>
                </div>
                <input type="text" id="${tabData.id}-folio" disabled style="display: none;" placeholder="Escribe el número de folio" maxlength="20" oninput="validarYGuardar('${tabData.id}')">
            </div>
            <h1 style="margin-top: 40px;">Detalle de Restricción</h1>
            <div class="table-section">
                <div class="question-container neutral" id="${tabData.id}-container-ticket">
                    <div class="field-with-tip">
                        <label class="checkbox-wrapper" for="${tabData.id}-checkTicket">
                            <input type="checkbox" id="${tabData.id}-checkTicket" onchange="toggleTicket('${tabData.id}')">
                            <span>Incluir TICKET</span>
                        </label>
                        <span class="tip-icon" onclick="mostrarTooltip('ticket')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <input type="text" id="${tabData.id}-ticket" disabled style="display: none;" placeholder="Escribe el número de ticket" oninput="validarYGuardar('${tabData.id}')">
                </div>
                <div class="question-container" id="${tabData.id}-container-descripcion">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-descripcion">DESCRIPCIÓN:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('descripcion')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <input type="text" id="${tabData.id}-descripcion" placeholder="Motivo por el cual NO se puede realizar la limpieza" oninput="validarYGuardar('${tabData.id}')">
                </div>
                <div class="question-container" id="${tabData.id}-container-fechaRestriccion">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-fechaHoraRestriccion">FECHA Y HORA DE RESTRICCIÓN:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('fechaHoraRestriccion')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <input type="datetime-local" id="${tabData.id}-fechaHoraRestriccion" oninput="validarYGuardar('${tabData.id}')">
                </div>
                <div class="question-container" id="${tabData.id}-container-fechaRepro">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-fechaHoraReprogramacion">FECHA Y HORA DE REPROGRAMACIÓN:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('fechaHoraReprogramacion')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <input type="datetime-local" id="${tabData.id}-fechaHoraReprogramacion" oninput="validarYGuardar('${tabData.id}')">
                </div>
                <div class="question-container neutral">
                    <label for="${tabData.id}-horasRestriccion">HORAS DE RESTRICCIÓN (Automático):</label>
                    <input type="text" id="${tabData.id}-horasRestriccion" readonly value="0 hrs 0 min">
                </div>
            </div>
            <div class="signature-section" id="${tabData.id}-seccion-firma">
                <div class="switch-container">
                    <label class="switch">
                        <input type="checkbox" id="${tabData.id}-checkSinFirma" onchange="toggleSinFirma('${tabData.id}'); validarYGuardar('${tabData.id}')">
                        <span class="slider round"></span>
                    </label>
                    <span class="switch-label">Opción Sin Firma</span>
                </div>
                <div id="${tabData.id}-container-usuario" class="question-container">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-usuario">NOMBRE DE USUARIO / RESPONSABLE:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('usuario')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <input type="text" id="${tabData.id}-usuario" placeholder="Nombre completo del responsable" oninput="validarYGuardar('${tabData.id}')">
                </div>
                <div id="${tabData.id}-container-motivo" class="question-container" style="display: none;">
                    <div class="field-with-tip">
                        <label for="${tabData.id}-motivoSinFirma" style="color: var(--dark-color);">MOTIVO POR EL QUE NO FIRMA:</label>
                        <span class="tip-icon" onclick="mostrarTooltip('motivoSinFirma')" title="Ayuda"><i class="fas fa-info"></i></span>
                    </div>
                    <input type="text" id="${tabData.id}-motivoSinFirma" placeholder="Especifique la razón (Ej: Oficina cerrada)" oninput="validarYGuardar('${tabData.id}')">
                </div>
                <div id="${tabData.id}-contenedor-firma-wrapper" style="margin-top: 12px;">
                    <canvas id="${tabData.id}-firmaCanvas" class="firmaCanvas" width="600" height="200"></canvas>
                </div>
            </div>
            <div class="question-container" style="margin-top: 20px; border-left-color: #bdc3c7;" id="${tabData.id}-seccion-fotos">
                <div class="pb-evidencia-bloque" id="bloque-fotos-${tabData.id}">
                    <div class="pb-evidencia-header">
                        <div class="pb-evidencia-header-info">
                            <span class="pb-evidencia-titulo"><i class="fas fa-camera"></i> Evidencia Fotográfica</span>
                            <span class="tip-icon" onclick="mostrarTooltip('fotos')" title="Ayuda"><i class="fas fa-info"></i></span>
                            <span class="pb-evidencia-contador">0</span>
                        </div>
                        <div class="pb-evidencia-header-actions">
                            <button type="button" class="pb-evidencia-btn-add" onclick="openCamera('${tabData.id}-previewContainer')">
                                <i class="fas fa-plus"></i>
                                <span>Agregar</span>
                            </button>
                        </div>
                    </div>
                    <div class="pb-evidencia-dropzone" onclick="openCamera('${tabData.id}-previewContainer')">
                        <i class="fas fa-camera"></i>
                        <div class="pb-dz-titulo">Toca para tomar o adjuntar foto</div>
                        <div class="pb-dz-subtitulo">Puedes agregar varias fotos de evidencia</div>
                    </div>
                    <div class="pb-evidencia-grid image-preview" id="${tabData.id}-previewContainer"></div>
                </div>
            </div>
            <div class="button-container">
                <button type="button" class="btn-generar-tab" onclick="confirmarYGenerar('${tabData.id}')">Generar Registro</button>
            </div>
        `;
        container.appendChild(form);
        setTimeout(() => inicializarCanvasFirma(tabData.id), 50);
        if (tabData.data) setTimeout(() => cargarDatosEnTab(tabData.id, tabData.data), 100);
        configurarAutoguardadoTab(tabData.id);
    }

    function getCanvas(tabId) { return document.getElementById(`${tabId}-firmaCanvas`); }
    function getSignaturePadTab(tabId) {
        const canvas = getCanvas(tabId);
        if (!canvas || !window.PibrisaSignature) return null;
        return window.PibrisaSignature.get(canvas);
    }

    function inicializarCanvasFirma(tabId) {
        const canvas = getCanvas(tabId);
        if (!canvas || !window.PibrisaSignature) return null;
        const existing = window.PibrisaSignature.get(canvas);
        if (existing) {
            existing.resize(true);
            return existing;
        }
        const pad = window.PibrisaSignature.create(canvas, {
            title: 'Firma del Usuario',
            required: true,
            undoButtonId: `undo-${tabId}`,
            redoButtonId: `redo-${tabId}`,
            onChange: () => {
                validarYGuardar(tabId);
                triggerAutoSave(tabId);
            }
        });
        if (pad && pad.card) {
            const titleEl = pad.card.querySelector('.pb-firma-title');
            if (titleEl && !titleEl.querySelector('.tip-icon')) {
                const tip = document.createElement('span');
                tip.className = 'tip-icon';
                tip.title = 'Ayuda';
                tip.innerHTML = '<i class="fas fa-info"></i>';
                tip.style.marginLeft = '4px';
                tip.addEventListener('click', (e) => { e.stopPropagation(); mostrarTooltip('firma'); });
                titleEl.appendChild(tip);
            }
        }
        return pad;
    }

    function toggleEraser(tabId) {
        const pad = getSignaturePadTab(tabId);
        if (pad) pad.toggleEraser();
    }
    function undo(tabId) {
        const pad = getSignaturePadTab(tabId);
        if (pad) pad.undo();
    }
    function redo(tabId) {
        const pad = getSignaturePadTab(tabId);
        if (pad) pad.redo();
    }
    function clearSignature(tabId, save = false) {
        const pad = getSignaturePadTab(tabId) || inicializarCanvasFirma(tabId);
        if (pad) pad.clear(!save);
        if (save) { validarYGuardar(tabId); triggerAutoSave(tabId); }
    }
    function updateButtonStates(tabId) {
        const pad = getSignaturePadTab(tabId);
        if (pad) pad.syncStatus(true);
    }
    function isCanvasBlank(tabId) {
        const canvas = getCanvas(tabId);
        if (!canvas) return true;
        return window.PibrisaSignature ? window.PibrisaSignature.isBlank(canvas) : true;
    }

    // =========================================================================
    // DEPENDENCIA
    // =========================================================================
    function cambiarEdificio(tabId) {
        const edificio = document.getElementById(`${tabId}-edificio`)?.value;
        const subNivel = document.getElementById(`${tabId}-sub-nivel`);
        const subUbicacion = document.getElementById(`${tabId}-sub-ubicacion`);
        const subNumero = document.getElementById(`${tabId}-sub-numero`);
        const subOtro = document.getElementById(`${tabId}-sub-otro`);
        const nivelSelect = document.getElementById(`${tabId}-nivel`);
        const ubicacionSelect = document.getElementById(`${tabId}-ubicacion`);
        const otroInput = document.getElementById(`${tabId}-otroTexto`);
        const numeroInput = document.getElementById(`${tabId}-numero`);
        const sinNumeroCheck = document.getElementById(`${tabId}-sinNumero`);

        if (subNivel) subNivel.classList.remove('visible');
        if (subUbicacion) subUbicacion.classList.remove('visible');
        if (subNumero) subNumero.classList.remove('visible');
        if (subOtro) subOtro.classList.remove('visible');
        if (nivelSelect) nivelSelect.innerHTML = '<option value="">Seleccione un nivel</option>';
        if (ubicacionSelect) ubicacionSelect.value = '';
        if (otroInput) otroInput.value = '';
        if (numeroInput) numeroInput.value = '';
        if (sinNumeroCheck) sinNumeroCheck.checked = false;

        if (edificio === 'Otro') { if (subOtro) subOtro.classList.add('visible'); validarYGuardar(tabId); return; }
        if (edificio) {
            let maxNivel = 0;
            switch(edificio) {
                case 'CBA': maxNivel = 5; break;
                case 'CBB': maxNivel = 7; break;
                case 'CBC': maxNivel = 7; break;
                case 'Torre #1': maxNivel = 23; break;
                case 'Torre #2': maxNivel = 24; break;
                default: maxNivel = 0;
            }
            if (nivelSelect) {
                for (let i = 0; i <= maxNivel; i++) {
                    const option = document.createElement('option');
                    option.value = i;
                    option.textContent = `Nivel ${i}`;
                    nivelSelect.appendChild(option);
                }
                if (subNivel) subNivel.classList.add('visible');
            }
        }
        validarYGuardar(tabId);
    }

    function mostrarUbicacion(tabId) {
        const nivel = document.getElementById(`${tabId}-nivel`)?.value;
        const subUbicacion = document.getElementById(`${tabId}-sub-ubicacion`);
        const ubicacionSelect = document.getElementById(`${tabId}-ubicacion`);
        const subNumero = document.getElementById(`${tabId}-sub-numero`);
        const numeroInput = document.getElementById(`${tabId}-numero`);
        const sinNumeroCheck = document.getElementById(`${tabId}-sinNumero`);
        if (nivel) {
            if (subUbicacion) subUbicacion.classList.add('visible');
            if (ubicacionSelect) ubicacionSelect.value = '';
            if (subNumero) subNumero.classList.remove('visible');
            if (numeroInput) numeroInput.value = '';
            if (sinNumeroCheck) sinNumeroCheck.checked = false;
            if (numeroInput) numeroInput.disabled = false;
        } else {
            if (subUbicacion) subUbicacion.classList.remove('visible');
            if (subNumero) subNumero.classList.remove('visible');
            if (ubicacionSelect) ubicacionSelect.value = '';
            if (numeroInput) numeroInput.value = '';
            if (sinNumeroCheck) sinNumeroCheck.checked = false;
            if (numeroInput) numeroInput.disabled = false;
        }
        validarYGuardar(tabId);
    }

    function mostrarNumero(tabId) {
        const ubicacion = document.getElementById(`${tabId}-ubicacion`)?.value;
        const subNumero = document.getElementById(`${tabId}-sub-numero`);
        const numeroInput = document.getElementById(`${tabId}-numero`);
        const sinNumeroCheck = document.getElementById(`${tabId}-sinNumero`);
        if (ubicacion === 'Oficina Privada' || ubicacion === 'Sala de Juntas') {
            if (subNumero) subNumero.classList.add('visible');
            if (numeroInput) { numeroInput.value = ''; numeroInput.disabled = false; }
            if (sinNumeroCheck) sinNumeroCheck.checked = false;
        } else {
            if (subNumero) subNumero.classList.remove('visible');
            if (numeroInput) { numeroInput.value = ''; numeroInput.disabled = false; }
            if (sinNumeroCheck) sinNumeroCheck.checked = false;
        }
        validarYGuardar(tabId);
    }

    function toggleSinNumero(tabId) {
        const sinNumeroCheck = document.getElementById(`${tabId}-sinNumero`);
        const numeroInput = document.getElementById(`${tabId}-numero`);
        if (sinNumeroCheck && numeroInput) {
            if (sinNumeroCheck.checked) { numeroInput.disabled = true; numeroInput.value = ''; }
            else { numeroInput.disabled = false; }
        }
        validarYGuardar(tabId);
    }

    // =========================================================================
    // VALIDACIÓN
    // =========================================================================
    function validarCampo(tabId, inputId, containerId) {
        const input = document.getElementById(`${tabId}-${inputId}`);
        const container = document.getElementById(`${tabId}-${containerId}`);
        if (!input || !container) return true;
        if (input.disabled) { container.classList.remove('invalid', 'valid'); container.classList.add('neutral'); return true; }
        if (input.value && input.value.trim() !== '') { container.classList.add('valid'); container.classList.remove('invalid', 'neutral'); return true; }
        else { container.classList.add('invalid'); container.classList.remove('valid', 'neutral'); return false; }
    }

    function validarDependencia(tabId) {
        const edificio = document.getElementById(`${tabId}-edificio`)?.value;
        const container = document.getElementById(`${tabId}-container-dependencia`);
        if (!container) return false;
        if (edificio === 'Otro') {
            const otroTexto = document.getElementById(`${tabId}-otroTexto`)?.value?.trim() || '';
            if (otroTexto) { container.classList.add('valid'); container.classList.remove('invalid', 'neutral'); return true; }
            else { container.classList.add('invalid'); container.classList.remove('valid', 'neutral'); return false; }
        }
        if (!edificio) { container.classList.add('invalid'); container.classList.remove('valid', 'neutral'); return false; }
        const nivel = document.getElementById(`${tabId}-nivel`)?.value;
        if (!nivel) { container.classList.add('invalid'); container.classList.remove('valid', 'neutral'); return false; }
        const ubicacion = document.getElementById(`${tabId}-ubicacion`)?.value;
        if (!ubicacion) { container.classList.add('invalid'); container.classList.remove('valid', 'neutral'); return false; }
        if (ubicacion === 'Oficina Privada' || ubicacion === 'Sala de Juntas') {
            const numero = document.getElementById(`${tabId}-numero`)?.value?.trim() || '';
            const sinNumero = document.getElementById(`${tabId}-sinNumero`)?.checked || false;
            if (!numero && !sinNumero) { container.classList.add('invalid'); container.classList.remove('valid', 'neutral'); return false; }
        }
        container.classList.add('valid'); container.classList.remove('invalid', 'neutral');
        return true;
    }

    function validarTodosLosCampos(tabId) {
        if (cargandoDatos) return;
        validarCampo(tabId, 'fecha', 'container-fecha');
        validarDependencia(tabId);
        validarCampo(tabId, 'folio', 'container-folio');
        validarCampo(tabId, 'ticket', 'container-ticket');
        validarCampo(tabId, 'descripcion', 'container-descripcion');
        validarCampo(tabId, 'fechaHoraRestriccion', 'container-fechaRestriccion');
        validarCampo(tabId, 'fechaHoraReprogramacion', 'container-fechaRepro');

        const sf = document.getElementById(`${tabId}-checkSinFirma`)?.checked || false;
        const ss = document.getElementById(`${tabId}-seccion-firma`);
        const sfo = document.getElementById(`${tabId}-seccion-fotos`);

        if (sf) {
            const cu = document.getElementById(`${tabId}-container-usuario`);
            if (cu) cu.classList.remove('valid', 'invalid');
            validarCampo(tabId, 'motivoSinFirma', 'container-motivo');
            if (ss) { ss.classList.remove('invalid'); ss.classList.add('neutral'); }
        } else {
            validarCampo(tabId, 'usuario', 'container-usuario');
            const cm = document.getElementById(`${tabId}-container-motivo`);
            if (cm) cm.classList.remove('valid', 'invalid');
            if (!isCanvasBlank(tabId)) { if (ss) { ss.classList.add('valid'); ss.classList.remove('invalid', 'neutral'); } }
            else { if (ss) { ss.classList.add('invalid'); ss.classList.remove('valid', 'neutral'); } }
        }

        if (sfo) {
            const fotos = obtenerFotosTab(tabId);
            sfo.style.borderLeftColor = fotos.length > 0 ? "var(--success-color)" : "#bdc3c7";
        }
    }

    function validarYGuardar(tabId) {
        validarTodosLosCampos(tabId);
        triggerAutoSave(tabId);
    }

    function toggleFolio(tabId) {
        const chk = document.getElementById(`${tabId}-checkFolio`);
        const input = document.getElementById(`${tabId}-folio`);
        if (!chk || !input) return;
        input.disabled = !chk.checked;
        if (input.disabled) { input.style.display = 'none'; input.value = ''; }
        else { input.style.display = 'block'; }
        validarYGuardar(tabId);
    }

    function toggleTicket(tabId) {
        const chk = document.getElementById(`${tabId}-checkTicket`);
        const input = document.getElementById(`${tabId}-ticket`);
        if (!chk || !input) return;
        input.disabled = !chk.checked;
        if (input.disabled) { input.style.display = 'none'; input.value = ''; }
        else { input.style.display = 'block'; }
        validarYGuardar(tabId);
    }

    function toggleSinFirma(tabId) {
        const sf = document.getElementById(`${tabId}-checkSinFirma`)?.checked || false;
        const cu = document.getElementById(`${tabId}-container-usuario`);
        const cm = document.getElementById(`${tabId}-container-motivo`);
        const cw = document.getElementById(`${tabId}-contenedor-firma-wrapper`);
        const usuario = document.getElementById(`${tabId}-usuario`);
        const motivo = document.getElementById(`${tabId}-motivoSinFirma`);
        const pad = getSignaturePadTab(tabId);
        if (sf) {
            if (cu) cu.style.display = 'none';
            if (cw) cw.style.display = 'none';
            if (cm) cm.style.display = 'flex';
            if (usuario) usuario.value = '';
            if (pad) pad.setDisabled(true);
        } else {
            if (cu) cu.style.display = 'flex';
            if (cw) cw.style.display = 'block';
            if (cm) cm.style.display = 'none';
            if (motivo) motivo.value = '';
            if (pad) {
                pad.setDisabled(false);
                setTimeout(() => pad.resize(true), 30);
            }
        }
        validarYGuardar(tabId);
        triggerAutoSave(tabId);
    }

    // =========================================================================
    // FOTOS
    // =========================================================================
    function obtenerFotosTab(tabId) {
        const tab = tabs.find(t => t.id === tabId);
        return tab ? tab.data.fotos : [];
    }
    function eliminarFotoTab(tabId, index) {
        const tab = tabs.find(t => t.id === tabId);
        if (tab && tab.data.fotos[index]) {
            tab.data.fotos.splice(index, 1);
            actualizarPreviews(tabId);
            validarYGuardar(tabId);
            triggerAutoSave(tabId);
        }
    }
    function actualizarPreviews(tabId) {
        const container = document.getElementById(`${tabId}-previewContainer`);
        if (!container) return;
        container.innerHTML = '';
        const fotos = obtenerFotosTab(tabId);
        fotos.forEach((f, i) => agregarPreview(tabId, f, i));
        if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
            window.PibrisaUI.syncEvidenceBlock(`bloque-fotos-${tabId}`, fotos.length);
        }
    }
    function agregarPreview(tabId, b, i) {
        const container = document.getElementById(`${tabId}-previewContainer`);
        if (!container) return;
        const d = document.createElement('div');
        d.className = 'image-preview-item';
        d.dataset.index = i;
        d.innerHTML = `
            <img src="${b}" style="cursor: zoom-in;" alt="Evidencia ${i + 1}" loading="lazy" decoding="async">
            <div class="delete-icon" onclick="event.stopPropagation(); eliminarFotoTab('${tabId}', ${i})">
                <i class="fas fa-times"></i>
            </div>
        `;
        const imgEl = d.querySelector('img');
        if (imgEl) {
            imgEl.addEventListener('click', function() {
                const fotos = obtenerFotosTab(tabId);
                if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function' && fotos.length > 0) {
                    window.PibrisaUI.openPhotoViewer(fotos, i, 'Evidencia Fotográfica', {
                        icon: 'fas fa-images',
                        normalize: false,
                        useNativeOverlay: true
                    });
                }
            });
        }
        container.appendChild(d);
        if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
            window.PibrisaUI.syncEvidenceBlock(`bloque-fotos-${tabId}`, Math.max(obtenerFotosTab(tabId).length, container.children.length));
        }
    }

    // =========================================================================
    // GESTIÓN DE TABS
    // =========================================================================
    function activarTab(tabId) {
        document.querySelectorAll('.form-container').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
        const form = document.getElementById(`form-${tabId}`);
        if (form) form.classList.add('active');
        const btn = document.getElementById(`tab-btn-${tabId}`);
        if (btn) btn.classList.add('active');
        activeTabId = tabId;
    }

    function cerrarTab(tabId) {
        if (tabs.length <= 1) { Swal.fire('Info', 'Debe haber al menos una hoja abierta.', 'info'); return; }
        Swal.fire({
            title: '¿Cerrar esta hoja?',
            text: 'Los datos no guardados se perderán. ¿Deseas continuar?',
            icon: 'question', showCancelButton: true,
            confirmButtonText: 'Sí, cerrar', cancelButtonText: 'Cancelar'
        }).then(async (result) => {
            if (result.isConfirmed) {
                const index = tabs.findIndex(t => t.id === tabId);
                if (index > -1) tabs.splice(index, 1);
                const btn = document.getElementById(`tab-btn-${tabId}`);
                if (btn) btn.remove();
                const form = document.getElementById(`form-${tabId}`);
                if (form) form.remove();
                if (tabs.length > 0) activarTab(tabs[0].id);
                await guardarTabsEnDB();
                actualizarBadge();
            }
        });
    }

    async function guardarTabsEnDB() {
        try {
            for (const tab of tabs) {
                await db.tabs.put({ id: tab.id, nombre: tab.nombre, data: tab.data, timestamp: Date.now() });
            }
            const idsExistentes = tabs.map(t => t.id);
            const tabsEnDB = await db.tabs.toArray();
            for (const t of tabsEnDB) { if (!idsExistentes.includes(t.id)) await db.tabs.delete(t.id); }
        } catch (error) { console.error('Error guardando tabs:', error); }
    }

    async function cargarTabsDesdeDB() {
        try {
            const tabsGuardados = await db.tabs.toArray();
            if (tabsGuardados.length > 0) {
                tabsGuardados.sort((a, b) => a.timestamp - b.timestamp);
                tabsGuardados.forEach(t => {
                    const tabData = { id: t.id, nombre: t.nombre, data: t.data };
                    tabs.push(tabData);
                    crearFormularioTab(tabData);
                    crearBotonTab(tabData);
                });
                if (tabs.length > 0) activarTab(tabs[0].id);
                let maxNum = 0;
                tabs.forEach(t => {
                    const match = t.id.match(/tab-(\d+)/);
                    if (match) { const num = parseInt(match[1]); if (num > maxNum) maxNum = num; }
                });
                tabCounter = maxNum + 1;
                cargandoDatos = false;
                actualizarBadge();
                return true;
            }
        } catch (error) { console.error('Error cargando tabs:', error); }
        return false;
    }

    // =========================================================================
    // CARGA DE DATOS
    // =========================================================================
    function cargarDatosEnTab(tabId, data) {
        if (!data) return;
        const setValue = (id, val) => { const el = document.getElementById(`${tabId}-${id}`); if (el) el.value = val || ''; };
        const setChecked = (id, val) => { const el = document.getElementById(`${tabId}-${id}`); if (el) el.checked = val || false; };
        setValue('fecha', data.fecha);
        setValue('edificio', data.edificio);
        setValue('nivel', data.nivel);
        setValue('ubicacion', data.ubicacion);
        setValue('numero', data.numeroOficina);
        setChecked('sinNumero', data.sinNumeroOficina || data.sinNumeroSala || false);
        setValue('otroTexto', data.otroTexto);
        setChecked('checkFolio', data.checkFolio);
        setValue('folio', data.folio);
        setChecked('checkTicket', data.checkTicket);
        setValue('ticket', data.ticket);
        setValue('descripcion', data.descripcion);
        setValue('fechaHoraRestriccion', data.fechaHoraRestriccion);
        setValue('fechaHoraReprogramacion', data.fechaHoraReprogramacion);
        setChecked('checkSinFirma', data.checkSinFirma);
        setValue('usuario', data.usuario);
        setValue('motivoSinFirma', data.motivoSinFirma);

        if (data.edificio && data.edificio !== 'Otro') {
            cambiarEdificio(tabId);
            setTimeout(() => {
                const nivelSelect = document.getElementById(`${tabId}-nivel`);
                if (nivelSelect && data.nivel) nivelSelect.value = data.nivel;
                mostrarUbicacion(tabId);
                const ubicacionSelect = document.getElementById(`${tabId}-ubicacion`);
                if (ubicacionSelect && data.ubicacion) ubicacionSelect.value = data.ubicacion;
                mostrarNumero(tabId);
                if (data.ubicacion === 'Oficina Privada' || data.ubicacion === 'Sala de Juntas') {
                    const numInput = document.getElementById(`${tabId}-numero`);
                    if (numInput) {
                        if (data.sinNumeroOficina || data.sinNumeroSala) {
                            numInput.disabled = true; numInput.value = '';
                            const sinCheck = document.getElementById(`${tabId}-sinNumero`);
                            if (sinCheck) sinCheck.checked = true;
                        } else if (data.numeroOficina) { numInput.value = data.numeroOficina; numInput.disabled = false; }
                    }
                }
            }, 100);
        } else if (data.edificio === 'Otro') {
            const edificioSelect = document.getElementById(`${tabId}-edificio`);
            if (edificioSelect) edificioSelect.value = 'Otro';
            const subOtro = document.getElementById(`${tabId}-sub-otro`);
            if (subOtro) subOtro.classList.add('visible');
        }

        if (data.firmaData) {
            const pad = inicializarCanvasFirma(tabId);
            if (pad) {
                pad.loadDataURL(data.firmaData, true);
                setTimeout(() => validarYGuardar(tabId), 150);
            }
        }

        if (data.fotos && data.fotos.length > 0) {
            const container = document.getElementById(`${tabId}-previewContainer`);
            if (container) { container.innerHTML = ''; data.fotos.forEach((f, i) => agregarPreview(tabId, f, i)); }
        }
        if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
            window.PibrisaUI.syncEvidenceBlock(`bloque-fotos-${tabId}`, (data.fotos && data.fotos.length) || 0);
        }

        toggleFolio(tabId);
        toggleTicket(tabId);
        toggleSinFirma(tabId);
        calcularHorasHabiles(tabId);
        setTimeout(() => { validarTodosLosCampos(tabId); cargandoDatos = false; }, 200);
    }

    function cargarFechaDefault(tabId) {
        const d = new Date();
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        const fechaEl = document.getElementById(`${tabId}-fecha`);
        const fechaHoraEl = document.getElementById(`${tabId}-fechaHoraRestriccion`);
        if (fechaEl) fechaEl.value = d.toISOString().split('T')[0];
        if (fechaHoraEl) fechaHoraEl.value = d.toISOString().slice(0, 16);
        const tab = tabs.find(t => t.id === tabId);
        if (tab) {
            tab.data.fecha = fechaEl ? fechaEl.value : '';
            tab.data.fechaHoraRestriccion = fechaHoraEl ? fechaHoraEl.value : '';
        }
        setTimeout(() => calcularHorasHabiles(tabId), 100);
    }

    // =========================================================================
    // HORAS
    // =========================================================================
    function calcularHorasHabiles(tabId) {
        const horasInput = document.getElementById(`${tabId}-horasRestriccion`);
        const inicioInput = document.getElementById(`${tabId}-fechaHoraRestriccion`);
        const finInput = document.getElementById(`${tabId}-fechaHoraReprogramacion`);
        if (!inicioInput || !inicioInput.value || !finInput || !finInput.value) {
            if (horasInput) horasInput.value = "0 hrs 0 min";
            return;
        }
        const inicio = new Date(inicioInput.value);
        const fin = new Date(finInput.value);
        if (fin <= inicio) { if (horasInput) horasInput.value = "0 hrs 0 min"; return; }
        let totalMinutos = 0;
        let current = new Date(inicio);
        while (current < fin) {
            const diaSemana = current.getDay();
            const hora = current.getHours();
            const minuto = current.getMinutes();
            const horaMinuto = hora + (minuto / 60);
            if (diaSemana >= 1 && diaSemana <= 5 && horaMinuto >= 7 && horaMinuto < 23) totalMinutos++;
            current.setMinutes(current.getMinutes() + 1);
        }
        const horas = Math.floor(totalMinutos / 60);
        const minutos = totalMinutos % 60;
        if (horasInput) horasInput.value = `${horas} hrs ${minutos} min`;
    }

    // =========================================================================
    // AUTO-GUARDADO
    // =========================================================================
    function triggerAutoSave(tabId) {
        if (cargandoDatos) return;
        if (autosaveTimeout) clearTimeout(autosaveTimeout);
        autosaveTimeout = setTimeout(() => { guardarTab(tabId); }, 1000);
    }

    async function guardarTab(tabId) {
        if (cargandoDatos) return;
        const tab = tabs.find(t => t.id === tabId);
        if (!tab) return;
        const data = tab.data;
        data.fecha = document.getElementById(`${tabId}-fecha`)?.value || '';
        data.edificio = document.getElementById(`${tabId}-edificio`)?.value || '';
        data.nivel = document.getElementById(`${tabId}-nivel`)?.value || '';
        data.ubicacion = document.getElementById(`${tabId}-ubicacion`)?.value || '';
        data.numeroOficina = document.getElementById(`${tabId}-numero`)?.value || '';
        data.sinNumeroOficina = document.getElementById(`${tabId}-sinNumero`)?.checked || false;
        data.sinNumeroSala = document.getElementById(`${tabId}-sinNumero`)?.checked || false;
        data.otroTexto = document.getElementById(`${tabId}-otroTexto`)?.value || '';
        data.checkFolio = document.getElementById(`${tabId}-checkFolio`)?.checked || false;
        data.folio = document.getElementById(`${tabId}-folio`)?.value || '';
        data.checkTicket = document.getElementById(`${tabId}-checkTicket`)?.checked || false;
        data.ticket = document.getElementById(`${tabId}-ticket`)?.value || '';
        data.descripcion = document.getElementById(`${tabId}-descripcion`)?.value || '';
        data.fechaHoraRestriccion = document.getElementById(`${tabId}-fechaHoraRestriccion`)?.value || '';
        data.fechaHoraReprogramacion = document.getElementById(`${tabId}-fechaHoraReprogramacion`)?.value || '';
        data.checkSinFirma = document.getElementById(`${tabId}-checkSinFirma`)?.checked || false;
        data.usuario = document.getElementById(`${tabId}-usuario`)?.value || '';
        data.motivoSinFirma = document.getElementById(`${tabId}-motivoSinFirma`)?.value || '';
        const canvas = getCanvas(tabId);
        if (canvas) data.firmaData = isCanvasBlank(tabId) ? null : canvas.toDataURL('image/png');
        await guardarTabsEnDB();
    }

    function configurarAutoguardadoTab(tabId) {
        const campos = ['fecha', 'edificio', 'nivel', 'ubicacion', 'numero', 'sinNumero', 'otroTexto', 'folio', 'ticket', 'descripcion', 'fechaHoraRestriccion', 'fechaHoraReprogramacion', 'usuario', 'motivoSinFirma'];
        campos.forEach(id => {
            const elemento = document.getElementById(`${tabId}-${id}`);
            if (elemento) {
                elemento.addEventListener('input', () => triggerAutoSave(tabId));
                elemento.addEventListener('change', () => triggerAutoSave(tabId));
            }
        });
        const checks = ['checkFolio', 'checkTicket', 'checkSinFirma'];
        checks.forEach(id => { const el = document.getElementById(`${tabId}-${id}`); if (el) el.addEventListener('change', () => triggerAutoSave(tabId)); });
        const fechaHoraRestriccion = document.getElementById(`${tabId}-fechaHoraRestriccion`);
        const fechaHoraReprogramacion = document.getElementById(`${tabId}-fechaHoraReprogramacion`);
        if (fechaHoraRestriccion) {
            fechaHoraRestriccion.addEventListener('change', function() { calcularHorasHabiles(tabId); triggerAutoSave(tabId); });
            fechaHoraRestriccion.addEventListener('input', function() { calcularHorasHabiles(tabId); });
        }
        if (fechaHoraReprogramacion) {
            fechaHoraReprogramacion.addEventListener('change', function() { calcularHorasHabiles(tabId); triggerAutoSave(tabId); });
            fechaHoraReprogramacion.addEventListener('input', function() { calcularHorasHabiles(tabId); });
        }
    }

    // =========================================================================
    // PDF
    // =========================================================================
    function formatearFechaLatina(f) {
        if (!f) return "";
        const p = f.split('-');
        if (p.length != 3) return f;
        return `${p[2]}/${p[1]}/${p[0]}`;
    }

    function formatearFechaLargaCompleta(iso) {
        if (!iso) return {linea1: "", linea2: ""};
        const f = new Date(iso);
        const dia = String(f.getDate()).padStart(2, '0');
        const mes = f.toLocaleString('es-ES', { month: 'long' });
        const anio = f.getFullYear();
        let ft = `${dia} de ${mes} de ${anio}`;
        ft = ft.charAt(0).toUpperCase() + ft.slice(1);
        const h = f.getHours().toString().padStart(2, '0'), m = f.getMinutes().toString().padStart(2, '0');
        return {linea1: ft, linea2: `Hora: ${h}:${m}`};
    }

    function comprimirImagen(b64) {
        return new Promise(r => {
            const i = new Image();
            i.src = b64;
            i.onload = () => {
                const c = document.createElement('canvas');
                let w = i.width, h = i.height;
                if (w > 1000) { h = Math.round((h * 1000) / w); w = 1000; }
                c.width = w; c.height = h;
                const x = c.getContext('2d');
                x.drawImage(i, 0, 0, w, h);
                r(c.toDataURL('image/jpeg', 0.5));
            };
            i.onerror = () => r(b64);
        });
    }

    function confirmarYGenerar(tabId) {
        const tab = tabs.find(t => t.id === tabId);
        if (!tab) return;
        const data = tab.data;
        const f = data.fecha;
        const edificio = data.edificio;
        const ubicacion = data.ubicacion;
        const desc = data.descripcion;
        const sf = data.checkSinFirma;
        const repro = data.fechaHoraReprogramacion;
        if (!f) { Swal.fire('Campos Vacíos', 'Selecciona una fecha.', 'warning'); return; }
        if (!edificio) { Swal.fire('Campos Vacíos', 'Selecciona un edificio/área.', 'warning'); return; }
        if (edificio !== 'Otro') {
            if (!data.nivel) { Swal.fire('Campos Vacíos', 'Selecciona un nivel.', 'warning'); return; }
            if (!ubicacion) { Swal.fire('Campos Vacíos', 'Selecciona una ubicación.', 'warning'); return; }
            if ((ubicacion === 'Oficina Privada' || ubicacion === 'Sala de Juntas') && !data.numeroOficina && !data.sinNumeroOficina) {
                Swal.fire('Campos Vacíos', 'Ingresa el número o marca "Sin número".', 'warning'); return;
            }
        } else {
            if (!data.otroTexto) { Swal.fire('Campos Vacíos', 'Especifica la ubicación.', 'warning'); return; }
        }
        if (!desc) { Swal.fire('Campos Vacíos', 'Ingresa una descripción del motivo de la restricción.', 'warning'); return; }
        if (!data.fechaHoraRestriccion) { Swal.fire('Campos Vacíos', 'Selecciona fecha y hora de restricción.', 'warning'); return; }
        if (!repro) { Swal.fire('Campos Vacíos', 'Selecciona fecha y hora de reprogramación.', 'warning'); return; }
        if (sf) {
            if (!data.motivoSinFirma) { Swal.fire('Falta Motivo', '', 'warning'); return; }
            if (data.fotos.length === 0) { Swal.fire('Falta Foto', '', 'error'); return; }
        } else {
            if (!data.usuario) { Swal.fire('Falta Usuario', '', 'warning'); return; }
            if (isCanvasBlank(tabId)) { Swal.fire('Falta Firma', '', 'warning'); return; }
        }
        Swal.fire({
            title: 'Confirmar', text: "¿Generar registro?", icon: 'warning',
            showCancelButton: true, confirmButtonText: 'Sí', cancelButtonText: 'No'
        }).then(r => { if (r.isConfirmed) generarPDFReal(tabId); });
    }

    async function generarPDFReal(tabId) {
        $('#overlay').css('display', 'flex');
        try {
            const tab = tabs.find(t => t.id === tabId);
            if (!tab) throw new Error('Tab no encontrado');
            const data = tab.data;
            const edificio = data.edificio;
            const nivel = data.nivel;
            const ubicacion = data.ubicacion;
            const numeroOficina = data.numeroOficina;
            const sinNumero = data.sinNumeroOficina || data.sinNumeroSala;
            const otroTexto = data.otroTexto;
            const folioFlag = data.checkFolio;
            const folioVal = data.folio;
            const ticketFlag = data.checkTicket;
            const ticketVal = data.ticket;
            const desc = data.descripcion;
            const horasInput = document.getElementById(`${tabId}-horasRestriccion`);
            const hrs = horasInput ? horasInput.value : '0 hrs 0 min';
            const fRes = data.fechaHoraRestriccion;
            const repro = data.fechaHoraReprogramacion;
            const sf = data.checkSinFirma;
            const usr = sf ? data.motivoSinFirma : data.usuario;

            let textoDependencia = '';
            if (edificio === 'Otro') { textoDependencia = otroTexto || 'Otro (sin especificar)'; }
            else {
                textoDependencia = edificio;
                if (nivel) textoDependencia += ` - Nivel ${nivel}`;
                if (ubicacion) textoDependencia += ` - ${ubicacion}`;
                if ((ubicacion === 'Oficina Privada' || ubicacion === 'Sala de Juntas') && numeroOficina && !sinNumero) {
                    textoDependencia += ` - ${numeroOficina}`;
                } else if ((ubicacion === 'Oficina Privada' || ubicacion === 'Sala de Juntas') && sinNumero) {
                    textoDependencia += ` - Sin número`;
                }
            }

            const {jsPDF} = window.jspdf;
            const doc = new jsPDF('l', 'mm', 'letter');
            const imgBackground = await new Promise((resolve) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => resolve(null);
                img.src = formatImageBase64;
                if (!formatImageBase64) resolve(null);
            });
            if (imgBackground) doc.addImage(imgBackground, 'JPEG', 0, 0, 279.4, 215.9);

            if (MOSTRAR_CUADRÍCULA) {
                doc.setDrawColor(200, 200, 200);
                doc.setLineWidth(0.1);
                for (let x = 0; x <= 279.4; x += 10) {
                    doc.line(x, 0, x, 215.9);
                    if (x % 20 === 0) doc.text(`${x}`, x, 5);
                }
                for (let y = 0; y <= 215.9; y += 10) {
                    doc.line(0, y, 279.4, y);
                    if (y % 20 === 0) doc.text(`${y}`, 2, y);
                }
                doc.setDrawColor(0, 0, 0);
            }

            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            doc.setTextColor(0, 0, 0);
            doc.text(formatearFechaLatina(data.fecha), 220, 40);
            doc.text(textoDependencia, 75, 50, {maxWidth: 115});
            if (folioFlag && folioVal) doc.text(folioVal, 220, 50, {maxWidth: 30});
            const cy = 91;
            function drawBlock(txt, x, mw) {
                doc.setFontSize(8);
                const lines = doc.splitTextToSize(txt, mw);
                const lh = 3.5;
                const bh = lines.length * lh;
                const sy = cy - (bh / 2) + (lh / 2) - 0.5;
                doc.text(lines, x, sy);
            }
            if (ticketFlag && ticketVal) {
                doc.setFontSize(8);
                const ticketLines = doc.splitTextToSize(ticketVal, 17);
                doc.text(ticketLines, 28, cy - 5);
            }
            drawBlock(desc, 50, 30);
            drawBlock(usr, 90, 28);
            if (fRes) {
                const info = formatearFechaLargaCompleta(fRes);
                const fullTxt = info.linea1 + "\n" + info.linea2;
                drawBlock(fullTxt, 122, 28);
            }
            if (repro) {
                const info = formatearFechaLargaCompleta(repro);
                const fullTxt = info.linea1 + "\n" + info.linea2;
                drawBlock(fullTxt, 155, 28);
            } else {
                doc.setFontSize(10); doc.setTextColor(100);
                doc.text("No Aplica", 169, cy, {align: 'center', baseline: 'middle'});
                doc.setTextColor(0);
            }
            doc.setFontSize(8);
            doc.text(hrs, 190, cy, {maxWidth: 20, baseline: 'middle'});
            if (!sf) {
                const canvas = getCanvas(tabId);
                if (canvas) {
                    const sig = canvas.toDataURL('image/png');
                    doc.addImage(sig, 'PNG', 219, 81, 30, 20);
                }
            } else {
                doc.setFontSize(10); doc.setTextColor(100);
                doc.text("No Aplica", 234, cy, {align: 'center', baseline: 'middle'});
                doc.setTextColor(0);
            }
            const fotos = data.fotos || [];
            if (fotos.length > 0) {
                let pImgs = 0;
                const sx = 15, sy = 30, gw = 85, gh = 65, gx = 10, gy = 20;
                doc.addPage('letter', 'p');
                doc.setFontSize(14);
                doc.text("Evidencia Fotográfica", 108, 20, {align: 'center'});
                for (let i = 0; i < fotos.length; i++) {
                    if (pImgs === 6) {
                        doc.addPage('letter', 'p');
                        doc.text("Evidencia Fotográfica", 108, 20, {align: 'center'});
                        pImgs = 0;
                    }
                    const row = Math.floor(pImgs / 2), col = pImgs % 2;
                    const cImg = await comprimirImagen(fotos[i]);
                    doc.addImage(cImg, 'JPEG', sx + (col * (gw + gx)), sy + (row * (gh + gy)), gw, gh);
                    pImgs++;
                }
            }
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            const todayName = `${day}-${month}-${year}`;
            let nombreBase = `${todayName} - ${edificio}`;
            if (edificio !== 'Otro') {
                if (nivel) nombreBase += ` - Nivel ${nivel}`;
                if (ubicacion) nombreBase += ` - ${ubicacion}`;
                if ((ubicacion === 'Oficina Privada' || ubicacion === 'Sala de Juntas') && numeroOficina && !sinNumero) {
                    nombreBase += ` - ${numeroOficina}`;
                } else if ((ubicacion === 'Oficina Privada' || ubicacion === 'Sala de Juntas') && sinNumero) {
                    nombreBase += ` - Sin número`;
                }
            } else {
                if (nivel) nombreBase += ` - Nivel ${nivel}`;
                if (otroTexto) nombreBase += ` - ${otroTexto}`;
            }
            const pdfName = `${nombreBase}.pdf`;
            const blob = doc.output('blob');
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = async function() {
                const item = {
                    name: pdfName, data: reader.result,
                    timestamp: new Date().toISOString(), tabId: tabId,
                    usuario: sf ? "SIN FIRMA" : data.usuario,
                    firmaData: sf ? null : data.firmaData,
                    fotos: data.fotos,
                    datosCompletos: JSON.stringify(data)
                };
                await db.registros.add(item);
                actualizarBadge();
                $('#overlay').hide();
                mostrarDialogoExito(item);
            };
        } catch (e) {
            console.error(e);
            $('#overlay').hide();
            Swal.fire('Error', 'Error al generar PDF: ' + e.message, 'error');
        }
    }

    // =========================================================================
    // HISTORIAL
    // =========================================================================
    let historialRegistros = [];
    let detalleActualId = null;

    window.mostrarHistorial = async function() {
        const docs = await db.registros.orderBy('id').reverse().toArray();
        historialRegistros = docs;
        if (docs.length === 0) { Swal.fire('Información', 'No hay registros generados.', 'info'); return; }
        mostrarListaHistorial(docs);
    };

    function mostrarListaHistorial(docs) {
        let h = `<div class="modal-history-container">
            <div class="h-actions-borrar-todos">
                <button class="btn-borrar-todos" onclick="borrarTodosRegistros()">
                    <i class="fas fa-trash-alt"></i> Borrar Todos
                </button>
            </div>`;
        docs.forEach(d => {
            const dt = new Date(d.timestamp).toLocaleString();
            const datos = d.datosCompletos ? JSON.parse(d.datosCompletos) : {};
            const edificio = datos.edificio || '--';
            const nivel = datos.nivel || '--';
            const ubicacion = datos.ubicacion || '--';
            const numeroOficina = datos.numeroOficina || (datos.sinNumeroOficina ? 'Sin número' : '--');
            const descripcion = datos.descripcion || '--';
            const fecha = datos.fecha || '--';
            const fechaFormateada = fecha ? formatearFechaLatina(fecha) : '--';
            const usuario = d.usuario || '--';
            let ubicacionTexto = edificio;
            if (nivel !== '--') ubicacionTexto += ` - Nivel ${nivel}`;
            if (ubicacion !== '--') ubicacionTexto += ` - ${ubicacion}`;
            if (numeroOficina !== '--') ubicacionTexto += ` - ${numeroOficina}`;
            h += `
            <div class="history-item" id="item-${d.id}">
                <div class="h-info">
                    <div class="h-title"><i class="fas fa-building"></i> ${ubicacionTexto}</div>
                    <div class="h-meta">
                        <span><i class="fas fa-calendar-alt"></i> ${fechaFormateada}</span>
                        <span><i class="fas fa-user"></i> ${usuario}</span>
                        <span><i class="fas fa-clock"></i> ${dt}</span>
                    </div>
                    <div style="font-size:0.75rem;color:#6c757d;margin-top:2px;">
                        <i class="fas fa-info-circle"></i> ${descripcion.substring(0, 50)}${descripcion.length > 50 ? '...' : ''}
                    </div>
                </div>
                <div class="h-right-panel">
                    <div class="h-actions" id="actions-${d.id}">
                        <button class="h-btn view" onclick="verDetalleCompleto(${d.id})" title="Ver Detalle"><i class="fas fa-eye"></i></button>
                        <button class="h-btn dl" onclick="descargarDesdeDB(${d.id})" title="Descargar PDF"><i class="fas fa-download"></i></button>
                        <button class="h-btn sh" onclick="editarHistorial(${d.id})" title="Editar"><i class="fas fa-edit"></i></button>
                        ${navigator.share ? `<button class="h-btn sh" onclick="compartirDesdeDB(${d.id})" title="Compartir"><i class="fas fa-share-alt"></i></button>` : ''}
                        <button class="h-btn del" onclick="confirmarBorradoLista(${d.id})" title="Borrar"><i class="fas fa-trash-alt"></i></button>
                    </div>
                    <div class="h-confirm" id="confirm-${d.id}">
                        <span class="h-confirm-text">¿Borrar?</span>
                        <button class="h-btn-small bg-yes" onclick="ejecutarBorrado(${d.id})"><i class="fas fa-check"></i></button>
                        <button class="h-btn-small bg-no" onclick="cancelarBorradoLista(${d.id})"><i class="fas fa-times"></i></button>
                    </div>
                </div>
            </div>`;
        });
        h += `</div>`;
        Swal.fire({
            title: 'Registros Generados', html: h,
            showConfirmButton: false, showCloseButton: true,
            width: '750px', padding: '15px',
            customClass: { popup: 'swal-wide' }
        });
    }

    window.verDetalleCompleto = async function(id) {
        const doc = await db.registros.get(id);
        if (!doc) return;
        detalleActualId = id;
        const datos = doc.datosCompletos ? JSON.parse(doc.datosCompletos) : {};
        let firmaHtml = '';
        if (doc.firmaData) firmaHtml = `<div class="h-detail-firma"><img src="${doc.firmaData}" alt="Firma" loading="lazy" decoding="async"></div>`;
        else if (datos.checkSinFirma) firmaHtml = `<span style="color:#6c757d;">Sin firma (${datos.motivoSinFirma || 'Motivo no especificado'})</span>`;
        else firmaHtml = `<span style="color:#6c757d;">Sin firma</span>`;
        let fotosHtml = '';
        if (doc.fotos && doc.fotos.length > 0) {
            fotosHtml = `<div class="h-detail-fotos">`;
            doc.fotos.forEach(f => { fotosHtml += `<img src="${f}" alt="Foto" loading="lazy" decoding="async">`; });
            fotosHtml += `</div>`;
        } else fotosHtml = `<span style="color:#6c757d;">Sin fotos</span>`;
        const fechaFormateada = datos.fecha ? formatearFechaLatina(datos.fecha) : '--';
        let html = `
            <div class="detail-modal-header">
                <div class="detail-modal-header-left">
                    <button class="detail-modal-back" onclick="volverAListaHistorial()">
                        <i class="fas fa-arrow-left"></i> Volver
                    </button>
                </div>
            </div>
            <div class="h-detail-view">`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Fecha:</span> ${fechaFormateada}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Edificio:</span> ${datos.edificio || '--'}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Nivel:</span> ${datos.nivel || '--'}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Ubicación:</span> ${datos.ubicacion || '--'}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Número:</span> ${datos.numeroOficina || (datos.sinNumeroOficina ? 'Sin número' : '--')}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Descripción:</span> ${datos.descripcion || '--'}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Usuario:</span> ${doc.usuario || '--'}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Firma:</span> ${firmaHtml}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Fotos:</span> ${fotosHtml}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">PDF:</span> ${doc.name || '--'}</div>`;
        html += `<div class="h-detail-row"><span class="h-detail-label">Generado:</span> ${new Date(doc.timestamp).toLocaleString()}</div>`;
        html += `</div>
            <div class="detail-modal-actions">
                <button class="h-btn dl" onclick="descargarDesdeDB(${id})" title="Descargar PDF"><i class="fas fa-download"></i></button>
                <button class="h-btn sh" onclick="editarHistorial(${id})" title="Editar"><i class="fas fa-edit"></i></button>
                ${navigator.share ? `<button class="h-btn sh" onclick="compartirDesdeDB(${id})" title="Compartir"><i class="fas fa-share-alt"></i></button>` : ''}
                <button class="h-btn del" onclick="confirmarBorradoDesdeDetalle(${id})" title="Borrar"><i class="fas fa-trash-alt"></i></button>
            </div>`;
        Swal.fire({
            title: 'Detalle del Registro', html: html,
            showConfirmButton: false, showCloseButton: true,
            width: '550px', padding: '15px',
            customClass: { popup: 'swal-wide' }
        });
    };

    window.volverAListaHistorial = function() {
        if (historialRegistros.length > 0) {
            Swal.close();
            setTimeout(() => mostrarListaHistorial(historialRegistros), 100);
        }
    };

    window.confirmarBorradoDesdeDetalle = function(id) {
        Swal.fire({
            title: '¿Eliminar este registro?', text: "Esta acción es irreversible.",
            icon: 'warning', showCancelButton: true,
            confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar',
            confirmButtonColor: '#e74c3c'
        }).then(async (result) => {
            if (result.isConfirmed) {
                await db.registros.delete(id);
                Swal.close();
                actualizarBadge();
                if (historialRegistros.length > 0) {
                    historialRegistros = await db.registros.orderBy('id').reverse().toArray();
                    if (historialRegistros.length > 0) mostrarListaHistorial(historialRegistros);
                    else Swal.fire('Info', 'No hay registros generados.', 'info');
                }
            }
        });
    };

    window.borrarTodosRegistros = async function() {
        const count = await db.registros.count();
        if (count === 0) { Swal.fire('Info', 'No hay registros para borrar.', 'info'); return; }
        Swal.fire({
            title: '¿Borrar todos los registros?',
            html: `Hay <strong>${count}</strong> registros guardados. Esta acción es irreversible.`,
            icon: 'warning', showCancelButton: true,
            confirmButtonText: 'Sí, borrar todos', cancelButtonText: 'Cancelar',
            confirmButtonColor: '#e74c3c'
        }).then(async (result) => {
            if (result.isConfirmed) {
                Swal.fire({
                    title: '¿Estás 100% seguro?',
                    text: "Todos los registros se eliminarán permanentemente.",
                    icon: 'error', showCancelButton: true,
                    confirmButtonText: 'Sí, eliminar todo', cancelButtonText: 'Cancelar',
                    confirmButtonColor: '#e74c3c'
                }).then(async (deleteResult) => {
                    if (deleteResult.isConfirmed) {
                        await db.registros.clear();
                        actualizarBadge();
                        Swal.fire('Eliminado', 'Todos los registros han sido eliminados.', 'success');
                        Swal.close();
                    }
                });
            }
        });
    };

    window.editarHistorial = async function(id) {
        const doc = await db.registros.get(id);
        if (!doc) return;
        Swal.fire({
            title: '¿Editar este registro?',
            text: 'Se abrirá en una nueva pestaña con todos los datos cargados.',
            icon: 'question', showCancelButton: true,
            confirmButtonText: 'Sí, editar', cancelButtonText: 'Cancelar'
        }).then(async (result) => {
            if (result.isConfirmed) {
                const datos = doc.datosCompletos ? JSON.parse(doc.datosCompletos) : {};
                if (doc.fotos) datos.fotos = doc.fotos;
                if (doc.firmaData) datos.firmaData = doc.firmaData;
                const tabData = crearNuevoTab(datos);
                setTimeout(() => { cargarDatosEnTab(tabData.id, datos); }, 100);
                Swal.close();
            }
        });
    };

    window.confirmarBorradoLista = id => {
        const actions = document.getElementById(`actions-${id}`);
        const confirm = document.getElementById(`confirm-${id}`);
        if (actions) actions.style.display = 'none';
        if (confirm) confirm.style.display = 'flex';
    };
    window.cancelarBorradoLista = id => {
        const actions = document.getElementById(`actions-${id}`);
        const confirm = document.getElementById(`confirm-${id}`);
        if (actions) actions.style.display = 'flex';
        if (confirm) confirm.style.display = 'none';
    };
    window.ejecutarBorrado = async id => {
        await db.registros.delete(id);
        const item = document.getElementById(`item-${id}`);
        if (item) { item.style.backgroundColor = "#ffebee"; setTimeout(() => item.remove(), 200); }
        actualizarBadge();
        const count = await db.registros.count();
        if (count === 0) Swal.close();
        historialRegistros = await db.registros.orderBy('id').reverse().toArray();
    };

    window.descargarAhora = n => {
        const a = document.createElement('a');
        a.href = window.tempPdfData;
        a.download = n;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    window.compartirAhora = async () => {
        if (!navigator.share) return;
        try {
            const r = await fetch(window.tempPdfData);
            const b = await r.blob();
            const f = new File([b], window.tempPdfName, {type: 'application/pdf'});
            await navigator.share({files: [f]});
        } catch {}
    };

    window.descargarDesdeDB = async id => {
        const item = await db.registros.get(id);
        if (item) {
            const a = document.createElement('a');
            a.href = item.data;
            a.download = item.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
    };

    window.compartirDesdeDB = async id => {
        if (!navigator.share) return;
        const item = await db.registros.get(id);
        if (item) {
            try {
                const r = await fetch(item.data);
                const b = await r.blob();
                const f = new File([b], item.name, {type: 'application/pdf'});
                await navigator.share({files: [f]});
            } catch {}
        }
    };

    function mostrarDialogoExito(reg) {
        window.tempPdfData = reg.data;
        window.tempPdfName = reg.name;
        Swal.fire({
            title: '¡Éxito!',
            html: `<div style="text-align:center;margin-top:10px;">
                <button onclick="descargarAhora('${reg.name}')" class="swal2-confirm swal2-styled" style="background:#2ecc71;margin:5px;">
                    <i class="fas fa-download"></i> Descargar
                </button>
                ${navigator.share ? `<button onclick="compartirAhora()" class="swal2-confirm swal2-styled" style="background:#3498db;margin:5px;">
                    <i class="fas fa-share-alt"></i> Compartir
                </button>` : ''}
            </div>`,
            icon: 'success', showConfirmButton: false, showCloseButton: true
        }).then(() => { $('#overlay').hide(); });
    }

    // =========================================================================
    // LIMPIEZA / BADGE
    // =========================================================================
    async function actualizarBadge() {
        const count = await db.registros.count();
        const badge = document.getElementById('badgeHeader');
        if (badge) badge.textContent = count;
    }

    window.confirmClearSession = function() {
        if (!activeTabId) return;
        Swal.fire({
            title: '¿Limpiar esta hoja?',
            text: "Esta acción eliminará todo el progreso en esta pestaña.",
            icon: 'warning', showCancelButton: true,
            confirmButtonText: 'Sí, limpiar hoja', cancelButtonText: 'Cancelar',
            confirmButtonColor: '#e74c3c'
        }).then(async (result) => {
            if (result.isConfirmed) {
                await limpiarHojaActual();
                if (window.PibrisaDraft) window.PibrisaDraft.clear('liberacion'); Swal.fire('Limpiado', 'La hoja ha sido limpiada.', 'success');
            }
        });
    };

    async function limpiarHojaActual() {
        if (!activeTabId) return;
        const tab = tabs.find(t => t.id === activeTabId);
        if (!tab) return;
        const data = tab.data;
        Object.keys(data).forEach(key => {
            if (key === 'fotos') data.fotos = [];
            else if (key === 'firmaData') data.firmaData = null;
            else if (typeof data[key] === 'string') data[key] = '';
            else if (typeof data[key] === 'boolean') data[key] = false;
        });
        const fields = ['fecha', 'edificio', 'nivel', 'ubicacion', 'numero', 'otroTexto', 'folio', 'ticket', 'descripcion', 'fechaHoraRestriccion', 'fechaHoraReprogramacion', 'usuario', 'motivoSinFirma'];
        fields.forEach(id => { const el = document.getElementById(`${activeTabId}-${id}`); if (el) el.value = ''; });
        const checks = ['sinNumero', 'checkFolio', 'checkTicket', 'checkSinFirma'];
        checks.forEach(id => { const el = document.getElementById(`${activeTabId}-${id}`); if (el) el.checked = false; });
        clearSignature(activeTabId, false);
        const container = document.getElementById(`${activeTabId}-previewContainer`);
        if (container) container.innerHTML = '';
        if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
            window.PibrisaUI.syncEvidenceBlock(`bloque-fotos-${activeTabId}`, 0);
        }
        document.getElementById(`${activeTabId}-sub-nivel`)?.classList.remove('visible');
        document.getElementById(`${activeTabId}-sub-ubicacion`)?.classList.remove('visible');
        document.getElementById(`${activeTabId}-sub-numero`)?.classList.remove('visible');
        document.getElementById(`${activeTabId}-sub-otro`)?.classList.remove('visible');
        const selectEl = document.getElementById(`${activeTabId}-edificio`);
        if (selectEl) selectEl.value = '';
        const nivelEl = document.getElementById(`${activeTabId}-nivel`);
        if (nivelEl) nivelEl.innerHTML = '<option value="">Seleccione un nivel</option>';
        const ubicacionEl = document.getElementById(`${activeTabId}-ubicacion`);
        if (ubicacionEl) ubicacionEl.value = '';
        const numInput = document.getElementById(`${activeTabId}-numero`);
        if (numInput) numInput.disabled = false;
        cargarFechaDefault(activeTabId);
        validarTodosLosCampos(activeTabId);
        toggleFolio(activeTabId);
        toggleTicket(activeTabId);
        toggleSinFirma(activeTabId);
        await guardarTabsEnDB();
    }

    // =========================================================================
    // AYUDA
    // =========================================================================
    const HELP_RECORRIDOS = {
        'empezar': {
            titulo: 'Cómo empezar',
            categoria: 'basicos',
            icono: 'fa-play-circle',
            descripcion: 'Conoce la estructura: pestañas, autoguardado y cómo navegar entre hojas.',
            pasos: [
                {
                    titulo: 'Bienvenido a Pisos Brillantes',
                    explicacion: 'Esta es la app de <strong>Hoja de Liberación</strong> de Pisos Brillantes. Sirve para registrar cuándo no se pudo realizar la limpieza en algún área (porque estaba cerrada, ocupada, etc.) y generar un PDF de evidencia firmado.',
                    mockup: `<div class="help-mockup-caja" style="text-align:center;"><div style="font-size:2.2rem;margin-bottom:8px;">🏢</div><div class="help-mockup-titulo" style="justify-content:center;">Pisos Brillantes</div><div style="font-size:0.8rem;color:#5a6c7d;line-height:1.5;">Registra restricciones, toma fotos, obtén firma y genera un PDF.</div></div>`
                },
                {
                    titulo: 'Las pestañas (Hojas)',
                    explicacion: 'Arriba ves la fila de pestañas. Cada pestaña es una <strong>hoja independiente</strong>. Puedes tener varias abiertas a la vez y cambiar entre ellas sin perder lo que escribiste.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-folder-open"></i> Tus hojas</div><div class="help-elem-visual destacado"><span style="font-weight:800;">Hoja 1</span><span style="margin-left:auto;opacity:0.5;">×</span></div><div class="help-elem-visual"><span style="font-weight:700;">Hoja 2</span><span style="margin-left:auto;opacity:0.5;">×</span></div><div style="text-align:center;margin-top:8px;font-size:0.72rem;color:#5a6c7d;"><i class="fas fa-plus"></i> Botón + para crear otra</div></div>`
                },
                {
                    titulo: 'Crear nueva hoja',
                    explicacion: 'Toca el botón <strong>+</strong> a la izquierda de las pestañas para abrir una hoja nueva en blanco. Ideal si necesitas registrar otra restricción distinta.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-plus"></i> Nueva hoja</div><div style="background:#e8f4fd;border:2px dashed #3498db;border-radius:8px;padding:14px;text-align:center;color:#3498db;font-weight:800;font-size:0.85rem;">+ Crear hoja</div></div>`
                },
                {
                    titulo: 'Autoguardado',
                    explicacion: 'Todo lo que escribes se guarda <strong>automáticamente</strong> en tu dispositivo. Aunque cierres la app o se apague el teléfono, al volver a abrirla recuperas tu progreso.',
                    mockup: `<div class="help-mockup-caja"><div class="help-feedback ok"><i class="fas fa-check-circle"></i><div>Guardado automático activo. No necesitas tocar "Guardar".</div></div><div style="font-size:0.78rem;color:#5a6c7d;line-height:1.5;">Se guarda después de 1 segundo de inactividad.</div></div>`
                }
            ]
        },
        'ubicacion': {
            titulo: 'Ubicación',
            categoria: 'llenar',
            icono: 'fa-map-marker-alt',
            descripcion: 'Edificio, nivel, ubicación y número. Cómo especificar "Otro".',
            pasos: [
                {
                    titulo: 'Fecha',
                    explicacion: 'Lo primero es la <strong>fecha</strong>. Viene con el día actual, pero puedes cambiarla tocándola.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-calendar-alt"></i> Fecha</div><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.85rem;font-weight:700;">15/03/2026</div></div>`
                },
                {
                    titulo: 'Edificio / Área',
                    explicacion: 'Selecciona el edificio donde está el área: <strong>CBA, CBB, CBC, Torre #1, Torre #2</strong>, o <strong>Otro</strong> si no está en la lista.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-building"></i> Edificio / Área</div><div class="help-elem-visual destacado">CBA ▾</div><div style="font-size:0.72rem;color:#5a6c7d;margin-top:4px;">Al elegirlo, aparecen Nivel y Ubicación.</div></div>`
                },
                {
                    titulo: 'Nivel',
                    explicacion: 'Selecciona el <strong>nivel</strong> donde está el área a restringir. Los niveles cambian según el edificio (Torre #1 llega hasta el 23, Torre #2 hasta el 24, etc.).',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-layer-group"></i> Nivel</div><div class="help-elem-visual destacado">Nivel 5 ▾</div></div>`
                },
                {
                    titulo: 'Ubicación',
                    explicacion: 'Elige el tipo de espacio: <strong>Baños Públicos, Comedor, Espacio Abierto, Oficina Privada o Sala de Juntas</strong>.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-map-marker-alt"></i> Ubicación</div><div class="help-elem-visual destacado">Oficina Privada ▾</div></div>`
                },
                {
                    titulo: 'Número (si aplica)',
                    explicacion: 'Solo si elegiste <strong>Oficina Privada</strong> o <strong>Sala de Juntas</strong>, aparece el campo "Número". Escribe el número o marca la casilla <strong>"Sin número"</strong>.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-hashtag"></i> Número</div><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.85rem;font-weight:700;margin-bottom:6px;">204</div><label class="help-elem-visual" style="margin:0;"><input type="checkbox" checked style="margin-right:8px;"><span style="font-size:0.78rem;">Sin número</span></label></div>`
                },
                {
                    titulo: 'Si eliges "Otro"',
                    explicacion: 'Si seleccionas <strong>Otro</strong>, en lugar de Nivel y Ubicación aparece un campo de texto libre. Escribe el nombre exacto del área.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-pen"></i> Especifique Otro</div><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.82rem;">Área de Cámaras de Seguridad</div></div>`
                }
            ]
        },
        'folio-ticket': {
            titulo: 'Folio y Ticket',
            categoria: 'llenar',
            icono: 'fa-tags',
            descripcion: 'Cómo incluir un número de folio o ticket de servicio.',
            pasos: [
                {
                    titulo: '¿Para qué sirven?',
                    explicacion: 'Si el servicio tiene un <strong>folio</strong> (número de expediente) o un <strong>ticket</strong> (número de solicitud), puedes incluirlo en la hoja. Aparecerá impreso en el PDF.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-tags"></i> Folio / Ticket</div><div class="help-elem-visual"><input type="checkbox" checked style="margin-right:8px;"><span style="font-weight:700;font-size:0.8rem;">Incluir FOLIO</span></div><div class="help-elem-visual"><input type="checkbox" style="margin-right:8px;"><span style="font-weight:700;font-size:0.8rem;">Incluir TICKET</span></div></div>`
                },
                {
                    titulo: 'Incluir Folio',
                    explicacion: 'Marca la casilla <strong>"Incluir FOLIO"</strong>. Aparecerá un campo para escribir el número.',
                    mockup: `<div class="help-mockup-caja"><label class="help-elem-visual" style="margin-bottom:8px;"><input type="checkbox" checked style="margin-right:8px;"><span style="font-weight:700;">Incluir FOLIO</span></label><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.85rem;font-weight:700;">FOL-2026-0345</div></div>`
                },
                {
                    titulo: 'Incluir Ticket',
                    explicacion: 'Lo mismo con <strong>"Incluir TICKET"</strong>. Si no está marcado, el campo queda oculto y el PDF muestra "No Aplica".',
                    mockup: `<div class="help-mockup-caja"><label class="help-elem-visual" style="margin-bottom:8px;"><input type="checkbox" checked style="margin-right:8px;"><span style="font-weight:700;">Incluir TICKET</span></label><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.85rem;font-weight:700;">TK-884512</div></div>`
                }
            ]
        },
        'descripcion': {
            titulo: 'Descripción y Fechas',
            categoria: 'llenar',
            icono: 'fa-clock',
            descripcion: 'Describe el motivo, indica inicio y reprogramación. Las horas se calculan solas.',
            pasos: [
                {
                    titulo: 'Descripción',
                    explicacion: 'Escribe el <strong>motivo</strong> por el cual no se puede limpiar. Sé específico. Ejemplos: "Oficina cerrada con llave", "Reunión en curso", "No hay nadie presente".',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-pen"></i> Descripción</div><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.82rem;">La oficina se encontraba cerrada con llave al momento de la limpieza.</div></div>`
                },
                {
                    titulo: 'Fecha y Hora de Restricción',
                    explicacion: 'Indica <strong>cuándo inicia</strong> la restricción. Esta fecha se imprime en el PDF.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-clock"></i> Inicio de Restricción</div><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.82rem;font-weight:700;">15/03/2026 08:00</div></div>`
                },
                {
                    titulo: 'Fecha y Hora de Reprogramación',
                    explicacion: 'Indica <strong>cuándo se retomará</strong> el servicio. Debe ser <strong>posterior</strong> al inicio de restricción.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-clock"></i> Reprogramación</div><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.82rem;font-weight:700;">15/03/2026 17:30</div></div>`
                },
                {
                    titulo: 'Cálculo automático de Horas',
                    explicacion: 'La app calcula automáticamente las <strong>horas hábiles</strong> (lunes a viernes de 7am a 11pm). Este valor se imprime en el PDF. No necesitas escribirlo.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-calculator"></i> Horas de Restricción</div><div style="background:#f0f7ff;border:1px solid #b6d4fe;border-radius:6px;padding:10px 12px;font-size:1rem;font-weight:800;color:#2c3e50;text-align:center;">9 hrs 30 min</div><div style="font-size:0.7rem;color:#5a6c7d;margin-top:6px;text-align:center;">Automático · No editable</div></div>`
                }
            ]
        },
        'firma': {
            titulo: 'Firma',
            categoria: 'llenar',
            icono: 'fa-signature',
            descripcion: 'Cómo firmar en el canvas o activar el modo "Sin Firma".',
            pasos: [
                {
                    titulo: 'Responsable',
                    explicacion: 'Escribe el <strong>nombre completo</strong> de la persona responsable que autoriza la restricción. Este nombre se imprime en el PDF.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-user"></i> Responsable</div><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.82rem;font-weight:700;">Juan Pérez</div></div>`
                },
                {
                    titulo: 'Firma en el canvas',
                    explicacion: 'En el recuadro punteado, <strong>dibuja tu firma</strong> con el dedo o el mouse. Puedes usar los botones de la parte inferior.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-signature"></i> Firma</div><div style="border:2px dashed #3498db;border-radius:8px;height:80px;background:#fff;display:flex;align-items:center;justify-content:center;font-family:cursive;font-size:1.4rem;color:#2c3e50;">✍️ Firma aquí</div><div style="display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap;"><span style="background:#f0f4f8;border-radius:6px;padding:5px 10px;font-size:0.72rem;"><i class="fas fa-eraser"></i> Borrador</span><span style="background:#f0f4f8;border-radius:6px;padding:5px 10px;font-size:0.72rem;"><i class="fas fa-undo"></i> Deshacer</span><span style="background:#f0f4f8;border-radius:6px;padding:5px 10px;font-size:0.72rem;"><i class="fas fa-redo"></i> Rehacer</span><span style="background:#f0f4f8;border-radius:6px;padding:5px 10px;font-size:0.72rem;"><i class="fas fa-trash-alt"></i> Limpiar</span></div></div>`
                },
                {
                    titulo: 'Botones de firma',
                    explicacion: '<strong>Borrador:</strong> borra trazos donde pases. <strong>Deshacer/Rehacer:</strong> retrocede o repite trazos. <strong>Limpiar:</strong> borra toda la firma.',
                    mockup: `<div class="help-mockup-caja"><div class="help-feedback info"><i class="fas fa-info-circle"></i><div>Si te equivocas, usa <strong>Deshacer</strong>. No necesitas limpiar todo.</div></div></div>`
                },
                {
                    titulo: 'Modo "Sin Firma"',
                    explicacion: 'Si el responsable no puede firmar (por ejemplo, oficina cerrada), activa el <strong>interruptor "Opción Sin Firma"</strong>. Entonces deberás escribir el <strong>motivo</strong> por el que no hay firma.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-toggle-on" style="color:#e74c3c;"></i> Opción Sin Firma</div><div class="help-elem-visual" style="background:#fdedec;border-color:#e74c3c;"><span style="font-weight:800;font-size:0.8rem;">Activado</span></div><div style="background:#fff;border:2px solid #3498db;border-radius:6px;padding:8px 12px;font-size:0.82rem;margin-top:6px;">Motivo: Oficina cerrada con llave</div></div>`
                },
                {
                    titulo: 'Obligatorio: firma o motivo',
                    explicacion: 'Si NO activas "Sin Firma", es <strong>obligatorio firmar</strong>. Si activas "Sin Firma", es <strong>obligatorio el motivo</strong>. No puedes generar el PDF sin uno de los dos.',
                    mockup: `<div class="help-mockup-caja"><div class="help-feedback warning"><i class="fas fa-exclamation-triangle"></i><div>Sin firma y sin motivo, la app no permite generar el registro.</div></div></div>`
                }
            ]
        },
        'fotos': {
            titulo: 'Evidencia Fotográfica',
            categoria: 'llenar',
            icono: 'fa-camera',
            descripcion: 'Cómo usar la cámara integrada para tomar fotos de evidencia.',
            pasos: [
                {
                    titulo: 'Toca "Toca para tomar foto"',
                    explicacion: 'Al final del formulario hay una tarjeta azul que dice <strong>"Toca para tomar foto"</strong>. Tócala para abrir la cámara integrada.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-camera"></i> Evidencia</div><div style="border:2px solid #3498db;border-radius:10px;background:#f0f8ff;padding:18px;text-align:center;"><i class="fas fa-camera" style="font-size:2rem;color:#3498db;display:block;margin-bottom:6px;"></i><div style="font-weight:700;font-size:0.82rem;">Toca para tomar foto</div></div></div>`
                },
                {
                    titulo: 'La cámara se abre',
                    explicacion: 'Se abre la cámara a pantalla completa. Verás en pantalla lo que enfoques. Puedes usar <strong>Zoom</strong>, <strong>Flash</strong> (si el dispositivo lo soporta) y tocar el botón blanco grande para <strong>capturar</strong>.',
                    mockup: `<div class="help-mockup-caja" style="background:#000;padding:18px;"><div style="background:#1a1a1a;border-radius:8px;height:120px;display:flex;align-items:center;justify-content:center;color:#666;font-size:2rem;"><i class="fas fa-camera"></i></div><div style="display:flex;justify-content:space-between;margin-top:10px;color:#fff;font-size:0.7rem;"><span><i class="fas fa-bolt"></i> Flash</span><span><i class="fas fa-search-plus"></i> Zoom</span><span><i class="fas fa-camera" style="color:#fff;"></i> Capturar</span></div></div>`
                },
                {
                    titulo: 'Preview y decidir',
                    explicacion: 'Después de capturar, verás la foto en pantalla completa. Elige <strong>"Usar foto"</strong> para guardarla, o <strong>"Reintentar"</strong> si salió mal.',
                    mockup: `<div class="help-mockup-caja" style="text-align:center;"><div style="background:#000;border-radius:8px;height:100px;display:flex;align-items:center;justify-content:center;color:#666;"><i class="fas fa-image" style="font-size:2rem;"></i></div><div style="display:flex;gap:8px;justify-content:center;margin-top:10px;"><span style="background:#e74c3c;color:#fff;padding:8px 16px;border-radius:20px;font-size:0.78rem;font-weight:700;">Reintentar</span><span style="background:#2ecc71;color:#fff;padding:8px 16px;border-radius:20px;font-size:0.78rem;font-weight:700;">Usar foto</span></div></div>`
                },
                {
                    titulo: 'Ver, eliminar y agregar más',
                    explicacion: 'Cada foto aparece como miniatura abajo. Toca la <strong>X roja</strong> para eliminarla. Puedes tomar varias fotos; se acumulan.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-images"></i> Fotos (3)</div><div style="display:flex;gap:8px;justify-content:center;"><div style="width:60px;height:60px;background:#e8f4fd;border-radius:6px;position:relative;display:flex;align-items:center;justify-content:center;"><i class="fas fa-image" style="color:#3498db;"></i><span style="position:absolute;top:2px;right:2px;background:#e74c3c;color:#fff;border-radius:50%;width:16px;height:16px;font-size:10px;display:flex;align-items:center;justify-content:center;">×</span></div><div style="width:60px;height:60px;background:#e8f4fd;border-radius:6px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-image" style="color:#3498db;"></i></div><div style="width:60px;height:60px;background:#e8f4fd;border-radius:6px;display:flex;align-items:center;justify-content:center;"><i class="fas fa-image" style="color:#3498db;"></i></div></div></div>`
                },
                {
                    titulo: 'Se incluyen en el PDF',
                    explicacion: 'Todas las fotos se agregan al PDF en una <strong>página extra</strong>. Aparecen en tamaño legible para que sirvan como evidencia.',
                    mockup: `<div class="help-mockup-caja" style="text-align:center;"><div style="font-size:2rem;">📄</div><div class="help-mockup-titulo" style="justify-content:center;color:#27ae60;">Evidencia Fotográfica</div><div style="font-size:0.75rem;color:#5a6c7d;">Las fotos aparecen en la página 2 del PDF</div></div>`
                }
            ]
        },
        'generar': {
            titulo: 'Generar Registro',
            categoria: 'admin',
            icono: 'fa-file-pdf',
            descripcion: 'Cómo validar, generar y descargar el PDF.',
            pasos: [
                {
                    titulo: 'Botón "Generar Registro"',
                    explicacion: 'Cuando hayas llenado todo, toca el botón verde <strong>"Generar Registro"</strong> al final del formulario.',
                    mockup: `<div class="help-mockup-caja" style="text-align:center;"><div style="background:linear-gradient(135deg,#2ecc71,#27ae60);color:#fff;padding:14px;border-radius:8px;font-weight:800;font-size:0.9rem;box-shadow:0 4px 15px rgba(46,204,113,0.4);">Generar Registro</div></div>`
                },
                {
                    titulo: 'Validación',
                    explicacion: 'La app verifica que todo esté completo. Si falta algo, te avisa con un mensaje. Corrige lo que indique y vuelve a intentar.',
                    mockup: `<div class="help-mockup-caja"><div class="help-feedback warning"><i class="fas fa-exclamation-triangle"></i><div>Falta el motivo de la restricción.</div></div></div>`
                },
                {
                    titulo: 'Confirmación',
                    explicacion: 'Si todo está bien, te muestra un resumen. Toca <strong>"Sí"</strong> para generar el PDF.',
                    mockup: `<div class="help-mockup-caja" style="text-align:center;"><div style="font-size:1.8rem;margin-bottom:6px;">⚠️</div><div style="font-weight:800;font-size:0.85rem;margin-bottom:6px;">¿Generar registro?</div><div style="display:flex;gap:8px;justify-content:center;"><span style="background:#3498db;color:#fff;padding:6px 16px;border-radius:6px;font-size:0.75rem;font-weight:700;">Sí</span><span style="background:#95a5a6;color:#fff;padding:6px 16px;border-radius:6px;font-size:0.75rem;font-weight:700;">No</span></div></div>`
                },
                {
                    titulo: 'Descargar o compartir',
                    explicacion: 'Al terminar, aparece un mensaje con dos botones: <strong>Descargar</strong> (guarda el PDF en tu dispositivo) y <strong>Compartir</strong> (abre WhatsApp, correo, etc.).',
                    mockup: `<div class="help-mockup-caja" style="text-align:center;"><div style="font-size:2rem;margin-bottom:6px;">✅</div><div class="help-mockup-titulo" style="justify-content:center;color:#27ae60;">¡Éxito!</div><div style="display:flex;gap:8px;justify-content:center;margin-top:10px;"><span style="background:#2ecc71;color:#fff;padding:8px 16px;border-radius:20px;font-size:0.75rem;font-weight:700;"><i class="fas fa-download"></i> Descargar</span><span style="background:#3498db;color:#fff;padding:8px 16px;border-radius:20px;font-size:0.75rem;font-weight:700;"><i class="fas fa-share-alt"></i> Compartir</span></div></div>`
                }
            ]
        },
        'historial': {
            titulo: 'Historial de Registros',
            categoria: 'admin',
            icono: 'fa-history',
            descripcion: 'Ver, descargar, compartir, editar y eliminar registros generados.',
            pasos: [
                {
                    titulo: 'Botón "Registros"',
                    explicacion: 'En la cabecera superior izquierda está el botón <strong>"Registros"</strong> con un contador. Ahí se guardan todos los PDFs generados.',
                    mockup: `<div class="help-mockup-caja"><div style="background:linear-gradient(135deg,#2c3e50,#34495e);color:#fff;padding:10px;border-radius:8px;display:flex;align-items:center;gap:8px;"><i class="fas fa-download"></i><span style="font-weight:700;font-size:0.8rem;">Registros</span><span style="background:#e74c3c;border-radius:50%;width:18px;height:18px;display:flex;align-items:center;justify-content:center;font-size:0.65rem;font-weight:800;margin-left:auto;">5</span></div></div>`
                },
                {
                    titulo: 'Lista de registros',
                    explicacion: 'Ves cada registro con su ubicación, fecha, usuario y hora. Cada uno tiene 5 botones: <strong>Ver, Descargar, Editar, Compartir y Borrar</strong>.',
                    mockup: `<div class="help-mockup-caja"><div style="border:1px solid #e1e8ed;border-radius:8px;padding:10px;"><div style="font-weight:800;font-size:0.78rem;color:#2c3e50;margin-bottom:4px;">🏢 CBA - Nivel 3 - Oficina Privada - 204</div><div style="font-size:0.68rem;color:#7f8c8d;">15/03/2026 · Juan Pérez</div><div style="display:flex;gap:4px;margin-top:8px;justify-content:flex-end;"><span style="width:24px;height:24px;border-radius:50%;background:#fef9e7;color:#f39c12;display:flex;align-items:center;justify-content:center;font-size:0.65rem;"><i class="fas fa-eye"></i></span><span style="width:24px;height:24px;border-radius:50%;background:#e8f8f5;color:#2ecc71;display:flex;align-items:center;justify-content:center;font-size:0.65rem;"><i class="fas fa-download"></i></span><span style="width:24px;height:24px;border-radius:50%;background:#ebf5fb;color:#3498db;display:flex;align-items:center;justify-content:center;font-size:0.65rem;"><i class="fas fa-edit"></i></span><span style="width:24px;height:24px;border-radius:50%;background:#fdedec;color:#e74c3c;display:flex;align-items:center;justify-content:center;font-size:0.65rem;"><i class="fas fa-trash-alt"></i></span></div></div></div>`
                },
                {
                    titulo: 'Ver detalle',
                    explicacion: 'Toca el ícono del <strong>ojo</strong> para ver los detalles completos: firma, fotos, fechas, etc. Desde ahí también puedes descargar o compartir.',
                    mockup: `<div class="help-mockup-caja"><div class="help-mockup-titulo"><i class="fas fa-eye"></i> Detalle del Registro</div><div style="font-size:0.72rem;color:#5a6c7d;line-height:1.6;"><div><strong>Fecha:</strong> 15/03/2026</div><div><strong>Edificio:</strong> CBA</div><div><strong>Nivel:</strong> 3</div><div><strong>Ubicación:</strong> Oficina Privada</div><div><strong>Usuario:</strong> Juan Pérez</div></div></div>`
                },
                {
                    titulo: 'Editar',
                    explicacion: 'El botón de <strong>lápiz</strong> abre el registro en una <strong>pestaña nueva</strong> con todos los datos cargados. Corrige lo que haga falta y genera de nuevo.',
                    mockup: `<div class="help-mockup-caja" style="text-align:center;"><div style="font-size:1.8rem;">✏️</div><div style="font-size:0.78rem;color:#5a6c7d;margin-top:6px;">Se abre en una pestaña nueva</div></div>`
                },
                {
                    titulo: 'Borrar',
                    explicacion: 'El botón <strong>rojo</strong> borra el registro guardado. Pide confirmación para evitar accidentes. También hay un botón <strong>"Borrar Todos"</strong> arriba.',
                    mockup: `<div class="help-mockup-caja"><div class="help-feedback" style="background:rgba(231,76,60,0.08);border-left:4px solid #e74c3c;"><i class="fas fa-exclamation-triangle" style="color:#e74c3c;"></i><div style="color:#a93226;">¿Borrar? <span style="font-weight:800;">✓ / ✗</span></div></div></div>`
                }
            ]
        },
        'configuraciones': {
            titulo: 'Limpiar Hoja',
            categoria: 'admin',
            icono: 'fa-broom',
            descripcion: 'Cómo limpiar la hoja actual, crear nuevas hojas y cerrar pestañas.',
            pasos: [
                {
                    titulo: 'Botón "Limpiar"',
                    explicacion: 'En la cabecera derecha, el botón <strong>"Limpiar"</strong> borra todo el contenido de la hoja actual (no toca las otras hojas ni los registros guardados).',
                    mockup: `<div class="help-mockup-caja"><div style="background:rgba(231,76,60,0.1);border:1px solid rgba(231,76,60,0.3);border-radius:8px;padding:10px;display:flex;align-items:center;gap:8px;"><i class="fas fa-broom" style="color:#e74c3c;"></i><span style="font-weight:700;font-size:0.82rem;color:#a93226;">Limpiar Hoja Actual</span></div></div>`
                },
                {
                    titulo: 'Confirma antes de limpiar',
                    explicacion: 'Siempre pide <strong>confirmación</strong>. Así no borras por accidente.',
                    mockup: `<div class="help-mockup-caja" style="text-align:center;"><div style="font-size:1.8rem;margin-bottom:6px;">⚠️</div><div style="font-weight:800;font-size:0.82rem;margin-bottom:6px;">¿Limpiar esta hoja?</div><div style="font-size:0.72rem;color:#5a6c7d;margin-bottom:8px;">Esta acción eliminará todo el progreso en esta pestaña.</div><div style="display:flex;gap:8px;justify-content:center;"><span style="background:#e74c3c;color:#fff;padding:5px 12px;border-radius:6px;font-size:0.7rem;font-weight:700;">Sí, limpiar</span><span style="background:#95a5a6;color:#fff;padding:5px 12px;border-radius:6px;font-size:0.7rem;font-weight:700;">Cancelar</span></div></div>`
                },
                {
                    titulo: 'Cerrar una pestaña',
                    explicacion: 'Cada pestaña tiene una <strong>×</strong> al lado. Tócala para cerrar esa hoja. Si es la última, no se puede cerrar.',
                    mockup: `<div class="help-mockup-caja"><div style="display:flex;gap:6px;"><div style="background:#fff;border:1px solid #dee2e6;border-radius:6px 6px 0 0;padding:8px 12px;font-weight:700;font-size:0.78rem;">Hoja 1 <span style="color:#e74c3c;font-weight:800;">×</span></div><div style="background:#f8f9fa;border:1px solid #dee2e6;border-radius:6px 6px 0 0;padding:8px 12px;font-weight:700;font-size:0.78rem;color:#7f8c8d;">Hoja 2 <span style="color:#e74c3c;">×</span></div></div></div>`
                }
            ]
        }
    };

    const HELP_CATEGORIAS = {
        basicos: { gridId: 'helpGridBasicos' },
        llenar: { gridId: 'helpGridLlenar' },
        admin: { gridId: 'helpGridAdmin' }
    };

    const HELP_FAQ = [
        { q: '¿Qué es la Hoja de Liberación?', a: 'Es un documento que registra que <strong>no se pudo realizar la limpieza</strong> en un área específica. Sirve como evidencia firmada para el cliente.' },
        { q: '¿Puedo tener varias hojas abiertas?', a: 'Sí. Toca el botón <strong>+</strong> en las pestañas para crear una nueva. Cada hoja es independiente.' },
        { q: '¿Se guarda automáticamente?', a: 'Sí. Todo se guarda en tu dispositivo <strong>1 segundo después</strong> de la última modificación. No necesitas tocar "Guardar".' },
        { q: '¿Dónde se guardan los PDFs generados?', a: 'En el botón <strong>"Registros"</strong> de la cabecera izquierda. Ahí puedes ver, descargar, compartir, editar o borrar cada registro.' },
        { q: '¿Puedo usar la app sin internet?', a: 'Sí. La app funciona offline. Solo necesitas internet si vas a <strong>compartir</strong> el PDF por WhatsApp u otro medio.' },
        { q: '¿Cómo activo el modo "Sin Firma"?', a: 'En la sección de firma, activa el interruptor <strong>"Opción Sin Firma"</strong>. Luego escribe el motivo por el cual no hay firma.' },
        { q: '¿Por qué no aparece el campo "Número"?', a: 'Solo aparece cuando seleccionas <strong>Oficina Privada</strong> o <strong>Sala de Juntas</strong> como ubicación.' },
        { q: '¿Cómo se calculan las horas de restricción?', a: 'La app cuenta las <strong>horas hábiles</strong> (lunes a viernes, 7am a 11pm) entre la fecha de inicio y la de reprogramación. No incluye fines de semana ni horario nocturno.' },
        { q: '¿Qué pasa si la foto sale borrosa?', a: 'En el preview, toca <strong>"Reintentar"</strong> y toma otra. Si ya la guardaste, toca la <strong>X roja</strong> de la miniatura para eliminarla y vuelve a tomar.' },
        { q: '¿Puedo agregar varias fotos?', a: 'Sí. Puedes tomar todas las fotos que necesites para documentar el área. Aparecerán todas en el PDF.' },
        { q: '¿La firma es obligatoria?', a: 'Sí, a menos que actives <strong>"Opción Sin Firma"</strong>. En ese caso es obligatorio poner el <strong>motivo</strong>.' },
        { q: '¿Qué significa el borde verde/rojo en los campos?', a: 'Verde: campo completo. Rojo: campo obligatorio vacío. Gris: campo opcional o deshabilitado.' }
    ];

    let helpRecorridoActual = null;
    let helpPasoActual = 0;

    function generarGridsAyuda() {
        for (const catKey in HELP_CATEGORIAS) {
            const cat = HELP_CATEGORIAS[catKey];
            const $grid = $(`#${cat.gridId}`);
            if (!$grid.length) continue;
            $grid.empty();
            for (const recKey in HELP_RECORRIDOS) {
                const rec = HELP_RECORRIDOS[recKey];
                if (rec.categoria !== catKey) continue;
                $grid.append(`
                    <div class="help-card" onclick="iniciarHelpRecorrido('${recKey}')">
                        <div class="help-card-icon"><i class="fas ${rec.icono}"></i></div>
                        <h3>${rec.titulo}</h3>
                        <p>${rec.descripcion}</p>
                        <div class="card-footer-row">
                            <span class="pasos-count">${rec.pasos.length} pasos</span>
                            <span class="empezar-txt">Empezar <i class="fas fa-arrow-right"></i></span>
                        </div>
                    </div>
                `);
            }
        }
    }

    function generarFaqLista() {
        const $lista = $('#helpFaqLista');
        if (!$lista.length) return;
        $lista.empty();
        HELP_FAQ.forEach(faq => {
            $lista.append(`
                <div class="help-faq-card">
                    <div class="help-faq-q"><i class="fas fa-question-circle"></i> ${faq.q}</div>
                    <div class="help-faq-a">${faq.a}</div>
                </div>
            `);
        });
    }

    function abrirAyuda() {
        $('#helpModal').addClass('show');
        $('body').addClass('camera-active');
        volverHelpHome();
        generarGridsAyuda();
        generarFaqLista();
    }

    function cerrarAyuda() {
        $('#helpModal').removeClass('show');
        $('body').removeClass('camera-active');
    }

    function volverHelpHome() {
        $('#helpHome').removeClass('hide');
        $('#helpTutorial').removeClass('show');
        $('#helpFAQ').removeClass('show');
        helpRecorridoActual = null;
        helpPasoActual = 0;
    }

    function irHelpPantalla(pantalla) {
        $('#helpHome').addClass('hide');
        $('#helpTutorial').removeClass('show');
        if (pantalla === 'faq') {
            generarFaqLista();
            $('#helpFAQ').addClass('show');
        }
    }

    function iniciarHelpRecorrido(recKey) {
        if (!HELP_RECORRIDOS[recKey]) return;
        helpRecorridoActual = recKey;
        helpPasoActual = 0;
        $('#helpHome').addClass('hide');
        $('#helpFAQ').removeClass('show');
        $('#helpTutorial').addClass('show');
        renderHelpPaso();
    }

    function renderHelpPaso() {
        const rec = HELP_RECORRIDOS[helpRecorridoActual];
        const paso = rec.pasos[helpPasoActual];
        const total = rec.pasos.length;
        const pct = ((helpPasoActual + 1) / total) * 100;
        $('#helpProgresoFill').css('width', pct + '%');
        $('#helpPasosTxt').text(`Paso ${helpPasoActual + 1} de ${total}`);

        const $mini = $('#helpMiniPasos');
        $mini.empty();
        rec.pasos.forEach((_, i) => {
            let cls = 'help-mini-dot';
            if (i === helpPasoActual) cls += ' activo';
            else if (i < helpPasoActual) cls += ' completado';
            const inner = (i < helpPasoActual) ? '<i class="fas fa-check" style="font-size:0.6rem;"></i>' : (i + 1);
            $mini.append(`<div class="${cls}">${inner}</div>`);
        });

        const html = `
            <div class="help-paso-card">
                <div class="help-paso-card-header">
                    <div class="help-paso-num">${helpPasoActual + 1}</div>
                    <h2>${paso.titulo}</h2>
                </div>
                <div class="help-paso-card-body">
                    <div class="help-paso-explicacion">${paso.explicacion}</div>
                    <div class="help-mockup-zona">${paso.mockup}</div>
                    <div class="help-tut-nav">
                        <button class="help-tut-btn help-tut-btn-secondary" onclick="helpPasoAnterior()" ${helpPasoActual === 0 ? 'disabled' : ''}>
                            <i class="fas fa-arrow-left"></i> Anterior
                        </button>
                        ${helpPasoActual === total - 1 ? `
                            <button class="help-tut-btn help-tut-btn-success" onclick="helpFinalizarRecorrido()">
                                <i class="fas fa-check"></i> Finalizar
                            </button>
                        ` : `
                            <button class="help-tut-btn help-tut-btn-primary" onclick="helpPasoSiguiente()">
                                Siguiente <i class="fas fa-arrow-right"></i>
                            </button>
                        `}
                    </div>
                </div>
            </div>
        `;
        $('#helpTutContenido').html(html);
    }

    function helpPasoSiguiente() {
        const rec = HELP_RECORRIDOS[helpRecorridoActual];
        if (helpPasoActual < rec.pasos.length - 1) { helpPasoActual++; renderHelpPaso(); }
    }
    function helpPasoAnterior() {
        if (helpPasoActual > 0) { helpPasoActual--; renderHelpPaso(); }
    }

    function helpFinalizarRecorrido() {
        const rec = HELP_RECORRIDOS[helpRecorridoActual];
        $('#helpProgresoFill').css('width', '100%');
        $('#helpPasosTxt').text('¡Completado!');
        lanzarConfetiHelp();
        $('#helpTutContenido').html(`
            <div class="help-paso-card">
                <div class="help-paso-card-body">
                    <div class="help-fin-tutorial">
                        <span class="fin-emoji">🎉</span>
                        <h2>¡Felicitaciones!</h2>
                        <p>Completaste el recorrido <strong>${rec.titulo}</strong>.<br>Ya estás listo para aplicar lo aprendido en la app.</p>
                        <div class="fin-botones">
                            <button class="help-tut-btn help-tut-btn-primary" onclick="volverHelpHome()">
                                <i class="fas fa-home"></i> Volver a recorridos
                            </button>
                            <button class="help-tut-btn help-tut-btn-secondary" onclick="iniciarHelpRecorrido('${helpRecorridoActual}')">
                                <i class="fas fa-redo"></i> Repetir
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `);
    }

    function lanzarConfetiHelp() {
        const colores = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ffab40'];
        for (let i = 0; i < 40; i++) {
            setTimeout(() => {
                const c = document.createElement('div');
                c.className = 'confeti-help';
                c.style.left = Math.random() * 100 + 'vw';
                c.style.top = '-20px';
                c.style.background = colores[Math.floor(Math.random() * colores.length)];
                c.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
                c.style.width = (Math.random() * 6 + 5) + 'px';
                c.style.height = (Math.random() * 6 + 5) + 'px';
                c.style.animationDuration = (Math.random() * 2 + 1.5) + 's';
                document.body.appendChild(c);
                setTimeout(() => c.remove(), 3500);
            }, i * 30);
        }
    }

    // =========================================================================
    // INICIALIZACIÓN
    // =========================================================================
    window.addEventListener('load', async () => {
        const tabsCargados = await cargarTabsDesdeDB();
        if (!tabsCargados) {
            const tabData = crearNuevoTab();
            cargarFechaDefault(tabData.id);
            setTimeout(() => {
                cargandoDatos = false;
                validarTodosLosCampos(tabData.id);
            }, 100);
        } else {
            cargandoDatos = false;
        }
        actualizarBadge();
        generarGridsAyuda();
        generarFaqLista();

        $('#capture-btn').on('click', capturePhoto);
        $('#flash-toggle').on('click', toggleFlash);
        $('#zoom-in').on('click', zoomIn);
        $('#zoom-out').on('click', zoomOut);
        $('#btn-reintentar-foto').on('click', reintentarFotoCapturada);
        $('#btn-aceptar-foto').on('click', aceptarFotoCapturada);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if ($('#cameraModal').hasClass('show')) cerrarCamaraModal();
            else if ($('#helpModal').hasClass('show')) cerrarAyuda();
        }
    });
