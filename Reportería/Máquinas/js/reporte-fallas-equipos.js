// =====================================================================
// CONFIG
// =====================================================================
const SCRIPT_URL_GET_FALLAS  = window.PIBRISA_ENDPOINTS.FALLAS_EQUIPOS;
const SCRIPT_URL_POST_FALLAS = window.PIBRISA_ENDPOINTS.FALLAS_EQUIPOS_ENVIAR;

const DB_NAME = 'FallasGestionDB';
const DB_VERSION = 1;
const STORE_PENDING = 'pendingFallas';

const LS_CACHE = 'cacheFallasGestion';
const LS_CACHE_TS = 'cacheFallasTimestamp';
const CACHE_TTL_MS = 5 * 60 * 1000;
const AUTO_SYNC_INTERVAL_MS = 25000;

// =====================================================================
// ESTADO GLOBAL
// =====================================================================
let db = null;
let isDbInitialized = false;
let isOnline = navigator.onLine;
let sincronizando = false;
let _autoSyncInProgress = false;
let _autoSyncTimer = null;

let categorias = [];
let colaboradores = [];
let areas = [];

let catSeleccionada = null;
let equipoSeleccionado = null;

let imgsReporteActual = [];

// Cámara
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
let lastTapTs = 0;
let fotoPendientePreview = null;

// Autocomplete
let colaboradoresFiltrados = [];
let selectedColabIndex = -1;

// =====================================================================
// UTILIDADES
// =====================================================================
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function showOverlay(msg) {
    const ov = document.getElementById('overlay');
    const m = document.getElementById('overlay-msg');
    if (m) m.textContent = "Por favor espera un momento...";
    if (ov) ov.classList.add('active');
}
function hideOverlay() {
    const ov = document.getElementById('overlay');
    if (ov) ov.classList.remove('active');
}
function hoyYMD() {
    const t = new Date();
    const y = t.getFullYear();
    const m = String(t.getMonth() + 1).padStart(2, '0');
    const d = String(t.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}
function generarIDFalla() {
    const ts = Date.now();
    const r = Math.random().toString(36).substring(2, 8);
    return "FLL-" + ts + "-" + r;
}

// =====================================================================
// INDEXEDDB
// =====================================================================
function initDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const d = e.target.result;
            if (!d.objectStoreNames.contains(STORE_PENDING)) {
                d.createObjectStore(STORE_PENDING, { keyPath: 'id' });
            }
        };
        req.onsuccess = (e) => { db = e.target.result; isDbInitialized = true; resolve(); };
        req.onerror = (e) => reject(e.target.error);
    });
}
async function dbAddPendiente(item) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDING], 'readwrite');
        const req = tx.objectStore(STORE_PENDING).add(item);
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
    });
}
async function dbGetAllPendientes() {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDING], 'readonly');
        const req = tx.objectStore(STORE_PENDING).getAll();
        req.onsuccess = (e) => {
            const arr = e.target.result || [];
            arr.sort((a, b) => (b.creadoEn || 0) - (a.creadoEn || 0));
            resolve(arr);
        };
    });
}
async function dbDeletePendiente(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDING], 'readwrite');
        const req = tx.objectStore(STORE_PENDING).delete(id);
        req.onsuccess = () => resolve();
    });
}

// =====================================================================
// CARGA DE DATOS
// =====================================================================
async function cargarDatos(forzar) {
    forzar = !!forzar;
    const hayCache = localStorage.getItem(LS_CACHE);
    const tsCache = parseInt(localStorage.getItem(LS_CACHE_TS) || '0', 10);
    const cacheVencido = !tsCache || (Date.now() - tsCache) > CACHE_TTL_MS;

    if (!navigator.onLine) {
        if (hayCache) {
            try { aplicarDatos(JSON.parse(hayCache)); } catch (e) {}
        }
        return;
    }

    if (!forzar && hayCache && !cacheVencido) {
        try { aplicarDatos(JSON.parse(hayCache)); } catch (e) {}
        cargarDatosDesdeServidor(true);
        return;
    }

    showOverlay();
    await cargarDatosDesdeServidor(false);
    hideOverlay();
}

async function cargarDatosDesdeServidor(silencioso) {
    if (!navigator.onLine) {
        if (!silencioso) {
            const data = localStorage.getItem(LS_CACHE);
            if (data) { try { aplicarDatos(JSON.parse(data)); } catch (e) {} }
        }
        return;
    }
    try {
        const data = await $.get(SCRIPT_URL_GET_FALLAS + '?modulo=fallas');
        if (data.error) throw new Error(data.mensaje || 'Error del servidor');
        aplicarDatos(data);
        try {
            localStorage.setItem(LS_CACHE, JSON.stringify(data));
            localStorage.setItem(LS_CACHE_TS, String(Date.now()));
        } catch (e) {}
    } catch (e) {
        console.error("Error cargando datos:", e);
        if (!silencioso) {
            Swal.fire('Error', 'No se pudo cargar la información: ' + e.message, 'error');
        }
    }
}

