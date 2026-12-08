    // =========================================================================
    // CONFIGURACIÓN
    // =========================================================================
    const SCRIPT_URL = window.PIBRISA_ENDPOINTS.REPORTES_ENVIO;
    const SCRIPT_URL_LISTADO = window.PIBRISA_ENDPOINTS.MICROBIOLOGIA_LISTADO;

    const TIPO_MICRO = 'Pruebas Microbiológicas';

    const db = new Dexie('MicroDB');
    db.version(3).stores({
        lugares: '++id, nombre',
        reportes: '++id, lugar, fecha, foto1, foto2, timestamp',
        metadatosTemp: '++id, data, timestamp'
    });
    db.version(4).stores({
        lugares: '++id, nombre',
        reportes: '++id, lugar, fecha, foto1, foto2, timestamp',
        metadatosTemp: '++id, data, timestamp',
        estadoTemp: '++id, timestamp'
    });

    let lugaresCache = [];
    let reportesCache = [];
    let fotosTemp = { 1: null, 2: null };
    let currentLugar = '';
    let editandoId = null;

    let archivosSeleccionados = [];
    let metadatosCargados = [];
    let modoUnir = false;
    let datosVerificados = false;
    let pdfGeneradoBlob = null;
    let pdfGeneradoNombre = '';

    // Variables de cámara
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
    let currentPreviewIdx = null;
    let lastTapTs = 0;

    function $(id) { return document.getElementById(id); }

    function mostrarOverlay(show) {
        const ov = $('overlay');
        ov.style.display = show ? 'flex' : 'none';
    }

    function setFechaHoy() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function formatearFecha(iso) {
        if (!iso) return '--';
        const partes = iso.split('-');
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }

    function actualizarContadores() {
        const badgeReportes = $('badgeReportes');
        if (badgeReportes) badgeReportes.textContent = reportesCache.length;
    }

    function toggleUnirMetadatos() {
        modoUnir = !modoUnir;
        const principal = $('formularioPrincipal');
        const unir = $('formularioUnir');
        const btn = $('btnToggleUnir');

        if (modoUnir) {
            principal.style.display = 'none';
            unir.style.display = 'block';
            btn.innerHTML = '<i class="fas fa-arrow-left"></i> <span>Volver</span>';
            $('fechaReporteUnir').value = setFechaHoy();
            cargarMetadatosTemp();
        } else {
            principal.style.display = 'block';
            unir.style.display = 'none';
            btn.innerHTML = '<i class="fas fa-file-archive"></i> <span>Generar Reporte</span>';
        }
    }

    // =========================================================================
    // METADATOS TEMPORALES
    // =========================================================================
    async function guardarMetadatosTemp() {
        try {
            await db.metadatosTemp.clear();
            await db.metadatosTemp.add({ data: metadatosCargados, timestamp: Date.now() });
        } catch(e) { console.warn('Error guardando metadatos temp:', e); }
    }

    async function cargarMetadatosTemp() {
        try {
            const temp = await db.metadatosTemp.toArray();
            if (temp.length > 0) {
                const ultimo = temp[temp.length - 1];
                if (ultimo.data && Array.isArray(ultimo.data) && ultimo.data.length > 0) {
                    metadatosCargados = ultimo.data;
                    archivosSeleccionados = [{ name: 'Datos recuperados', size: 0 }];
                    actualizarListaArchivosUnir();
                    renderPreview();
                    $('previewContainer').style.display = 'block';
                    datosVerificados = false;
                    actualizarEstadoBotonesUnir();
                    return;
                }
            }
        } catch(e) { console.warn('Error cargando metadatos temp:', e); }
        metadatosCargados = [];
        archivosSeleccionados = [];
        actualizarListaArchivosUnir();
        $('previewContainer').style.display = 'none';
        datosVerificados = false;
        actualizarEstadoBotonesUnir();
    }

    function actualizarListaArchivosUnir() {
        const fileList = $('metadataFileList');
        if (!fileList) return;
        if (archivosSeleccionados.length === 0) {
            fileList.innerHTML = '<div style="color:#7f8c8d;font-size:0.85rem;text-align:center;padding:10px;">No hay archivos seleccionados.</div>';
            return;
        }
        let html = '';
        archivosSeleccionados.forEach((file, index) => {
            const size = (file.size / 1024).toFixed(1);
            html += `
                <div class="metadata-file-item">
                    <span class="file-name"><i class="fas fa-file-code"></i> ${file.name}</span>
                    <span class="file-size">${size} KB</span>
                    <button class="remove-file" data-index="${index}" title="Eliminar"><i class="fas fa-times-circle"></i></button>
                </div>
            `;
        });
        fileList.innerHTML = html;
        fileList.querySelectorAll('.remove-file').forEach(btn => {
            btn.addEventListener('click', function() {
                const idx = parseInt(this.dataset.index);
                archivosSeleccionados.splice(idx, 1);
                actualizarListaArchivosUnir();
                if (archivosSeleccionados.length === 0) {
                    metadatosCargados = [];
                    $('previewContainer').style.display = 'none';
                    datosVerificados = false;
                    actualizarEstadoBotonesUnir();
                    guardarMetadatosTemp();
                }
            });
        });
    }

    async function cargarYMostrarPreview() {
        metadatosCargados = [];
        for (const file of archivosSeleccionados) {
            try {
                const text = await file.text();
                const data = JSON.parse(text);
                if (Array.isArray(data)) {
                    metadatosCargados = metadatosCargados.concat(data.map(item => ({
                        ...item,
                        foto1: item.foto1 || null,
                        foto2: item.foto2 || null,
                        _id: Math.random().toString(36).substr(2, 9)
                    })));
                }
            } catch (e) { /* ignorar */ }
        }
        renderPreview();
        $('previewContainer').style.display = metadatosCargados.length > 0 ? 'block' : 'none';
        datosVerificados = false;
        actualizarEstadoBotonesUnir();
        await guardarMetadatosTemp();
    }

    function renderPreview() {
        const list = $('previewList');
        const count = $('previewCount');
        const filtro = ($('filterPreview')?.value || '').toLowerCase().trim();

        let filtrados = metadatosCargados;
        if (filtro) filtrados = metadatosCargados.filter(m => (m.lugar || '').toLowerCase().includes(filtro));

        if (filtrados.length === 0) {
            list.innerHTML = '<div style="color:#7f8c8d;font-size:0.9rem;text-align:center;padding:20px;">No hay registros para mostrar.</div>';
            count.textContent = metadatosCargados.length + ' registros';
            return;
        }

        count.textContent = `${metadatosCargados.length} registros (${filtrados.length} filtrados)`;

        const ordenLugares = {};
        lugaresCache.forEach((l, idx) => { ordenLugares[l] = idx; });
        const sorted = [...filtrados].sort((a, b) => {
            const idxA = ordenLugares[a.lugar] !== undefined ? ordenLugares[a.lugar] : 9999;
            const idxB = ordenLugares[b.lugar] !== undefined ? ordenLugares[b.lugar] : 9999;
            return idxA - idxB;
        });

        const conteo = {};
        metadatosCargados.forEach(m => { if (m.lugar) conteo[m.lugar] = (conteo[m.lugar] || 0) + 1; });

        let html = '';
        sorted.forEach((item) => {
            const esDuplicado = conteo[item.lugar] > 1;
            const lugarClass = esDuplicado ? 'preview-lugar duplicado' : 'preview-lugar';
            const dupBadge = esDuplicado ? `<span class="dup-badge">DUPLICADO</span>` : '';

            const fotosHtml = `
                <div class="preview-fotos">
                    <div class="foto-group">
                        <span>Proceso</span>
                        ${item.foto1 ? `<img src="${item.foto1}" alt="proceso" onclick="verFotoAmpliada(event, '${item.foto1}')" loading="lazy" decoding="async">` : `<span class="no-foto">Sin foto</span>`}
                    </div>
                    <div class="foto-group">
                        <span>Prueba</span>
                        ${item.foto2 ? `<img src="${item.foto2}" alt="prueba" onclick="verFotoAmpliada(event, '${item.foto2}')" loading="lazy" decoding="async">` : `<span class="no-foto">Sin foto</span>`}
                    </div>
                </div>
            `;

            html += `
                <div class="preview-item" data-id="${item._id}" data-original="${item.lugar}">
                    <div class="preview-header">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; flex:1;">
                            <span class="${lugarClass}" onclick="activarEdicion('${item._id}')" title="Click para editar">
                                ${item.lugar || 'Sin lugar'} ${dupBadge}
                            </span>
                            <select class="preview-select-edit" data-id="${item._id}">
                                ${lugaresCache.map(l => `<option value="${l}" ${l === item.lugar ? 'selected' : ''}>${l}</option>`).join('')}
                            </select>
                        </div>
                        <div class="preview-actions">
                            <button class="btn-edit-preview" onclick="activarEdicion('${item._id}')">
                                <i class="fas fa-edit"></i> Editar
                            </button>
                            <button class="btn-del-preview" onclick="confirmarEliminarPreview('${item._id}')">
                                <i class="fas fa-trash-alt"></i> Eliminar
                            </button>
                        </div>
                    </div>
                    ${fotosHtml}
                </div>
            `;
        });
        list.innerHTML = html;
    }

    function activarEdicion(id) {
        const item = document.querySelector(`.preview-item[data-id="${id}"]`);
        if (!item) return;
        const label = item.querySelector('.preview-lugar');
        const select = item.querySelector('.preview-select-edit');
        const btn = item.querySelector('.btn-edit-preview');

        if (label.classList.contains('editando')) {
            label.classList.remove('editando');
            label.style.display = 'inline-block';
            select.classList.remove('visible');
            select.style.display = 'none';
            btn.innerHTML = '<i class="fas fa-edit"></i> Editar';
            btn.classList.remove('cancel');
            const original = item.dataset.original;
            if (original) {
                select.value = original;
                label.textContent = original + (label.querySelector('.dup-badge') ? label.querySelector('.dup-badge').outerHTML : '');
            }
            datosVerificados = false;
            actualizarEstadoBotonesUnir();
        } else {
            label.classList.add('editando');
            label.style.display = 'none';
            select.classList.add('visible');
            select.style.display = 'inline-block';
            select.value = item.dataset.original || label.textContent.trim();
            btn.innerHTML = '<i class="fas fa-times"></i> Cancelar';
            btn.classList.add('cancel');
            select.focus();
            select.onchange = function() {
                const nuevoValor = this.value;
                if (nuevoValor !== item.dataset.original) {
                    label.textContent = nuevoValor + (label.querySelector('.dup-badge') ? label.querySelector('.dup-badge').outerHTML : '');
                    item.dataset.original = nuevoValor;
                    const dataItem = metadatosCargados.find(m => m._id === id);
                    if (dataItem) dataItem.lugar = nuevoValor;
                    datosVerificados = false;
                    actualizarEstadoBotonesUnir();
                    guardarMetadatosTemp();
                }
                label.classList.remove('editando');
                label.style.display = 'inline-block';
                select.classList.remove('visible');
                select.style.display = 'none';
                btn.innerHTML = '<i class="fas fa-edit"></i> Editar';
                btn.classList.remove('cancel');
                renderPreview();
            };
            datosVerificados = false;
            actualizarEstadoBotonesUnir();
        }
    }

    function verFotoAmpliada(event, src) {
        if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
        if (!src) return;
        if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
            window.PibrisaUI.openPhotoViewer([src], 0, 'Foto de Evidencia', { icon: 'fas fa-images' });
        }
    }

    function confirmarEliminarPreview(id) {
        Swal.fire({
            title: '¿Eliminar registro?',
            text: 'Esta acción eliminará este registro de la vista previa.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        }).then(result => {
            if (result.isConfirmed) {
                const idx = metadatosCargados.findIndex(m => m._id === id);
                if (idx > -1) {
                    metadatosCargados.splice(idx, 1);
                    renderPreview();
                    datosVerificados = false;
                    actualizarEstadoBotonesUnir();
                    guardarMetadatosTemp();
                }
            }
        });
    }

    function verificarDatos() {
        const editando = document.querySelector('.preview-lugar.editando');
        if (editando) {
            Swal.fire('Edición pendiente', 'Por favor, finaliza la edición actual antes de verificar.', 'warning');
            return;
        }
        if (metadatosCargados.length === 0) {
            Swal.fire('Sin datos', 'No hay registros para verificar.', 'warning');
            return;
        }
        const conteo = {};
        metadatosCargados.forEach(m => { if (m.lugar) conteo[m.lugar] = (conteo[m.lugar] || 0) + 1; });
        const duplicados = Object.keys(conteo).filter(l => conteo[l] > 1);
        if (duplicados.length > 0) {
            Swal.fire({
                title: '⚠️ Duplicados encontrados',
                html: `Se encontraron <strong>${duplicados.length}</strong> lugares duplicados.<br><br>
                       ${duplicados.map(l => `• <strong>${l}</strong> (${conteo[l]} registros)`).join('<br>')}<br><br>
                       Revisa la vista previa y edita los nombres para resolverlos.`,
                icon: 'warning',
                confirmButtonText: 'Entendido'
            });
            datosVerificados = false;
            actualizarEstadoBotonesUnir();
            return;
        }
        datosVerificados = true;
        actualizarEstadoBotonesUnir();
        Swal.fire('✅ Datos verificados', 'Todos los registros están correctos. Puedes generar o subir el reporte.', 'success');
        guardarMetadatosTemp();
    }

    function actualizarEstadoBotonesUnir() {
        const btnVerificar = $('btnVerificarDatos');
        const btnPDF = $('btnGenerarPDFUnir');
        const btnSubir = $('btnSubirReporte');
        const hayDatos = metadatosCargados.length > 0;

        if (hayDatos && datosVerificados) {
            btnVerificar.disabled = true;
            btnVerificar.innerHTML = '<i class="fas fa-check-circle"></i> Verificado ✓';
            btnPDF.disabled = false;
            btnSubir.disabled = false;
        } else if (hayDatos) {
            btnVerificar.disabled = false;
            btnVerificar.innerHTML = '<i class="fas fa-check-circle"></i> Verificar Datos';
            btnPDF.disabled = true;
            btnSubir.disabled = true;
        } else {
            btnVerificar.disabled = true;
            btnVerificar.innerHTML = '<i class="fas fa-check-circle"></i> Verificar Datos';
            btnPDF.disabled = true;
            btnSubir.disabled = true;
        }
    }

    function initUnirForm() {
        const input = $('metadataFileInput');
        const dropArea = $('metadataDropArea');
        if (!input || !dropArea) return;

        dropArea.addEventListener('dragover', (e) => { e.preventDefault(); dropArea.style.borderColor = 'var(--secondary-color)'; dropArea.style.background = '#f0f7fe'; });
        dropArea.addEventListener('dragleave', () => { dropArea.style.borderColor = '#ced4da'; dropArea.style.background = '#fafcff'; });
        dropArea.addEventListener('drop', (e) => {
            e.preventDefault();
            dropArea.style.borderColor = '#ced4da';
            dropArea.style.background = '#fafcff';
            if (e.dataTransfer.files.length > 0) agregarArchivosUnir(e.dataTransfer.files);
        });
        dropArea.addEventListener('click', () => input.click());

        input.addEventListener('change', function() {
            if (this.files.length > 0) {
                agregarArchivosUnir(this.files);
                this.value = '';
            }
        });
    }

    function agregarArchivosUnir(files) {
        let added = 0;
        for (const file of files) {
            const esTxt = file.name.toLowerCase().endsWith('.txt') ||
                          file.type === 'text/plain' ||
                          file.type === 'application/json';
            if (esTxt) {
                if (!archivosSeleccionados.some(f => f.name === file.name && f.size === file.size)) {
                    archivosSeleccionados.push(file);
                    added++;
                }
            }
        }
        if (added > 0) {
            actualizarListaArchivosUnir();
            cargarYMostrarPreview();
        } else {
            Swal.fire('Info', 'No se agregaron archivos nuevos. Asegúrate de que sean archivos TXT.', 'info');
        }
    }

    function confirmarLimpiarArchivos() {
        if (metadatosCargados.length === 0 && archivosSeleccionados.length === 0) {
            Swal.fire('Sin datos', 'No hay archivos cargados para reiniciar.', 'info');
            return;
        }
        Swal.fire({
            title: '¿Reiniciar datos?',
            text: 'Se perderán todos los cambios y datos cargados. ¿Estás seguro?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, reiniciar',
            cancelButtonText: 'Cancelar'
        }).then(async result => {
            if (result.isConfirmed) {
                archivosSeleccionados = [];
                metadatosCargados = [];
                datosVerificados = false;
                pdfGeneradoBlob = null;
                pdfGeneradoNombre = '';
                actualizarListaArchivosUnir();
                $('previewContainer').style.display = 'none';
                actualizarEstadoBotonesUnir();
                await db.metadatosTemp.clear();
                Swal.fire('Reiniciado', 'Todos los archivos y datos han sido eliminados.', 'success');
            }
        });
    }

    // =========================================================================
    // PDF: DISEÑO
    // =========================================================================
    async function obtenerDimensionesImagen(dataUrl) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
            img.onerror = () => resolve({ w: 1, h: 1 });
            img.src = dataUrl;
        });
    }

    function calcularTamañoProporcional(imgW, imgH, maxW, maxH) {
        const ratio = imgW / imgH;
        let w = maxW;
        let h = maxW / ratio;
        if (h > maxH) { h = maxH; w = maxH * ratio; }
        return { w, h };
    }

    async function cargarLogo() {
        try {
            const resp = await fetch('Icono.png');
            if (!resp.ok) return null;
            const blob = await resp.blob();
            const dataUrl = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.readAsDataURL(blob);
            });
            const dims = await obtenerDimensionesImagen(dataUrl);
            return { dataUrl, dims };
        } catch (e) {
            console.warn('Logo no encontrado:', e);
            return null;
        }
    }

    function compressImageForPDF(base64String, quality = 0.7) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                const maxWidth = 800;
                let width = img.width, height = img.height;
                if (width > maxWidth) {
                    const ratio = maxWidth / width;
                    width = maxWidth;
                    height = height * ratio;
                }
                canvas.width = width; canvas.height = height;
                ctx.drawImage(img, 0, 0, width, height);
                const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
                canvas.width = 0; canvas.height = 0;
                img.src = '';
                resolve(compressedBase64);
            };
            img.onerror = () => resolve(null);
            img.src = base64String;
        });
    }

    function normalizarImagenParaPDF(dataUrl) {
        return new Promise((resolve) => {
            if (!dataUrl || typeof dataUrl !== 'string') { resolve(null); return; }
            const img = new Image();
            img.onload = () => {
                try {
                    const w = img.naturalWidth || img.width;
                    const h = img.naturalHeight || img.height;
                    if (!w || !h) { resolve(dataUrl); return; }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d', { alpha: false });
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, w, h);
                    ctx.drawImage(img, 0, 0, w, h);
                    const out = canvas.toDataURL('image/jpeg', 0.9);
                    canvas.width = 0; canvas.height = 0;
                    img.src = '';
                    resolve(out);
                } catch (e) { resolve(dataUrl); }
            };
            img.onerror = () => resolve(null);
            img.src = dataUrl;
        });
    }

    const addPageFooters = (doc) => {
        const pageCount = doc.internal.getNumberOfPages();
        const pageHeight = doc.internal.pageSize.height;
        const pageWidth = doc.internal.pageSize.width;
        const margin = 40;
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(150, 150, 150);
            doc.text(`Página ${i} de ${pageCount}`, pageWidth - margin, pageHeight - 15, { align: 'right' });
            doc.setTextColor(51, 51, 51);
        }
    };

    const addSectionTitle = (doc, title, yPosRef, forceNewPage = false) => {
        const pageHeight = doc.internal.pageSize.height;
        const pageWidth = doc.internal.pageSize.width;
        const margin = 40;
        const rectHeight = 22;
        const spacingAfter = 15;
        const alturaNecesaria = rectHeight + spacingAfter;
        if (forceNewPage || (yPosRef.y + alturaNecesaria > pageHeight - margin)) {
            doc.addPage();
            yPosRef.y = margin;
        }
        doc.setFillColor(44, 62, 80);
        doc.rect(margin, yPosRef.y, pageWidth - margin * 2, rectHeight, 'F');
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(255, 255, 255);
        doc.text(title, margin + 10, yPosRef.y + (rectHeight / 2) + 4);
        doc.setTextColor(51, 51, 51);
        yPosRef.y += rectHeight + spacingAfter;
    };

    const addPhotos = async (doc, imageUrls, yPosRef, pageHeight, margin) => {
        if (!imageUrls || imageUrls.length === 0) return yPosRef.y;
        let yPos = yPosRef.y;
        const imgWidth = 160, imgHeight = 120;
        const marginX = margin;
        const spacingX = (doc.internal.pageSize.width - margin * 2 - imgWidth * 3) / 2;
        const spacingY = imgHeight + 15;
        let imgCount = 0;

        for (const dataUrl of imageUrls) {
            if (!dataUrl) continue;
            const normalizada = await normalizarImagenParaPDF(dataUrl);
            if (!normalizada) continue;
            const compressedBase64 = await compressImageForPDF(normalizada);
            if (!compressedBase64) continue;

            const col = imgCount % 3;
            const row = Math.floor(imgCount / 3);
            let x = col * (imgWidth + spacingX) + marginX;
            let y = row * spacingY + yPos;

            if (y + imgHeight > pageHeight - margin) {
                doc.addPage();
                yPos = margin;
                imgCount = 0;
                x = marginX;
                y = yPos;
            }

            doc.addImage(compressedBase64, 'JPEG', x, y, imgWidth, imgHeight);
            imgCount++;
        }

        yPosRef.y = yPos + (Math.ceil(imgCount / 3) * spacingY) + 10;
        return yPosRef.y;
    };

    async function addBannerPortada(doc, fechaReporte, yPosRef) {
        const pageWidth = doc.internal.pageSize.width;
        const margin = 40;

        const bannerHeight = 64;
        doc.setFillColor(44, 62, 80);
        doc.rect(0, 0, pageWidth, bannerHeight, 'F');

        doc.setFontSize(20);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(255, 255, 255);
        doc.text('REPORTE DE ACTIVIDADES', pageWidth / 2, 32, { align: 'center' });

        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(189, 213, 234);
        doc.text('Pruebas Microbiológicas', pageWidth / 2, 50, { align: 'center' });

        doc.setFillColor(52, 152, 219);
        doc.rect(0, bannerHeight, pageWidth, 4, 'F');

        yPosRef.y = bannerHeight + 22;

        const logo = await cargarLogo();
        const logoWidth = 40, logoHeight = 40;
        let logoTouched = false;
        if (logo) {
            try {
                doc.addImage(logo.dataUrl, "PNG", margin, yPosRef.y, logoWidth, logoHeight);
                logoTouched = true;
            } catch (e) {}
        }

        let fechaFormateada = 'N/A';
        if (fechaReporte) {
            try {
                const fechaObj = new Date(fechaReporte + 'T00:00:00');
                fechaFormateada = fechaObj.toLocaleDateString('es-ES', {
                    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
                });
                fechaFormateada = fechaFormateada.charAt(0).toUpperCase() + fechaFormateada.slice(1);
            } catch (e) { fechaFormateada = fechaReporte; }
        }

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(120, 130, 140);
        doc.text('Fecha de emisión', pageWidth - margin, yPosRef.y + 10, { align: 'right' });

        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(44, 62, 80);
        doc.text(fechaFormateada, pageWidth - margin, yPosRef.y + 26, { align: 'right' });

        if (logoTouched) yPosRef.y += logoHeight + 14;
        else yPosRef.y += 34;

        doc.setDrawColor(220, 225, 230);
        doc.setLineWidth(0.8);
        doc.line(margin, yPosRef.y, pageWidth - margin, yPosRef.y);
        yPosRef.y += 18;
    }

    async function generarPDFDesdeMetadatos(metadatos, fechaReporte) {
        mostrarOverlay(true);
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'pt', 'letter');
            const margin = 40;
            const pageHeight = doc.internal.pageSize.height;

            let yPosRef = { y: margin };
            await addBannerPortada(doc, fechaReporte, yPosRef);

            for (let i = 0; i < metadatos.length; i++) {
                const item = metadatos[i];

                const ALTO_TITULO = 22 + 15;
                const ALTO_FILA_FOTOS = 120 + 15;
                const ALTURA_MINIMA_EVIDENCIA = ALTO_TITULO + ALTO_FILA_FOTOS + margin;
                const espacioRestante = pageHeight - yPosRef.y;
                const forceNuevaHoja = espacioRestante < ALTURA_MINIMA_EVIDENCIA;

                addSectionTitle(doc, `Evidencia Fotográfica - ${item.lugar || 'Sin lugar'}`, yPosRef, forceNuevaHoja);

                const fotos = [item.foto1, item.foto2].filter(Boolean);
                if (fotos.length > 0) {
                    await addPhotos(doc, fotos, yPosRef, pageHeight, margin);
                } else {
                    doc.setFontSize(10);
                    doc.setTextColor(180, 180, 180);
                    doc.text('Sin fotografías registradas.', margin, yPosRef.y + 12);
                    yPosRef.y += 22;
                }

                if (i < metadatos.length - 1) yPosRef.y += 8;
            }

            addPageFooters(doc);

            const pdfBlob = doc.output('blob');
            const fechaFormateada = fechaReporte.split('-').reverse().join('-');
            const nombrePDF = `${fechaFormateada} - Registro de Pruebas Microbiológicas.pdf`;

            pdfGeneradoBlob = pdfBlob;
            pdfGeneradoNombre = nombrePDF;

            const link = document.createElement('a');
            link.href = URL.createObjectURL(pdfBlob);
            link.download = nombrePDF;
            link.click();
            URL.revokeObjectURL(link.href);

            Swal.fire('PDF Generado', 'Reporte generado exitosamente. Puedes subirlo con el botón "Subir Reporte".', 'success');
        } catch (e) {
            console.error(e);
            Swal.fire('Error', 'No se pudo generar el reporte.', 'error');
        }
        mostrarOverlay(false);
    }

    async function procesarGeneracionPDF() {
        if (!datosVerificados) {
            Swal.fire('Verifica primero', 'Debes verificar los datos antes de generar el reporte.', 'warning');
            return;
        }
        if (metadatosCargados.length === 0) {
            Swal.fire('Error', 'No hay datos cargados.', 'warning');
            return;
        }
        const fechaReporte = $('fechaReporteUnir').value;
        if (!fechaReporte) {
            Swal.fire('Error', 'Selecciona una fecha para el reporte.', 'warning');
            return;
        }

        const ordenLugares = {};
        lugaresCache.forEach((l, idx) => { ordenLugares[l] = idx; });
        const sorted = [...metadatosCargados].sort((a, b) => {
            const idxA = ordenLugares[a.lugar] !== undefined ? ordenLugares[a.lugar] : 9999;
            const idxB = ordenLugares[b.lugar] !== undefined ? ordenLugares[b.lugar] : 9999;
            return idxA - idxB;
        });

        const mapa = {};
        sorted.forEach(m => {
            if (!mapa[m.lugar] || (m.timestamp || 0) > (mapa[m.lugar].timestamp || 0)) {
                mapa[m.lugar] = m;
            }
        });
        const unicos = Object.values(mapa);

        if (unicos.length === 0) {
            Swal.fire('Sin datos', 'No hay datos válidos.', 'info');
            return;
        }

        await generarPDFDesdeMetadatos(unicos, fechaReporte);
    }

    // =========================================================================
    // SUBIR REPORTE
    // =========================================================================
    async function subirReporte() {
        if (!datosVerificados) {
            Swal.fire('Verifica primero', 'Debes verificar los datos antes de subir el reporte.', 'warning');
            return;
        }
        if (metadatosCargados.length === 0) {
            Swal.fire('Error', 'No hay datos cargados.', 'warning');
            return;
        }
        const fechaReporte = $('fechaReporteUnir').value;
        if (!fechaReporte) {
            Swal.fire('Error', 'Selecciona una fecha para el reporte.', 'warning');
            return;
        }

        mostrarOverlay(true);
        try {
            const ordenLugares = {};
            lugaresCache.forEach((l, idx) => { ordenLugares[l] = idx; });
            const sorted = [...metadatosCargados].sort((a, b) => {
                const idxA = ordenLugares[a.lugar] !== undefined ? ordenLugares[a.lugar] : 9999;
                const idxB = ordenLugares[b.lugar] !== undefined ? ordenLugares[b.lugar] : 9999;
                return idxA - idxB;
            });

            const mapa = {};
            sorted.forEach(m => {
                if (!mapa[m.lugar] || (m.timestamp || 0) > (mapa[m.lugar].timestamp || 0)) {
                    mapa[m.lugar] = m;
                }
            });
            const unicos = Object.values(mapa);

            if (unicos.length === 0) {
                Swal.fire('Sin datos', 'No hay datos válidos.', 'info');
                mostrarOverlay(false);
                return;
            }

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'pt', 'letter');
            const margin = 40;
            const pageHeight = doc.internal.pageSize.height;
            let yPosRef = { y: margin };

            await addBannerPortada(doc, fechaReporte, yPosRef);

            for (let i = 0; i < unicos.length; i++) {
                const item = unicos[i];

                const ALTO_TITULO = 22 + 15;
                const ALTO_FILA_FOTOS = 120 + 15;
                const ALTURA_MINIMA_EVIDENCIA = ALTO_TITULO + ALTO_FILA_FOTOS + margin;
                const espacioRestante = pageHeight - yPosRef.y;
                const forceNuevaHoja = espacioRestante < ALTURA_MINIMA_EVIDENCIA;

                addSectionTitle(doc, `Evidencia Fotográfica - ${item.lugar || 'Sin lugar'}`, yPosRef, forceNuevaHoja);

                const fotos = [item.foto1, item.foto2].filter(Boolean);
                if (fotos.length > 0) {
                    await addPhotos(doc, fotos, yPosRef, pageHeight, margin);
                } else {
                    doc.setFontSize(10);
                    doc.setTextColor(180, 180, 180);
                    doc.text('Sin fotografías registradas.', margin, yPosRef.y + 12);
                    yPosRef.y += 22;
                }

                if (i < unicos.length - 1) yPosRef.y += 8;
            }

            addPageFooters(doc);

            const pdfBlob = doc.output('blob');
            const fechaFormateada = fechaReporte.split('-').reverse().join('-');
            const nombrePDF = `${fechaFormateada} - Registro de Pruebas Microbiológicas.pdf`;

            const reader = new FileReader();
            const base64Promise = new Promise((resolve, reject) => {
                reader.onload = () => resolve(reader.result.split(',')[1]);
                reader.onerror = reject;
                reader.readAsDataURL(pdfBlob);
            });
            const pdfBase64 = await base64Promise;

            let reporteId = sessionStorage.getItem('micro_reporteId');
            if (!reporteId) {
                reporteId = 'MICRO-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10).toUpperCase();
                sessionStorage.setItem('micro_reporteId', reporteId);
            }

            const requestData = {
                tipoActividad: TIPO_MICRO,
                reporteId: reporteId,
                fecha: fechaReporte,
                nombreArchivo: nombrePDF,
                pdfBase64: pdfBase64
            };

            await fetch(SCRIPT_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestData)
            });

            Swal.fire({
                title: '✅ Reporte subido',
                text: `El reporte "${nombrePDF}" se ha subido correctamente al historial.`,
                icon: 'success'
            });

            pdfGeneradoBlob = null;
            pdfGeneradoNombre = '';
            datosVerificados = false;
            actualizarEstadoBotonesUnir();
            sessionStorage.removeItem('micro_reporteId');

        } catch(e) {
            console.error(e);
            Swal.fire('Error', 'No se pudo subir el reporte. Intenta nuevamente.', 'error');
        }
        mostrarOverlay(false);
    }

    // =========================================================================
    // LISTADO
    // =========================================================================
    async function descargarListado() {
        try {
            mostrarOverlay(true);
            const resp = await fetch(SCRIPT_URL_LISTADO);
            const data = await resp.json();
            if (!data || !data.lugares || !Array.isArray(data.lugares)) {
                mostrarOverlay(false);
                Swal.fire('⚠️ Respuesta inválida', 'El servidor no devolvió un listado válido.', 'warning');
                return;
            }
            if (data.lugares.length === 0) {
                mostrarOverlay(false);
                Swal.fire('📭 Listado vacío', 'No hay lugares disponibles en el servidor.', 'info');
                return;
            }
            await db.lugares.clear();
            await db.lugares.bulkAdd(data.lugares.map(n => ({ nombre: n })));
            lugaresCache = data.lugares;
            actualizarSelectLugares();
            actualizarContadores();
            const alerta = $('alertaListado');
            if (alerta) alerta.classList.remove('visible');
            Swal.fire({ title: '✅ Listado actualizado', text: `${lugaresCache.length} lugares cargados.`, icon: 'success', timer: 2000, showConfirmButton: false });
        } catch (e) {
            console.error(e);
            Swal.fire('Error', 'No se pudo obtener el listado.', 'error');
        }
        mostrarOverlay(false);
    }

    async function borrarListado() {
        if (lugaresCache.length === 0) {
            Swal.fire('Sin listado', 'No hay ningún listado cargado actualmente.', 'info');
            return;
        }
        if (tieneProgreso()) {
            const adv = await Swal.fire({ title: '⚠️ Tienes un registro en progreso', text: 'Si borras el listado se perderá el lugar seleccionado y las fotos no confirmadas.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Continuar', cancelButtonText: 'Cancelar', confirmButtonColor: '#e74c3c' });
            if (!adv.isConfirmed) return;
        }
        const confirm = await Swal.fire({ title: '¿Borrar listado?', html: `Se eliminarán <strong>${lugaresCache.length} lugares</strong> del listado.<br><br>Los reportes guardados <strong>no se verán afectados</strong>.`, icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí, borrar', cancelButtonText: 'Cancelar', confirmButtonColor: '#e74c3c' });
        if (!confirm.isConfirmed) return;
        try {
            await db.lugares.clear();
            lugaresCache = [];
            limpiarFotosSinConfirmar();
            $('selectLugar').value = '';
            currentLugar = '';
            editandoId = null;
            await db.estadoTemp.clear();
            actualizarSelectLugares();
            actualizarContadores();
            validarFormulario();
            const alerta = $('alertaListado');
            if (alerta) alerta.classList.add('visible');
            Swal.fire({ title: '🗑️ Listado borrado', text: 'El listado ha sido eliminado.', icon: 'success', timer: 2500, showConfirmButton: false });
        } catch (e) {
            console.error(e);
            Swal.fire('Error', 'No se pudo borrar el listado.', 'error');
        }
    }

    async function abrirMenuListado() {
        const total = lugaresCache.length;
        const result = await Swal.fire({
            title: '📋 Gestión del Listado',
            html: `
                <div style="text-align:left; font-size:0.9rem; line-height:1.7; color:#555;">
                    <div style="background:#f0f7ff; padding:10px 14px; border-radius:8px; margin-bottom:14px;">
                        <strong>Lugares cargados actualmente:</strong> ${total}
                    </div>
                    <div>¿Qué deseas hacer?</div>
                </div>
            `,
            icon: 'info',
            showDenyButton: true,
            showCloseButton: true,
            confirmButtonText: '<i class="fas fa-sync-alt"></i> Actualizar Listado',
            denyButtonText: '<i class="fas fa-trash-alt"></i> Borrar Listado',
            confirmButtonColor: '#2ecc71',
            denyButtonColor: '#e74c3c'
        });
        if (result.isConfirmed) await descargarListado();
        else if (result.isDenied) await borrarListado();
    }

    async function cargarLugaresDesdeDB() {
        const l = await db.lugares.toArray();
        if (l.length > 0) {
            lugaresCache = l.map(item => item.nombre);
            actualizarSelectLugares();
            actualizarContadores();
            const alerta = $('alertaListado');
            if (alerta) alerta.classList.remove('visible');
        } else {
            const alerta = $('alertaListado');
            if (alerta) alerta.classList.add('visible');
        }
    }

    function actualizarSelectLugares() {
        const sel = $('selectLugar');
        if (!sel) return;
        const valorActual = sel.value;
        sel.innerHTML = '<option value="">-- Seleccionar --</option>';
        lugaresCache.forEach(n => {
            const opt = document.createElement('option');
            opt.value = n;
            opt.textContent = n;
            sel.appendChild(opt);
        });
        if (valorActual && lugaresCache.includes(valorActual)) sel.value = valorActual;
        else sel.value = '';
        validarFormulario();
    }

    // =========================================================================
    // REPORTES
    // =========================================================================
    async function cargarReportes() {
        reportesCache = await db.reportes.orderBy('id').reverse().toArray();
        renderListaReportes();
        actualizarContadores();
    }

    function renderListaReportes() {
        const container = $('listaReportesContainer');
        if (!container) return;
        const filtro = ($('filterReportes')?.value || '').toLowerCase().trim();
        let filtrados = reportesCache;
        if (filtro) filtrados = reportesCache.filter(r => (r.lugar || '').toLowerCase().includes(filtro));
        if (filtrados.length === 0) {
            container.innerHTML = '<div style="color:#7f8c8d;font-size:0.9rem;padding:10px 0;">No hay reportes.</div>';
            return;
        }
        let html = '';
        filtrados.forEach(r => {
            const fecha = r.fecha || '--';
            const lugar = r.lugar || 'Sin lugar';
            const fotosCount = (r.foto1 ? 1 : 0) + (r.foto2 ? 1 : 0);
            html += `
                <div class="reporte-item" id="rep-${r.id}">
                    <div><div class="lugar">${lugar}</div>
                    <div class="meta"><span><i class="far fa-calendar-alt"></i> ${formatearFecha(fecha)}</span>
                    <span><i class="fas fa-images"></i> ${fotosCount}/2 fotos</span></div></div>
                    <div class="acciones">
                        <button onclick="editarReporte(${r.id})" title="Editar"><i class="fas fa-edit" style="color:var(--secondary-color);"></i></button>
                        <button onclick="eliminarReporte(${r.id})" title="Eliminar"><i class="fas fa-trash-alt" style="color:var(--accent-color);"></i></button>
                    </div>
                </div>
            `;
        });
        container.innerHTML = html;
    }

    function tieneProgreso() { return fotosTemp[1] || fotosTemp[2] || $('selectLugar').value; }

    async function guardarRegistro() {
        const lugar = $('selectLugar').value;
        if (!lugar) { Swal.fire('Falta lugar', 'Selecciona un lugar.', 'warning'); return; }
        const foto1 = fotosTemp[1], foto2 = fotosTemp[2];
        if (!foto1 && !foto2) { Swal.fire('Faltan fotos', 'Debes tomar al menos una foto.', 'warning'); return; }
        if (editandoId) { await db.reportes.delete(editandoId); editandoId = null; } else {
            const existente = await db.reportes.where('lugar').equals(lugar).first();
            if (existente) {
                const confirm = await Swal.fire({ title: '¿Sobrescribir?', text: `Ya existe un reporte para "${lugar}". ¿Reemplazar?`, icon: 'question', showCancelButton: true, confirmButtonText: 'Sí, reemplazar', cancelButtonText: 'Cancelar' });
                if (!confirm.isConfirmed) return;
                await db.reportes.delete(existente.id);
            }
        }
        const fechaActual = setFechaHoy();
        const registro = { lugar, fecha: fechaActual, foto1: foto1 || null, foto2: foto2 || null, timestamp: Date.now() };
        await db.reportes.add(registro);
        limpiarFotosSinConfirmar();
        $('selectLugar').value = '';
        currentLugar = '';
        editandoId = null;
        validarFormulario();
        await db.estadoTemp.clear();
        await cargarReportes();
        actualizarContadores();
        Swal.fire('Guardado', `Reporte para "${lugar}" guardado.`, 'success');
    }

    function limpiarFotosSinConfirmar() {
        for (let i = 1; i <= 2; i++) {
            fotosTemp[i] = null;
            const preview = $(`preview-foto-${i}`);
            if (preview) preview.innerHTML = '';
            const contador = document.querySelector(`.evidencia-contador[data-count-for="preview-foto-${i}"]`);
            if (contador) {
                contador.textContent = '0';
                contador.classList.remove('activo');
            }
            const bloque = $(`bloque-foto-${i}`);
            if (bloque) bloque.classList.remove('has-fotos');
        }
    }

    async function eliminarReporte(id) {
        const confirm = await Swal.fire({ title: '¿Eliminar reporte?', text: 'Esta acción no se puede deshacer.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar' });
        if (confirm.isConfirmed) { await db.reportes.delete(id); await cargarReportes(); actualizarContadores(); }
    }

    async function eliminarTodosReportes() {
        const count = await db.reportes.count();
        if (count === 0) { Swal.fire('Sin reportes', 'No hay reportes.', 'info'); return; }
        const confirm = await Swal.fire({ title: '¿Eliminar todos?', text: `Se eliminarán ${count} reportes.`, icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí, eliminar todo', cancelButtonText: 'Cancelar' });
        if (confirm.isConfirmed) { await db.reportes.clear(); await cargarReportes(); actualizarContadores(); Swal.fire('Eliminados', 'Todos los reportes han sido eliminados.', 'success'); }
    }

    async function editarReporte(id) {
        if (tieneProgreso()) {
            const confirm = await Swal.fire({ title: '¿Perder progreso?', text: 'Tienes un registro en progreso. ¿Deseas continuar?', icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí, continuar', cancelButtonText: 'Cancelar' });
            if (!confirm.isConfirmed) return;
        }
        const reporte = await db.reportes.get(id);
        if (!reporte) return;
        limpiarFotosSinConfirmar();
        $('selectLugar').value = reporte.lugar;
        currentLugar = reporte.lugar;
        for (let i = 1; i <= 2; i++) {
            const key = `foto${i}`;
            if (reporte[key]) {
                fotosTemp[i] = reporte[key];
                const previewContainer = $(`preview-foto-${i}`);
                const contador = document.querySelector(`.evidencia-contador[data-count-for="preview-foto-${i}"]`);
                const bloque = $(`bloque-foto-${i}`);
                if (previewContainer) {
                    previewContainer.innerHTML = `
                        <div class="image-preview-item">
                            <img src="${reporte[key]}" alt="Foto ${i}" onclick="abrirVistaPreviaFoto(${i})" loading="lazy" decoding="async">
                            <button type="button" class="thumb-action-btn thumb-retake" onclick="event.stopPropagation(); retomarFoto(${i})" title="Volver a tomar">
                                <i class="fas fa-redo"></i>
                            </button>
                        </div>
                    `;
                }
                if (contador) { contador.textContent = '1'; contador.classList.add('activo'); }
                if (bloque) bloque.classList.add('has-fotos');
            }
        }
        editandoId = id;
        validarFormulario();
        guardarEstadoLocal();
        Swal.fire('Editando', `Editando reporte de "${reporte.lugar}". Modifica y guarda.`, 'info');
        document.getElementById('formulario').scrollIntoView({ behavior: 'smooth' });
    }

    // =========================================================================
    // CÁMARA
    // =========================================================================
    function dispararCamara(idx) {
        if (fotosTemp[idx]) return;
        openCameraModal(idx);
    }

    async function retomarFoto(idx) {
        const confirm = await Swal.fire({
            title: '¿Volver a tomar la foto?',
            text: 'La foto actual se perderá y se abrirá la cámara nuevamente.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, volver a tomar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#3498db'
        });
        if (!confirm.isConfirmed) return;
        fotosTemp[idx] = null;
        const previewContainer = $(`preview-foto-${idx}`);
        if (previewContainer) previewContainer.innerHTML = '';
        const contador = document.querySelector(`.evidencia-contador[data-count-for="preview-foto-${idx}"]`);
        if (contador) { contador.textContent = '0'; contador.classList.remove('activo'); }
        const bloque = $(`bloque-foto-${idx}`);
        if (bloque) bloque.classList.remove('has-fotos');
        validarFormulario();
        guardarEstadoLocal();
        openCameraModal(idx);
    }

    async function eliminarFoto(idx) {
        const confirm = await Swal.fire({
            title: '¿Eliminar foto?',
            text: 'Esta acción no se puede deshacer.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });
        if (!confirm.isConfirmed) return;
        fotosTemp[idx] = null;
        const previewContainer = $(`preview-foto-${idx}`);
        const contador = document.querySelector(`.evidencia-contador[data-count-for="preview-foto-${idx}"]`);
        const bloque = $(`bloque-foto-${idx}`);
        if (previewContainer) previewContainer.innerHTML = '';
        if (contador) { contador.textContent = '0'; contador.classList.remove('activo'); }
        if (bloque) bloque.classList.remove('has-fotos');
        validarFormulario();
        guardarEstadoLocal();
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

    function openCameraModal(idx) {
        currentPreviewIdx = idx;
        fotoPendientePreview = null;
        zoomLevel = 1;
        flashOn = false;
        torchSupported = false;
        isMobileDevice = esDispositivoMovil();
        currentFacingMode = 'environment';

        if (esIOS() && estaEnPWAInstalada()) {
            dispararInputNativo(idx);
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
            currentPreviewIdx = null;
        }, { once: true });

        cameraModal.show();
        setTimeout(async () => {
            await initializeCamera();
            addTouchZoomEvents();
        }, 0);
    }

    function dispararInputNativo(idx) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.capture = 'environment';
        input.style.display = 'none';
        document.body.appendChild(input);
        input.addEventListener('change', function() {
            if (this.files && this.files[0]) {
                const file = this.files[0];
                const reader = new FileReader();
                reader.onload = async function(e) {
                    const base64Data = await compressImage(e.target.result, 0.92, 2400);
                    const finalData = await normalizarAJPEG(base64Data);
                    aplicarFotoCapturada(idx, finalData);
                };
                reader.readAsDataURL(file);
            }
            document.body.removeChild(input);
        });
        input.click();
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
        const idx = currentPreviewIdx;
        fotoPendientePreview = null;
        const imgPreview = document.getElementById('foto-capturada-preview');
        imgPreview.src = '';
        imgPreview.style.display = 'none';
        const camModal = bootstrap.Modal.getInstance(document.getElementById('cameraModal'));
        if (camModal) camModal.hide();
        try {
            const base64Data = await compressImage(base64Captura, 0.92, 2400);
            aplicarFotoCapturada(idx, base64Data);
        } catch (err) {
            console.error('Error aceptando foto:', err);
            Swal.fire('Error', 'No se pudo guardar la foto capturada.', 'error');
        }
    }

    function aplicarFotoCapturada(idx, base64Data) {
        if (idx === null || idx === undefined) return;
        fotosTemp[idx] = base64Data;
        const previewContainer = $(`preview-foto-${idx}`);
        const contador = document.querySelector(`.evidencia-contador[data-count-for="preview-foto-${idx}"]`);
        const bloque = $(`bloque-foto-${idx}`);
        if (previewContainer) {
            previewContainer.innerHTML = `
                <div class="image-preview-item">
                    <img src="${base64Data}" alt="Foto ${idx}" onclick="abrirVistaPreviaFoto(${idx})" loading="lazy" decoding="async">
                    <button type="button" class="thumb-action-btn thumb-retake" onclick="event.stopPropagation(); retomarFoto(${idx})" title="Volver a tomar">
                        <i class="fas fa-redo"></i>
                    </button>
                </div>
            `;
        }
        if (contador) { contador.textContent = '1'; contador.classList.add('activo'); }
        if (bloque) bloque.classList.add('has-fotos');
        validarFormulario();
        guardarEstadoLocal();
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

    // =========================================================================
    // VISTA PREVIA DE FOTO INDIVIDUAL
    // =========================================================================
    async function abrirVistaPreviaFoto(idx) {
        if (!fotosTemp[idx]) return;
        const etiqueta = idx === 1 ? 'Proceso de Limpieza' : 'Prueba Microbiológica';

        if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
            window.PibrisaUI.openPhotoViewer([fotosTemp[idx]], 0, etiqueta, {
                icon: 'fas fa-camera',
                useNativeOverlay: true,
                extraButtons: [
                    {
                        id: 'retomar',
                        icon: 'fas fa-camera-rotate',
                        title: 'Retomar foto',
                        onClick: async ({ close }) => {
                            close();
                            await retomarFoto(idx);
                        }
                    }
                ]
            });
        }
    }

    // =========================================================================
    // DRAG & DROP en bloques de evidencia
    // =========================================================================
    function setupEvidenciaDragDrop(idx) {
        const bloque = document.getElementById(`bloque-foto-${idx}`);
        const dropzone = document.getElementById(`dropzone-foto-${idx}`);
        if (!bloque || !dropzone) return;

        dropzone.addEventListener('click', function(e) {
            e.preventDefault();
            dispararCamara(idx);
        });

        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
            bloque.addEventListener(evt, e => { e.preventDefault(); e.stopPropagation(); }, false);
        });
        ['dragenter', 'dragover'].forEach(evt => {
            bloque.addEventListener(evt, function() { this.classList.add('drag-over'); }, false);
        });
        ['dragleave', 'drop'].forEach(evt => {
            bloque.addEventListener(evt, function() { this.classList.remove('drag-over'); }, false);
        });
        bloque.addEventListener('drop', async function(e) {
            const dt = e.dataTransfer;
            if (!dt || !dt.files || dt.files.length === 0) return;
            const file = dt.files[0];
            if (!file.type.match('image.*')) {
                Swal.fire('Tipo inválido', 'Solo se aceptan imágenes.', 'warning');
                return;
            }
            try {
                const base64Data = await compressImage(file, 0.92, 2400);
                const finalData = await normalizarAJPEG(base64Data);
                aplicarFotoCapturada(idx, finalData);
            } catch (err) {
                console.error('Error procesando archivo arrastrado:', err);
                Swal.fire('Error', 'No se pudo procesar la imagen.', 'error');
            }
        }, false);
    }

    // =========================================================================
    // FORMULARIO
    // =========================================================================
    function validarFormulario() {
        const lugar = $('selectLugar').value;
        const contLugar = $('container-lugar');
        if (contLugar) {
            if (lugar) { contLugar.classList.add('valid'); contLugar.classList.remove('invalid', 'neutral'); }
            else { contLugar.classList.add('invalid'); contLugar.classList.remove('valid', 'neutral'); }
        }
        const hasFoto = fotosTemp[1] || fotosTemp[2];
        const contFotos = $('container-fotos');
        if (contFotos) {
            if (hasFoto) { contFotos.classList.add('valid'); contFotos.classList.remove('invalid', 'neutral'); }
            else { contFotos.classList.add('invalid'); contFotos.classList.remove('valid', 'neutral'); }
        }
    }

    async function limpiarFormulario() {
        if (tieneProgreso()) {
            const confirm = await Swal.fire({ title: '¿Limpiar formulario?', text: 'Se perderá el progreso.', icon: 'question', showCancelButton: true, confirmButtonText: 'Sí, limpiar', cancelButtonText: 'Cancelar' });
            if (!confirm.isConfirmed) return;
        }
        limpiarFotosSinConfirmar();
        $('selectLugar').value = '';
        currentLugar = '';
        editandoId = null;
        validarFormulario();
        await db.estadoTemp.clear();
    }

    async function guardarEstadoLocal() {
        try {
            const estado = { lugar: $('selectLugar').value, fotos: fotosTemp, editandoId: editandoId, timestamp: Date.now() };
            await db.estadoTemp.clear();
            await db.estadoTemp.add(estado);
        } catch(e) { console.warn('Error guardando estado temporal:', e); }
    }

    async function restaurarEstadoLocal() {
        try {
            const temp = await db.estadoTemp.toArray();
            if (temp.length === 0) return;
            const estado = temp[temp.length - 1];
            if (estado.lugar && lugaresCache.includes(estado.lugar)) {
                $('selectLugar').value = estado.lugar;
                currentLugar = estado.lugar;
            }
            if (estado.fotos) {
                for (let i = 1; i <= 2; i++) {
                    if (estado.fotos[i]) {
                        aplicarFotoCapturada(i, estado.fotos[i]);
                    }
                }
            }
            if (estado.editandoId) editandoId = estado.editandoId;
            validarFormulario();
        } catch(e) { console.warn('Error restaurando estado temporal:', e); }
    }

    // =========================================================================
    // EXPORTAR METADATOS
    // =========================================================================
    async function exportarMetadatos() {
        const reportes = await db.reportes.toArray();
        if (reportes.length === 0) { Swal.fire('Sin datos', 'No hay reportes para exportar.', 'info'); return; }
        mostrarOverlay(true);
        try {
            const metadatos = reportes.map(r => ({
                lugar: r.lugar, fecha: r.fecha, timestamp: r.timestamp,
                foto1: r.foto1 || null, foto2: r.foto2 || null
            }));
            const dataStr = JSON.stringify(metadatos, null, 2);
            const blob = new Blob([dataStr], { type: 'text/plain' });
            const nombreArchivo = `metadatos_${new Date().toISOString().slice(0,10)}.txt`;
            const archivo = new File([blob], nombreArchivo, { type: 'text/plain' });
            mostrarOverlay(false);

            if (navigator.share && navigator.canShare && navigator.canShare({ files: [archivo] })) {
                try {
                    await navigator.share({ files: [archivo], title: 'Metadatos de Pruebas Microbiológicas', text: `Archivo generado el ${new Date().toLocaleDateString()}.` });
                    Swal.fire({ icon: 'success', title: '¡Compartido!', text: 'El archivo fue compartido.', timer: 2000, showConfirmButton: false });
                } catch (err) {
                    if (err && err.name === 'AbortError') return;
                    descargarBlob(blob, nombreArchivo);
                }
            } else {
                const result = await Swal.fire({
                    title: 'Archivo generado',
                    html: `Se ha generado <strong>${nombreArchivo}</strong>.<br><br>¿Deseas descargarlo?`,
                    icon: 'success', showCancelButton: true,
                    confirmButtonText: '<i class="fas fa-download"></i> Descargar', cancelButtonText: 'Cerrar', confirmButtonColor: '#3498db'
                });
                if (result.isConfirmed) {
                    descargarBlob(blob, nombreArchivo);
                    Swal.fire({ icon: 'success', title: '¡Descargado!', text: 'El archivo se ha descargado.', timer: 1800, showConfirmButton: false });
                }
            }
        } catch(e) {
            console.error(e);
            mostrarOverlay(false);
            Swal.fire('Error', 'No se pudieron exportar los metadatos.', 'error');
        }
    }

    function descargarBlob(blob, nombreArchivo) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = nombreArchivo;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function mostrarAyuda() {
        Swal.fire({
            title: '📖 Guía de Uso',
            html: `
                <div style="text-align:left;font-size:0.9rem;line-height:1.8;color:#555;">
                    <div><strong>1.</strong> Descarga el <strong>listado de lugares</strong> con el botón "Listado".</div>
                    <div><strong>2.</strong> Selecciona un <strong>lugar</strong> y toma las <strong>2 fotos</strong> (Proceso de Limpieza y Prueba Microbiológica).</div>
                    <div><strong>3.</strong> Presiona <strong>"Guardar Prueba"</strong>.</div>
                    <div><strong>4.</strong> <strong>"Generar Datos"</strong> genera un archivo TXT con metadatos que puedes compartir.</div>
                    <div><strong>5.</strong> <strong>"Generar Reporte"</strong> permite subir archivos TXT, ver vista previa, editar/eliminar, verificar y generar el reporte.</div>
                    <div><strong>6.</strong> <strong>"Subir Reporte"</strong> genera el PDF y lo sube directamente a la nube, registrando en el historial.</div>
                    <div style="margin-top:10px;background:#f0f7ff;padding:10px;border-radius:6px;">
                        <strong>💡</strong> Los datos se guardan automáticamente en tu navegador.
                    </div>
                </div>
            `,
            icon: 'info', confirmButtonText: 'Entendido', confirmButtonColor: '#3498db'
        });
    }

    async function abrirVistaPreviaReportes() {
        const reportes = await db.reportes.toArray();
        if (reportes.length === 0) {
            Swal.fire({ title: 'Sin reportes', text: 'No hay reportes guardados para mostrar.', icon: 'info', confirmButtonText: 'Entendido' });
            return;
        }
        const ordenLugares = {};
        lugaresCache.forEach((l, idx) => { ordenLugares[l] = idx; });
        const sorted = [...reportes].sort((a, b) => {
            const idxA = ordenLugares[a.lugar] !== undefined ? ordenLugares[a.lugar] : 9999;
            const idxB = ordenLugares[b.lugar] !== undefined ? ordenLugares[b.lugar] : 9999;
            return idxA - idxB;
        });
        const conteo = {};
        reportes.forEach(r => { if (r.lugar) conteo[r.lugar] = (conteo[r.lugar] || 0) + 1; });
        let itemsHtml = '';
        sorted.forEach((item, index) => {
            const esDuplicado = conteo[item.lugar] > 1;
            const dupBadge = esDuplicado ? `<span class="dup-badge">DUPLICADO</span>` : '';
            const fotosHtml = `
                <div class="preview-fotos">
                    <div class="foto-group">
                        <span>Proceso</span>
                        ${item.foto1 ? `<img src="${item.foto1}" alt="proceso" onclick="verFotoAmpliada(event, '${item.foto1}')" loading="lazy" decoding="async">` : `<span class="no-foto">Sin foto</span>`}
                    </div>
                    <div class="foto-group">
                        <span>Prueba</span>
                        ${item.foto2 ? `<img src="${item.foto2}" alt="prueba" onclick="verFotoAmpliada(event, '${item.foto2}')" loading="lazy" decoding="async">` : `<span class="no-foto">Sin foto</span>`}
                    </div>
                </div>
            `;
            itemsHtml += `
                <div class="preview-item" style="margin-bottom:8px;">
                    <div class="preview-header">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; flex:1;">
                            <span class="preview-lugar" style="cursor:default;">${index + 1}. ${item.lugar || 'Sin lugar'} ${dupBadge}</span>
                        </div>
                    </div>
                    ${fotosHtml}
                </div>
            `;
        });
        Swal.fire({
            title: '📋 Vista Previa de Reportes',
            html: `
                <div style="text-align:left; font-size:0.85rem; color:#555; margin-bottom:8px;">
                    <strong>${reportes.length}</strong> reporte${reportes.length !== 1 ? 's' : ''} guardado${reportes.length !== 1 ? 's' : ''}.
                </div>
                <div class="preview-list" style="max-height:60vh; overflow-y:auto; text-align:left; padding:6px;">
                    ${itemsHtml}
                </div>
            `,
            width: '720px', showCloseButton: true, showConfirmButton: false, showCancelButton: false, allowOutsideClick: true
        });
    }

    // =========================================================================
    // INIT
    // =========================================================================
    window.addEventListener('DOMContentLoaded', async function() {
        await cargarLugaresDesdeDB();
        await cargarReportes();
        await restaurarEstadoLocal();
        actualizarContadores();
        validarFormulario();
        initUnirForm();
        $('formularioUnir').style.display = 'none';
        $('selectLugar').addEventListener('change', function() { currentLugar = this.value; validarFormulario(); guardarEstadoLocal(); });
        setInterval(guardarEstadoLocal, 5000);
        await cargarMetadatosTemp();

        // Drag & drop para los bloques de evidencia
        setupEvidenciaDragDrop(1);
        setupEvidenciaDragDrop(2);

        // Eventos de cámara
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
