
// =========================================================================
// CONFIGURACIÓN CENTRALIZADA
// =========================================================================

const SESSION_KEY = 'actividadesSessionData';
const DB_NAME = 'ActividadesAppDB';
const STORE_NAME = 'images';
const STORE_PENDING = 'pending_reports';
const STORE_SESSION = 'sessionData';
const SESSION_KEY_DB = 'currentSession';

const SCRIPT_URL = window.PIBRISA_ENDPOINTS.REPORTES_ENVIO;

const PREVIEW_SIMPLE = 'preview-actividad';
const PREVIEW_ANTES = 'preview-antes';
const PREVIEW_DESPUES = 'preview-despues';
const PREVIEW_OBSERVACIONES = 'preview-observaciones';
const PREVIEW_TICKET_DETALLE = 'preview-ticket-detalle';
const PREVIEW_BITACORAS = 'preview-bitacoras';
const PREVIEW_RESPALDO = 'preview-respaldo';

const TIPO_SHAMPUSEADO = 'Shampuseado de Alfombras';
const TIPO_CAPACITACIONES = 'Capacitaciones';
const TIPO_TICKETS = 'Cierre de Tickets';
const TIPO_RPBI = 'Recolección de RPBI';


let db;
let selectedFiles = {};
let reporteIdSesion = null;

let listasAsistencia = [];
let contadorListaId = 1;

let $form, $fechaInput, $tipoActividadSelect, $descripcionInput, logoBase64_Cache = null;
let currentPhotoPreview = null;
let isSyncing = false;

let modoDeteccionActivo = false;
let gruposDuplicadosGlobal = [];
let seleccionParaEliminar = new Set();
let umbralSimilitud = 10;

// =========================================================================
// HELPERS
// =========================================================================

function generarReporteId() {
    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 10).toUpperCase();
    return `ACT-${ts}-${rand}`;
}

function obtenerOCrearReporteIdSesion() {
    if (!reporteIdSesion) reporteIdSesion = generarReporteId();
    return reporteIdSesion;
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = (error) => reject(error);
        reader.readAsDataURL(file);
    });
}

function showLoadingOverlay(message = "Por favor espera un momento...", subMessage = "") {
    const overlay = document.getElementById('overlay');
    const loadingMessage = document.getElementById('loadingMessage');
    if (loadingMessage) {
        loadingMessage.querySelector('h4').textContent = message;
        if (subMessage) {
            loadingMessage.querySelector('p').textContent = subMessage;
            loadingMessage.querySelector('p').style.display = 'block';
        } else {
            loadingMessage.querySelector('p').style.display = 'none';
        }
    }
    overlay.style.display = 'flex';
}

function hideLoadingOverlay() {
    document.getElementById('overlay').style.display = 'none';
}

// =========================================================================
// INDEXEDDB
// =========================================================================

function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 3);
        request.onupgradeneeded = function(event) {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
            if (!db.objectStoreNames.contains(STORE_PENDING)) db.createObjectStore(STORE_PENDING, { keyPath: 'id', autoIncrement: true });
            if (!db.objectStoreNames.contains(STORE_SESSION)) db.createObjectStore(STORE_SESSION, { keyPath: 'id' });
        };
        request.onsuccess = function(event) {
            db = event.target.result;
            actualizarContadorPendientes();
            resolve(db);
        };
        request.onerror = function(event) {
            reject(event.target.error);
        };
    });
}

function saveDataToStoreSession(key, data) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('DB no inicializada');
        const tx = db.transaction([STORE_SESSION], 'readwrite');
        const request = tx.objectStore(STORE_SESSION).put({ id: key, data });
        request.onsuccess = () => resolve();
        request.onerror = (e) => reject(e.target.error);
    });
}

function getDataFromStoreSession(key) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('DB no inicializada');
        const tx = db.transaction([STORE_SESSION], 'readonly');
        const request = tx.objectStore(STORE_SESSION).get(key);
        request.onsuccess = (e) => resolve(e.target.result ? e.target.result.data : null);
        request.onerror = (e) => reject(e.target.error);
    });
}

function deleteDataFromStoreSession(key) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('DB no inicializada');
        const tx = db.transaction([STORE_SESSION], 'readwrite');
        const request = tx.objectStore(STORE_SESSION).delete(key);
        request.onsuccess = () => resolve();
        request.onerror = (e) => reject(e.target.error);
    });
}

function saveImageToDB(base64Data) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('La base de datos no está inicializada.');
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const request = tx.objectStore(STORE_NAME).add({ image: base64Data });
        request.onsuccess = (e) => resolve(e.target.result);
        request.onerror = (e) => reject(e.target.error);
    });
}

function getImageFromDB(id) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('La base de datos no está inicializada.');
        const tx = db.transaction([STORE_NAME], 'readonly');
        const request = tx.objectStore(STORE_NAME).get(id);
        request.onsuccess = (e) => resolve(e.target.result ? e.target.result.image : null);
        request.onerror = (e) => reject(e.target.error);
    });
}

function deleteImageFromDB(id) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('La base de datos no está inicializada.');
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const request = tx.objectStore(STORE_NAME).delete(id);
        request.onsuccess = () => resolve();
        request.onerror = (e) => reject(e.target.error);
    });
}

function clearImageDB() {
    return new Promise((resolve, reject) => {
        if (!db) return reject('La base de datos no está inicializada.');
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const request = tx.objectStore(STORE_NAME).clear();
        request.onsuccess = () => resolve();
        request.onerror = (e) => reject(e.target.error);
    });
}

// =========================================================================
// LOGO
// =========================================================================

function loadLogoCache() {
    const img = document.getElementById('logo-loader');
    if (!img) { logoBase64_Cache = null; return; }
    const convertLogo = () => {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            logoBase64_Cache = canvas.toDataURL('image/png');
        } catch (e) {
            console.error('Error al convertir el logo local (CORS?):', e);
            logoBase64_Cache = null;
        }
    };
    if (img.complete && img.naturalHeight !== 0) convertLogo();
    else { img.onload = convertLogo; img.onerror = () => { logoBase64_Cache = null; }; }
}

// =========================================================================
// MOSTRAR / OCULTAR SECCIONES
// =========================================================================

function actualizarSeccionesPorTipo() {
    const tipo = $('#select-tipo-actividad').val();
    const esShampu = tipo === TIPO_SHAMPUSEADO;
    const esCapac = tipo === TIPO_CAPACITACIONES;
    const esTickets = tipo === TIPO_TICKETS;
    const esRpbi = tipo === TIPO_RPBI;

    $('#seccion-capacitaciones').toggle(esCapac);
    $('#seccion-conclusiones').toggle(esCapac);
    $('#seccion-lista-asistencia').toggle(esCapac);

    $('#seccion-shampuseado').toggle(esShampu);
    $('#seccion-evidencia-dual').toggle(esShampu || esTickets);
    $('#seccion-observaciones').toggle(esShampu);
    $('#seccion-evidencia-observaciones').toggle(esShampu);

    $('#seccion-tickets').toggle(esTickets);
    $('#seccion-bitacoras').toggle(esTickets);
    $('#seccion-respaldo').toggle(esTickets);

    $('#seccion-descripcion').toggle(!esShampu && !esTickets && !esRpbi);
    $('#seccion-evidencia-simple').toggle(!esShampu && !esTickets);
}

function actualizarNivelesShampuseado() {
    const edificio = $('#shampu-edificio').val();
    const $nivel = $('#shampu-nivel');
    $nivel.empty();

    if (!edificio) {
        $nivel.append('<option value="">Seleccione un edificio primero...</option>');
        $nivel.prop('disabled', true);
        return;
    }

    let maxNivel = 0;
    if (edificio === 'CBA') maxNivel = 5;
    else if (edificio === 'CBB' || edificio === 'CBC') maxNivel = 7;
    else if (edificio === 'Torre #1') maxNivel = 23;
    else if (edificio === 'Torre #2') maxNivel = 24;

    $nivel.append('<option value="">Seleccionar Nivel...</option>');
    for (let i = 0; i <= maxNivel; i++) {
        $nivel.append(`<option value="Nivel ${i}">Nivel ${i}</option>`);
    }
    $nivel.prop('disabled', false);
}

function actualizarNivelesTickets() {
    const edificio = $('#ticket-edificio').val();
    const $nivel = $('#ticket-nivel');
    $nivel.empty();

    if (!edificio) {
        $nivel.append('<option value="">Seleccione un edificio primero...</option>');
        $nivel.prop('disabled', true);
        return;
    }

    let maxNivel = 0;
    if (edificio === 'CBA') maxNivel = 5;
    else if (edificio === 'CBB' || edificio === 'CBC') maxNivel = 7;
    else if (edificio === 'Torre #1') maxNivel = 23;
    else if (edificio === 'Torre #2') maxNivel = 24;

    $nivel.append('<option value="">Seleccionar Nivel...</option>');
    for (let i = 0; i <= maxNivel; i++) {
        $nivel.append(`<option value="Nivel ${i}">Nivel ${i}</option>`);
    }
    $nivel.prop('disabled', false);
}

// =========================================================================
// SESIÓN
// =========================================================================

async function saveSession() {
    if (!db) return;

    [PREVIEW_SIMPLE, PREVIEW_ANTES, PREVIEW_DESPUES, PREVIEW_OBSERVACIONES, PREVIEW_TICKET_DETALLE, PREVIEW_BITACORAS, PREVIEW_RESPALDO].forEach(pid => {
        if (!selectedFiles[pid]) selectedFiles[pid] = [];
    });

    const sessionData = {
        fecha: $('#fecha-actividad').val(),
        tipoActividad: $('#select-tipo-actividad').val(),
        descripcion: $('#descripcion-actividad').val(),
        capacitacionNombre: $('#capacitacion-nombre').val(),
        capacitacionParticipantes: $('#capacitacion-participantes').val(),
        capacitacionObjetivo: $('#capacitacion-objetivo').val(),
        capacitacionConclusiones: $('#capacitacion-conclusiones').val(),
        shampuEdificio: $('#shampu-edificio').val(),
        shampuNivel: $('#shampu-nivel').val(),
        shampuObservaciones: $('#shampu-observaciones').val(),
        ticketEdificio: $('#ticket-edificio').val(),
        ticketNivel: $('#ticket-nivel').val(),
        ticketHoraInicio: $('#ticket-hora-inicio').val(),
        ticketHoraFinal: $('#ticket-hora-final').val(),
        ticketTipo: $('#ticket-tipo').val(),
        ticketDiagnostico: $('#ticket-diagnostico').val(),
        ticketActividad: $('#ticket-actividad').val(),
        ticketObservaciones: $('#ticket-observaciones').val(),
        fotos: selectedFiles,
        listasAsistencia: listasAsistencia.map(x => ({
            id: x.id, nombre: x.nombre, size: x.size, base64: x.base64, thumbnail: x.thumbnail
        })),
        reporteId: obtenerOCrearReporteIdSesion(),
        timestamp: Date.now()
    };

    try { await saveDataToStoreSession(SESSION_KEY_DB, sessionData); }
    catch (e) { console.error('Error guardando sesión:', e); }
}

async function loadSession() {
    try {
        const data = await getDataFromStoreSession(SESSION_KEY_DB);
        if (!data) return;

        $('#fecha-actividad').val(data.fecha);
        $('#select-tipo-actividad').val(data.tipoActividad);
        $('#descripcion-actividad').val(data.descripcion);
        $('#capacitacion-nombre').val(data.capacitacionNombre || '');
        $('#capacitacion-participantes').val(data.capacitacionParticipantes || '');
        $('#capacitacion-objetivo').val(data.capacitacionObjetivo || '');
        $('#capacitacion-conclusiones').val(data.capacitacionConclusiones || '');
        $('#shampu-edificio').val(data.shampuEdificio || '');
        if (data.shampuEdificio) {
            actualizarNivelesShampuseado();
            $('#shampu-nivel').val(data.shampuNivel || '');
        }
        $('#shampu-observaciones').val(data.shampuObservaciones || '');

        $('#ticket-edificio').val(data.ticketEdificio || '');
        if (data.ticketEdificio) {
            actualizarNivelesTickets();
            $('#ticket-nivel').val(data.ticketNivel || '');
        }
        $('#ticket-hora-inicio').val(data.ticketHoraInicio || '');
        $('#ticket-hora-final').val(data.ticketHoraFinal || '');
        $('#ticket-tipo').val(data.ticketTipo || '');
        $('#ticket-diagnostico').val(data.ticketDiagnostico || '');
        $('#ticket-actividad').val(data.ticketActividad || '');
        $('#ticket-observaciones').val(data.ticketObservaciones || '');

        if (data.reporteId) reporteIdSesion = data.reporteId;
        else reporteIdSesion = generarReporteId();

        actualizarSeccionesPorTipo();

        listasAsistencia = [];
        contadorListaId = 1;
        if (data.listasAsistencia && Array.isArray(data.listasAsistencia)) {
            listasAsistencia = data.listasAsistencia.map(x => ({
                id: x.id || ('lista-' + (contadorListaId++)),
                nombre: x.nombre,
                size: x.size || 0,
                base64: x.base64,
                thumbnail: x.thumbnail || null
            }));
        }

        if (data.fotos) selectedFiles = data.fotos;

        [PREVIEW_SIMPLE, PREVIEW_ANTES, PREVIEW_DESPUES, PREVIEW_OBSERVACIONES, PREVIEW_TICKET_DETALLE, PREVIEW_BITACORAS, PREVIEW_RESPALDO].forEach(pid => {
            if (!selectedFiles[pid]) selectedFiles[pid] = [];
            renderFotosPreview(pid);
        });

        renderListasAsistencia();

        await saveSession();
    } catch (e) {
        console.error("Error al cargar sesión:", e);
        await clearSession();
    }
}