function aplicarDatos(data) {
    const nombreCatSeleccionada = catSeleccionada ? catSeleccionada.nombre : null;
    const nombreEquipoSeleccionado = equipoSeleccionado ? equipoSeleccionado.nombre : null;

    categorias = data.categorias || [];
    colaboradores = data.colaboradores || [];
    areas = data.areas || [];

    renderCategorias();
    llenarSelectAreas();

    if (nombreCatSeleccionada) {
        const idxCat = categorias.findIndex(c => c.nombre === nombreCatSeleccionada);
        if (idxCat !== -1) {
            const cat = categorias[idxCat];

            document.querySelectorAll('.cat-card').forEach(c => c.classList.remove('selected'));
            const card = document.querySelector(`.cat-card[data-idx="${idxCat}"]`);
            if (card) card.classList.add('selected');

            catSeleccionada = cat;

            document.getElementById('eq-panel').classList.add('active');
            document.getElementById('eq-panel-cat-name').textContent = cat.nombre + ' — Selecciona la máquina';

            const list = document.getElementById('eq-list');
            if (cat.equipos.length === 0) {
                list.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:20px; color:#7f8c8d;"><i class="fas fa-inbox"></i> Esta categoría no tiene equipos.</div>';
            } else {
                list.innerHTML = cat.equipos.map((eq, i) => `
                    <div class="eq-list-item" data-eq-idx="${i}">
                        <span class="eq-num-badge">${eq.numero}</span>
                        <span>${escapeHtml(eq.nombre)}</span>
                    </div>
                `).join("");
                list.querySelectorAll('.eq-list-item').forEach(el => {
                    el.addEventListener('click', function() {
                        const eqIdx = parseInt(this.getAttribute('data-eq-idx'), 10);
                        seleccionarEquipoLista(eqIdx);
                    });
                });
            }

            if (nombreEquipoSeleccionado) {
                const idxEq = cat.equipos.findIndex(e => e.nombre === nombreEquipoSeleccionado);
                if (idxEq !== -1) {
                    const eq = cat.equipos[idxEq];
                    equipoSeleccionado = {
                        nombre: eq.nombre,
                        numero: eq.numero,
                        imagen: eq.imagen,
                        categoria: cat.nombre
                    };

                    const item = document.querySelector(`#eq-list .eq-list-item[data-eq-idx="${idxEq}"]`);
                    if (item) item.classList.add('selected');

                    const res = document.getElementById('eq-resumen');
                    res.innerHTML = `<i class="fas fa-check-circle"></i> Equipo seleccionado: <b>${escapeHtml(eq.nombre)}</b> (${escapeHtml(cat.nombre)})`;
                    res.classList.add('active');
                } else {
                    equipoSeleccionado = null;
                    document.getElementById('eq-resumen').classList.remove('active');
                    document.getElementById('eq-resumen').textContent = '';
                }
            } else {
                equipoSeleccionado = null;
                document.getElementById('eq-resumen').classList.remove('active');
                document.getElementById('eq-resumen').textContent = '';
            }
        } else {
            catSeleccionada = null;
            equipoSeleccionado = null;
            document.getElementById('eq-panel').classList.remove('active');
            document.getElementById('eq-list').innerHTML = '';
            document.getElementById('eq-resumen').classList.remove('active');
            document.getElementById('eq-resumen').textContent = '';
        }
    }
}

// =====================================================================
// RENDER CATEGORÍAS
// =====================================================================
function renderCategorias() {
    const grid = document.getElementById('cats-grid');

    if (categorias.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:20px; color:#7f8c8d;"><i class="fas fa-inbox" style="font-size:2rem; display:block; margin-bottom:8px; color:#ccc;"></i>No hay categorías disponibles.</div>';
        return;
    }

    grid.innerHTML = categorias.map((cat, idx) => {
        const imgHtml = cat.imagen
            ? `<img loading="lazy" decoding="async" src="${escapeHtml(cat.imagen)}" onerror="this.style.display='none';this.parentNode.innerHTML='<i class=\\'fas fa-tools\\'></i>';" alt="">`
            : '<i class="fas fa-tools"></i>';
        return `
            <div class="cat-card" data-idx="${idx}">
                <div class="cat-img">${imgHtml}</div>
                <div class="cat-name">${escapeHtml(cat.nombre)}</div>
                <div class="cat-count">${cat.equipos.length} equipo${cat.equipos.length !== 1 ? 's' : ''}</div>
            </div>
        `;
    }).join("");

    grid.querySelectorAll('.cat-card').forEach(card => {
        card.addEventListener('click', function() {
            const idx = parseInt(this.getAttribute('data-idx'), 10);
            seleccionarCategoria(idx);
        });
    });
}

function seleccionarCategoria(idx) {
    const cat = categorias[idx];
    if (!cat) return;

    catSeleccionada = cat;
    equipoSeleccionado = null;

    document.querySelectorAll('.cat-card').forEach(c => c.classList.remove('selected'));
    const card = document.querySelector(`.cat-card[data-idx="${idx}"]`);
    if (card) card.classList.add('selected');

    document.getElementById('eq-panel').classList.add('active');
    document.getElementById('eq-panel-cat-name').textContent = cat.nombre + ' — Selecciona la máquina';

    const list = document.getElementById('eq-list');
    if (cat.equipos.length === 0) {
        list.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:20px; color:#7f8c8d;"><i class="fas fa-inbox"></i> Esta categoría no tiene equipos.</div>';
    } else {
        list.innerHTML = cat.equipos.map((eq, i) => `
            <div class="eq-list-item" data-eq-idx="${i}">
                <span class="eq-num-badge">${eq.numero}</span>
                <span>${escapeHtml(eq.nombre)}</span>
            </div>
        `).join("");

        list.querySelectorAll('.eq-list-item').forEach(el => {
            el.addEventListener('click', function() {
                const eqIdx = parseInt(this.getAttribute('data-eq-idx'), 10);
                seleccionarEquipoLista(eqIdx);
            });
        });
    }

    document.getElementById('eq-resumen').classList.remove('active');
    document.getElementById('eq-resumen').textContent = '';
}

