// =========================================================================
// CONFIGURACIÓN
// =========================================================================
const SCRIPT_URL_GET  = window.PIBRISA_ENDPOINTS.INVENTARIO_GENERAL;
const SCRIPT_URL_POST = window.PIBRISA_ENDPOINTS.REQUISICIONES_ENVIAR;

const DB_NAME = "RequisicionesDB";
const DB_VERSION = 1;
const STORE_PENDIENTES = "pendientes";

// Cache offline
const LS_PRODUCTOS_G    = "cacheProductosRequisiciones";
const LS_COLABORADORES_G = "cacheColaboradoresRequisiciones";
const LS_DESTINOS_G     = "cacheDestinosRequisiciones";
const LS_PRODUCTOS_EPP  = "cacheProductosEPP";
const LS_COLABORADORES_EPP = "cacheColaboradoresEPP";

let db = null;
let productos = [];
let colaboradores = [];
let destinos = [];
let productosEPP = [];
let colaboradoresEPP = [];
let sincronizando = false;
let isOnline = navigator.onLine;
let tabActiva = 'general';

// =========================================================================
// OVERLAY
// =========================================================================
function showOverlay() { document.getElementById('overlay').classList.add('active'); }
function hideOverlay() { document.getElementById('overlay').classList.remove('active'); }

// =========================================================================
// INDEXEDDB
// =========================================================================
function initDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const d = e.target.result;
            if (!d.objectStoreNames.contains(STORE_PENDIENTES)) {
                const store = d.createObjectStore(STORE_PENDIENTES, { keyPath: 'id' });
                store.createIndex('fechaEnvio', 'fechaEnvio', { unique: false });
                store.createIndex('origen', 'origen', { unique: false });
            }
        };
        req.onsuccess = (e) => { db = e.target.result; resolve(); };
        req.onerror = (e) => reject(e.target.error);
    });
}
function dbAddPendiente(item) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDIENTES], 'readwrite');
        const req = tx.objectStore(STORE_PENDIENTES).add(item);
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
    });
}
function dbGetAllPendientes() {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDIENTES], 'readonly');
        const req = tx.objectStore(STORE_PENDIENTES).getAll();
        req.onsuccess = (e) => {
            const arr = e.target.result || [];
            arr.sort((a, b) => (b.fechaEnvio || 0) - (a.fechaEnvio || 0));
            resolve(arr);
        };
        req.onerror = (e) => reject(e.target.error);
    });
}
function dbDeletePendiente(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDIENTES], 'readwrite');
        const req = tx.objectStore(STORE_PENDIENTES).delete(id);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e.target.error);
    });
}
function dbUpdatePendiente(item) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDIENTES], 'readwrite');
        const req = tx.objectStore(STORE_PENDIENTES).put(item);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e.target.error);
    });
}

// =========================================================================
// CACHE OFFLINE
// =========================================================================
function guardarCacheDatos() {
    try {
        localStorage.setItem(LS_PRODUCTOS_G, JSON.stringify(productos));
        localStorage.setItem(LS_COLABORADORES_G, JSON.stringify(colaboradores));
        localStorage.setItem(LS_DESTINOS_G, JSON.stringify(destinos));
        localStorage.setItem(LS_PRODUCTOS_EPP, JSON.stringify(productosEPP));
        localStorage.setItem(LS_COLABORADORES_EPP, JSON.stringify(colaboradoresEPP));
    } catch (e) { console.warn("No se pudo guardar cache:", e); }
}
function cargarCacheDatos() {
    try {
        const pg = localStorage.getItem(LS_PRODUCTOS_G);
        const cg = localStorage.getItem(LS_COLABORADORES_G);
        const dg = localStorage.getItem(LS_DESTINOS_G);
        const pe = localStorage.getItem(LS_PRODUCTOS_EPP);
        const ce = localStorage.getItem(LS_COLABORADORES_EPP);
        if (pg) productos = JSON.parse(pg);
        if (cg) colaboradores = JSON.parse(cg);
        if (dg) destinos = JSON.parse(dg);
        if (pe) productosEPP = JSON.parse(pe);
        if (ce) colaboradoresEPP = JSON.parse(ce);
        return (pg && pg.length > 0) || (pe && pe.length > 0);
    } catch (e) { console.warn("No se pudo leer cache:", e); return false; }
}

// =========================================================================
// ESTADO CONEXIÓN
// =========================================================================
function actualizarEstadoConexion() {
    isOnline = navigator.onLine;
    const indicator = document.getElementById('conexion-indicator');
    const icon = document.getElementById('conexion-icon');
    const tooltip = document.getElementById('conexion-tooltip');
    const banner = document.getElementById('offline-banner');
    const btnSync = document.getElementById('btn-sync');

    if (isOnline) {
        indicator.className = 'conexion-indicator online';
        icon.className = 'fas fa-wifi';
        tooltip.textContent = 'Conectado a internet';
        banner.classList.remove('active');
        btnSync.title = 'Revisar y sincronizar pendientes';
    } else {
        indicator.className = 'conexion-indicator offline';
        icon.className = 'fas fa-wifi-slash';
        tooltip.textContent = 'Sin conexión - Modo offline';
        banner.classList.add('active');
        btnSync.title = 'Sin conexión - No se puede sincronizar';
    }

    const btnSinc = document.getElementById('btn-sincronizar-seleccionados');
    if (btnSinc && !sincronizando) {
        const sel = document.querySelectorAll('.check-pend:checked').length;
        btnSinc.disabled = sel === 0 || !isOnline;
    }
}
window.addEventListener('online', function() { actualizarEstadoConexion(); cargarTodosLosDatos(true); });
window.addEventListener('offline', function() { actualizarEstadoConexion(); });