async function clearSession() {
    try { await deleteDataFromStoreSession(SESSION_KEY_DB); } catch (e) {}
    selectedFiles = {};
    listasAsistencia = [];
    contadorListaId = 1;
    reporteIdSesion = null;

    $('#fecha-actividad').val('');
    $('#select-tipo-actividad').val('');
    $('#descripcion-actividad').val('');
    $('#capacitacion-nombre').val('');
    $('#capacitacion-participantes').val('');
    $('#capacitacion-objetivo').val('');
    $('#capacitacion-conclusiones').val('');
    $('#shampu-edificio').val('');
    $('#shampu-nivel').empty().prop('disabled', true);
    $('#shampu-observaciones').val('');
    $('#ticket-edificio').val('');
    $('#ticket-nivel').empty().prop('disabled', true);
    $('#ticket-hora-inicio').val('');
    $('#ticket-hora-final').val('');
    $('#ticket-tipo').val('');
    $('#ticket-diagnostico').val('');
    $('#ticket-actividad').val('');
    $('#ticket-observaciones').val('');

    $('#preview-actividad').empty();
    $('#preview-antes').empty();
    $('#preview-despues').empty();
    $('#preview-observaciones').empty();
    $('#preview-ticket-detalle').empty();
    $('#preview-bitacoras').empty();
    $('#preview-respaldo').empty();
    $('#preview-listas').empty();
    $('#contador-listas').text('0').removeClass('activo');

    actualizarSeccionesPorTipo();

    if (db) {
        try { await clearImageDB(); } catch (e) { console.error("No se pudo limpiar la IndexedDB:", e); }
    }
}

async function checkForSavedSession() {
    return new Promise(async (resolve) => {
        let haySesion = false;
        try { haySesion = !!(await getDataFromStoreSession(SESSION_KEY_DB)); } catch (e) {}
        if (haySesion) {
            Swal.fire({
                title: 'Trabajo Pendiente',
                text: 'Detectamos un reporte de actividad que no fue enviado. ¿Deseas recuperarlo?',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Sí, recuperarlo',
                cancelButtonText: 'No, empezar de cero',
                allowOutsideClick: false
            }).then(async (result) => {
                if (result.isConfirmed) {
                    await loadSession();
                    Swal.fire('¡Listo!', 'Tu sesión ha sido restaurada.', 'success');
                } else if (result.isDismissed) {
                    Swal.fire({
                        title: '¿Estás 100% seguro?',
                        html: "Esta acción es irreversible y todo tu progreso se perderá.",
                        icon: 'error',
                        showCancelButton: true,
                        confirmButtonText: 'Sí, borrar todo',
                        cancelButtonText: 'Cancelar',
                        confirmButtonColor: '#e74c3c'
                    }).then(async (deleteResult) => {
                        if (deleteResult.isConfirmed) {
                            await clearSession();
                            Swal.fire('Eliminado', 'Se ha borrado el progreso anterior.', 'success');
                        } else {
                            await loadSession();
                            Swal.fire('¡Restaurado!', 'Tu sesión ha sido restaurada.', 'success');
                        }
                        resolve();
                    });
                    return;
                }
                resolve();
            });
        } else {
            resolve();
        }
    });
}

// =========================================================================
// RENDER FOTOS
// =========================================================================

async function renderFotosPreview(previewId) {
    const previewContainer = document.getElementById(previewId);
    if (!previewContainer) return;

    const bloque = previewContainer.closest('.evidencia-bloque');
    const idArray = selectedFiles[previewId] || [];

    const $contador = $(`.evidencia-contador[data-count-for="${previewId}"]`);
    if ($contador.length) {
        $contador.text(idArray.length);
        if (idArray.length > 0) $contador.addClass('activo');
        else $contador.removeClass('activo');
    }

    if (bloque) {
        if (idArray.length > 0) bloque.classList.add('has-fotos');
        else bloque.classList.remove('has-fotos');
    }

    if (!db && idArray.length > 0) {
        previewContainer.innerHTML = '<p class="text-danger">Error: DB de fotos no lista.</p>';
        return;
    }

    previewContainer.innerHTML = '';

    for (let i = 0; i < idArray.length; i++) {
        const id = idArray[i];
        try {
            const base64String = await getImageFromDB(id);
            if (base64String) {
                const div = document.createElement("div");
                div.classList.add("image-preview-item");
                div.setAttribute('data-id', id);
                div.setAttribute('data-index', i);
                div.setAttribute('data-preview-id', previewId);
                div.style.cursor = 'pointer';
                div.onclick = function() { openPhotoPreview(previewId, i); };

                const img = document.createElement("img");
                img.src = base64String;
                img.alt = `Vista previa ${id}`;
                div.appendChild(img);

                previewContainer.appendChild(div);
            } else {
                selectedFiles[previewId] = selectedFiles[previewId].filter(dbId => dbId !== id);
                saveSession();
            }
        } catch (error) {
            console.error(`Error al cargar imagen ID ${id}:`, error);
        }
    }
}

// =========================================================================
// RENDER LISTAS DE ASISTENCIA
// =========================================================================

function renderListasAsistencia() {
    const $grid = $('#preview-listas');
    const $contador = $('#contador-listas');
    const $bloque = $('#bloque-listas-pdf');
    $grid.empty();

    $contador.text(listasAsistencia.length);
    if (listasAsistencia.length > 0) {
        $contador.addClass('activo');
        $bloque.addClass('has-fotos');
    } else {
        $contador.removeClass('activo');
        $bloque.removeClass('has-fotos');
    }

    listasAsistencia.forEach((pdf, index) => {
        const $item = $(`
            <div class="pdf-preview-item" data-id="${pdf.id}" data-index="${index}">
                <div class="pdf-thumb">
                    ${pdf.thumbnail
                        ? `<img src="${pdf.thumbnail}" alt="${pdf.nombre}" loading="lazy" decoding="async">`
                        : `<div class="pdf-thumb-loading"><i class="fas fa-spinner fa-spin"></i></div>`}
                </div>
                <span class="pdf-badge">PDF</span>
                <button type="button" class="pdf-remove" title="Eliminar PDF" data-id="${pdf.id}">
                    <i class="fas fa-times"></i>
                </button>
                <div class="pdf-info" title="${pdf.nombre}">${pdf.nombre}</div>
            </div>
        `);

        $item.find('.pdf-thumb').on('click', function(e) {
            e.stopPropagation();
            abrirVisorPdfBase64(pdf.base64, pdf.nombre);
        });

        $item.find('.pdf-remove').on('click', async function(e) {
            e.stopPropagation();
            e.preventDefault();
            const id = $(this).data('id');
            await eliminarListaAsistencia(id);
        });

        $grid.append($item);

        if (!pdf.thumbnail && pdf.base64) {
            generarThumbnailPDF(pdf.base64).then(thumb => {
                if (thumb) {
                    pdf.thumbnail = thumb;
                    $(`.pdf-preview-item[data-id="${pdf.id}"] .pdf-thumb`).html(`<img src="${thumb}" alt="${pdf.nombre}" loading="lazy" decoding="async">`);
                    saveSession();
                }
            });
        }
    });
}

// =========================================================================
// THUMBNAIL DE PDF
// =========================================================================

pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';

async function generarThumbnailPDF(base64DataUrl) {
    try {
        const base64 = base64DataUrl.includes(',') ? base64DataUrl.split(',')[1] : base64DataUrl;
        const pdfData = atob(base64);
        const loadingTask = pdfjsLib.getDocument({ data: pdfData });
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 0.5 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: context, viewport }).promise;
        const thumb = canvas.toDataURL('image/jpeg', 0.7);
        canvas.width = 0; canvas.height = 0;
        return thumb;
    } catch (error) {
        console.error('Error generando thumbnail PDF:', error);
        return null;
    }
}

// =========================================================================
// AGREGAR / ELIMINAR PDF
// =========================================================================

async function procesarArchivosPDF(files) {
    if (!files || files.length === 0) return;

    let procesados = 0;
    let errores = 0;
    const erroresMsgs = [];

    for (let i = 0; i < files.length; i++) {
        const file = files[i];

        const nombreLower = (file.name || '').toLowerCase();
        if (!nombreLower.endsWith('.pdf')) {
            errores++;
            erroresMsgs.push(`${file.name}: no es PDF`);
            continue;
        }
        if (file.size > 10 * 1024 * 1024) {
            errores++;
            erroresMsgs.push(`${file.name}: mayor a 10 MB`);
            continue;
        }

        try {
            const headBytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
            const head = String.fromCharCode(...headBytes);
            if (head !== '%PDF') {
                errores++;
                erroresMsgs.push(`${file.name}: no es un PDF válido`);
                continue;
            }

            const base64 = await fileToBase64(file);
            const id = 'lista-' + (contadorListaId++);
            const item = {
                id: id,
                nombre: file.name,
                size: file.size,
                base64: base64,
                thumbnail: null
            };
            listasAsistencia.push(item);
            procesados++;
        } catch (e) {
            console.error('Error procesando PDF:', e);
            errores++;
            erroresMsgs.push(`${file.name}: error al leer`);
        }
    }

    renderListasAsistencia();
    await saveSession();

    if (procesados > 0) {
        Swal.fire({
            icon: errores === 0 ? 'success' : 'warning',
            title: errores === 0
                ? `${procesados} ${procesados === 1 ? 'PDF agregado' : 'PDFs agregados'}`
                : 'Procesamiento parcial',
            html: errores > 0
                ? `<div class="text-start small">${erroresMsgs.map(m => `<div>• ${m}</div>`).join('')}</div>`
                : undefined,
            toast: errores === 0,
            position: 'top-end',
            showConfirmButton: errores !== 0,
            timer: errores === 0 ? 2500 : undefined
        });
    } else if (errores > 0) {
        Swal.fire({
            icon: 'warning',
            title: 'No se agregó ningún PDF',
            html: `<div class="text-start small">${erroresMsgs.map(m => `<div>• ${m}</div>`).join('')}</div>`
        });
    }
}

async function eliminarListaAsistencia(id) {
    const index = listasAsistencia.findIndex(x => x.id === id);
    if (index === -1) return;

    const pdf = listasAsistencia[index];

    const result = await Swal.fire({
        title: '¿Eliminar este PDF?',
        text: pdf.nombre,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef5350',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
        listasAsistencia.splice(index, 1);
        renderListasAsistencia();
        await saveSession();
        Swal.fire({
            icon: 'success',
            title: 'Eliminado',
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2000
        });
    }
}

// =========================================================================
// VISOR PDF
// =========================================================================

async function abrirVisorPdfBase64(base64DataUrl, titulo) {
    const container = document.getElementById('pdf-render-container');
    container.innerHTML = '';
    $('#pdf-preview-title').html(`<i class="fas fa-file-pdf me-2"></i>${titulo || 'Vista Previa'}`);
    $('#modalPdfPreview').modal('show');

    try {
        const base64 = base64DataUrl.includes(',') ? base64DataUrl.split(',')[1] : base64DataUrl;
        const pdfData = atob(base64);
        const loadingTask = pdfjsLib.getDocument({ data: pdfData });
        const pdf = await loadingTask.promise;

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const vpO = page.getViewport({ scale: 1 });
            const containerWidth = container.clientWidth || window.innerWidth;
            const desiredWidth = containerWidth - 20;
            const visualScale = desiredWidth / vpO.width;
            const pixelRatio = (window.devicePixelRatio || 1) * 1.5;
            const viewport = page.getViewport({ scale: visualScale * pixelRatio });

            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            canvas.style.width = "100%";
            canvas.style.maxWidth = `${desiredWidth}px`;
            canvas.style.height = "auto";
            canvas.style.marginBottom = "20px";
            canvas.style.boxShadow = "0 4px 10px rgba(0,0,0,0.3)";
            canvas.style.borderRadius = "4px";

            container.appendChild(canvas);
            await page.render({ canvasContext: context, viewport }).promise;
        }
    } catch (renderError) {
        console.error(renderError);
        Swal.fire('Error Visualización', 'No se pudo renderizar el PDF.', 'error');
    }
}

// =========================================================================
// GALERÍA + DRAG & DROP (imágenes)
// =========================================================================

async function handleImageFiles(files, previewId) {
    if (!db) return;
    if (!selectedFiles[previewId]) selectedFiles[previewId] = [];

    const bloque = document.getElementById(previewId)?.closest('.evidencia-bloque');
    const esSingle = bloque && bloque.getAttribute('data-single') === 'true';
    if (esSingle && selectedFiles[previewId].length > 0) {
        await Swal.fire({
            icon: 'info',
            title: 'Solo una imagen',
            text: 'En este campo solo se permite una imagen. Elimina la actual para reemplazarla.',
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 3000
        });
        return;
    }

    let filesToProcess = files;
    if (esSingle) filesToProcess = [files[0]];

    let procesadas = 0;
    let errores = 0;

    for (let i = 0; i < filesToProcess.length; i++) {
        const file = filesToProcess[i];
        if (!file.type.match('image.*')) { errores++; continue; }
        try {
            const base64Data = await fileToBase64(file);
            const newId = await saveImageToDB(base64Data);
            selectedFiles[previewId].push(newId);
            procesadas++;
        } catch (e) {
            console.error('Error guardando imagen:', e);
            errores++;
        }
    }

    await renderFotosPreview(previewId);
    await saveSession();

    if (procesadas > 0) {
        Swal.fire({
            icon: errores === 0 ? 'success' : 'warning',
            title: errores === 0 ? `${procesadas} ${procesadas === 1 ? 'imagen agregada' : 'imágenes agregadas'}` : 'Procesamiento parcial',
            html: errores > 0 ? `Agregadas: ${procesadas}<br>Errores: ${errores}` : undefined,
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2500
        });
    }
}

function setupEvidenciaBloque($bloque) {
    const bloqueEl = $bloque[0];
    if (!bloqueEl) return;

    const previewId = $bloque.data('preview');
    const inputId = $bloque.data('input');
    const $input = $('#' + inputId);
    const esSingle = bloqueEl.getAttribute('data-single') === 'true';

    if (esSingle) $input.attr('multiple', false);
    else $input.attr('multiple', true);

    $bloque.find('.evidencia-btn-add, .evidencia-dropzone').on('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        $input[0].click();
    });

    $input.on('change', async function(e) {
        if (e.target.files && e.target.files.length > 0) {
            await handleImageFiles(e.target.files, previewId);
            this.value = '';
        }
    });

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        bloqueEl.addEventListener(eventName, function(e) {
            e.preventDefault();
            e.stopPropagation();
        }, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
        bloqueEl.addEventListener(eventName, function() {
            this.classList.add('drag-over');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        bloqueEl.addEventListener(eventName, function() {
            this.classList.remove('drag-over');
        }, false);
    });

    bloqueEl.addEventListener('drop', async function(e) {
        const dt = e.dataTransfer;
        if (dt && dt.files && dt.files.length > 0) {
            await handleImageFiles(dt.files, previewId);
        }
    }, false);
}