function seleccionarEquipoLista(eqIdx) {
    if (!catSeleccionada) return;
    const eq = catSeleccionada.equipos[eqIdx];
    if (!eq) return;

    equipoSeleccionado = {
        nombre: eq.nombre,
        numero: eq.numero,
        imagen: eq.imagen,
        categoria: catSeleccionada.nombre
    };

    document.querySelectorAll('#eq-list .eq-list-item').forEach(el => el.classList.remove('selected'));
    const item = document.querySelector(`#eq-list .eq-list-item[data-eq-idx="${eqIdx}"]`);
    if (item) {
        item.classList.add('selected');
        item.scrollIntoView({ block: 'nearest' });
    }

    const res = document.getElementById('eq-resumen');
    res.innerHTML = `<i class="fas fa-check-circle"></i> Equipo seleccionado: <b>${escapeHtml(eq.nombre)}</b> (${escapeHtml(catSeleccionada.nombre)})`;
    res.classList.add('active');
}

function llenarSelectAreas() {
    const selAr = document.getElementById('form-area');
    if (areas.length === 0) {
        selAr.innerHTML = '<option value="">No hay áreas disponibles</option>';
    } else {
        selAr.innerHTML = '<option value="">Seleccionar área</option>' +
            areas.map(a => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join("");
    }
}

// =====================================================================
// RESET FORM
// =====================================================================
function resetFormulario() {
    catSeleccionada = null;
    equipoSeleccionado = null;
    document.querySelectorAll('.cat-card').forEach(c => c.classList.remove('selected'));
    document.getElementById('eq-panel').classList.remove('active');
    document.getElementById('eq-list').innerHTML = '';
    document.getElementById('eq-resumen').classList.remove('active');
    document.getElementById('form-reportado').value = '';
    document.getElementById('form-area').value = '';
    document.getElementById('form-falla').value = '';
    document.getElementById('form-descripcion').value = '';
    imgsReporteActual = [];
    renderImgsPreview();
    hideSuggestionsColab();
}

function renderImgsPreview() {
    const cont = document.getElementById('imgs-preview');
    cont.innerHTML = imgsReporteActual.map((img, i) =>
        `<div class="img-preview-item">
            <img src="${img.dataUrl}" alt="Foto de la falla ${i + 1}" data-idx="${i}" style="cursor: zoom-in;" loading="lazy" decoding="async">
            <button type="button" class="remove-img" data-idx="${i}"><i class="fas fa-times"></i></button>
        </div>`
    ).join("");
    cont.querySelectorAll('img[data-idx]').forEach(el => {
        el.addEventListener('click', function() {
            const idx = parseInt(this.getAttribute('data-idx'), 10) || 0;
            if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
                window.PibrisaUI.openPhotoViewer(imgsReporteActual.map(x => x.dataUrl), idx, 'Foto de la Falla', { icon: 'fas fa-images' });
            }
        });
    });
    cont.querySelectorAll('.remove-img').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const idx = parseInt(this.getAttribute('data-idx'), 10);
            imgsReporteActual.splice(idx, 1);
            renderImgsPreview();
        });
    });
    if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
        window.PibrisaUI.syncEvidenceBlock('bloque-fotos-falla', imgsReporteActual.length, 5);
    }
}

// =====================================================================
// AUTOCOMPLETE COLABORADOR
// =====================================================================
function initAutocompleteColaborador() {
    const input = document.getElementById('form-reportado');
    input.addEventListener('input', function() {
        const value = this.value.toLowerCase();
        colaboradoresFiltrados = colaboradores.filter(col => col.toLowerCase().includes(value));
        showSuggestionsColab(colaboradoresFiltrados);
    });
    input.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); highlightSuggestionColab('down'); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); highlightSuggestionColab('up'); }
        else if (e.key === 'Enter') { e.preventDefault(); selectHighlightedColab(); }
        else if (e.key === 'Escape') hideSuggestionsColab();
    });
    input.addEventListener('blur', () => setTimeout(hideSuggestionsColab, 200));
    document.addEventListener('click', (e) => {
        const sugg = document.getElementById('form-reportado-suggestions');
        if (!input.contains(e.target) && !sugg.contains(e.target)) hideSuggestionsColab();
    });
}

function showSuggestionsColab(lista) {
    const c = document.getElementById('form-reportado-suggestions');
    c.innerHTML = '';
    if (lista.length === 0) { hideSuggestionsColab(); return; }
    lista.forEach((s, i) => {
        const div = document.createElement('div');
        div.className = 'autocomplete-suggestion';
        div.textContent = s;
        div.dataset.index = i;
        div.addEventListener('mousedown', (e) => { e.preventDefault(); selectSuggestionColab(s); });
        div.addEventListener('mouseover', () => highlightSuggestionColabIndex(i));
        c.appendChild(div);
    });
    c.style.display = 'block';
    selectedColabIndex = -1;
}
function hideSuggestionsColab() {
    document.getElementById('form-reportado-suggestions').style.display = 'none';
    selectedColabIndex = -1;
}
function highlightSuggestionColab(dir) {
    const sugg = document.querySelectorAll('#form-reportado-suggestions .autocomplete-suggestion');
    if (sugg.length === 0) return;
    sugg.forEach(s => s.classList.remove('highlighted'));
    if (dir === 'down') selectedColabIndex = (selectedColabIndex + 1) % sugg.length;
    else selectedColabIndex = (selectedColabIndex - 1 + sugg.length) % sugg.length;
    sugg[selectedColabIndex].classList.add('highlighted');
    sugg[selectedColabIndex].scrollIntoView({ block: 'nearest' });
}
function highlightSuggestionColabIndex(idx) {
    const sugg = document.querySelectorAll('#form-reportado-suggestions .autocomplete-suggestion');
    sugg.forEach(s => s.classList.remove('highlighted'));
    selectedColabIndex = idx;
    if (idx >= 0 && idx < sugg.length) sugg[idx].classList.add('highlighted');
}
function selectHighlightedColab() {
    if (selectedColabIndex >= 0 && colaboradoresFiltrados[selectedColabIndex]) {
        selectSuggestionColab(colaboradoresFiltrados[selectedColabIndex]);
    }
}
function selectSuggestionColab(s) {
    document.getElementById('form-reportado').value = s;
    hideSuggestionsColab();
}