// =========================================================================
// INICIALIZACIÓN
// =========================================================================
document.addEventListener('DOMContentLoaded', async function() {
    await initDB();

    var today = new Date();
    var yyyy = today.getFullYear();
    var mm = String(today.getMonth() + 1).padStart(2, '0');
    var dd = String(today.getDate()).padStart(2, '0');
    document.getElementById("fecha").value = `${yyyy}-${mm}-${dd}`;
    document.getElementById("fechaEPP").value = `${yyyy}-${mm}-${dd}`;

    await actualizarBadgePendientes();
    actualizarEstadoConexion();

    cargarTodosLosDatos();
    configurarEventos();

    document.addEventListener('contextmenu', function(e) { e.preventDefault(); });
    document.addEventListener('selectstart', function(e) { e.preventDefault(); });
    document.querySelectorAll('img').forEach(img => {
        img.addEventListener('dragstart', function(e) { e.preventDefault(); });
    });

    document.getElementById('btn-sync').addEventListener('click', abrirModalSync);
    document.getElementById('check-all-pendientes').addEventListener('change', function() {
        document.querySelectorAll('.check-pend').forEach(c => c.checked = this.checked);
        actualizarBotonesSel();
    });
    document.addEventListener('change', (e) => {
        if (e.target.classList.contains('check-pend')) actualizarBotonesSel();
    });
});

function configurarEventos() {
    $('#buscador').on('input', () => filtrarProductos('general'));
    $('#buscadorEPP').on('input', () => filtrarProductos('epp'));
    $("#fecha, #colaborador, #area").on("change", verificarFormularioGeneral);
    $("#fechaEPP, #colaboradorEPP").on("change input", verificarFormularioEPP);

    // Autocomplete EPP
    const inputColab = document.getElementById('colaboradorEPP');
    inputColab.addEventListener('input', () => mostrarAutocompleteEPP());
    inputColab.addEventListener('focus', () => mostrarAutocompleteEPP());
    document.addEventListener('click', (e) => {
        const wrapper = inputColab.closest('.autocomplete-wrapper');
        if (wrapper && !wrapper.contains(e.target)) {
            ocultarAutocompleteEPP();
        }
    });
    inputColab.addEventListener('keydown', manejarTecladoAutocompleteEPP);
}

// =========================================================================
// CAMBIAR TAB
// =========================================================================
function cambiarTab(tab) {
    tabActiva = tab;
    document.getElementById('tab-general').classList.toggle('active', tab === 'general');
    document.getElementById('tab-epp').classList.toggle('active', tab === 'epp');
    document.getElementById('tab-content-general').classList.toggle('active', tab === 'general');
    document.getElementById('tab-content-epp').classList.toggle('active', tab === 'epp');
}

// =========================================================================
// CARGA DE DATOS
// =========================================================================
function cargarTodosLosDatos(esRecargaOnline) {
    if (!navigator.onLine) {
        const hayCache = cargarCacheDatos();
        if (hayCache) {
            renderizarTodo();
            if (!esRecargaOnline) {
                Swal.fire({
                    title: 'Modo offline',
                    html: `<p>Se cargaron los datos de la última sesión guardada.</p><p style="font-size:0.85em; color:#6c757d; margin-top:8px;">Puedes seguir registrando requisiciones. Se sincronizarán cuando vuelva el internet.</p>`,
                    icon: 'info', confirmButtonColor: '#3498db', confirmButtonText: 'Entendido'
                });
            }
        } else {
            Swal.fire({
                title: 'Sin conexión',
                html: `<p>No hay conexión a internet y no hay datos en caché guardados.</p><p style="font-size:0.85em; color:#6c757d; margin-top:8px;">Conéctate a internet al menos una vez para que los datos queden guardados localmente.</p>`,
                icon: 'warning', confirmButtonColor: '#f39c12'
            });
        }
        return;
    }

    showOverlay();
    $.get(SCRIPT_URL_GET, function(data) {
        hideOverlay();
        if (data.error) {
            const hayCache = cargarCacheDatos();
            if (hayCache) {
                renderizarTodo();
                Swal.fire('Advertencia', 'No se pudieron cargar datos frescos. Se usó la última sesión guardada.', 'warning');
            } else {
                Swal.fire('Error', 'No se pudieron cargar los datos: ' + data.mensaje, 'error');
            }
            return;
        }
        productos = data.productos || [];
        colaboradores = data.colaboradores || [];
        destinos = data.destinos || [];
        productosEPP = data.productosEPP || [];
        colaboradoresEPP = data.colaboradoresEPP || [];

        guardarCacheDatos();
        renderizarTodo();
    }).fail(function(jqXHR, textStatus) {
        hideOverlay();
        const hayCache = cargarCacheDatos();
        if (hayCache) {
            renderizarTodo();
            Swal.fire('Sin conexión al servidor', 'Se usó la última sesión guardada. Puedes seguir requisando.', 'warning');
        } else {
            Swal.fire('Error', 'No se pudo conectar al servidor. ' + textStatus, 'error');
        }
    });
}

function renderizarTodo() {
    mostrarProductosEnUI('general');
    mostrarProductosEnUI('epp');
    llenarSelectsGeneral();
}