// =========================================================================
// VISTA PREVIA DE FOTOS
// =========================================================================

async function openPhotoPreview(previewId, startIndex = 0) {
    const idArray = [...(selectedFiles[previewId] || [])];
    if (idArray.length === 0) return;

    currentPhotoPreview = {
        previewId: previewId,
        photoIds: idArray,
        currentIndex: startIndex,
        totalPhotos: idArray.length
    };

    const loaded = await Promise.all(idArray.map(async (id) => {
        try { return { id, src: await getImageFromDB(id) }; } catch { return { id, src: null }; }
    }));
    const valid = loaded.filter(item => item.src);
    if (valid.length === 0) return;

    const targetId = idArray[startIndex];
    const safeStart = Math.max(0, valid.findIndex(item => item.id === targetId));

    window.PibrisaUI.openPhotoViewer(
        valid.map(item => item.src),
        safeStart,
        'Vista Previa de Fotos',
        {
            icon: 'fas fa-images',
            normalize: false,
            useNativeOverlay: true,
            extraButtons: [
                {
                    id: 'download',
                    icon: 'fas fa-download',
                    title: 'Descargar foto',
                    onClick: ({ index, url, button }) => {
                        const item = valid[index];
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = `foto_${item ? item.id : index + 1}.jpg`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        if (button) {
                            const ico = button.querySelector('i');
                            if (ico) {
                                ico.className = 'fas fa-check';
                                setTimeout(() => { ico.className = 'fas fa-download'; }, 1400);
                            }
                        }
                    }
                },
                {
                    id: 'delete',
                    icon: 'fas fa-trash-alt',
                    title: 'Eliminar foto',
                    danger: true,
                    onClick: async ({ index, close }) => {
                        const item = valid[index];
                        if (!item) return;
                        close();
                        const result = await Swal.fire({
                            title: '¿Eliminar esta foto?',
                            text: 'Esta acción no se puede deshacer.',
                            icon: 'warning',
                            showCancelButton: true,
                            confirmButtonColor: '#ef5350',
                            cancelButtonColor: '#6c757d',
                            confirmButtonText: 'Sí, eliminar',
                            cancelButtonText: 'Cancelar'
                        });
                        if (!result.isConfirmed) {
                            openPhotoPreview(previewId, index);
                            return;
                        }
                        try {
                            await deleteImageFromDB(item.id);
                            if (selectedFiles[previewId]) {
                                selectedFiles[previewId] = selectedFiles[previewId].filter(id => id !== item.id);
                            }
                            await renderFotosPreview(previewId);
                            try { await saveSession(); } catch {}
                            const remaining = (selectedFiles[previewId] || []).length;
                            if (remaining > 0) {
                                openPhotoPreview(previewId, Math.min(index, remaining - 1));
                            } else {
                                Swal.fire({ icon: 'success', title: 'Foto eliminada', toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
                            }
                        } catch (error) {
                            Swal.fire('Error', 'No se pudo eliminar la foto.', 'error');
                        }
                    }
                }
            ]
        }
    );
}

async function loadPhotoForPreview() {
    if (!currentPhotoPreview) return;
    const { photoIds, currentIndex } = currentPhotoPreview;
    const currentId = photoIds[currentIndex];
    if (!currentId) return;

    $('#photo-loading').show();
    $('#preview-photo').hide();

    try {
        const base64String = await getImageFromDB(currentId);
        if (base64String) {
            const img = document.getElementById('preview-photo');
            img.src = base64String;
            setTimeout(() => {
                $('#photo-loading').hide();
                $('#preview-photo').show().addClass('photo-enter-animation');
                setTimeout(() => { $('#preview-photo').removeClass('photo-enter-animation'); }, 300);
            }, 200);
            updateNavigationButtons();
            updateActiveThumbnail();
        }
    } catch (error) {
        $('#photo-loading').html('<span>Error cargando la foto</span>');
    }
}

async function generatePhotoThumbnails() {
    if (!currentPhotoPreview) return;
    const { photoIds } = currentPhotoPreview;
    const $thumbnailsContainer = $('#photo-thumbnails');
    $thumbnailsContainer.empty();

    for (let i = 0; i < photoIds.length; i++) {
        try {
            const base64String = await getImageFromDB(photoIds[i]);
            if (base64String) {
                const thumbnail = document.createElement('div');
                thumbnail.className = 'photo-thumbnail';
                if (i === currentPhotoPreview.currentIndex) thumbnail.classList.add('active');
                thumbnail.setAttribute('data-index', i);
                thumbnail.onclick = function() {
                    const index = parseInt(this.getAttribute('data-index'));
                    if (index !== currentPhotoPreview.currentIndex) {
                        currentPhotoPreview.currentIndex = index;
                        updatePhotoCounter();
                        loadPhotoForPreview();
                    }
                };
                thumbnail.innerHTML = `
                    <img src="${base64String}" alt="Miniatura ${i + 1}" loading="lazy" decoding="async">
                    <div class="photo-thumbnail-index">${i + 1}</div>
                `;
                $thumbnailsContainer.append(thumbnail);
            }
        } catch (error) { console.error(`Error cargando miniatura ${i}:`, error); }
    }
}

function updateActiveThumbnail() {
    if (!currentPhotoPreview) return;
    const { currentIndex } = currentPhotoPreview;
    $('.photo-thumbnail').removeClass('active');
    $(`.photo-thumbnail[data-index="${currentIndex}"]`).addClass('active');
    const activeThumbnail = $(`.photo-thumbnail[data-index="${currentIndex}"]`)[0];
    if (activeThumbnail) activeThumbnail.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
}

function updatePhotoCounter() {
    if (!currentPhotoPreview) return;
    const { currentIndex, totalPhotos } = currentPhotoPreview;
    $('#photo-counter').text(`${currentIndex + 1} de ${totalPhotos}`);
}

function updateNavigationButtons() {
    if (!currentPhotoPreview) return;
    const { currentIndex, totalPhotos } = currentPhotoPreview;
    if (currentIndex === 0) $('#prev-photo').addClass('disabled'); else $('#prev-photo').removeClass('disabled');
    if (currentIndex === totalPhotos - 1) $('#next-photo').addClass('disabled'); else $('#next-photo').removeClass('disabled');
}

function setupPhotoPreviewEvents() {
    $('#prev-photo').off('click').on('click', function() {
        if (!currentPhotoPreview || $(this).hasClass('disabled')) return;
        currentPhotoPreview.currentIndex--;
        updatePhotoCounter();
        loadPhotoForPreview();
    });

    $('#next-photo').off('click').on('click', function() {
        if (!currentPhotoPreview || $(this).hasClass('disabled')) return;
        currentPhotoPreview.currentIndex++;
        updatePhotoCounter();
        loadPhotoForPreview();
    });

    $('#download-photo').off('click').on('click', async function() {
        if (!currentPhotoPreview) return;
        const { photoIds, currentIndex } = currentPhotoPreview;
        const currentId = photoIds[currentIndex];
        if (!currentId) return;
        try {
            const base64String = await getImageFromDB(currentId);
            if (base64String) {
                const link = document.createElement('a');
                link.href = base64String;
                link.download = `foto_${currentId}.jpg`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                Swal.fire({ icon: 'success', title: 'Foto descargada', toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
            }
        } catch (error) { Swal.fire('Error', 'No se pudo descargar la foto.', 'error'); }
    });

    $('#delete-photo').off('click').on('click', async function() {
        if (!currentPhotoPreview) return;
        const { previewId, photoIds, currentIndex } = currentPhotoPreview;
        const currentId = photoIds[currentIndex];
        if (!currentId) return;

        Swal.fire({
            title: '¿Eliminar esta foto?',
            text: "Esta acción no se puede deshacer.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef5350',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await deleteImageFromDB(currentId);
                    if (selectedFiles[previewId]) {
                        selectedFiles[previewId] = selectedFiles[previewId].filter(id => id !== currentId);
                    }
                    currentPhotoPreview.photoIds = selectedFiles[previewId] || [];
                    currentPhotoPreview.totalPhotos = currentPhotoPreview.photoIds.length;

                    if (currentPhotoPreview.totalPhotos === 0) {
                        const m = bootstrap.Modal.getInstance(document.getElementById('photoPreviewModal'));
                        if (m) m.hide();
                    } else {
                        if (currentPhotoPreview.currentIndex >= currentPhotoPreview.totalPhotos) {
                            currentPhotoPreview.currentIndex = currentPhotoPreview.totalPhotos - 1;
                        }
                        updatePhotoCounter();
                        loadPhotoForPreview();
                        generatePhotoThumbnails();
                    }
                    await renderFotosPreview(previewId);
                    await saveSession();
                    Swal.fire({ icon: 'success', title: 'Foto eliminada', toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
                } catch (error) { Swal.fire('Error', 'No se pudo eliminar la foto.', 'error'); }
            }
        });
    });

    $('#photoPreviewModal').off('shown.bs.modal').on('shown.bs.modal', function() {
        $(document).on('keydown.photoPreview', function(e) {
            if (!currentPhotoPreview) return;
            switch(e.key) {
                case 'ArrowLeft':
                    if (currentPhotoPreview.currentIndex > 0) {
                        e.preventDefault();
                        currentPhotoPreview.currentIndex--;
                        updatePhotoCounter();
                        loadPhotoForPreview();
                    }
                    break;
                case 'ArrowRight':
                    if (currentPhotoPreview.currentIndex < currentPhotoPreview.totalPhotos - 1) {
                        e.preventDefault();
                        currentPhotoPreview.currentIndex++;
                        updatePhotoCounter();
                        loadPhotoForPreview();
                    }
                    break;
                case 'Escape':
                    const m = bootstrap.Modal.getInstance(document.getElementById('photoPreviewModal'));
                    if (m) m.hide();
                    break;
            }
        });
    });

    $('#photoPreviewModal').off('hidden.bs.modal').on('hidden.bs.modal', function() {
        $(document).off('keydown.photoPreview');
        currentPhotoPreview = null;
    });
}

// =========================================================================
// PDF: LISTA DE ASISTENCIA A IMÁGENES
// =========================================================================

async function addPDFAsImagesToDoc(doc, pdfBase64DataUrl, yPosRef, pageHeight, margin) {
    try {
        const base64 = pdfBase64DataUrl.includes(',') ? pdfBase64DataUrl.split(',')[1] : pdfBase64DataUrl;
        const pdfData = atob(base64);
        const loadingTask = pdfjsLib.getDocument({ data: pdfData });
        const pdf = await loadingTask.promise;
        const numPages = pdf.numPages;

        for (let pageNum = 1; pageNum <= numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const viewport = page.getViewport({ scale: 2.5 });

            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d', { alpha: false, willReadFrequently: false });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';

            await page.render({ canvasContext: context, viewport, background: 'white' }).promise;

            const imageBase64 = canvas.toDataURL('image/jpeg', 0.92);

            const pageWidth = doc.internal.pageSize.width;
            const imgWidth = pageWidth - margin * 2;
            const imgHeight = (viewport.height * imgWidth) / viewport.width;

            if (yPosRef.y + imgHeight > pageHeight - margin) {
                doc.addPage();
                yPosRef.y = margin;
            }

            doc.addImage(imageBase64, 'JPEG', margin, yPosRef.y, imgWidth, imgHeight);
            yPosRef.y += imgHeight + 10;

            canvas.width = 0; canvas.height = 0;
        }
        return true;
    } catch (error) {
        console.error("Error convirtiendo PDF a imágenes:", error);
        return false;
    }
}

// =========================================================================
// GENERACIÓN DEL PDF
// =========================================================================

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

const addPhotos = async (doc, imageIds, yPosRef, pageHeight, margin) => {
    if (!imageIds || imageIds.length === 0) return yPosRef.y;
    let yPos = yPosRef.y + 10;
    const imgWidth = 160, imgHeight = 120;
    const marginX = margin;
    const spacingX = (doc.internal.pageSize.width - margin * 2 - imgWidth * 3) / 2;
    const spacingY = imgHeight + 15;
    let imgCount = 0;

    for (const id of imageIds) {
        await new Promise(resolve => setTimeout(resolve, 0));
        const base64String = await getImageFromDB(id);
        if (!base64String) continue;
        const compressedBase64 = await compressImageForPDF(base64String);
        if (!compressedBase64) continue;

        const col = imgCount % 3;
        const row = Math.floor(imgCount / 3);
        let x = col * (imgWidth + spacingX) + marginX;
        let y = row * spacingY + yPos;

        if (y + imgHeight > pageHeight - margin) {
            doc.addPage();
            yPos = margin;
            imgCount = 0;
            y = Math.floor(imgCount / 3) * spacingY + yPos;
        }

        doc.addImage(compressedBase64, 'JPEG', x, y, imgWidth, imgHeight);
        imgCount++;
    }

    yPosRef.y = yPos + (Math.ceil(imgCount / 3) * spacingY) + 20;
    return yPosRef.y;
};

const addSingleImage = async (doc, imageId, yPosRef, pageHeight, margin, maxWidth = 300) => {
    if (!imageId) return yPosRef.y;
    const base64String = await getImageFromDB(imageId);
    if (!base64String) return yPosRef.y;
    const compressed = await compressImageForPDF(base64String, 0.85);
    if (!compressed) return yPosRef.y;

    const img = new Image();
    await new Promise((res) => { img.onload = res; img.onerror = res; img.src = compressed; });
    const ratio = (img.width && img.height) ? (img.height / img.width) : 0.75;
    const drawWidth = Math.min(maxWidth, doc.internal.pageSize.width - margin * 2);
    const drawHeight = drawWidth * ratio;

    if (yPosRef.y + drawHeight > pageHeight - margin) {
        doc.addPage();
        yPosRef.y = margin;
    }

    doc.addImage(compressed, 'JPEG', margin, yPosRef.y, drawWidth, drawHeight);
    yPosRef.y += drawHeight + 15;
    return yPosRef.y;
};

const addSectionTitle = (doc, title, yPosRef, forceNewPage = false) => {
    const pageHeight = doc.internal.pageSize.height;
    const pageWidth = doc.internal.pageSize.width;
    const margin = 40;
    const rectHeight = 22;
    const spacingAfter = 15;
    if (forceNewPage || (yPosRef.y + rectHeight + spacingAfter > pageHeight - margin)) {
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

const addSubsectionTitle = (doc, title, yPosRef, margin) => {
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;

    if (yPosRef.y + 30 > pageHeight - margin) { doc.addPage(); yPosRef.y = margin; }

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text(title, margin, yPosRef.y);

    const textWidth = doc.getTextWidth(title);
    doc.setDrawColor(52, 152, 219);
    doc.setLineWidth(1.2);
    doc.line(margin, yPosRef.y + 3, margin + textWidth, yPosRef.y + 3);

    doc.setTextColor(0, 0, 0);
    doc.setLineWidth(0.2);
    yPosRef.y += 16;
};

const addTextoParrafo = (doc, texto, yPosRef, margin) => {
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    if (!texto || !String(texto).trim()) return;
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(0, 0, 0);
    const lineas = doc.splitTextToSize(String(texto), pageWidth - margin * 2);
    for (let i = 0; i < lineas.length; i++) {
        if (yPosRef.y + 14 > pageHeight - margin) { doc.addPage(); yPosRef.y = margin; }
        doc.text(lineas[i], margin, yPosRef.y);
        yPosRef.y += 14;
    }
    yPosRef.y += 8;
};

async function addPortadaReporte(doc, data, yPosRef) {
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 40;
    const innerWidth = pageWidth - margin * 2;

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
    doc.text(String(data.tipoActividad || ''), pageWidth / 2, 50, { align: 'center' });

    doc.setFillColor(52, 152, 219);
    doc.rect(0, bannerHeight, pageWidth, 4, 'F');

    yPosRef.y = bannerHeight + 22;

    const logoBase64 = logoBase64_Cache;
    const logoWidth = 40, logoHeight = 40;
    let logoX = margin;
    let logoTouched = false;

    if (logoBase64) {
        try {
            doc.addImage(logoBase64, "PNG", logoX, yPosRef.y, logoWidth, logoHeight);
            logoTouched = true;
        } catch (e) {}
    }

    let fechaFormateada = 'N/A';
    if (data.fecha) {
        try {
            const fechaObj = new Date(data.fecha + 'T00:00:00');
            fechaFormateada = fechaObj.toLocaleDateString('es-ES', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
            });
            fechaFormateada = fechaFormateada.charAt(0).toUpperCase() + fechaFormateada.slice(1);
        } catch (e) { fechaFormateada = data.fecha; }
    }

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 130, 140);
    doc.text('Fecha de emisión', pageWidth - margin, yPosRef.y + 10, { align: 'right' });

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(44, 62, 80);
    doc.text(fechaFormateada, pageWidth - margin, yPosRef.y + 26, { align: 'right' });

    if (logoTouched) {
        yPosRef.y += logoHeight + 14;
    } else {
        yPosRef.y += 34;
    }

    doc.setDrawColor(220, 225, 230);
    doc.setLineWidth(0.8);
    doc.line(margin, yPosRef.y, pageWidth - margin, yPosRef.y);
    yPosRef.y += 20;

    const metadata = [];

    if (data.tipoActividad === TIPO_CAPACITACIONES) {
        metadata.push({ label: 'Nombre de la Capacitación', value: data.capacitacionNombre || '—' });
        metadata.push({ label: 'Número de Participantes', value: String(data.capacitacionParticipantes || '—') });
    } else if (data.tipoActividad === TIPO_SHAMPUSEADO) {
        metadata.push({ label: 'Edificio', value: data.shampuEdificio || '—' });
        metadata.push({ label: 'Nivel', value: data.shampuNivel || '—' });
    } else if (data.tipoActividad === TIPO_TICKETS) {
        metadata.push({ label: 'Edificio', value: data.ticketEdificio || '—' });
        metadata.push({ label: 'Nivel', value: data.ticketNivel || '—' });
        metadata.push({ label: 'Hora de Inicio', value: data.ticketHoraInicio || '—' });
        metadata.push({ label: 'Hora de Final', value: data.ticketHoraFinal || '—' });
        metadata.push({ label: 'Tipo de Ticket', value: data.ticketTipo || '—' });
    } else {
        metadata.push({ label: 'Tipo de Actividad', value: data.tipoActividad || '—' });
    }

    if (metadata.length > 0) {
        doc.autoTable({
            startY: yPosRef.y,
            body: metadata.map(m => [m.label, m.value]),
            theme: 'plain',
            styles: {
                fontSize: 10.5,
                cellPadding: { top: 6, right: 10, bottom: 6, left: 10 },
                lineColor: [225, 230, 235],
                lineWidth: 0.4,
                textColor: [51, 51, 51],
                valign: 'middle'
            },
            columnStyles: {
                0: {
                    cellWidth: innerWidth * 0.38,
                    fontStyle: 'bold',
                    fillColor: [245, 248, 252],
                    textColor: [44, 62, 80]
                },
                1: {
                    cellWidth: innerWidth * 0.62,
                    fontStyle: 'normal'
                }
            },
            margin: { left: margin, right: margin },
            tableLineColor: [225, 230, 235],
            tableLineWidth: 0.4
        });

        yPosRef.y = doc.autoTable.previous.finalY + 22;
    }

    if (data.tipoActividad === TIPO_CAPACITACIONES) {
        addSubsectionTitle(doc, 'Objetivo de la Capacitación', yPosRef, margin);
        addTextoParrafo(doc, data.capacitacionObjetivo || '—', yPosRef, margin);

        addSubsectionTitle(doc, 'Descripción de Actividad', yPosRef, margin);
        addTextoParrafo(doc, data.descripcion || '—', yPosRef, margin);

        addSubsectionTitle(doc, 'Conclusiones', yPosRef, margin);
        addTextoParrafo(doc, data.capacitacionConclusiones || '—', yPosRef, margin);
    } else if (data.tipoActividad === TIPO_TICKETS) {
        const idDetalle = (data.fotos && data.fotos[PREVIEW_TICKET_DETALLE] && data.fotos[PREVIEW_TICKET_DETALLE].length > 0)
            ? data.fotos[PREVIEW_TICKET_DETALLE][0] : null;
        if (idDetalle) {
            addSubsectionTitle(doc, 'Detalle de Solicitud', yPosRef, margin);
            await addSingleImage(doc, idDetalle, yPosRef, pageHeight, margin, 300);
        }

        addSubsectionTitle(doc, 'Diagnóstico', yPosRef, margin);
        addTextoParrafo(doc, data.ticketDiagnostico || '—', yPosRef, margin);

        addSubsectionTitle(doc, 'Actividad', yPosRef, margin);
        addTextoParrafo(doc, data.ticketActividad || '—', yPosRef, margin);

        if (data.ticketObservaciones && data.ticketObservaciones.trim()) {
            addSubsectionTitle(doc, 'Observaciones', yPosRef, margin);
            addTextoParrafo(doc, data.ticketObservaciones, yPosRef, margin);
        }
    } else if (data.tipoActividad !== TIPO_SHAMPUSEADO && data.tipoActividad !== TIPO_RPBI) {
        addSubsectionTitle(doc, 'Descripción de Actividad', yPosRef, margin);
        addTextoParrafo(doc, data.descripcion || '—', yPosRef, margin);
    }

    if (yPosRef.y < pageHeight - margin - 10) {
        doc.setDrawColor(220, 225, 230);
        doc.setLineWidth(0.8);
        doc.line(margin, yPosRef.y, pageWidth - margin, yPosRef.y);
        yPosRef.y += 15;
    }
}

async function generatePDFContent(doc, data, yPosRef) {
    const pageHeight = doc.internal.pageSize.height;
    const margin = 40;

    const ALTO_FILA_FOTOS = 120 + 15;
    const ALTO_TITULO = 22 + 15;
    const ALTURA_MINIMA_EVIDENCIA = ALTO_TITULO + ALTO_FILA_FOTOS + margin;

    const cabePrimeraEvidencia = (espacioRestante) => espacioRestante >= ALTURA_MINIMA_EVIDENCIA;

    if (data.tipoActividad === TIPO_SHAMPUSEADO || data.tipoActividad === TIPO_TICKETS) {
        let primeraSeccion = true;

        if (data.fotos && data.fotos[PREVIEW_ANTES] && data.fotos[PREVIEW_ANTES].length > 0) {
            const espacioRestante = pageHeight - yPosRef.y;
            const force = primeraSeccion ? !cabePrimeraEvidencia(espacioRestante) : true;
            addSectionTitle(doc, 'Evidencia - Antes', yPosRef, force);
            await addPhotos(doc, data.fotos[PREVIEW_ANTES], yPosRef, pageHeight, margin);
            primeraSeccion = false;
        }

        if (data.fotos && data.fotos[PREVIEW_DESPUES] && data.fotos[PREVIEW_DESPUES].length > 0) {
            const espacioRestante = pageHeight - yPosRef.y;
            const force = primeraSeccion ? !cabePrimeraEvidencia(espacioRestante) : true;
            addSectionTitle(doc, 'Evidencia - Después', yPosRef, force);
            await addPhotos(doc, data.fotos[PREVIEW_DESPUES], yPosRef, pageHeight, margin);
            primeraSeccion = false;
        }

        // Bitácoras (solo Tickets, opcional)
// Bitácoras (solo Tickets, opcional) — UNA POR HOJA, TAMAÑO COMPLETO
if (data.tipoActividad === TIPO_TICKETS && data.fotos && data.fotos[PREVIEW_BITACORAS] && data.fotos[PREVIEW_BITACORAS].length > 0) {
    const bitacoras = data.fotos[PREVIEW_BITACORAS];
    const pageWidth = doc.internal.pageSize.width;

    for (let i = 0; i < bitacoras.length; i++) {
        // Cada bitácora va en su propia hoja
        doc.addPage();
        yPosRef.y = margin;

        // Título
        const tituloBitacora = bitacoras.length > 1
            ? `Bitácora ${i + 1} de ${bitacoras.length}`
            : 'Bitácora';
        addSectionTitle(doc, tituloBitacora, yPosRef, false);

        // --- Dibujado directo de la imagen, ajustada al área disponible ---
        const base64String = await getImageFromDB(bitacoras[i]);
        if (!base64String) continue;

        const compressed = await compressImageForPDF(base64String, 0.85);
        if (!compressed) continue;

        // Obtener dimensiones reales de la imagen
        const img = new Image();
        await new Promise((res) => { img.onload = res; img.onerror = res; img.src = compressed; });
        if (!img.width || !img.height) continue;

        const ratio = img.height / img.width;      // alto / ancho
        const maxWidth = pageWidth - margin * 2;   // ancho útil
        const maxHeight = pageHeight - yPosRef.y - margin; // alto útil real

        // Ajustar respetando ambas restricciones (ancho y alto)
        let drawWidth = maxWidth;
        let drawHeight = drawWidth * ratio;
        if (drawHeight > maxHeight) {
            drawHeight = maxHeight;
            drawWidth = drawHeight / ratio;
        }

        // Centrar horizontalmente
        const drawX = margin + (maxWidth - drawWidth) / 2;

        doc.addImage(compressed, 'JPEG', drawX, yPosRef.y, drawWidth, drawHeight);
        yPosRef.y += drawHeight + 10;

        primeraSeccion = false;
    }
}

        // Respaldo de Actividad (solo Tickets, opcional)
        if (data.tipoActividad === TIPO_TICKETS && data.fotos && data.fotos[PREVIEW_RESPALDO] && data.fotos[PREVIEW_RESPALDO].length > 0) {
            const espacioRestante = pageHeight - yPosRef.y;
            const force = primeraSeccion ? !cabePrimeraEvidencia(espacioRestante) : true;
            addSectionTitle(doc, 'Respaldo de Actividad', yPosRef, force);
            await addPhotos(doc, data.fotos[PREVIEW_RESPALDO], yPosRef, pageHeight, margin);
            primeraSeccion = false;
        }

        if (data.tipoActividad === TIPO_SHAMPUSEADO) {
            const tieneObservaciones = data.shampuObservaciones && data.shampuObservaciones.trim();
            const tieneEvidenciaObs = data.fotos && data.fotos[PREVIEW_OBSERVACIONES] && data.fotos[PREVIEW_OBSERVACIONES].length > 0;

            if (tieneObservaciones || tieneEvidenciaObs) {
                const espacioRestante = pageHeight - yPosRef.y;
                const ALTO_MINIMO_OBS = ALTO_TITULO + (14 * 2) + margin;
                const forceFinal = primeraSeccion
                    ? (espacioRestante < (tieneEvidenciaObs ? ALTURA_MINIMA_EVIDENCIA : ALTO_MINIMO_OBS))
                    : true;

                addSectionTitle(doc, 'Observaciones', yPosRef, forceFinal);

                if (tieneObservaciones) {
                    addTextoParrafo(doc, data.shampuObservaciones, yPosRef, margin);
                }
                if (tieneEvidenciaObs) {
                    addSectionTitle(doc, 'Evidencia de Observaciones', yPosRef, false);
                    await addPhotos(doc, data.fotos[PREVIEW_OBSERVACIONES], yPosRef, pageHeight, margin);
                }
                primeraSeccion = false;
            }
        }
    } else {
        let primeraSeccion = true;

        if (data.fotos && data.fotos[PREVIEW_SIMPLE] && data.fotos[PREVIEW_SIMPLE].length > 0) {
            const espacioRestante = pageHeight - yPosRef.y;
            const force = primeraSeccion ? !cabePrimeraEvidencia(espacioRestante) : true;
            addSectionTitle(doc, 'Evidencia Fotográfica', yPosRef, force);
            await addPhotos(doc, data.fotos[PREVIEW_SIMPLE], yPosRef, pageHeight, margin);
            primeraSeccion = false;
        }

        if (data.tipoActividad === TIPO_CAPACITACIONES && listasAsistencia.length > 0) {
            const espacioRestante = pageHeight - yPosRef.y;
            const ALTO_MINIMO_LISTAS = 100 + margin;
            if (!primeraSeccion || espacioRestante < ALTO_MINIMO_LISTAS) {
                doc.addPage();
                yPosRef.y = margin;
            }

            for (let i = 0; i < listasAsistencia.length; i++) {
                const pdf = listasAsistencia[i];
                if (!pdf.base64) continue;
                if (yPosRef.y + 40 > pageHeight - margin) { doc.addPage(); yPosRef.y = margin; }
                const exito = await addPDFAsImagesToDoc(doc, pdf.base64, yPosRef, pageHeight, margin);
                if (!exito) {
                    doc.setFontSize(11);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(239, 83, 80);
                    doc.text(`No se pudo procesar: ${pdf.nombre}`, margin, yPosRef.y);
                    yPosRef.y += 20;
                    doc.setTextColor(0, 0, 0);
                }
            }
        }
    }
}


function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

function construirNombreArchivo(data) {
    let fechaFormateada = 'dd-mm-aaaa';
    if (data.fecha) {
        const parts = data.fecha.split('-');
        if (parts.length === 3) fechaFormateada = `${parts[2]}-${parts[1]}-${parts[0]}`;
    }

    if (data.tipoActividad === TIPO_SHAMPUSEADO) {
        const edificio = data.shampuEdificio || '';
        const nivel = data.shampuNivel || '';
        return `${fechaFormateada} - ${edificio} - ${nivel}.pdf`;
    }

    if (data.tipoActividad === TIPO_TICKETS) {
        const edificio = data.ticketEdificio || '';
        const nivel = data.ticketNivel || '';
        return `${fechaFormateada} - ${edificio} - ${nivel} - Cierre de Tickets.pdf`;
    }

    if (data.tipoActividad === TIPO_CAPACITACIONES) {
        const nombreCap = (data.capacitacionNombre || '').trim();
        if (nombreCap) {
            const nombreSanitizado = nombreCap.replace(/[\\/:*?"<>|]/g, '-');
            return `${fechaFormateada} - ${nombreSanitizado}.pdf`;
        }
    }

    return `${fechaFormateada} - ${data.tipoActividad}.pdf`;
}

async function generatePDF() {
    Swal.close();
    showLoadingOverlay("Procesando...", "Generando documento PDF...");

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'pt', 'letter');

    let data;
    try { data = await getDataFromStoreSession(SESSION_KEY_DB); } catch (e) { data = null; }
    if (!data) {
        hideLoadingOverlay();
        Swal.fire('Error', 'No se encontraron datos de sesión.', 'error');
        return;
    }

    if (!data.fecha || !data.tipoActividad) {
        hideLoadingOverlay();
        Swal.fire('Campos Incompletos', 'Debe completar todos los campos requeridos.', 'warning');
        return;
    }

    if (data.tipoActividad === TIPO_SHAMPUSEADO) {
        if (!data.shampuEdificio || !data.shampuNivel) {
            hideLoadingOverlay();
            Swal.fire('Campos Incompletos', 'Debe seleccionar Edificio y Nivel.', 'warning');
            return;
        }
        if (!data.fotos || !data.fotos[PREVIEW_ANTES] || data.fotos[PREVIEW_ANTES].length === 0) {
            hideLoadingOverlay();
            Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen en "Antes".', 'warning');
            return;
        }
        if (!data.fotos || !data.fotos[PREVIEW_DESPUES] || data.fotos[PREVIEW_DESPUES].length === 0) {
            hideLoadingOverlay();
            Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen en "Después".', 'warning');
            return;
        }
    } else if (data.tipoActividad === TIPO_TICKETS) {
        if (!data.fotos || !data.fotos[PREVIEW_TICKET_DETALLE] || data.fotos[PREVIEW_TICKET_DETALLE].length === 0) {
            hideLoadingOverlay();
            Swal.fire('Foto Requerida', 'Debe adjuntar la imagen del Detalle de Solicitud.', 'warning');
            return;
        }
        if (!data.ticketEdificio || !data.ticketNivel) {
            hideLoadingOverlay();
            Swal.fire('Campos Incompletos', 'Debe seleccionar Edificio y Nivel.', 'warning');
            return;
        }
        if (!data.ticketHoraInicio || !data.ticketHoraFinal) {
            hideLoadingOverlay();
            Swal.fire('Campos Incompletos', 'Debe ingresar Hora de Inicio y Hora de Final.', 'warning');
            return;
        }
        if (!data.ticketTipo) {
            hideLoadingOverlay();
            Swal.fire('Campo Requerido', 'Debe seleccionar el Tipo de Ticket.', 'warning');
            return;
        }
        if (!data.ticketDiagnostico || !data.ticketDiagnostico.trim()) {
            hideLoadingOverlay();
            Swal.fire('Campo Requerido', 'Debe ingresar el Diagnóstico.', 'warning');
            return;
        }
        if (!data.ticketActividad || !data.ticketActividad.trim()) {
            hideLoadingOverlay();
            Swal.fire('Campo Requerido', 'Debe ingresar la Actividad.', 'warning');
            return;
        }
        if (!data.fotos[PREVIEW_ANTES] || data.fotos[PREVIEW_ANTES].length === 0) {
            hideLoadingOverlay();
            Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen en "Antes".', 'warning');
            return;
        }
        if (!data.fotos[PREVIEW_DESPUES] || data.fotos[PREVIEW_DESPUES].length === 0) {
            hideLoadingOverlay();
            Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen en "Después".', 'warning');
            return;
        }
        } else if (data.tipoActividad === TIPO_RPBI) {
        if (!data.fotos || !data.fotos[PREVIEW_SIMPLE] || data.fotos[PREVIEW_SIMPLE].length === 0) {
            hideLoadingOverlay();
            Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen como evidencia.', 'warning');
            return;
        }
    } else {
        if (!data.descripcion || !data.descripcion.trim()) {
            hideLoadingOverlay();
            Swal.fire('Campo Requerido', 'Debe ingresar una descripción de la actividad.', 'warning');
            return;
        }
        if (!data.fotos || !data.fotos[PREVIEW_SIMPLE] || data.fotos[PREVIEW_SIMPLE].length === 0) {
            hideLoadingOverlay();
            Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen como evidencia.', 'warning');
            return;
        }
        if (data.tipoActividad === TIPO_CAPACITACIONES) {
            if (!data.capacitacionNombre || !data.capacitacionNombre.trim()) {
                hideLoadingOverlay();
                Swal.fire('Campo Requerido', 'Debe ingresar el Nombre de la Capacitación.', 'warning');
                return;
            }
            if (!data.capacitacionParticipantes) {
                hideLoadingOverlay();
                Swal.fire('Campo Requerido', 'Debe ingresar el Número de Participantes.', 'warning');
                return;
            }
            if (!data.capacitacionObjetivo || !data.capacitacionObjetivo.trim()) {
                hideLoadingOverlay();
                Swal.fire('Campo Requerido', 'Debe ingresar el Objetivo de la Capacitación.', 'warning');
                return;
            }
            if (!data.capacitacionConclusiones || !data.capacitacionConclusiones.trim()) {
                hideLoadingOverlay();
                Swal.fire('Campo Requerido', 'Debe ingresar las Conclusiones.', 'warning');
                return;
            }
            if (listasAsistencia.length === 0) {
                hideLoadingOverlay();
                Swal.fire('PDF Requerido', 'Para Capacitaciones es obligatorio adjuntar al menos una Lista de Asistencia en PDF.', 'warning');
                return;
            }
        }
    }

    const nombreArchivoFinal = construirNombreArchivo(data);
    const margin = 40;
    let yPosRef = { y: margin };

    try {
        showLoadingOverlay("Generando PDF", "Escribiendo contenido...");
        await addPortadaReporte(doc, data, yPosRef);
        await generatePDFContent(doc, data, yPosRef);
        addPageFooters(doc);

        const pdfBlob = doc.output('blob');
        const pdfBase64 = await blobToBase64(pdfBlob);

        const reporteIdActual = obtenerOCrearReporteIdSesion();
        const todos = await obtenerPendientes();
        const existentePendiente = todos.find(r => r.reporteId === reporteIdActual && r.estado === 'pendiente');
        const existenteSincronizado = todos.find(r => r.reporteId === reporteIdActual && r.estado === 'sincronizado');

        hideLoadingOverlay();

        if (existenteSincronizado) {
            const confirmar = await Swal.fire({
                icon: 'warning',
                title: 'Reporte ya sincronizado',
                html: `Este reporte ya fue <b>enviado con anterioridad y sincronizado</b>.<br><br>Si lo envías de nuevo, se generará un <b>reporte duplicado</b> con un nuevo ID.<br><br>¿Estás seguro de volver a enviarlo?`,
                showCancelButton: true,
                confirmButtonText: 'Sí, enviar como nuevo',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: '#f39c12',
                allowOutsideClick: false,
                allowEscapeKey: false
            });
            if (!confirmar.isConfirmed) return;

            showLoadingOverlay("Guardando reporte...", "Preparando el nuevo registro...");
            reporteIdSesion = generarReporteId();
            await saveSession();
        }

        const horaActual = (() => {
            const now = new Date();
            return `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}:${String(now.getSeconds()).padStart(2,'0')}`;
        })();

        const reporteParaGuardar = {
            reporteId: reporteIdSesion,
            tipoActividad: data.tipoActividad,
            fecha: data.fecha,
            hora: horaActual,
            nombreArchivo: nombreArchivoFinal,
            pdfBase64: pdfBase64.split(',')[1],
            descripcion: data.descripcion || '',
            edificio: data.shampuEdificio || data.ticketEdificio || '',
            nivel: data.shampuNivel || data.ticketNivel || '',
            capacitacionNombre: data.capacitacionNombre || '',
            capacitacionParticipantes: data.capacitacionParticipantes || '',
            capacitacionObjetivo: data.capacitacionObjetivo || '',
            capacitacionConclusiones: data.capacitacionConclusiones || '',
            observaciones: data.shampuObservaciones || data.ticketObservaciones || '',
            ticketHoraInicio: data.ticketHoraInicio || '',
            ticketHoraFinal: data.ticketHoraFinal || '',
            ticketTipo: data.ticketTipo || '',
            ticketDiagnostico: data.ticketDiagnostico || '',
            ticketActividad: data.ticketActividad || '',
            cantidadListas: listasAsistencia.length,
            nombresListas: listasAsistencia.map(x => x.nombre),
            tieneListaAsistencia: (data.tipoActividad === TIPO_CAPACITACIONES && listasAsistencia.length > 0)
        };

        if (existentePendiente && !existenteSincronizado) {
            reporteParaGuardar.id = existentePendiente.id;
            reporteParaGuardar.creadoEn = existentePendiente.creadoEn;
            reporteParaGuardar.estado = 'pendiente';
            await actualizarReportePendiente(reporteParaGuardar);
        } else {
            await guardarReportePendiente(reporteParaGuardar);
        }

        hideLoadingOverlay();

        Swal.fire({
            title: '¡Reporte Guardado!',
            html: `
                <div class="text-center">
                    <i class="fas fa-check-circle fa-3x text-success mb-3"></i>
                    <p>El reporte está listo y se enviará una vez se sincronice.</p>
                    ${(data.tipoActividad === TIPO_CAPACITACIONES && listasAsistencia.length > 0)
                        ? `<p class="small text-success"><i class="fas fa-check me-1"></i>${listasAsistencia.length} ${listasAsistencia.length === 1 ? 'lista de asistencia adjunta' : 'listas de asistencia adjuntas'}</p>`
                        : ''}
                    <p class="small text-muted">Tu progreso actual sigue aquí por si necesitas editar algo más.</p>
                </div>
            `,
            icon: 'success',
            allowOutsideClick: false,
            showCloseButton: true,
            confirmButtonText: '<i class="fas fa-list-ul me-2"></i> Ver Pendientes',
            confirmButtonColor: '#2c3e50',
            showCancelButton: true,
            cancelButtonText: '<i class="fas fa-plus me-2"></i> Nuevo Reporte',
            cancelButtonColor: '#3498db'
        }).then((result) => {
            if (result.isConfirmed) {
                renderizarModalPendientes();
                $('#modalSync').modal('show');
            } else if (result.dismiss === Swal.DismissReason.cancel) {
                confirmarNuevoReporte();
            }
        });

    } catch (error) {
        hideLoadingOverlay();
        console.error("Error al guardar PDF:", error);
        Swal.fire('Error', 'No se pudo guardar el reporte localmente: ' + error.message, 'error');
    }
}

function confirmarNuevoReporte() {
    Swal.fire({
        title: '¿Iniciar nuevo reporte?',
        text: "Esto borrará todo el formulario actual. Si ya generaste el PDF, es seguro continuar.",
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, empezar de cero',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#2ecc71',
        cancelButtonColor: '#7f8c8d'
    }).then(async (result) => {
        if (result.isConfirmed) {
            await clearSession();
            window.location.reload();
        }
    });
}

// =========================================================================
// PENDIENTES / SINCRONIZACIÓN
// =========================================================================

function guardarReportePendiente(datosReporte) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('DB no inicializada');
        const tx = db.transaction([STORE_PENDING], 'readwrite');
        datosReporte.creadoEn = new Date().getTime();
        datosReporte.estado = 'pendiente';
        const request = tx.objectStore(STORE_PENDING).add(datosReporte);
        request.onsuccess = () => { actualizarContadorPendientes(); resolve(); };
        request.onerror = (e) => reject(e.target.error);
    });
}

function actualizarReportePendiente(datosReporte) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('DB no inicializada');
        const tx = db.transaction([STORE_PENDING], 'readwrite');
        const request = tx.objectStore(STORE_PENDING).put(datosReporte);
        request.onsuccess = () => { actualizarContadorPendientes(); resolve(); };
        request.onerror = (e) => reject(e.target.error);
    });
}