// =====================================================================
// ENVIAR REPORTE
// =====================================================================
async function enviarReporteFalla() {
    const reportadoPor = document.getElementById('form-reportado').value.trim();
    const area = document.getElementById('form-area').value;
    const falla = document.getElementById('form-falla').value.trim();
    const descripcion = document.getElementById('form-descripcion').value.trim();

    if (!catSeleccionada) {
        Swal.fire('Falta categoría', 'Selecciona la categoría del equipo.', 'warning');
        return;
    }
    if (!equipoSeleccionado) {
        Swal.fire('Falta equipo', 'Selecciona la máquina de la lista.', 'warning');
        return;
    }
    if (!reportadoPor || !area || !falla) {
        Swal.fire('Datos Incompletos', 'Completa Reportado por, Área y Falla.', 'warning');
        return;
    }
    if (colaboradores.length > 0 && !colaboradores.includes(reportadoPor)) {
        Swal.fire('Colaborador inválido', 'Selecciona un colaborador de la lista.', 'warning');
        return;
    }

    const id = generarIDFalla();
    const fecha = hoyYMD();
    const imagenesBase64 = imgsReporteActual.map(i => i.dataUrl);

    if (!navigator.onLine) {
        try {
            await dbAddPendiente({
                id: id,
                tipo: 'reporte',
                fecha: fecha,
                categoria: equipoSeleccionado.categoria,
                equipo: equipoSeleccionado.nombre,
                reportadoPor: reportadoPor,
                area: area,
                falla: falla,
                descripcion: descripcion,
                imagenesBase64: imagenesBase64,
                creadoEn: Date.now()
            });
            await actualizarBadgePendientes();
            resetFormulario();
            Swal.fire({
                icon: 'info',
                title: 'Guardado offline',
                html: '<p>Se sincronizará cuando vuelva la conexión.</p>',
                confirmButtonColor: '#2c3e50'
            });
        } catch (e) {
            Swal.fire('Error', 'No se pudo guardar: ' + e.message, 'error');
        }
        return;
    }

    showOverlay();
    const btn = document.getElementById('btn-enviar-reporte');
    btn.disabled = true;

    try {
        const params = new URLSearchParams();
        params.append('accion', 'reportar');
        params.append('id', id);
        params.append('fecha', fecha);
        params.append('categoria', equipoSeleccionado.categoria);
        params.append('equipo', equipoSeleccionado.nombre);
        params.append('reportadoPor', reportadoPor);
        params.append('area', area);
        params.append('falla', falla);
        params.append('descripcion', descripcion);
        params.append('imagenesBase64', JSON.stringify(imagenesBase64));

        const resp = await fetch(SCRIPT_URL_POST_FALLAS, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: params.toString(),
            redirect: 'follow'
        });
        const txt = await resp.text();
        if (/^Error:/i.test(txt.trim())) throw new Error(txt.trim());

        hideOverlay();
        await Swal.fire({
            icon: 'success',
            title: '¡Reporte enviado!',
            html: '<p>La falla se registró correctamente.</p>',
            confirmButtonText: 'Aceptar',
            confirmButtonColor: '#2c3e50'
        });
        resetFormulario();
    } catch (e) {
        console.error("Error enviando reporte:", e);
        hideOverlay();
        Swal.fire('Error', 'No se pudo enviar el reporte: ' + e.message, 'error');
    } finally {
        btn.disabled = false;
    }
}