function llenarSelectsGeneral() {
    const colaboradorSelect = $('#colaborador');
    const areaSelect = $('#area');
    colaboradorSelect.find('option:not(:first)').remove();
    areaSelect.find('option:not(:first)').remove();
    colaboradores.forEach(col => colaboradorSelect.append(`<option value="${col}">${col}</option>`));
    destinos.forEach(dest => areaSelect.append(`<option value="${dest}">${dest}</option>`));
}

// =========================================================================
// RENDER PRODUCTOS (genérico para ambas pestañas)
// =========================================================================
function mostrarProductosEnUI(origen) {
    const lista = (origen === 'general') ? productos : productosEPP;
    const containerId = (origen === 'general') ? 'productos' : 'productosEPP';
    const productosContainer = $('#' + containerId);
    productosContainer.empty();

    if (!lista || lista.length === 0) {
        productosContainer.html(`
            <div class="empty-state" style="grid-column:1/-1;">
                <i class="fas fa-box-open"></i>
                <p>No hay productos cargados.</p>
            </div>
        `);
        return;
    }

    lista.forEach((producto, index) => {
        if (producto.nombre.startsWith("-")) {
            let categoryName = producto.nombre.substring(1).trim();
            productosContainer.append(`
                <div class="category-separator">
                    <strong>${escapeHtml(categoryName)}</strong> <span class="toggle-icon">&#9660;</span>
                </div>
            `);
            return;
        }

        let cantidadRestanteText, cantidadRestanteClass;
        if (producto.cantidad === '-') {
            cantidadRestanteText = '&#8734; restantes';
            cantidadRestanteClass = 'disponible';
        } else if (producto.cantidad === 0) {
            cantidadRestanteText = '0 restantes';
            cantidadRestanteClass = 'agotado';
        } else {
            cantidadRestanteText = `${producto.cantidad} restantes`;
            cantidadRestanteClass = 'disponible';
        }

        const prefijo = (origen === 'general') ? '' : 'EPP_';

        let productoHtml = `
            <div class="producto" id="${prefijo}${producto.id}">
                <img src="${producto.imagen || ''}" alt="${escapeHtml(producto.nombre)}" onerror="this.style.display='none'" loading="lazy" decoding="async">
                <label>${escapeHtml(producto.nombre)}</label>
                ${producto.devolucion === 'X' ? '<span class="retornable-badge">Retornable</span>' : ''}
                <span id="${prefijo}cantidadRestante${index}" class="cantidad-info ${cantidadRestanteClass}">
                    ${cantidadRestanteText}
                </span>
                <div class="cantidad-controls">
                    <button type="button" class="minus" onclick="cambiarCantidad('${origen}', ${index}, -1)">-</button>
                    <input type="number" id="${prefijo}cantidad${index}" value="0" min="0" oninput="validarCantidad('${origen}', ${index})">
                    <button type="button" class="plus" onclick="cambiarCantidad('${origen}', ${index}, 1)">+</button>
                </div>
            </div>
        `;
        productosContainer.append(productoHtml);
        updateQuantityControls(origen, index);
    });

    productosContainer.find('.category-separator').on('click', function() {
        const $separator = $(this);
        const $toggleIcon = $separator.find('.toggle-icon');
        const $productsToToggle = $separator.nextUntil('.category-separator');
        $productsToToggle.toggle();
        $separator.toggleClass('collapsed');
        $toggleIcon.html($separator.hasClass('collapsed') ? '&#9658;' : '&#9660;');
    });
}

function filtrarProductos(origen) {
    const inputId = (origen === 'general') ? '#buscador' : '#buscadorEPP';
    const containerId = (origen === 'general') ? '#productos' : '#productosEPP';
    const textoBusqueda = $(inputId).val().toLowerCase();
    const $container = $(containerId);

    if (textoBusqueda === '') {
        $container.find('.producto').show();
        $container.find('.category-separator').show().removeClass('collapsed').find('.toggle-icon').html('&#9660;');
        return;
    }
    $container.find('.producto').hide();
    $container.find('.category-separator').hide();
    $container.find('.producto').each(function() {
        const nombreProducto = $(this).find('label').text().toLowerCase();
        if (nombreProducto.includes(textoBusqueda)) {
            $(this).show();
            $(this).prevAll('.category-separator:first').show().removeClass('collapsed').find('.toggle-icon').html('&#9660;');
        }
    });
}

function getLista(origen) { return (origen === 'general') ? productos : productosEPP; }
function getPrefijo(origen) { return (origen === 'general') ? '' : 'EPP_'; }

function cambiarCantidad(origen, index, valor) {
    const prefijo = getPrefijo(origen);
    let cantidadInput = $(`#${prefijo}cantidad${index}`);
    let cantidadActual = parseInt(cantidadInput.val()) || 0;
    let productoOriginal = getLista(origen)[index];

    if (productoOriginal.cantidad === '-') {
        if (cantidadActual + valor >= 0) cantidadInput.val(cantidadActual + valor);
    } else {
        let cantidadRestanteSpan = $(`#${prefijo}cantidadRestante${index}`);
        let match = cantidadRestanteSpan.text().match(/\d+/);
        let cantidadRestante = match ? parseInt(match[0]) : 0;
        if (cantidadActual + valor >= 0 && cantidadActual + valor <= cantidadRestante) {
            cantidadInput.val(cantidadActual + valor);
        } else if (cantidadActual + valor < 0) {
            cantidadInput.val(0);
        }
    }
    updateQuantityControls(origen, index);
    if (origen === 'general') verificarFormularioGeneral();
    else verificarFormularioEPP();
}