function marcarComoSincronizado(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDING], 'readwrite');
        const store = tx.objectStore(STORE_PENDING);
        const getRequest = store.get(id);
        getRequest.onsuccess = () => {
            const data = getRequest.result;
            if (data) {
                data.estado = 'sincronizado';
                data.sincronizadoEn = new Date().getTime();
                store.put(data);
                actualizarContadorPendientes();
                resolve();
            } else resolve();
        };
        getRequest.onerror = (e) => reject(e);
    });
}

function obtenerPendientes() {
    return new Promise((resolve, reject) => {
        if (!db) return resolve([]);
        const tx = db.transaction([STORE_PENDING], 'readonly');
        const request = tx.objectStore(STORE_PENDING).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject([]);
    });
}

function borrarPendiente(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDING], 'readwrite');
        const request = tx.objectStore(STORE_PENDING).delete(id);
        request.onsuccess = () => { actualizarContadorPendientes(); resolve(); };
        request.onerror = (e) => reject(e);
    });
}

async function actualizarContadorPendientes() {
    try {
        const todos = await obtenerPendientes();
        const pendientes = todos.filter(r => r.estado === 'pendiente').length;
        $('#badge-pendientes').text(pendientes);
        if (pendientes === 0) $('#badge-pendientes').hide();
        else $('#badge-pendientes').show();
    } catch (e) { console.error("Error contando pendientes", e); }
}