// =====================================================================
// COLA DE PENDIENTES
// =====================================================================
async function actualizarBadgePendientes() {
    try {
        const pend = await dbGetAllPendientes();
        const badge = document.getElementById('badge-pendientes');
        if (pend.length > 0) {
            badge.textContent = pend.length > 99 ? '99+' : pend.length;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    } catch (e) { console.error(e); }
}

async function abrirModalSync() {
    const pend = await dbGetAllPendientes();
    const lista = document.getElementById('lista-pendientes');
    const contador = document.getElementById('contador-pendientes');
    document.getElementById('check-all-pendientes').checked = false;

    contador.textContent = pend.length + ' pendiente' + (pend.length !== 1 ? 's' : '');

    if (pend.length === 0) {
        lista.innerHTML = '<div style="text-align:center; padding:40px 20px; color:#7f8c8d;"><i class="fas fa-inbox" style="font-size:2.5rem; display:block; margin-bottom:10px; color:#ccc;"></i>No hay reportes pendientes.</div>';
        actualizarBotonesSel();
        document.getElementById('modal-sync').classList.add('active');
        return;
    }

    lista.innerHTML = pend.map(p => {
        const desc = `Falla en "${escapeHtml(p.equipo)}" (${escapeHtml(p.categoria || '')}) — ${escapeHtml(p.falla || '')}`;
        const meta = new Date(p.creadoEn).toLocaleString();

        return `
            <div class="pend-item">
                <label style="display:flex; align-items:flex-start; gap:10px; cursor:pointer; margin:0;">
                    <input type="checkbox" class="check-pend" value="${escapeHtml(p.id)}" checked style="width:18px; height:18px; margin-top:2px; cursor:pointer;">
                    <div style="flex:1;">
                        <div class="titulo"><span class="badge-origen reporte">Reporte</span> ${desc}</div>
                        <div class="meta"><i class="fas fa-clock"></i> ${meta}</div>
                    </div>
                </label>
            </div>
        `;
    }).join("");

    lista.querySelectorAll('.check-pend').forEach(cb => {
        cb.addEventListener('change', actualizarBotonesSel);
    });

    document.getElementById('modal-sync').classList.add('active');
    actualizarBotonesSel();
}

function cerrarModalSync() {
    if (sincronizando) return;
    document.getElementById('modal-sync').classList.remove('active');
}

function actualizarBotonesSel() {
    const sel = document.querySelectorAll('.check-pend:checked').length;
    const total = document.querySelectorAll('.check-pend').length;
    const btnSinc = document.getElementById('btn-sincronizar-seleccionados');
    const btnDel = document.getElementById('btn-delete-sel');
    btnSinc.disabled = sel === 0 || sincronizando || !isOnline;
    btnDel.disabled = sel === 0 || sincronizando;
    const all = document.getElementById('check-all-pendientes');
    if (total === 0) all.checked = false;
    else all.checked = sel === total;
}

async function sincronizarSeleccionados() {
    if (sincronizando) return;
    if (!navigator.onLine) {
        Swal.fire('Sin conexión', 'No puedes sincronizar sin internet.', 'warning');
        return;
    }
    const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => c.value);
    if (ids.length === 0) return;

    const todos = await dbGetAllPendientes();
    const aEnviar = todos.filter(r => ids.includes(r.id));

    sincronizando = true;
    const btn = document.getElementById('btn-sincronizar-seleccionados');
    const btnDel = document.getElementById('btn-delete-sel');
    const original = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sincronizando...';
    btn.disabled = true;
    btnDel.disabled = true;

    let exitos = 0, errores = 0;

    for (const item of aEnviar) {
        try {
            const params = new URLSearchParams();
            params.append('accion', 'reportar');
            params.append('id', item.id);
            params.append('fecha', item.fecha);
            params.append('categoria', item.categoria || '');
            params.append('equipo', item.equipo);
            params.append('reportadoPor', item.reportadoPor);
            params.append('area', item.area);
            params.append('falla', item.falla);
            params.append('descripcion', item.descripcion || '');
            params.append('imagenesBase64', JSON.stringify(item.imagenesBase64 || []));
            const resp = await fetch(SCRIPT_URL_POST_FALLAS, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                body: params.toString(),
                redirect: 'follow'
            });
            const txt = await resp.text();
            if (/^Error:/i.test(txt.trim())) throw new Error(txt.trim());
            await dbDeletePendiente(item.id);
            exitos++;
        } catch (e) {
            console.error("Error sincronizando item:", e);
            errores++;
        }
        await new Promise(r => setTimeout(r, 600));
    }

    sincronizando = false;
    btn.innerHTML = original;
    btn.disabled = false;
    btnDel.disabled = false;
    await actualizarBadgePendientes();

    if (errores === 0) {
        cerrarModalSync();
        Swal.fire({
            icon: 'success', title: 'Proceso Completado',
            html: `✅ Se enviaron ${exitos} reporte(s) correctamente.`,
            confirmButtonColor: '#28a745'
        });
    } else {
        Swal.fire({
            title: 'Proceso Finalizado',
            html: `✅ Enviados: ${exitos}<br>❌ Con errores: ${errores}<br><small>Los que fallaron se mantienen pendientes.</small>`,
            icon: 'warning'
        });
    }
}