function validarCantidad(origen, index) {
    const prefijo = getPrefijo(origen);
    let cantidadInput = $(`#${prefijo}cantidad${index}`);
    let cantidadActual = parseInt(cantidadInput.val());
    let productoOriginal = getLista(origen)[index];

    if (isNaN(cantidadActual) || cantidadActual < 0) { cantidadInput.val(0); cantidadActual = 0; }

    if (productoOriginal.cantidad !== '-') {
        let cantidadRestanteSpan = $(`#${prefijo}cantidadRestante${index}`);
        let match = cantidadRestanteSpan.text().match(/\d+/);
        let cantidadRestante = match ? parseInt(match[0]) : 0;
        if (cantidadActual > cantidadRestante) cantidadInput.val(cantidadRestante);
    }
    updateQuantityControls(origen, index);
    if (origen === 'general') verificarFormularioGeneral();
    else verificarFormularioEPP();
}

function updateQuantityControls(origen, index) {
    const prefijo = getPrefijo(origen);
    let cantidadInput = $(`#${prefijo}cantidad${index}`);
    if (cantidadInput.length === 0) return;
    let cantidadActual = parseInt(cantidadInput.val()) || 0;
    let productoOriginal = getLista(origen)[index];
    if (!productoOriginal) return;
    let minusButton = cantidadInput.prev('.minus');
    let plusButton = cantidadInput.next('.plus');

    minusButton.prop('disabled', cantidadActual <= 0);

    if (productoOriginal.cantidad !== '-') {
        let cantidadRestanteSpan = $(`#${prefijo}cantidadRestante${index}`);
        let match = cantidadRestanteSpan.text().match(/\d+/);
        let cantidadRestante = match ? parseInt(match[0]) : 0;

        if (cantidadRestante === 0) {
            cantidadInput.prop('disabled', true).val(0);
            minusButton.prop('disabled', true);
            plusButton.prop('disabled', true);
        } else {
            cantidadInput.prop('disabled', false);
            plusButton.prop('disabled', cantidadActual >= cantidadRestante);
        }
    } else {
        cantidadInput.prop('disabled', false);
        plusButton.prop('disabled', false);
    }
}

// =========================================================================
// VERIFICAR FORMULARIOS
// =========================================================================
function verificarFormularioGeneral() {
    let hayProductos = false;
    productos.forEach((_, index) => {
        if (parseInt($(`#cantidad${index}`).val()) > 0) hayProductos = true;
    });
    const fecha = $("#fecha").val();
    const colaborador = $("#colaborador").val();
    const area = $("#area").val();
    $("#seguir").prop("disabled", !(hayProductos && fecha && colaborador && area));
}

function verificarFormularioEPP() {
    let hayProductos = false;
    productosEPP.forEach((_, index) => {
        if (parseInt($(`#EPP_cantidad${index}`).val()) > 0) hayProductos = true;
    });
    const fecha = $("#fechaEPP").val();
    const colaborador = $("#colaboradorEPP").val().trim();
    $("#seguirEPP").prop("disabled", !(hayProductos && fecha && colaborador));
}

// =========================================================================
// AUTOCOMPLETE EPP
// =========================================================================
let acHighlightIndex = -1;
let acCurrentList = [];

function mostrarAutocompleteEPP() {
    const input = document.getElementById('colaboradorEPP');
    const list = document.getElementById('autocompleteListEPP');
    const term = input.value.trim().toLowerCase();

    acCurrentList = colaboradoresEPP.filter(c =>
        (c || '').toLowerCase().includes(term)
    ).slice(0, 50);

    if (acCurrentList.length === 0) {
        if (term === '') { ocultarAutocompleteEPP(); return; }
        list.innerHTML = `<div class="autocomplete-empty">Sin coincidencias</div>`;
    } else {
        list.innerHTML = acCurrentList.map((c, i) => {
            const highlighted = resaltarCoincidencia(c, term);
            return `<div class="autocomplete-item" data-index="${i}" onclick="seleccionarAutocompleteEPP(${i})">${highlighted}</div>`;
        }).join('');
    }
    list.classList.add('active');
    acHighlightIndex = -1;
}

function resaltarCoincidencia(texto, term) {
    if (!term) return escapeHtml(texto);
    const idx = texto.toLowerCase().indexOf(term);
    if (idx === -1) return escapeHtml(texto);
    return escapeHtml(texto.substring(0, idx))
        + '<span class="hl">' + escapeHtml(texto.substring(idx, idx + term.length)) + '</span>'
        + escapeHtml(texto.substring(idx + term.length));
}

function ocultarAutocompleteEPP() {
    document.getElementById('autocompleteListEPP').classList.remove('active');
    acHighlightIndex = -1;
}

function seleccionarAutocompleteEPP(index) {
    const valor = acCurrentList[index];
    if (valor !== undefined) {
        document.getElementById('colaboradorEPP').value = valor;
        ocultarAutocompleteEPP();
        verificarFormularioEPP();
    }
}