function construirTituloReporte(reporte) {
    if (reporte.tipoActividad === TIPO_SHAMPUSEADO) {
        return `${reporte.tipoActividad} - ${reporte.edificio || ''} - ${reporte.nivel || ''}`;
    }
    if (reporte.tipoActividad === TIPO_TICKETS) {
        return `${reporte.tipoActividad} - ${reporte.edificio || ''} - ${reporte.nivel || ''}`;
    }
    return reporte.tipoActividad;
}

async function renderizarModalPendientes() {
    const todosLosRegistros = await obtenerPendientes();

    const pendientes = todosLosRegistros.filter(r => r.estado === 'pendiente').sort((a, b) => b.creadoEn - a.creadoEn);
    const sincronizados = todosLosRegistros.filter(r => r.estado === 'sincronizado').sort((a, b) => b.sincronizadoEn - a.sincronizadoEn);

    const $listaPendientes = $('#lista-pendientes');
    const $listaSincronizados = $('#lista-sincronizados');
    const $badgeTab = $('#badge-tab-pendientes');

    $listaPendientes.empty();
    $listaSincronizados.empty();

    $('#check-all-pendientes').prop('checked', false);
    $('#check-all-sincronizados').prop('checked', false);
    actualizarBotonesSeleccion();

    if (pendientes.length > 0) $badgeTab.text(pendientes.length).show();
    else $badgeTab.hide();

    if (pendientes.length === 0) {
        $listaPendientes.html('<div class="text-center p-4 text-muted small">No hay reportes pendientes.</div>');
    } else {
        pendientes.forEach(reporte => {
            const fechaObj = new Date(reporte.creadoEn);
            const fechaStr = fechaObj.toLocaleDateString() + ' ' + fechaObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const badgeListas = reporte.cantidadListas > 0
                ? `<span class="badge bg-success ms-1" style="font-size: 0.6rem;"><i class="fas fa-file-pdf"></i> ${reporte.cantidadListas}</span>`
                : '';
            const titulo = construirTituloReporte(reporte);

            const html = `
                <div class="list-group-item d-flex align-items-center" id="row-reporte-${reporte.id}">
                    <div class="me-2 checkbox-container">
                        <input class="form-check-input check-pendiente fs-5" type="checkbox" value="${reporte.id}">
                    </div>
                    <div class="flex-grow-1 overflow-hidden me-2">
                        <h6 class="mb-0 fw-bold text-dark text-truncate">${titulo} ${badgeListas}</h6>
                        <small class="text-muted d-block"><i class="far fa-calendar-alt me-1"></i>${fechaStr}</small>
                        <span class="badge bg-warning text-dark rounded-pill mt-1" style="font-size: 0.7rem;">Pendiente</span>
                    </div>
                    <div class="status-wrapper ms-auto" style="display:none;"></div>
                    <div class="action-buttons ms-auto d-flex gap-1">
                        <button class="btn btn-sm btn-outline-primary btn-ver-pdf" data-id="${reporte.id}" title="Ver PDF"><i class="fas fa-eye"></i></button>
                        <button class="btn btn-sm btn-outline-success btn-share-pdf" data-id="${reporte.id}" title="Compartir"><i class="fas fa-share-alt"></i></button>
                        <button class="btn btn-sm btn-outline-danger btn-delete-registro" data-id="${reporte.id}" title="Eliminar"><i class="fas fa-trash"></i></button>
                    </div>
                </div>
            `;
            $listaPendientes.append(html);
        });
    }

    if (sincronizados.length === 0) {
        $listaSincronizados.html('<div class="text-center p-4 text-muted small">Historial vacío.</div>');
    } else {
        sincronizados.forEach(reporte => {
            const fechaObj = new Date(reporte.sincronizadoEn || reporte.creadoEn);
            const fechaStr = fechaObj.toLocaleDateString() + ' ' + fechaObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const badgeListas = reporte.cantidadListas > 0
                ? `<span class="badge bg-success ms-1" style="font-size: 0.6rem;"><i class="fas fa-file-pdf"></i> ${reporte.cantidadListas}</span>`
                : '';
            const titulo = construirTituloReporte(reporte);

            const html = `
                <div class="list-group-item d-flex align-items-center" id="row-reporte-${reporte.id}">
                    <div class="me-2 checkbox-container">
                        <input class="form-check-input check-sincronizado fs-5" type="checkbox" value="${reporte.id}">
                    </div>
                    <div class="flex-grow-1 overflow-hidden me-2">
                        <h6 class="mb-0 text-dark text-truncate">${titulo} ${badgeListas}</h6>
                        <small class="text-success d-block"><i class="fas fa-check-double me-1"></i>${fechaStr}</small>
                    </div>
                    <div class="status-wrapper ms-auto" style="display:none;"></div>
                    <div class="action-buttons ms-auto d-flex gap-1">
                        <button class="btn btn-sm btn-outline-primary btn-ver-pdf" data-id="${reporte.id}" title="Ver PDF"><i class="fas fa-eye"></i></button>
                        <button class="btn btn-sm btn-outline-success btn-share-pdf" data-id="${reporte.id}" title="Compartir"><i class="fas fa-share-alt"></i></button>
                        <button class="btn btn-sm btn-outline-danger btn-delete-registro" data-id="${reporte.id}" title="Eliminar Historial"><i class="fas fa-trash"></i></button>
                    </div>
                </div>
            `;
            $listaSincronizados.append(html);
        });
    }
}