async function eliminarSeleccionados() {
    if (sincronizando) return;
    const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => c.value);
    if (ids.length === 0) return;

    const r = await Swal.fire({
        title: '¿Descartar cambios?',
        text: `Se eliminarán ${ids.length} item(s) pendientes sin aplicar.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e74c3c',
        confirmButtonText: 'Sí, descartar',
        cancelButtonText: 'Cancelar'
    });
    if (!r.isConfirmed) return;

    for (const id of ids) await dbDeletePendiente(id);
    await actualizarBadgePendientes();
    await abrirModalSync();
}

// =====================================================================
// AUTO-SYNC
// =====================================================================
function iniciarAutoSync() {
    if (_autoSyncTimer) clearInterval(_autoSyncTimer);
    _autoSyncTimer = setInterval(intentarAutoSync, AUTO_SYNC_INTERVAL_MS);
    setTimeout(intentarAutoSync, 4000);
}

async function intentarAutoSync() {
    if (_autoSyncInProgress || sincronizando || !navigator.onLine || !isDbInitialized) return;
    try {
        const pend = await dbGetAllPendientes();
        if (pend.length === 0) return;
        _autoSyncInProgress = true;
        for (const item of pend) {
            try {
                const params = new URLSearchParams();
                params.append('accion', 'reportar');
                params.append('id', item.id);
                params.append('fecha', item.fecha);
                params.append('categoria', item.categoria || '');
                params.append('equipo', item.equipo);
                params.append('reportadoPor', item.reportadoPor);
                params.append('area', item.area);
                params.append('falla', item.falla);
                params.append('descripcion', item.descripcion || '');
                params.append('imagenesBase64', JSON.stringify(item.imagenesBase64 || []));
                const resp = await fetch(SCRIPT_URL_POST_FALLAS, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                    body: params.toString(),
                    redirect: 'follow'
                });
                const txt = await resp.text();
                if (/^Error:/i.test(txt.trim())) throw new Error(txt.trim());
                await dbDeletePendiente(item.id);
            } catch (e) {
                console.warn("AutoSync error item:", e);
            }
            await new Promise(r => setTimeout(r, 600));
        }
        await actualizarBadgePendientes();
    } catch (e) {
        console.warn('AutoSync general error:', e);
    } finally {
        _autoSyncInProgress = false;
    }
}

// =====================================================================
// CÁMARA
// =====================================================================
function esDispositivoMovil() {
    const ua = navigator.userAgent.toLowerCase();
    return /android|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i.test(ua);
}
function getPinchDistance(t1, t2) {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
}
function abrirCamara() {
    if (imgsReporteActual.length >= 5) {
        Swal.fire('Límite alcanzado', 'Máximo 5 fotos por reporte.', 'info');
        return;
    }
    openCameraModal();
}
function openCameraModal() {
    fotoPendientePreview = null;
    zoomLevel = 1; flashOn = false; torchSupported = false;
    isMobileDevice = esDispositivoMovil();
    currentFacingMode = 'environment';

    const loadingEl = document.getElementById('camera-loading-overlay');
    if (loadingEl) { loadingEl.classList.remove('hidden'); loadingEl.style.display = ''; }
    const msgEl = document.getElementById('camera-message');
    if (msgEl) msgEl.style.display = 'none';
    const previewEl = document.getElementById('foto-capturada-preview');
    if (previewEl) previewEl.style.display = 'none';
    const controlsEl = document.getElementById('camera-controls-captura');
    if (controlsEl) controlsEl.style.display = 'flex';
    const fotoPrevControls = document.getElementById('fotoPreviewControls');
    if (fotoPrevControls) fotoPrevControls.style.display = 'none';
    const flashBtn = document.getElementById('flash-toggle');
    if (flashBtn) { flashBtn.classList.remove('active'); flashBtn.disabled = false; }

    document.body.classList.add('camera-active');
    document.documentElement.classList.add('camera-active-html');

    const modalEl = document.getElementById('cameraCaptureModal');
    const cameraModal = bootstrap.Modal.getOrCreateInstance(modalEl, { backdrop: 'static', keyboard: false });

    modalEl.addEventListener('hidden.bs.modal', function handler() {
        stopCamera();
        resetCameraControls();
        resetFotoPreviewState();
        document.body.classList.remove('camera-active');
        document.documentElement.classList.remove('camera-active-html');
        removeTouchZoomEvents();
        const lEl = document.getElementById('camera-loading-overlay');
        if (lEl) { lEl.classList.add('hidden'); lEl.style.display = ''; }
        modalEl.removeEventListener('hidden.bs.modal', handler);
    });

    cameraModal.show();

    let camaraIniciada = false;
    const arrancarCamara = async () => {
        if (camaraIniciada) return;
        camaraIniciada = true;
        await initializeCamera();
        addTouchZoomEvents();
    };

    modalEl.addEventListener('shown.bs.modal', function onShown() {
        modalEl.removeEventListener('shown.bs.modal', onShown);
        setTimeout(arrancarCamara, 120);
    });
    setTimeout(arrancarCamara, 400);
}

async function initializeCamera() {
    const loadingEl = document.getElementById('camera-loading-overlay');
    const msgEl = document.getElementById('camera-message');
    if (msgEl) msgEl.style.display = 'none';
    if (loadingEl) { loadingEl.classList.remove('hidden'); loadingEl.style.display = ''; }

    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            showCameraError('Tu navegador no soporta el acceso a la cámara.');
            if (loadingEl) { loadingEl.classList.add('hidden'); loadingEl.style.display = ''; }
            return;
        }
        const constraints = {
            video: { facingMode: { ideal: currentFacingMode }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 30 } },
            audio: false
        };
        cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
        const videoElement = document.getElementById('camera-video');
        videoElement.srcObject = cameraStream;
        videoElement.style.transform = isMobileDevice ? 'scale(1)' : 'scaleX(-1)';
        try { await videoElement.play(); } catch (e) {}

        await new Promise((resolve) => {
            let resuelto = false;
            const terminar = () => { if (resuelto) return; resuelto = true; cleanup(); resolve(); };
            const checkReady = () => { if (videoElement.videoWidth > 0 && videoElement.readyState >= 2) terminar(); };
            const intervalId = setInterval(checkReady, 80);
            const timeoutId = setTimeout(terminar, 4000);
            const cleanup = () => {
                clearInterval(intervalId);
                clearTimeout(timeoutId);
                videoElement.removeEventListener('loadeddata', checkReady);
                videoElement.removeEventListener('canplay', checkReady);
                videoElement.removeEventListener('playing', checkReady);
            };
            videoElement.addEventListener('loadeddata', checkReady);
            videoElement.addEventListener('canplay', checkReady);
            videoElement.addEventListener('playing', checkReady);
            checkReady();
        });

        try {
            const track = cameraStream.getVideoTracks()[0];
            const caps = track.getCapabilities ? track.getCapabilities() : {};
            torchSupported = !!caps.torch;
            const flashBtn = document.getElementById('flash-toggle');
            if (flashBtn) { flashBtn.disabled = !torchSupported; }
        } catch (e) { torchSupported = false; }

        applyZoom();
        const container = document.querySelector('.camera-container');
        if (container) container.classList.remove('no-camera');
        if (loadingEl) { loadingEl.classList.add('hidden'); loadingEl.style.display = ''; }
    } catch (error) {
        console.error('Error al acceder a la cámara:', error);
        showCameraError('No se pudo acceder a la cámara. Verifica los permisos.');
        if (loadingEl) { loadingEl.classList.add('hidden'); loadingEl.style.display = ''; }
    }
}

function showCameraError(message) {
    const msgEl = document.getElementById('camera-message');
    if (msgEl) { msgEl.textContent = message; msgEl.style.display = 'block'; }
    const container = document.querySelector('.camera-container');
    if (container) container.classList.add('no-camera');
}
function stopCamera() {
    if (cameraStream) { cameraStream.getTracks().forEach(t => t.stop()); cameraStream = null; }
    const v = document.getElementById('camera-video');
    if (v) v.srcObject = null;
}
function resetCameraControls() {
    zoomLevel = ZOOM_MIN; flashOn = false; torchSupported = false; currentFacingMode = 'environment';
    const flashBtn = document.getElementById('flash-toggle');
    if (flashBtn) flashBtn.classList.remove('active');
    applyZoom();
    updateZoomDisplay();
}
function applyZoom() {
    const v = document.getElementById('camera-video');
    if (!v) return;
    const base = isMobileDevice ? '' : 'scaleX(-1) ';
    v.style.transform = base + 'scale(' + zoomLevel + ')';
    updateZoomDisplay();
}
function updateZoomDisplay() {
    const el = document.getElementById('zoom-level-display');
    if (el) el.textContent = zoomLevel.toFixed(1) + 'x';
}
async function capturePhoto() {
    if (!cameraStream) return;
    const videoElement = document.getElementById('camera-video');
    const canvasEl = document.getElementById('camera-canvas');
    const context = canvasEl.getContext('2d', { alpha: false });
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
                if (zoomLevel > 1 && dataUrl) dataUrl = await recortarImagenConZoom(dataUrl, zoomLevel);
            }
        } catch (e) { dataUrl = null; }
    }

    if (!dataUrl) {
        canvasEl.width = vw; canvasEl.height = vh;
        const cropW = vw / zoomLevel, cropH = vh / zoomLevel;
        const cropX = (vw - cropW) / 2, cropY = (vh - cropH) / 2;
        if (!isMobileDevice) {
            context.save();
            context.translate(canvasEl.width, 0);
            context.scale(-1, 1);
            context.drawImage(videoElement, cropX, cropY, cropW, cropH, 0, 0, vw, vh);
            context.restore();
        } else {
            context.drawImage(videoElement, cropX, cropY, cropW, cropH, 0, 0, vw, vh);
        }
        dataUrl = canvasEl.toDataURL('image/jpeg', 0.85);
        canvasEl.width = 0; canvasEl.height = 0;
    }

    stopCamera();
    if (dataUrl && !dataUrl.startsWith('data:image/jpeg')) dataUrl = await normalizarAJPEG(dataUrl);

    fotoPendientePreview = { base64: dataUrl };
    const imgPreview = document.getElementById('foto-capturada-preview');
    if (imgPreview) { imgPreview.src = dataUrl; imgPreview.style.display = 'block'; }
    const controlsEl = document.getElementById('camera-controls-captura');
    if (controlsEl) controlsEl.style.display = 'none';
    const fotoPrevControls = document.getElementById('fotoPreviewControls');
    if (fotoPrevControls) fotoPrevControls.style.display = 'flex';
}

function recortarImagenConZoom(dataUrl, factor) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const w = img.width, h = img.height;
            const cropW = w / factor, cropH = h / factor;
            const cropX = (w - cropW) / 2, cropY = (h - cropH) / 2;
            const canvasEl = document.createElement('canvas');
            canvasEl.width = w; canvasEl.height = h;
            const ctx2 = canvasEl.getContext('2d');
            ctx2.imageSmoothingEnabled = true;
            ctx2.imageSmoothingQuality = 'high';
            ctx2.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, w, h);
            const out = canvasEl.toDataURL('image/jpeg', 0.85);
            canvasEl.width = 0; canvasEl.height = 0;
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
                const canvasEl = document.createElement('canvas');
                canvasEl.width = img.width; canvasEl.height = img.height;
                const ctx2 = canvasEl.getContext('2d', { alpha: false });
                ctx2.fillStyle = '#ffffff';
                ctx2.fillRect(0, 0, canvasEl.width, canvasEl.height);
                ctx2.drawImage(img, 0, 0);
                const out = canvasEl.toDataURL('image/jpeg', 0.85);
                canvasEl.width = 0; canvasEl.height = 0;
                img.src = '';
                resolve(out);
            } catch (e) { resolve(dataUrl); }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
    });
}
function resetFotoPreviewState() {
    fotoPendientePreview = null;
    const imgPreview = document.getElementById('foto-capturada-preview');
    if (imgPreview) { imgPreview.src = ''; imgPreview.style.display = 'none'; }
    const fotoPrevControls = document.getElementById('fotoPreviewControls');
    if (fotoPrevControls) fotoPrevControls.style.display = 'none';
    const controlsEl = document.getElementById('camera-controls-captura');
    if (controlsEl) controlsEl.style.display = 'flex';
}
async function aceptarFotoCapturada() {
    if (!fotoPendientePreview || !fotoPendientePreview.base64) return;
    const base64Captura = fotoPendientePreview.base64;
    fotoPendientePreview = null;
    const imgPreview = document.getElementById('foto-capturada-preview');
    if (imgPreview) { imgPreview.src = ''; imgPreview.style.display = 'none'; }

    const camModal = bootstrap.Modal.getInstance(document.getElementById('cameraCaptureModal'));
    if (camModal) camModal.hide();

    try {
        const base64Data = await compressImage(base64Captura, 0.6, 1280);
        imgsReporteActual.push({ dataUrl: base64Data });
        renderImgsPreview();
    } catch (err) {
        console.error('Error aceptando foto:', err);
        Swal.fire('Error', 'No se pudo guardar la foto.', 'error');
    }
}
async function reintentarFotoCapturada() {
    fotoPendientePreview = null;
    const imgPreview = document.getElementById('foto-capturada-preview');
    if (imgPreview) { imgPreview.src = ''; imgPreview.style.display = 'none'; }
    const fotoPrevControls = document.getElementById('fotoPreviewControls');
    if (fotoPrevControls) fotoPrevControls.style.display = 'none';

    const loadingEl = document.getElementById('camera-loading-overlay');
    if (loadingEl) { loadingEl.classList.remove('hidden'); loadingEl.style.display = ''; }
    await initializeCamera();
    const controlsEl = document.getElementById('camera-controls-captura');
    if (controlsEl) controlsEl.style.display = 'flex';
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
        const fotoPrevControls = document.getElementById('fotoPreviewControls');
        if (fotoPrevControls && fotoPrevControls.style.display === 'flex') return;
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

async function compressImage(file, quality, maxWidth) {
    quality = quality || 0.7;
    maxWidth = maxWidth || 1280;
    if (typeof file === 'string' && file.startsWith('data:image/')) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                try {
                    const canvasEl = document.createElement('canvas');
                    const ctx2 = canvasEl.getContext('2d', { alpha: false });
                    let width = img.width, height = img.height;
                    if (width > maxWidth) { const ratio = maxWidth / width; width = maxWidth; height = Math.round(height * ratio); }
                    canvasEl.width = width; canvasEl.height = height;
                    ctx2.fillStyle = '#ffffff';
                    ctx2.fillRect(0, 0, width, height);
                    ctx2.drawImage(img, 0, 0, width, height);
                    const result = canvasEl.toDataURL('image/jpeg', quality);
                    canvasEl.width = 0; canvasEl.height = 0;
                    img.src = '';
                    resolve(result);
                } catch (e) { resolve(file); }
            };
            img.onerror = () => resolve(file);
            img.src = file;
        });
    }
    return file;
}

// =====================================================================
// EVENTOS
// =====================================================================
function configurarEventos() {
    if (window.PibrisaUI && typeof window.PibrisaUI.bindEvidenceDropzone === 'function') {
        window.PibrisaUI.bindEvidenceDropzone(
            'bloque-fotos-falla',
            async (files) => {
                const imgs = Array.from(files || []).filter(f => !f.type || f.type.startsWith('image/'));
                for (const file of imgs) {
                    if (imgsReporteActual.length >= 5) {
                        Swal.fire('Límite alcanzado', 'Máximo 5 fotos por reporte.', 'info');
                        break;
                    }
                    try {
                        const dataUrl = await new Promise((resolve, reject) => {
                            const r = new FileReader();
                            r.onload = () => resolve(r.result);
                            r.onerror = reject;
                            r.readAsDataURL(file);
                        });
                        imgsReporteActual.push({ dataUrl });
                    } catch (_) {}
                }
                renderImgsPreview();
            },
            abrirCamara
        );
    } else {
        document.getElementById('btn-add-foto').addEventListener('click', abrirCamara);
        document.getElementById('dz-fotos-falla')?.addEventListener('click', abrirCamara);
    }
    document.getElementById('btn-enviar-reporte').addEventListener('click', enviarReporteFalla);

    document.getElementById('capture-btn').addEventListener('click', capturePhoto);
    document.getElementById('btn-aceptar-foto').addEventListener('click', aceptarFotoCapturada);
    document.getElementById('btn-reintentar-foto').addEventListener('click', reintentarFotoCapturada);
    document.getElementById('flash-toggle').addEventListener('click', toggleFlash);
    document.getElementById('zoom-in').addEventListener('click', zoomIn);
    document.getElementById('zoom-out').addEventListener('click', zoomOut);

    document.getElementById('btn-sync').addEventListener('click', abrirModalSync);
    document.getElementById('check-all-pendientes').addEventListener('change', function() {
        document.querySelectorAll('.check-pend').forEach(c => c.checked = this.checked);
        actualizarBotonesSel();
    });

    window.addEventListener('online', function() {
        actualizarEstadoConexion();
        cargarDatos(false);
        intentarAutoSync();
    });
    window.addEventListener('offline', function() {
        actualizarEstadoConexion();
    });

    initAutocompleteColaborador();
}

function actualizarEstadoConexion() {
    isOnline = navigator.onLine;
    const ind = document.getElementById('conexion-indicator');
    const icon = document.getElementById('conexion-icon');
    const banner = document.getElementById('offline-banner');
    if (isOnline) {
        ind.className = 'conexion-indicator online';
        icon.className = 'fas fa-wifi';
        banner.classList.remove('active');
    } else {
        ind.className = 'conexion-indicator offline';
        icon.className = 'fas fa-wifi-slash';
        banner.classList.add('active');
    }
}

// =====================================================================
// INICIALIZACIÓN
// =====================================================================
document.addEventListener('DOMContentLoaded', async function() {
    try {
        actualizarEstadoConexion();
        if (navigator.onLine) showOverlay();
        await initDB();
        configurarEventos();
        await actualizarBadgePendientes();
        await cargarDatos(false);
        hideOverlay();
        iniciarAutoSync();
    } catch (e) {
        console.error("Error init:", e);
        hideOverlay();
        Swal.fire('Error', 'No se pudo inicializar la aplicación: ' + e.message, 'error');
    }
});