function manejarTecladoAutocompleteEPP(e) {
    const list = document.getElementById('autocompleteListEPP');
    if (!list.classList.contains('active')) return;
    const items = list.querySelectorAll('.autocomplete-item');
    if (items.length === 0) return;

    if (e.key === 'ArrowDown') {
        e.preventDefault();
        acHighlightIndex = Math.min(acHighlightIndex + 1, items.length - 1);
        items.forEach((it, i) => it.classList.toggle('highlighted', i === acHighlightIndex));
        items[acHighlightIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        acHighlightIndex = Math.max(acHighlightIndex - 1, 0);
        items.forEach((it, i) => it.classList.toggle('highlighted', i === acHighlightIndex));
        items[acHighlightIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
        if (acHighlightIndex >= 0) {
            e.preventDefault();
            seleccionarAutocompleteEPP(acHighlightIndex);
        }
    } else if (e.key === 'Escape') {
        ocultarAutocompleteEPP();
    }
}

// =========================================================================
// GENERAR ID
// =========================================================================
function generarIDUnico(extra) {
    const ts = Date.now();
    const rand = Math.random().toString(36).substring(2, 8);
    const hash = Math.random().toString(36).substring(2, 6);
    const extraKey = (extra || 'X').replace(/\s+/g, '_').substring(0, 20);
    return `${ts}-${rand}-${hash}-${extraKey}`;
}

// =========================================================================
// LIMPIAR
// =========================================================================
function limpiarFormularioGeneral() {
    productos.forEach((_, idx) => {
        $(`#cantidad${idx}`).val(0);
        updateQuantityControls('general', idx);
    });
    $('#colaborador').val('');
    $('#area').val('');
    $('#buscador').val('');
    $('#productos .producto').show();
    $('#productos .category-separator').show().removeClass('collapsed').find('.toggle-icon').html('&#9660;');
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    $('#fecha').val(`${yyyy}-${mm}-${dd}`);
    $('#seguir').prop('disabled', true);
}

function limpiarFormularioEPP() {
    productosEPP.forEach((_, idx) => {
        $(`#EPP_cantidad${idx}`).val(0);
        updateQuantityControls('epp', idx);
    });
    $('#colaboradorEPP').val('');
    $('#buscadorEPP').val('');
    $('#productosEPP .producto').show();
    $('#productosEPP .category-separator').show().removeClass('collapsed').find('.toggle-icon').html('&#9660;');
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    $('#fechaEPP').val(`${yyyy}-${mm}-${dd}`);
    $('#seguirEPP').prop('disabled', true);
}

// =========================================================================
// GUARDAR LOCAL — GENERAL
// =========================================================================
async function enviardatosGeneral() {
    let seleccion = [];
    let totalProductos = 0;

    productos.forEach((producto, index) => {
        let cantidadSeleccionada = parseInt($(`#cantidad${index}`).val()) || 0;
        if (cantidadSeleccionada > 0) {
            seleccion.push({
                producto: producto.nombre,
                cantidad: cantidadSeleccionada,
                imagen: producto.imagen,
                retornable: producto.devolucion === 'X'
            });
            totalProductos += cantidadSeleccionada;
        }
    });

    const fecha = $('#fecha').val();
    const colaborador = $('#colaborador').val();
    const area = $('#area').val();

    if (seleccion.length === 0) {
        Swal.fire({ title: 'Error', text: 'No se han seleccionado productos.', icon: 'error', confirmButtonColor: '#dc3545' });
        return;
    }

    let htmlResumen = construirResumenHTML('General', fecha, colaborador, area, seleccion, totalProductos);
    const result = await Swal.fire({
        title: 'Confirmar Requisición',
        html: htmlResumen,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, guardar',
        cancelButtonText: 'No, revisar',
        confirmButtonColor: '#28a745',
        cancelButtonColor: '#6c757d',
        width: '600px'
    });
    if (!result.isConfirmed) return;

    const idUnico = generarIDUnico(colaborador + '_' + area);
    const nueva = {
        id: idUnico,
        origen: 'general',
        fecha: fecha,
        colaborador: colaborador,
        area: area,
        seleccion: seleccion,
        totalProductos: totalProductos,
        fechaEnvio: Date.now(),
        syncAttempts: 0
    };
    try {
        await dbAddPendiente(nueva);
        await actualizarBadgePendientes();
        limpiarFormularioGeneral();
        Swal.fire({
            icon: 'success',
            title: 'Requisición guardada localmente',
            html: `<p>Se guardó como pendiente de sincronizar.</p><p style="font-size:0.85em; color:#6c757d; margin-top:10px;">${isOnline ? 'Presiona el botón <i class="fas fa-cloud-upload-alt"></i> en la parte superior para sincronizar.' : '<i class="fas fa-wifi-slash"></i> Sin conexión: se sincronizará cuando vuelva el internet.'}</p>`,
            confirmButtonColor: '#28a745', timer: 4000, showConfirmButton: true, confirmButtonText: 'Aceptar'
        });
    } catch (err) {
        console.error(err);
        Swal.fire('Error', 'No se pudo guardar localmente: ' + err.message, 'error');
    }
}

// =========================================================================
// GUARDAR LOCAL — EPP
// =========================================================================
async function enviardatosEPP() {
    let seleccion = [];
    let totalProductos = 0;

    productosEPP.forEach((producto, index) => {
        let cantidadSeleccionada = parseInt($(`#EPP_cantidad${index}`).val()) || 0;
        if (cantidadSeleccionada > 0) {
            seleccion.push({
                producto: producto.nombre,
                cantidad: cantidadSeleccionada,
                imagen: producto.imagen,
                retornable: producto.devolucion === 'X'
            });
            totalProductos += cantidadSeleccionada;
        }
    });

    const fecha = $('#fechaEPP').val();
    const colaborador = $('#colaboradorEPP').val().trim();

    if (seleccion.length === 0) {
        Swal.fire({ title: 'Error', text: 'No se han seleccionado productos.', icon: 'error', confirmButtonColor: '#dc3545' });
        return;
    }

    let htmlResumen = construirResumenHTML('EPP + Botiquín', fecha, colaborador, '', seleccion, totalProductos);
    const result = await Swal.fire({
        title: 'Confirmar Requisición EPP',
        html: htmlResumen,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, guardar',
        cancelButtonText: 'No, revisar',
        confirmButtonColor: '#9b59b6',
        cancelButtonColor: '#6c757d',
        width: '600px'
    });
    if (!result.isConfirmed) return;

    const idUnico = generarIDUnico(colaborador);
    const nueva = {
        id: idUnico,
        origen: 'epp',
        fecha: fecha,
        colaborador: colaborador,
        area: null,
        seleccion: seleccion,
        totalProductos: totalProductos,
        fechaEnvio: Date.now(),
        syncAttempts: 0
    };
    try {
        await dbAddPendiente(nueva);
        await actualizarBadgePendientes();
        limpiarFormularioEPP();
        Swal.fire({
            icon: 'success',
            title: 'Requisición EPP guardada localmente',
            html: `<p>Se guardó como pendiente de sincronizar.</p><p style="font-size:0.85em; color:#6c757d; margin-top:10px;">${isOnline ? 'Presiona el botón <i class="fas fa-cloud-upload-alt"></i> en la parte superior para sincronizar.' : '<i class="fas fa-wifi-slash"></i> Sin conexión: se sincronizará cuando vuelva el internet.'}</p>`,
            confirmButtonColor: '#9b59b6', timer: 4000, showConfirmButton: true, confirmButtonText: 'Aceptar'
        });
    } catch (err) {
        console.error(err);
        Swal.fire('Error', 'No se pudo guardar localmente: ' + err.message, 'error');
    }
}

function construirResumenHTML(origenTexto, fecha, colaborador, area, seleccion, totalProductos) {
    let html = `
        <div style="max-height: 50vh; overflow-y: auto; margin-bottom: 15px; font-size: 0.85em;">
            <h3 style="margin-bottom: 12px; color: #007BFF; text-align: left; font-size: 1.1em;">${escapeHtml(origenTexto)}</h3>
            <div style="margin-bottom: 10px; text-align: left;">
                <strong>Fecha:</strong> ${escapeHtml(fecha)}<br>
                <strong>Colaborador:</strong> ${escapeHtml(colaborador)}<br>
                ${area ? `<strong>Área:</strong> ${escapeHtml(area)}<br>` : ''}
                ${!isOnline ? '<span style="color:#e74c3c; font-weight:600;"><i class="fas fa-wifi-slash"></i> Modo offline</span>' : ''}
            </div>
            <h4 style="margin: 12px 0 8px; color: #28a745; text-align: left; font-size: 1em;">Productos (${totalProductos}):</h4>
            <table style="width: 100%; border-collapse: collapse; font-size: 0.9em;">
                <thead><tr style="background-color: #f8f9fa;">
                    <th style="padding: 6px; text-align: left; border-bottom: 1px solid #ddd;">Producto</th>
                    <th style="padding: 6px; text-align: center; border-bottom: 1px solid #ddd;">Cantidad</th>
                </tr></thead><tbody>
    `;
    seleccion.forEach(item => {
        html += `
            <tr style="border-bottom: 1px solid #f0f0f0;">
                <td style="padding: 6px; vertical-align: middle;">
                    <div style="display: flex; align-items: center;">
                        ${item.imagen ? `<img src="${item.imagen}" style="width: 25px; height: 25px; object-fit: contain; margin-right: 8px;" onerror="this.style.display='none'" loading="lazy" decoding="async">` : ''}
                        <span>${escapeHtml(item.producto)}</span>
                    </div>
                </td>
                <td style="padding: 6px; text-align: center; font-weight: bold; color: #dc3545;">${item.cantidad}</td>
            </tr>
        `;
    });
    html += `</tbody></table></div>
        <p style="margin-top: 12px; font-size: 0.8em; color: #6c757d; text-align: center;">¿Guardar esta requisición como pendiente?</p>`;
    return html;
}

// =========================================================================
// BADGE
// =========================================================================
async function actualizarBadgePendientes() {
    const pend = await dbGetAllPendientes();
    const badge = document.getElementById('badge-pendientes');
    if (pend.length > 0) {
        badge.textContent = pend.length > 99 ? '99+' : pend.length;
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }
}

// =========================================================================
// MODAL SYNC
// =========================================================================
async function abrirModalSync() {
    const pend = await dbGetAllPendientes();
    const lista = document.getElementById('lista-pendientes');
    const contador = document.getElementById('contador-pendientes');
    document.getElementById('check-all-pendientes').checked = false;

    contador.textContent = `${pend.length} pendiente${pend.length !== 1 ? 's' : ''}`;

    if (pend.length === 0) {
        lista.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <h3 style="font-size:1rem;">No hay requisiciones pendientes</h3>
                <p style="font-size:0.85rem;">Las requisiciones que guardes aparecerán aquí para sincronizar.</p>
            </div>`;
        actualizarBotonesSel();
        document.getElementById('modal-sync').classList.add('active');
        return;
    }

    lista.innerHTML = '';
    pend.forEach(req => {
        const fechaStr = new Date(req.fechaEnvio).toLocaleString();
        const item = document.createElement('div');
        item.className = 'pend-item';
        item.dataset.id = req.id;

        let detalleHtml = `
            <table>
                <thead><tr><th style="width:60%;">Producto</th><th style="text-align:center;">Cant.</th></tr></thead>
                <tbody>
        `;
        req.seleccion.forEach(p => {
            const imgCell = p.imagen
                ? `<img src="${p.imagen}" alt="" onerror="this.style.display='none'" loading="lazy" decoding="async">`
                : `<div class="no-img"><i class="fas fa-box"></i></div>`;
            detalleHtml += `<tr>
                <td><div class="prod-cell">${imgCell}<span>${escapeHtml(p.producto)}</span></div></td>
                <td class="cant">${p.cantidad}</td>
            </tr>`;
        });
        detalleHtml += `</tbody></table>`;

        const origenTexto = req.origen === 'epp' ? 'EPP + Botiquín' : 'General';
        const origenClase = req.origen === 'epp' ? 'epp' : 'general';
        const metaPartes = [];
        if (req.area) metaPartes.push(`<i class="fas fa-map-marker-alt"></i> ${escapeHtml(req.area)}`);
        metaPartes.push(`<i class="fas fa-calendar"></i> ${escapeHtml(req.fecha)}`);
        metaPartes.push(`<i class="fas fa-clock"></i> ${fechaStr}`);

        item.innerHTML = `
            <div class="pend-item-header">
                <input type="checkbox" class="check-pend" value="${req.id}" checked>
                <div class="pend-item-info">
                    <div class="titulo">
                        <span class="badge-origen ${origenClase}">${origenTexto}</span>
                        <i class="fas fa-user"></i> ${escapeHtml(req.colaborador)}
                        <span class="badge-total">${req.totalProductos} prod.</span>
                    </div>
                    <div class="meta">${metaPartes.join(' &nbsp;·&nbsp; ')}</div>
                </div>
                <i class="fas fa-chevron-right pend-expand-icon"></i>
            </div>
            <div class="pend-item-detail">${detalleHtml}</div>
        `;

        const header = item.querySelector('.pend-item-header');
        const checkbox = item.querySelector('.check-pend');
        header.addEventListener('click', (e) => {
            if (e.target === checkbox) return;
            item.classList.toggle('expanded');
        });
        checkbox.addEventListener('change', actualizarBotonesSel);

        lista.appendChild(item);
    });

    document.getElementById('modal-sync').classList.add('active');
    actualizarBotonesSel();
}

function cerrarModalSync() {
    if (sincronizando) return;
    document.getElementById('modal-sync').classList.remove('active');
}

function actualizarBotonesSel() {
    const seleccionados = document.querySelectorAll('.check-pend:checked').length;
    const total = document.querySelectorAll('.check-pend').length;
    const btnSinc = document.getElementById('btn-sincronizar-seleccionados');
    btnSinc.disabled = seleccionados === 0 || sincronizando || !isOnline;
    btnSinc.title = !isOnline ? 'Sin conexión - No se puede sincronizar' : 'Sincronizar pendientes';
    document.getElementById('btn-delete-sel').disabled = seleccionados === 0 || sincronizando;

    const checkAll = document.getElementById('check-all-pendientes');
    if (total === 0) checkAll.checked = false;
    else checkAll.checked = seleccionados === total;
    checkAll.disabled = sincronizando;
}

// =========================================================================
// SINCRONIZAR
// =========================================================================
async function sincronizarSeleccionados() {
    if (sincronizando) return;
    if (!navigator.onLine) {
        Swal.fire({
            title: 'Sin conexión',
            html: `<p>No hay conexión a internet.</p><p style="font-size:0.85em; color:#6c757d; margin-top:8px;">Las requisiciones se mantienen guardadas localmente.</p>`,
            icon: 'warning', confirmButtonColor: '#f39c12'
        });
        return;
    }

    const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => c.value);
    if (ids.length === 0) return;

    const pend = await dbGetAllPendientes();
    const aEnviar = pend.filter(r => ids.includes(r.id));

    sincronizando = true;
    const btn = document.getElementById('btn-sincronizar-seleccionados');
    const btnDel = document.getElementById('btn-delete-sel');
    const closeBtn = document.getElementById('close-modal-sync');
    const originalHtml = btn.innerHTML;

    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sincronizando...';
    btn.disabled = true;
    btnDel.disabled = true;
    closeBtn.disabled = true;
    document.getElementById('check-all-pendientes').disabled = true;
    document.querySelectorAll('.check-pend').forEach(c => c.disabled = true);

    for (const req of aEnviar) {
        req.syncAttempts = (req.syncAttempts || 0) + 1;
        await dbUpdatePendiente(req);
    }

    try {
        const payload = {
            action: 'syncAll',
            payload: {
                requisiciones: aEnviar.map(r => ({
                    id: r.id,
                    origen: r.origen,
                    fecha: r.fecha,
                    colaborador: r.colaborador,
                    area: r.area,
                    seleccion: r.seleccion
                }))
            }
        };

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000);
        const response = await fetch(SCRIPT_URL_POST, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload),
            redirect: 'follow',
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (!response.ok) throw new Error('HTTP ' + response.status);
        const text = await response.text();
        let data;
        try { data = JSON.parse(text); }
        catch (e) { throw new Error('Respuesta no válida. Verifica el deployment.'); }

        if (!data.success && !data.idsProcesados && !data.idsExistentes) {
            throw new Error(data.error || data.message || 'Error en sincronización');
        }

        const procesados = data.idsProcesados || [];
        const existentes = data.idsExistentes || [];
        const conError = data.idsConError || [];

        for (const id of [...procesados, ...existentes]) {
            await dbDeletePendiente(id);
        }
        await actualizarBadgePendientes();
        document.getElementById('modal-sync').classList.remove('active');

        let icon = 'success', title = 'Sincronización Exitosa';
        if (conError.length > 0 && procesados.length === 0 && existentes.length === 0) { icon = 'error'; title = 'Error'; }
        else if (conError.length > 0) { icon = 'warning'; title = 'Sincronización Parcial'; }
        else if (existentes.length > 0 && procesados.length === 0) { icon = 'info'; title = 'Ya sincronizado'; }

        sincronizando = false;
        btn.innerHTML = originalHtml;
        btn.disabled = false;
        btnDel.disabled = false;
        closeBtn.disabled = false;
        document.getElementById('check-all-pendientes').disabled = false;
        document.querySelectorAll('.check-pend').forEach(c => c.disabled = false);

        await Swal.fire({
            title, icon,
            html: `<div style="text-align:center;">
                <p style="font-size:1.05em; margin-bottom:12px;">${data.message || 'Sincronización completada.'}</p>
                <div style="text-align:left; margin:12px 0; padding:12px; background:#f8f9fa; border-radius:8px; font-size:0.9em;">
                    <p style="margin:4px 0; color:#28a745;"><i class="fas fa-check-circle"></i> Sincronizados: ${procesados.length}</p>
                    ${existentes.length > 0 ? `<p style="margin:4px 0; color:#f39c12;"><i class="fas fa-exclamation-triangle"></i> Ya existían: ${existentes.length}</p>` : ''}
                    ${conError.length > 0 ? `<p style="margin:4px 0; color:#e74c3c;"><i class="fas fa-times-circle"></i> Con error: ${conError.length}</p>` : ''}
                </div></div>`,
            confirmButtonColor: icon === 'success' ? '#28a745' : '#f39c12'
        });

        cargarTodosLosDatos(true);

    } catch (err) {
        console.error('Error sync:', err);
        const timeout = err.name === 'AbortError';
        const esCORS = (err.message || '').toLowerCase().includes('fetch') || (err.message || '').includes('Failed to fetch');

        sincronizando = false;
        btn.innerHTML = originalHtml;
        btn.disabled = false;
        btnDel.disabled = false;
        closeBtn.disabled = false;
        document.getElementById('check-all-pendientes').disabled = false;
        document.querySelectorAll('.check-pend').forEach(c => c.disabled = false);
        document.getElementById('modal-sync').classList.remove('active');

        let detalleHTML = '';
        if (esCORS) {
            detalleHTML = `<p>No se pudo conectar al servidor (posible CORS/permisos).</p>
                <div style="text-align:left; margin-top:12px; padding:10px; background:#fff3cd; border-radius:6px; font-size:0.85em; color:#856404;">
                    <strong>Verifica:</strong><br>
                    1. URL del deployment actual.<br>
                    2. Permisos: "Ejecutar como: yo" y "Quién tiene acceso: Cualquier persona".<br>
                    3. Columna E=ID en Requisiciones, columna D=ID en RequiEPP.
                </div>`;
        } else if (timeout) {
            detalleHTML = `<p>La solicitud tardó demasiado.</p>`;
        } else {
            detalleHTML = `<p>${err.message || 'Error desconocido'}</p>`;
        }
        Swal.fire({
            title: timeout ? 'Tiempo agotado' : (esCORS ? 'Error de conexión' : 'Error'),
            html: detalleHTML + `<p style="font-size:0.85em; color:#6c757d; margin-top:10px;">Los pendientes se mantienen guardados.</p>`,
            icon: timeout ? 'warning' : 'error',
            confirmButtonColor: timeout ? '#f39c12' : '#e74c3c',
            width: '520px'
        });
        await actualizarBadgePendientes();
    }
}

async function eliminarSeleccionados() {
    if (sincronizando) return;
    const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => c.value);
    if (ids.length === 0) return;

    const r = await Swal.fire({
        title: '¿Descartar cambios?',
        text: `Se eliminarán ${ids.length} requisición(es) pendientes sin aplicar.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e74c3c',
        confirmButtonText: 'Sí, descartar',
        cancelButtonText: 'Cancelar'
    });
    if (!r.isConfirmed) return;

    for (const id of ids) await dbDeletePendiente(id);
    await actualizarBadgePendientes();
    abrirModalSync();
}

// =========================================================================
// HELPERS
// =========================================================================
function escapeHtml(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

// =========================================================================
// SCROLL
// =========================================================================
function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
function scrollToBottom() { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }

window.onscroll = function() {
    const scrollTopBtn = document.getElementById('scroll-top-button');
    const scrollBottomBtn = document.getElementById('scroll-bottom-button');
    if (document.body.scrollTop > 20 || document.documentElement.scrollTop > 20) {
        scrollTopBtn.style.display = 'flex';
    } else {
        scrollTopBtn.style.display = 'none';
    }
    if ((window.innerHeight + window.scrollY) < document.body.offsetHeight - 100) {
        scrollBottomBtn.style.display = 'flex';
    } else {
        scrollBottomBtn.style.display = 'none';
    }
};