function actualizarBotonesSeleccion() {
    const pendSeleccionados = $('.check-pendiente:checked').length;
    const sincSeleccionados = $('.check-sincronizado:checked').length;

    $('#btn-sincronizar-seleccionados').prop('disabled', pendSeleccionados === 0);
    $('#btn-delete-pendientes-sel').prop('disabled', pendSeleccionados === 0);
    $('#btn-delete-sincronizados-sel').prop('disabled', sincSeleccionados === 0);
}

async function procesarColaDeEnvio(listaDeReportes) {
    if (listaDeReportes.length === 0) return;

    window.isSyncing = true;
    isSyncing = true;

    $('.action-buttons').attr('style', 'display: none !important');
    $('.checkbox-container').css('visibility', 'hidden');
    $('#check-all-pendientes, #check-all-sincronizados').css('visibility', 'hidden');
    $('label[for="check-all-pendientes"], label[for="check-all-sincronizados"]').css('visibility', 'hidden');
    $('#modalSync .btn-close').hide();
    $('#btn-sincronizar-seleccionados').hide();
    $('#btn-delete-pendientes-sel, #btn-delete-sincronizados-sel').hide();
    $('.btn').addClass('disabled');

    let errores = 0;
    let exitos = 0;

    for (const reporte of listaDeReportes) {
        const $row = $(`#row-reporte-${reporte.id}`);
        const $status = $row.find('.status-wrapper');

        $row.find('.action-buttons').hide();
        $status.html('<span class="badge bg-info text-dark"><i class="fas fa-spinner fa-spin"></i> Subiendo...</span>').fadeIn();

        if ($row.length) $row[0].scrollIntoView({ behavior: 'smooth', block: 'center' });

        try {
            const requestData = {
                reporteId: reporte.reporteId || '',
                tipoActividad: reporte.tipoActividad,
                fecha: reporte.fecha,
                hora: reporte.hora || '',
                nombreArchivo: reporte.nombreArchivo,
                pdfBase64: reporte.pdfBase64,
                descripcion: reporte.descripcion || '',
                edificio: reporte.edificio || '',
                nivel: reporte.nivel || '',
                capacitacionNombre: reporte.capacitacionNombre || '',
                capacitacionParticipantes: reporte.capacitacionParticipantes || '',
                capacitacionObjetivo: reporte.capacitacionObjetivo || '',
                capacitacionConclusiones: reporte.capacitacionConclusiones || '',
                observaciones: reporte.observaciones || '',
                ticketHoraInicio: reporte.ticketHoraInicio || '',
                ticketHoraFinal: reporte.ticketHoraFinal || '',
                ticketTipo: reporte.ticketTipo || '',
                ticketDiagnostico: reporte.ticketDiagnostico || '',
                ticketActividad: reporte.ticketActividad || '',
                cantidadListas: reporte.cantidadListas || 0,
                tieneListaAsistencia: reporte.tieneListaAsistencia || false
            };

            await fetch(SCRIPT_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestData)
            });

            await marcarComoSincronizado(reporte.id);
            $status.html('<span class="badge bg-success"><i class="fas fa-check"></i> Enviado</span>');
            $row.addClass('list-group-item-success');
            exitos++;

        } catch (error) {
            console.error("Error subiendo reporte:", error);
            $status.html('<span class="badge bg-danger"><i class="fas fa-times"></i> Error</span>');
            errores++;
        }

        await new Promise(r => setTimeout(r, 500));
    }

    if (errores === 0) {
        await Swal.fire({
            icon: 'success',
            title: 'Proceso Completado',
            text: `Se enviaron ${exitos} reportes correctamente.`,
            timer: 1500,
            showConfirmButton: false,
            allowOutsideClick: false,
            allowEscapeKey: false
        });
    } else {
        await Swal.fire({
            title: 'Proceso Finalizado',
            text: `Enviados: ${exitos}. Errores: ${errores}.`,
            icon: 'warning',
            allowOutsideClick: false,
            allowEscapeKey: false
        });
    }

    await finishSyncProcess();
}


async function finishSyncProcess() {
    await renderizarModalPendientes();
    $('#check-all-pendientes, #check-all-sincronizados').css('visibility', 'visible');
    $('label[for="check-all-pendientes"], label[for="check-all-sincronizados"]').css('visibility', 'visible');
    $('#modalSync .btn-close').fadeIn();
    $('#btn-sincronizar-seleccionados').fadeIn();
    $('#btn-delete-pendientes-sel, #btn-delete-sincronizados-sel').fadeIn();
    $('.btn').removeClass('disabled');
    actualizarBotonesSeleccion();
    window.isSyncing = false;
    isSyncing = false;
}

async function eliminarRegistrosSeleccionados(claseCheckbox) {
    const ids = [];
    $(`.${claseCheckbox}:checked`).each(function() { ids.push(parseInt($(this).val())); });
    if (ids.length === 0) return;

    Swal.fire({
        title: '¿Eliminar seleccionados?',
        text: `Se eliminarán ${ids.length} registros permanentemente.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    }).then(async (result) => {
        if (result.isConfirmed) {
            for (const id of ids) await borrarPendiente(id);
            renderizarModalPendientes();
            Swal.fire('Eliminados', 'Los registros han sido borrados.', 'success');
        }
    });
}

// =========================================================================
// VISTA PREVIA PDF (desde registro de pendientes)
// =========================================================================

$(document).on('click', '.btn-ver-pdf', async function(e) {
    e.stopPropagation();
    const id = parseInt($(this).data('id'));
    if (!db) { Swal.fire('Error', 'Base de datos no inicializada', 'error'); return; }

    const btn = $(this);
    const originalHtml = btn.html();
    btn.html('<i class="fas fa-spinner fa-spin"></i>').prop('disabled', true);

    try {
        const tx = db.transaction([STORE_PENDING], 'readonly');
        const request = tx.objectStore(STORE_PENDING).get(id);

        request.onsuccess = async function() {
            const data = request.result;
            if (data && data.pdfBase64) {
                const container = document.getElementById('pdf-render-container');
                container.innerHTML = '';
                $('#pdf-preview-title').html(`<i class="fas fa-file-pdf me-2"></i>${data.nombreArchivo || 'Vista Previa'}`);
                $('#modalPdfPreview').modal('show');

                const pdfData = atob(data.pdfBase64);
                try {
                    const loadingTask = pdfjsLib.getDocument({ data: pdfData });
                    const pdf = await loadingTask.promise;

                    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                        const page = await pdf.getPage(pageNum);
                        const vpO = page.getViewport({ scale: 1 });
                        const containerWidth = container.clientWidth || window.innerWidth;
                        const desiredWidth = containerWidth - 20;
                        const visualScale = desiredWidth / vpO.width;
                        const pixelRatio = (window.devicePixelRatio || 1) * 1.5;
                        const viewport = page.getViewport({ scale: visualScale * pixelRatio });

                        const canvas = document.createElement('canvas');
                        const context = canvas.getContext('2d');
                        canvas.height = viewport.height;
                        canvas.width = viewport.width;
                        canvas.style.width = "100%";
                        canvas.style.maxWidth = `${desiredWidth}px`;
                        canvas.style.height = "auto";
                        canvas.style.marginBottom = "20px";
                        canvas.style.boxShadow = "0 4px 10px rgba(0,0,0,0.3)";
                        canvas.style.borderRadius = "4px";

                        container.appendChild(canvas);
                        await page.render({ canvasContext: context, viewport }).promise;
                    }
                } catch (renderError) {
                    console.error(renderError);
                    Swal.fire('Error Visualización', 'No se pudo renderizar el PDF.', 'error');
                }
            } else {
                Swal.fire('Error', 'No se encontró el PDF.', 'error');
            }
            btn.html(originalHtml).prop('disabled', false);
        };

        request.onerror = function() {
            Swal.fire('Error', 'Error al leer DB.', 'error');
            btn.html(originalHtml).prop('disabled', false);
        };
    } catch (error) {
        console.error(error);
        btn.html(originalHtml).prop('disabled', false);
    }
});

$('#modalPdfPreview').on('hidden.bs.modal', function() {
    document.getElementById('pdf-render-container').innerHTML = '';
});

// =========================================================================
// COMPARTIR PDF
// =========================================================================

function base64ToBlob(base64, type = 'application/pdf') {
    const binStr = atob(base64);
    const len = binStr.length;
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i++) arr[i] = binStr.charCodeAt(i);
    return new Blob([arr], { type });
}

$(document).on('click', '.btn-share-pdf', async function(e) {
    e.stopPropagation();
    const id = parseInt($(this).data('id'));
    if (!db) return;

    const btn = $(this);
    const originalHtml = btn.html();
    btn.html('<i class="fas fa-spinner fa-spin"></i>').prop('disabled', true);

    try {
        const tx = db.transaction([STORE_PENDING], 'readonly');
        const request = tx.objectStore(STORE_PENDING).get(id);

        request.onsuccess = async function() {
            const data = request.result;
            if (data && data.pdfBase64) {
                const blob = base64ToBlob(data.pdfBase64, 'application/pdf');
                const file = new File([blob], data.nombreArchivo || "reporte_actividad.pdf", { type: "application/pdf" });

                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    try {
                        await navigator.share({
                            files: [file],
                            title: 'Reporte de Actividades',
                            text: `Adjunto reporte de ${data.tipoActividad}`
                        });
                    } catch (error) {
                        if (error.name !== 'AbortError') {
                            console.error('Error al compartir:', error);
                            Swal.fire('Error', 'No se pudo compartir.', 'error');
                        }
                    }
                } else {
                    const link = document.createElement('a');
                    link.href = URL.createObjectURL(blob);
                    link.download = data.nombreArchivo;
                    link.click();
                    Swal.fire('Descargando', 'Tu dispositivo no soporta compartir directo, se descargará el archivo.', 'info');
                }
            }
            btn.html(originalHtml).prop('disabled', false);
        };
    } catch (error) {
        console.error(error);
        btn.html(originalHtml).prop('disabled', false);
    }
});

// =========================================================================
// DETECCIÓN DE DUPLICADOS
// =========================================================================

async function calcularHashPerceptualMejorado(base64Data) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = 16;
            canvas.height = 16;
            ctx.drawImage(img, 0, 0, 16, 16);

            const imageData = ctx.getImageData(0, 0, 16, 16);
            const pixels = imageData.data;
            const grayValues = [];
            for (let i = 0; i < pixels.length; i += 4) {
                const gray = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
                grayValues.push(gray);
            }

            let hash = '';
            for (let y = 0; y < 16; y++) {
                for (let x = 0; x < 15; x++) {
                    const idx1 = y * 16 + x;
                    const idx2 = y * 16 + (x + 1);
                    hash += grayValues[idx1] > grayValues[idx2] ? '1' : '0';
                }
            }
            for (let x = 0; x < 16; x++) {
                for (let y = 0; y < 15; y++) {
                    const idx1 = y * 16 + x;
                    const idx2 = (y + 1) * 16 + x;
                    hash += grayValues[idx1] > grayValues[idx2] ? '1' : '0';
                }
            }
            resolve(hash);
        };
        img.onerror = () => resolve(null);
        img.src = base64Data;
    });
}

function distanciaHamming(hash1, hash2) {
    if (!hash1 || !hash2 || hash1.length !== hash2.length) return Infinity;
    let distancia = 0;
    for (let i = 0; i < hash1.length; i++) if (hash1[i] !== hash2[i]) distancia++;
    return distancia;
}

function calcularSimilitud(distancia, longitudHash) {
    return ((longitudHash - distancia) / longitudHash) * 100;
}

async function detectarImagenesDuplicadas(previewId) {
    const idArray = selectedFiles[previewId] || [];
    if (idArray.length < 2) {
        Swal.fire({
            icon: 'info',
            title: 'Sin duplicados',
            text: 'Se necesitan al menos 2 imágenes para buscar duplicados.',
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 3000
        });
        return;
    }

    if (modoDeteccionActivo) { salirModoDeteccion(previewId); return; }

    const btn = $(`.btn-detectar-duplicados[data-preview="${previewId}"]`);
    const originalHtml = btn.html();
    btn.html('<i class="fas fa-spinner fa-spin"></i>').prop('disabled', true);

    try {
        const { value: sensibilidad } = await Swal.fire({
            title: 'Ajustar sensibilidad',
            html: `
                <p>¿Qué tan similares deben ser las imágenes para considerarse duplicadas?</p>
                <input type="range" id="sensibilidad-range" class="form-range" min="70" max="99" value="85" step="1">
                <div class="mt-2"><span id="sensibilidad-valor" class="badge bg-primary">85% similitud</span></div>
            `,
            input: 'range',
            inputAttributes: { min: 70, max: 99, step: 1 },
            inputValue: 85,
            showCancelButton: true,
            confirmButtonText: 'Detectar',
            cancelButtonText: 'Cancelar',
            didOpen: () => {
                const range = document.getElementById('sensibilidad-range');
                const valor = document.getElementById('sensibilidad-valor');
                range.addEventListener('input', (e) => { valor.textContent = e.target.value + '% similitud'; });
            }
        });

        if (!sensibilidad) { btn.html(originalHtml).prop('disabled', false); return; }

        umbralSimilitud = Math.round((1 - sensibilidad / 100) * 480);

        const imagenes = [];
        for (let i = 0; i < idArray.length; i++) {
            const id = idArray[i];
            const base64String = await getImageFromDB(id);
            if (base64String) {
                const hash = await calcularHashPerceptualMejorado(base64String);
                imagenes.push({ id, index: i, hash, base64: base64String });
            }
        }

        const gruposDuplicados = [];
        const idsProcesados = new Set();

        for (let i = 0; i < imagenes.length; i++) {
            const img1 = imagenes[i];
            if (idsProcesados.has(img1.id)) continue;
            const grupo = [img1];
            idsProcesados.add(img1.id);

            for (let j = i + 1; j < imagenes.length; j++) {
                const img2 = imagenes[j];
                if (idsProcesados.has(img2.id)) continue;
                const distancia = distanciaHamming(img1.hash, img2.hash);
                const similitud = calcularSimilitud(distancia, img1.hash.length);
                if (distancia < umbralSimilitud) {
                    grupo.push({ ...img2, similitud });
                    idsProcesados.add(img2.id);
                }
            }

            if (grupo.length > 1) gruposDuplicados.push(grupo);
        }

        gruposDuplicadosGlobal = gruposDuplicados;
        seleccionParaEliminar.clear();

        if (gruposDuplicados.length === 0) {
            Swal.fire({
                icon: 'success',
                title: '¡Todo bien!',
                text: `No se encontraron imágenes duplicadas con ${sensibilidad}% de similitud.`,
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 4000
            });
            btn.html(originalHtml).prop('disabled', false);
        } else {
            modoDeteccionActivo = true;
            btn.html('<i class="fas fa-times-circle"></i>').prop('disabled', false);
            resaltarGruposDuplicados(previewId, gruposDuplicados);
            mostrarPanelControlDuplicados(previewId, gruposDuplicados, sensibilidad);
        }
    } catch (error) {
        console.error("Error detectando duplicados:", error);
        Swal.fire('Error', 'No se pudo completar la detección de duplicados.', 'error');
        btn.html(originalHtml).prop('disabled', false);
    }
}

function resaltarGruposDuplicados(previewId, grupos) {
    $(`.image-preview-item`).removeClass('duplicate-highlight duplicate-selected');
    $('.duplicate-badge').remove();

    grupos.forEach((grupo, grupoIndex) => {
        const colores = ['#ef5350', '#f39c12', '#3498db', '#2ecc71', '#9b59b6'];
        const color = colores[grupoIndex % colores.length];

        grupo.forEach((img, idxEnGrupo) => {
            const elemento = $(`.image-preview-item[data-id="${img.id}"]`);
            elemento.addClass('duplicate-highlight');
            elemento.attr('data-duplicate-group', grupoIndex);
            elemento.attr('data-in-group-index', idxEnGrupo);
            elemento.css('border-color', color);
            elemento.css('box-shadow', `0 0 15px ${color}`);

            const badgeHtml = `
                <span class="duplicate-badge" style="position: absolute; top: 5px; left: 5px; background: ${color}; color: white; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold; z-index: 20;">
                    ${grupoIndex + 1}
                </span>
            `;
            if (elemento.find('.duplicate-badge').length === 0) elemento.append(badgeHtml);
        });
    });
}

function mostrarPanelControlDuplicados(previewId, grupos, sensibilidad) {
    $('.duplicate-control-panel').remove();

    const panel = $(`
        <div class="duplicate-control-panel">
            <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <h5 class="mb-0" style="color: #ef5350;"><i class="fas fa-copy me-2"></i>Modo Detección de Duplicados</h5>
                <div>
                    <span class="badge bg-danger me-2">${grupos.length} grupo(s)</span>
                    <span class="badge bg-info">${sensibilidad}% similitud</span>
                </div>
            </div>
            <div class="duplicate-groups-container" style="max-height: 300px; overflow-y: auto;"></div>
            <div class="duplicate-toolbar mt-3">
                <div class="d-flex flex-wrap gap-2">
                    <button type="button" class="btn btn-sm btn-outline-warning" id="btn-seleccionar-todos-duplicados">
                        <i class="fas fa-check-double me-1"></i>Seleccionar Todos
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-warning" id="btn-deseleccionar-todos-duplicados">
                        <i class="fas fa-times me-1"></i>Deseleccionar Todos
                    </button>
                    <button type="button" class="btn btn-sm btn-success" id="btn-conservar-una-todos">
                        <i class="fas fa-magic me-1"></i>Conservar Una en Todos
                    </button>
                </div>
                <div>
                    <button type="button" class="btn btn-sm btn-danger" id="btn-eliminar-seleccionados-duplicados" disabled>
                        <i class="fas fa-trash me-1"></i>Eliminar Seleccionados (<span id="contador-seleccionados">0</span>)
                    </button>
                </div>
            </div>
        </div>
    `);

    $(`#${previewId}`).closest('.evidencia-bloque').before(panel);

    const groupsContainer = panel.find('.duplicate-groups-container');

    grupos.forEach((grupo, grupoIndex) => {
        const colores = ['#ef5350', '#f39c12', '#3498db', '#2ecc71', '#9b59b6'];
        const color = colores[grupoIndex % colores.length];

        const grupoDiv = $(`
            <div class="duplicate-group" data-group-index="${grupoIndex}" style="border-left-color: ${color};">
                <div class="duplicate-group-title" style="color: ${color};">
                    <i class="fas fa-images me-2"></i>Grupo ${grupoIndex + 1} (${grupo.length} imágenes)
                </div>
                <div class="duplicate-thumbnails"></div>
                <div class="duplicate-actions">
                    <button type="button" class="btn-duplicate-keep" data-group="${grupoIndex}"><i class="fas fa-check me-1"></i>Conservar una</button>
                    <button type="button" class="btn-duplicate-delete" data-group="${grupoIndex}"><i class="fas fa-trash me-1"></i>Eliminar todas</button>
                </div>
            </div>
        `);

        const thumbnailsContainer = grupoDiv.find('.duplicate-thumbnails');

        grupo.forEach((img, idxEnGrupo) => {
            const similitudTexto = img.similitud ? ` (${img.similitud.toFixed(1)}% similitud)` : '';
            const thumb = $(`
                <div class="duplicate-thumb" data-id="${img.id}" data-group="${grupoIndex}" data-index="${idxEnGrupo}" title="Imagen ${idxEnGrupo + 1}${similitudTexto}">
                    <img src="${img.base64}" alt="Miniatura" loading="lazy" decoding="async">
                    <div class="thumb-index">${idxEnGrupo + 1}</div>
                </div>
            `);
            thumb.on('click', function(e) {
                e.preventDefault(); e.stopPropagation();
                const id = $(this).data('id');
                toggleSeleccionImagen(id, previewId);
                $(this).toggleClass('selected');
                $(this).removeClass('kept');
                actualizarContadorSeleccionados();
            });
            thumbnailsContainer.append(thumb);
        });

        groupsContainer.append(grupoDiv);
    });

    $('#btn-seleccionar-todos-duplicados').on('click', function(e) {
        e.preventDefault(); e.stopPropagation();
        $('.duplicate-thumb').each(function() {
            const id = $(this).data('id');
            if (!$(this).hasClass('selected')) {
                $(this).addClass('selected');
                $(this).removeClass('kept');
                seleccionParaEliminar.add(id);
                $(`.image-preview-item[data-id="${id}"]`).addClass('duplicate-selected');
            }
        });
        actualizarContadorSeleccionados();
    });

    $('#btn-deseleccionar-todos-duplicados').on('click', function(e) {
        e.preventDefault(); e.stopPropagation();
        $('.duplicate-thumb').removeClass('selected kept');
        seleccionParaEliminar.clear();
        $(`.image-preview-item`).removeClass('duplicate-selected');
        actualizarContadorSeleccionados();
    });

    $('#btn-conservar-una-todos').on('click', function(e) {
        e.preventDefault(); e.stopPropagation();

        $('.duplicate-thumb').removeClass('selected kept');
        seleccionParaEliminar.clear();
        $(`.image-preview-item`).removeClass('duplicate-selected');

        grupos.forEach(grupo => {
            grupo.forEach((img, idx) => {
                if (idx === 0) {
                    $(`.duplicate-thumb[data-id="${img.id}"]`).addClass('kept');
                } else {
                    seleccionParaEliminar.add(img.id);
                    $(`.duplicate-thumb[data-id="${img.id}"]`).addClass('selected');
                    $(`.image-preview-item[data-id="${img.id}"]`).addClass('duplicate-selected');
                }
            });
        });

        actualizarContadorSeleccionados();
    });

    $('#btn-eliminar-seleccionados-duplicados').on('click', function(e) {
        e.preventDefault(); e.stopPropagation();
        eliminarSeleccionadosDuplicados(previewId);
    });

    $('.btn-duplicate-keep').on('click', function(e) {
        e.preventDefault(); e.stopPropagation();
        const grupoIndex = $(this).data('group');
        const grupo = grupos[grupoIndex];

        grupo.forEach((img, idx) => {
            if (idx === 0) {
                seleccionParaEliminar.delete(img.id);
                $(`.duplicate-thumb[data-id="${img.id}"]`).removeClass('selected').addClass('kept');
                $(`.image-preview-item[data-id="${img.id}"]`).removeClass('duplicate-selected');
            } else {
                seleccionParaEliminar.add(img.id);
                $(`.duplicate-thumb[data-id="${img.id}"]`).addClass('selected').removeClass('kept');
                $(`.image-preview-item[data-id="${img.id}"]`).addClass('duplicate-selected');
            }
        });

        actualizarContadorSeleccionados();
    });

    $('.btn-duplicate-delete').on('click', function(e) {
        e.preventDefault(); e.stopPropagation();
        const grupoIndex = $(this).data('group');
        const grupo = grupos[grupoIndex];
        grupo.forEach(img => {
            const id = img.id;
            seleccionParaEliminar.add(id);
            $(`.duplicate-thumb[data-id="${id}"]`).addClass('selected').removeClass('kept');
            $(`.image-preview-item[data-id="${id}"]`).addClass('duplicate-selected');
        });
        actualizarContadorSeleccionados();
    });
}

function toggleSeleccionImagen(id, previewId) {
    if (seleccionParaEliminar.has(id)) {
        seleccionParaEliminar.delete(id);
        $(`.image-preview-item[data-id="${id}"]`).removeClass('duplicate-selected');
    } else {
        seleccionParaEliminar.add(id);
        $(`.image-preview-item[data-id="${id}"]`).addClass('duplicate-selected');
    }
}

function actualizarContadorSeleccionados() {
    const count = seleccionParaEliminar.size;
    $('#contador-seleccionados').text(count);
    $('#btn-eliminar-seleccionados-duplicados').prop('disabled', count === 0);
}

async function eliminarSeleccionadosDuplicados(previewId) {
    if (seleccionParaEliminar.size === 0) return;

    const result = await Swal.fire({
        title: '¿Eliminar imágenes seleccionadas?',
        text: `Se eliminarán ${seleccionParaEliminar.size} imagen(es) permanentemente.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef5350',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
        const totalAEliminar = seleccionParaEliminar.size;
        for (const id of seleccionParaEliminar) {
            await deleteImageFromDB(id);
            selectedFiles[previewId] = selectedFiles[previewId].filter(existingId => existingId !== id);
        }
        await saveSession();
        await renderFotosPreview(previewId);
        salirModoDeteccion(previewId);

        Swal.fire({
            icon: 'success',
            title: 'Eliminadas',
            text: `Se eliminaron ${totalAEliminar} imagen(es) duplicada(s).`,
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 3000
        });
    }
}

function salirModoDeteccion(previewId) {
    modoDeteccionActivo = false;
    gruposDuplicadosGlobal = [];
    seleccionParaEliminar.clear();

    $(`.image-preview-item`).removeClass('duplicate-highlight duplicate-selected');
    $('.duplicate-badge').remove();
    $('.duplicate-control-panel').remove();
    $(`.image-preview-item`).css('border-color', '').css('box-shadow', '');

    $(`.btn-detectar-duplicados`).each(function() {
        $(this).html('<i class="fas fa-copy"></i>');
    });
}

// =========================================================================
// INICIALIZACIÓN Y EVENTOS
// =========================================================================

document.addEventListener('DOMContentLoaded', async function() {
    try {
        loadLogoCache();
        await initDB();

        $form = $('#form-actividades');
        $fechaInput = $('#fecha-actividad');
        $tipoActividadSelect = $('#select-tipo-actividad');
        $descripcionInput = $('#descripcion-actividad');

        [PREVIEW_SIMPLE, PREVIEW_ANTES, PREVIEW_DESPUES, PREVIEW_OBSERVACIONES, PREVIEW_TICKET_DETALLE, PREVIEW_BITACORAS, PREVIEW_RESPALDO].forEach(pid => {
            if (!selectedFiles[pid]) selectedFiles[pid] = [];
        });

        $('.evidencia-bloque[data-preview]').each(function() {
            setupEvidenciaBloque($(this));
        });

        (function() {
            const $bloque = $('#bloque-listas-pdf');
            const $dropzone = $('#dropzone-listas');
            const $btnAdd = $('#btn-add-lista');
            const $input = $('#input-lista-asistencia');

            function abrirInput() { $input[0].click(); }
            $dropzone.on('click', abrirInput);
            $btnAdd.on('click', abrirInput);

            $input.on('change', async function(e) {
                if (e.target.files && e.target.files.length > 0) {
                    await procesarArchivosPDF(e.target.files);
                    this.value = '';
                }
            });

            ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
                $bloque[0].addEventListener(evt, function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                }, false);
            });
            ['dragenter', 'dragover'].forEach(evt => {
                $bloque[0].addEventListener(evt, function() { this.classList.add('drag-over'); }, false);
            });
            ['dragleave', 'drop'].forEach(evt => {
                $bloque[0].addEventListener(evt, function() { this.classList.remove('drag-over'); }, false);
            });
            $bloque[0].addEventListener('drop', async function(e) {
                const dt = e.dataTransfer;
                if (dt && dt.files && dt.files.length > 0) {
                    await procesarArchivosPDF(dt.files);
                }
            }, false);
        })();

        await checkForSavedSession();

        actualizarSeccionesPorTipo();

        [PREVIEW_SIMPLE, PREVIEW_ANTES, PREVIEW_DESPUES, PREVIEW_OBSERVACIONES, PREVIEW_TICKET_DETALLE, PREVIEW_BITACORAS, PREVIEW_RESPALDO].forEach(pid => renderFotosPreview(pid));
        renderListasAsistencia();

        await actualizarContadorPendientes();

        if (sessionStorage.getItem('openSyncModal') === 'true') {
            sessionStorage.removeItem('openSyncModal');
            setTimeout(() => {
                renderizarModalPendientes();
                $('#modalSync').modal('show');
            }, 800);
        }
    } catch (error) {
        console.error("Error en inicialización:", error);
    }

    if ($('#fecha-actividad').val() === '') {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        $('#fecha-actividad').val(`${yyyy}-${mm}-${dd}`);
    }

    $tipoActividadSelect.on('change', function() {
        actualizarSeccionesPorTipo();
        saveSession();
    });

    $('#shampu-edificio').on('change', function() {
        actualizarNivelesShampuseado();
        saveSession();
    });
    $('#shampu-nivel').on('change', saveSession);

    $('#ticket-edificio').on('change', function() {
        actualizarNivelesTickets();
        saveSession();
    });
    $('#ticket-nivel').on('change', saveSession);

    $form.on('change input', '.auto-save', saveSession);

    $(document).on('click', '#btn-enviar-actividad', async function(e) {
        e.preventDefault();

        const tipo = $('#select-tipo-actividad').val();

        if (!$fechaInput.val()) {
            Swal.fire('Campo Requerido', 'Debe seleccionar una fecha.', 'warning');
            return;
        }
        if (!tipo) {
            Swal.fire('Campo Requerido', 'Debe seleccionar un Tipo de Actividad.', 'warning');
            return;
        }

        if (tipo === TIPO_SHAMPUSEADO) {
            if (!$('#shampu-edificio').val()) {
                Swal.fire('Campo Requerido', 'Debe seleccionar un Edificio.', 'warning');
                return;
            }
            if (!$('#shampu-nivel').val()) {
                Swal.fire('Campo Requerido', 'Debe seleccionar un Nivel.', 'warning');
                return;
            }
            if (!selectedFiles[PREVIEW_ANTES] || selectedFiles[PREVIEW_ANTES].length === 0) {
                Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen en "Antes".', 'warning');
                return;
            }
            if (!selectedFiles[PREVIEW_DESPUES] || selectedFiles[PREVIEW_DESPUES].length === 0) {
                Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen en "Después".', 'warning');
                return;
            }
        } else if (tipo === TIPO_TICKETS) {
            if (!selectedFiles[PREVIEW_TICKET_DETALLE] || selectedFiles[PREVIEW_TICKET_DETALLE].length === 0) {
                Swal.fire('Foto Requerida', 'Debe adjuntar la imagen del Detalle de Solicitud.', 'warning');
                return;
            }
            if (!$('#ticket-edificio').val()) {
                Swal.fire('Campo Requerido', 'Debe seleccionar un Edificio.', 'warning');
                return;
            }
            if (!$('#ticket-nivel').val()) {
                Swal.fire('Campo Requerido', 'Debe seleccionar un Nivel.', 'warning');
                return;
            }
            if (!$('#ticket-hora-inicio').val()) {
                Swal.fire('Campo Requerido', 'Debe ingresar la Hora de Inicio.', 'warning');
                return;
            }
            if (!$('#ticket-hora-final').val()) {
                Swal.fire('Campo Requerido', 'Debe ingresar la Hora de Final.', 'warning');
                return;
            }
            if (!$('#ticket-tipo').val()) {
                Swal.fire('Campo Requerido', 'Debe seleccionar el Tipo de Ticket.', 'warning');
                return;
            }
            if (!$('#ticket-diagnostico').val().trim()) {
                Swal.fire('Campo Requerido', 'Debe ingresar el Diagnóstico.', 'warning');
                return;
            }
            if (!$('#ticket-actividad').val().trim()) {
                Swal.fire('Campo Requerido', 'Debe ingresar la Actividad.', 'warning');
                return;
            }
            if (!selectedFiles[PREVIEW_ANTES] || selectedFiles[PREVIEW_ANTES].length === 0) {
                Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen en "Antes".', 'warning');
                return;
            }
            if (!selectedFiles[PREVIEW_DESPUES] || selectedFiles[PREVIEW_DESPUES].length === 0) {
                Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen en "Después".', 'warning');
                return;
            }
        } else if (tipo === TIPO_RPBI) {
            if (!selectedFiles[PREVIEW_SIMPLE] || selectedFiles[PREVIEW_SIMPLE].length === 0) {
                Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen como evidencia.', 'warning');
                return;
            }
        } else {
            if (!$descripcionInput.val().trim()) {
                Swal.fire('Campo Requerido', 'Debe ingresar una descripción de la actividad.', 'warning');
                return;
            }
            if (!selectedFiles[PREVIEW_SIMPLE] || selectedFiles[PREVIEW_SIMPLE].length === 0) {
                Swal.fire('Foto Requerida', 'Debe agregar al menos una imagen como evidencia.', 'warning');
                return;
            }
            if (tipo === TIPO_CAPACITACIONES) {
                if (!$('#capacitacion-nombre').val().trim()) {
                    Swal.fire('Campo Requerido', 'Debe ingresar el Nombre de la Capacitación.', 'warning');
                    return;
                }
                if (!$('#capacitacion-participantes').val()) {
                    Swal.fire('Campo Requerido', 'Debe ingresar el Número de Participantes.', 'warning');
                    return;
                }
                if (!$('#capacitacion-objetivo').val().trim()) {
                    Swal.fire('Campo Requerido', 'Debe ingresar el Objetivo de la Capacitación.', 'warning');
                    return;
                }
                if (!$('#capacitacion-conclusiones').val().trim()) {
                    Swal.fire('Campo Requerido', 'Debe ingresar las Conclusiones.', 'warning');
                    return;
                }
                if (listasAsistencia.length === 0) {
                    Swal.fire('PDF Requerido', 'Para Capacitaciones es obligatorio adjuntar al menos una Lista de Asistencia en PDF.', 'warning');
                    return;
                }
            }
        }

        await generatePDF();
    });

    $(document).on('click', '.btn-detectar-duplicados', function() {
        const previewId = $(this).data('preview') || PREVIEW_SIMPLE;
        detectarImagenesDuplicadas(previewId);
    });

    $('#btn-sync-manager').on('click', function() {
        renderizarModalPendientes();
        $('#modalSync').modal('show');
    });

    $(document).on('change', '#check-all-pendientes', function() {
        $('.check-pendiente').prop('checked', $(this).is(':checked'));
        actualizarBotonesSeleccion();
    });

    $(document).on('change', '#check-all-sincronizados', function() {
        $('.check-sincronizado').prop('checked', $(this).is(':checked'));
        actualizarBotonesSeleccion();
    });

    $(document).on('change', '.check-pendiente, .check-sincronizado', function() {
        actualizarBotonesSeleccion();
    });

    $('#btn-sincronizar-seleccionados').on('click', async function() {
        const ids = [];
        $('.check-pendiente:checked').each(function() { ids.push(parseInt($(this).val())); });
        if (ids.length === 0) return;
        const todos = await obtenerPendientes();
        const listaEnviar = todos.filter(r => ids.includes(r.id));
        await procesarColaDeEnvio(listaEnviar);
    });

    $('#btn-delete-pendientes-sel').on('click', function() {
        eliminarRegistrosSeleccionados('check-pendiente');
    });

    $('#btn-delete-sincronizados-sel').on('click', function() {
        eliminarRegistrosSeleccionados('check-sincronizado');
    });

    $(document).on('click', '.btn-delete-registro', function() {
        const id = parseInt($(this).data('id'));
        Swal.fire({
            title: '¿Eliminar registro?',
            text: "Esta acción borrará el reporte de este dispositivo permanentemente.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        }).then(async (result) => {
            if (result.isConfirmed) {
                await borrarPendiente(id);
                if ($('#modalSync').hasClass('show')) renderizarModalPendientes();
                Swal.fire('Eliminado', 'El registro ha sido eliminado.', 'success');
            }
        });
    });

    $(document).on('click', '.list-group-item', function(e) {
        if ($(e.target).is('input[type="checkbox"]') ||
            $(e.target).closest('button').length > 0 ||
            $(e.target).closest('.badge').length > 0) return;
        const $checkbox = $(this).find('input[type="checkbox"]');
        if ($checkbox.length > 0) {
            $checkbox.prop('checked', !$checkbox.prop('checked'));
            $checkbox.trigger('change');
        }
    });

    $('#modalSync').on('hide.bs.modal', function(e) {
        if (window.isSyncing) { e.preventDefault(); return false; }
    });
});
