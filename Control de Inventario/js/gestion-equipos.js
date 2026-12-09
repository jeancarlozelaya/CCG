// =========================================================================
// CONFIGURACIÓN
// =========================================================================

const DB_NAME = 'AspiradorasGestionDB';
const DB_VERSION = 6;
const STORE_IMAGES = 'checklistImages';
const STORE_SESSION = 'sessionData';
const STORE_PENDING = 'pendingReports';
const STORE_EQUIPOS = 'equiposData';
const STORE_COLABORADORES = 'colaboradoresData';

const SCRIPT_URL = window.PIBRISA_ENDPOINTS.EQUIPOS_GESTION;

const LS_CACHE_EQUIPOS = 'cacheEquiposGestionV2';
const LS_CACHE_COLABORADORES = 'cacheColaboradoresGestion';
const LS_CACHE_TIMESTAMP = 'cacheTimestampGestion';
const LS_CONFIG = 'gestionEquiposConfig';
const SESSION_ADMIN_KEY = 'gestionEquiposAdminPwd';

const AUTO_SYNC_INTERVAL_MS = 25000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const REVALIDATE_INTERVAL_MS = 10 * 60 * 1000;

// =========================================================================
// VARIABLES GLOBALES
// =========================================================================

let db = null;
let isDbInitialized = false;
let isOnline = navigator.onLine;
let sincronizando = false;
let _autoSyncInProgress = false;
let _autoSyncTimer = null;
let _revalidateTimer = null;
let _timerTranscurrido = null;

let equipos = [];
let colaboradores = [];
let areas = ["Bodega"];
let equipoSeleccionado = null;
let modoActual = "salidas";
let ultimaTransaccion = null;

let appConfig = { modoAdmin: false };
let passwordAdmin = null;

let estadoSalidas = {
    colaborador: '', area: '',
    categoriaSeleccionada: null,
    checklist: { respuestas: [], observaciones: "", fotos: {} }
};
let estadoEntradas = {
    colaborador: '', area: 'Bodega',
    categoriaSeleccionada: null,
    checklist: { respuestas: [], observaciones: "", fotos: {} }
};

function getEstadoActual() { return modoActual === 'salidas' ? estadoSalidas : estadoEntradas; }
function setEstadoActual(estado) {
    if (modoActual === 'salidas') estadoSalidas = estado;
    else estadoEntradas = estado;
}
function getChecklistEstadoActual() { return getEstadoActual().checklist; }
function setChecklistEstadoActual(checklist) {
    const estado = getEstadoActual();
    estado.checklist = checklist;
    setEstadoActual(estado);
}

let allColaboradores = [];
let filteredColaboradores = [];
let selectedColaboradorIndex = -1;

const canvas = document.getElementById("firmaCanvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const canvasEval = document.getElementById("firmaEvaluadorCanvas");
const ctxEval = canvasEval.getContext("2d", { willReadFrequently: true });

const firmaResp = {
    canvas, ctx,
    pad: null,
    title: 'Firma del Responsable',
    required: true,
    containerId: 'firmaContainer',
    eraserBtnId: 'toggleEraser', undoBtnId: 'undo', redoBtnId: 'redo', clearBtnId: 'clearSignature'
};
const firmaEval = {
    canvas: canvasEval, ctx: ctxEval,
    pad: null,
    title: 'Firma del Evaluador (Quien realiza la revisión)',
    required: true,
    containerId: 'firmaEvaluadorContainer',
    eraserBtnId: 'toggleEraserEvaluador', undoBtnId: 'undoEvaluador', redoBtnId: 'redoEvaluador', clearBtnId: 'clearSignatureEvaluador'
};

let currentPhotoPreview = null;
let selectedFiles = {};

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
let currentPreviewId = null;

// =========================================================================
// CHECKLISTS POR CATEGORÍA (PREOPERATIVO Y POSTOPERATIVO)
// =========================================================================

const checklistsPreOperativos = {
    "aspiradoras": [
        "¿La aspiradora está limpia por fuera?",
        "¿El cable de alimentación no tiene cortes y no presenta daños?",
        "¿Las clavijas (pines) del cable de alimentación no presentan dobleces, rupturas o daños preexistentes?",
        "¿El Adaptador de Clavija (EUR - EUA) está presente, no tiene cortes o daños y sus clavijas están en buen estado?",
        "¿El cable de extensión está presente, no tiene cortes o daños y sus clavijas están en buen estado?",
        "¿El seguro de presión está en buen estado, y asegura que la tapa encaje correctamente con el cuerpo de la aspiradora?",
        "¿El filtro de cartucho está presente, limpio y en buen estado?",
        "¿La bolsa de membrana está presente, en buen estado y bien colocada?",
        "¿La bolsa o saco de filtro está presente, no está llena ni dañada?",
        "¿El depósito de metal está vacío y limpio?",
        "¿La manguera de aspiración está presente, libre de basura, sin daños y sin atascos?",
        "¿La junta de sellado (o anillo de goma) de la manguera de aspiración está presente?",
        "¿Los dos tubos de aspiración están presentes, libres de basura, sin daños y sin atascos?",
        "¿La boquilla de aspiración está limpia y en buen estado?",
        "¿Las ruedas giran bien y el estribo de empuje está en buen estado?",
        "¿Ambos interruptores de encendido están intactos, firmes (sin hundimientos) y reaccionan bien al presionarlos?",
        "¿La aspiradora enciende y aspira con fuerza cuando la activas?"
    ],
    "pulidoras": [
        "¿La pulidora está limpia por fuera y libre de residuos de cera, polvo o suciedad?",
        "¿El cable de alimentación eléctrica no tiene cortes, empalmes ni cables expuestos?",
        "¿Las clavijas (pines) del cable de alimentación no presentan dobleces, quemaduras ni daños?",
        "¿El cable de extensión (si aplica) está presente y en buen estado sin cortes ni daños?",
        "¿El manillar/tubo de control está firme y el seguro o ajuste de altura funciona correctamente?",
        "¿Las empuñaduras y gatillos/palancas de encendido están intactos, firmes y con su seguro de arranque?",
        "¿El seguro o sujetador central del pad/cepillo ajusta firmemente y no está roto?",
        "¿El plato impulsor (base/portapad) está en buen estado, sin grietas ni deformaciones?",
        "¿El pad o cepillo a utilizar está limpio, en buen estado y bien centrado?",
        "¿Las ruedas de transporte giran libremente y están completas y sin daños?",
        "¿La pulidora enciende suavemente, sin vibraciones anormales ni ruidos extraños?"
    ],
    "barredoras manuales": [
        "¿La barredora está limpia por fuera y sin golpes o rajaduras en la carcasa?",
        "¿La tolva o depósito de recolección de basura está vacío, limpio y encaja correctamente?",
        "¿El seguro o pestillo de la tolva sostiene el depósito firmemente?",
        "¿El cepillo central/rodillo está limpio, con cerdas en buen estado y libre de enredos?",
        "¿Los cepillos laterales están completos, firmes y sin cerdas dañadas o faltantes?",
        "¿Las bandas/correas o engranajes de tracción de los cepillos funcionan y giran al empujar?",
        "¿La palanca o perilla de ajuste de altura de los cepillos funciona correctamente?",
        "¿El manillar/empuñadura está firme, completo y con sus perillas o seguros bien apretados?",
        "¿Las ruedas están en buen estado y giran suavemente sin trabarse?"
    ],
    "autoscrubber's": [
        "¿El equipo está limpio por fuera y sin golpes visibles en la carrocería o chasis?",
        "¿Las baterías tienen carga suficiente (o el cable eléctrico está intacto y sin cortes si es de cable)?",
        "¿El cargador de baterías o los conectores están en buen estado y sin daños?",
        "¿El tanque de agua limpia/solución está limpio, sin fugas y con su tapa/filtro en buen estado?",
        "¿El tanque de recuperación (agua sucia) está vacío, limpio y el sello/empaque de su tapa está en buen estado?",
        "¿La manguera de drenaje del tanque de agua sucia está completa, con su tapón y sin grietas ni fugas?",
        "¿La manguera de vacío/succión del squeegee está conectada, limpia y libre de obstrucciones?",
        "¿El squeegee (barra secadora) y sus hules/labios están limpios, sin cortes ni desgaste excesivo?",
        "¿La palanca o mecanismo de subida y bajada del squeegee funciona correctamente?",
        "¿Los cepillos o porta-pads están presentes, limpios, bien instalados y sin desgaste excesivo?",
        "¿Las válvulas o sistema de paso de agua/solución liberan líquido correctamente y sin fugas?",
        "¿El panel de control, llave de encendido, indicadores de batería y botones responden bien?",
        "¿La tracción (si aplica) y las ruedas giran libremente y los frenos/topes están en buen estado?",
        "¿Los motores de cepillo y de aspiración/vacío encienden con fuerza normal y sin ruidos extraños?"
    ],
    "hidrolavadoras": [
        "¿La hidrolavadora está limpia por fuera y su carcasa o chasis no presenta golpes ni grietas?",
        "¿El nivel de aceite del motor y de la bomba de agua están dentro de los rangos?",
        "¿El tanque de combustible tiene nivel suficiente y no presenta fugas?",
        "¿El filtro de entrada de agua está presente, limpio y la conexión es firme?",
        "¿La manguera de alta presión no tiene cortes, dobleces severos ni desgaste?",
        "¿La pistola y lanza están en buen estado y el gatillo no se traba?",
        "¿El juego de boquillas (puntas intercambiables) está completo y sin bloqueos?",
        "¿El capuchón y cable de la bujía están bien conectados y sin daños visibles?",
        "¿Las ruedas neumáticas tienen buena presión de aire y el chasis es estable?"
    ],
    "sopladores de aire": [
        "¿El soplador está limpio por fuera y libre de polvo acumulado o grasa?",
        "¿Las rejillas de entrada y ventilación están limpias y libres de obstrucciones?",
        "¿El cable de alimentación y clavija están sin cortes ni daños?",
        "¿El interruptor/gatillo de encendido y el selector de velocidad (si aplica) funcionan correctamente?",
        "¿El soplador enciende con fuerza normal, sin vibraciones anormales, chispas ni ruidos extraños?"
    ],
    "default": [
        "¿El equipo está limpio por fuera y sin daños visibles en su estructura?",
        "¿El cable/batería, accesorios y componentes principales están completos y en buen estado?",
        "¿El equipo enciende y funciona correctamente al probarlo?"
    ]
};

const checklistsPostOperativos = {
    "aspiradoras": [
        "¿La aspiradora está limpia por fuera?",
        "¿El cable de alimentación no tiene cortes, no presenta daños, y está bien guardado?",
        "¿Las clavijas (pines) de los cables no presentan nuevos dobleces, rupturas o daños?",
        "¿El Adaptador de Clavija (EUR - EUA) está presente, no tiene cortes o daños y sus clavijas están en buen estado?",
        "¿El cable de extensión está presente, no tiene cortes o daños y sus clavijas están en buen estado?",
        "¿El seguro de presión no presenta daños, y asegura que la tapa encaje correctamente con el cuerpo de la aspiradora?",
        "¿El filtro de cartucho se limpió (si es necesario) y se revisó su estado?",
        "¿La bolsa de membrana está presente, y no presenta daños?",
        "¿La bolsa o saco de filtro se revisó y, si era necesario, se reemplazó?",
        "¿El depósito de metal esta vació y limpio?",
        "¿La manguera de aspiración está presente, libre de basura, sin daños y sin atascos?",
        "¿La junta de sellado (o anillo de goma) de la manguera ha sido devuelta?",
        "¿Los dos tubos de aspiración están presentes, libres de basura, sin daños y sin atascos?",
        "¿La boquilla de aspiración está limpia y en buen estado?",
        "¿Las ruedas giran bien y el estribo de empuje está en buen estado?",
        "¿Ambos interruptores de encendido están intactos, firmes (sin hundimientos) y reaccionan bien al presionarlos?"
    ],
    "pulidoras": [
        "¿La pulidora se entrega limpia por fuera, sin restos de cera, líquido o suciedad en la carcasa y base?",
        "¿El cable de alimentación no presenta daños nuevos y quedó correctamente enrollado en el manillar?",
        "¿Las clavijas (pines) del cable no presentan nuevos dobleces, quemaduras o daños?",
        "¿El cable de extensión (si se entregó) fue devuelto completo y en buen estado?",
        "¿El manillar, seguro de ajuste, empuñaduras y gatillos de encendido están intactos y sin fallas?",
        "¿El seguro o sujetador central del pad/cepillo está completo y en buen estado?",
        "¿Se retiró el pad o cepillo y el plato impulsor quedó limpio y sin daños?",
        "¿Las ruedas de transporte están limpias, giran bien y no presentan daños?",
        "¿La pulidora funcionó sin recalentamiento, chispas o fallas durante la jornada?"
    ],
    "barredoras manuales": [
        "¿La tolva o depósito de basura se vació, se limpió y quedó bien colocada?",
        "¿La carcasa exterior de la barredora se entrega limpia y libre de polvo o residuos?",
        "¿El cepillo central se revisó y quedó libre de hilos, plásticos o basura enredada?",
        "¿Los cepillos laterales quedaron limpios, completos y sin daños nuevos?",
        "¿Los mecanismos de giro y transmisión de los cepillos funcionan suavemente al moverla?",
        "¿El ajuste de altura y el manillar/empuñadura están firmes y sin piezas sueltas?",
        "¿Las ruedas están limpias, sin enredos en los ejes y girando libremente?",
        "¿El equipo no sufrió golpes, quebraduras ni fallas durante su uso?"
    ],
    "autoscrubber's": [
        "¿Se vació y enjuagó completamente el tanque de agua sucia (recuperación)?",
        "¿Se vació el tanque de agua limpia (si corresponde) y quedó limpio con su filtro sin residuos?",
        "¿La carrocería exterior de la máquina se entrega limpia y seca?",
        "¿Se retiraron, lavaron y revisaron los cepillos o pads y el cabezal quedó limpio?",
        "¿Se limpió el squeegee (hules) y se dejó levantado para no deformar los labios?",
        "¿La manguera de drenaje y la manguera de succión quedaron limpias, tapadas y sin obstrucciones?",
        "¿Se limpió el filtro/canasta de pelusas del tanque de recuperación?",
        "¿Los sellos o empaques de la tapa del tanque están limpios y en buen estado?",
        "¿La máquina quedó conectada al cargador (o cable enrollado sin daños si es eléctrica)?",
        "¿El panel de control, llave de encendido e interruptores están intactos y sin alertas de falla?",
        "¿Las ruedas y el sistema de elevación de squeegee y cepillos están sin daños nuevos?",
        "¿No se presentaron fugas de agua, fallos de succión ni fallas eléctricas durante el trabajo?"
    ],
    "hidrolavadoras": [
        "¿La hidrolavadora está limpia por fuera y su carcasa o chasis no presenta golpes ni grietas?",
        "¿Se purgó la presión residual del gatillo/sistema antes de desconectar las mangueras?",
        "¿La manguera de alta presión se entrega enrollada correctamente y sin fugas ni daños?",
        "¿La pistola, la lanza y todas las boquillas fueron devueltas completas, limpias y sin daños?",
        "¿Los acoples rápidos, conectores y filtro de entrada de agua están completos y sin roturas?",
        "¿Las ruedas, el asa/manillar y la carcasa no presentan daños nuevos?",
        "¿El interruptor de encendido y la bomba funcionaron sin recalentamiento ni fallas durante el uso?"
    ],
    "sopladores de aire": [
        "¿El soplador se entrega limpio por fuera y con las rejillas de ventilación despejadas?",
        "¿El cable de alimentación y clavija se devuelven completos y sin daños nuevos?",
        "¿El interruptor/gatillo de encendido, selector y empuñadura están intactos?",
        "¿El motor funcionó correctamente durante toda la jornada sin recalentamiento ni ruidos extraños?"
    ],
    "default": [
        "¿El equipo se entrega limpio por fuera y sin daños nuevos en su estructura?",
        "¿El cable/batería, accesorios y componentes fueron devueltos completos?",
        "¿El equipo quedó en buenas condiciones de funcionamiento?"
    ]
};

function normalizarCategoriaKey(categoria) {
    if (!categoria) return 'default';
    const clean = categoria
        .toString()
        .replace(/^-+/, '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
    if (clean.includes('aspiradora')) return 'aspiradoras';
    if (clean.includes('pulidora')) return 'pulidoras';
    if (clean.includes('barredora')) return 'barredoras manuales';
    if (clean.includes('autoscrubber')) return "autoscrubber's";
    if (clean.includes('hidrolavadora')) return 'hidrolavadoras';
    if (clean.includes('soplador')) return 'sopladores de aire';
    return 'default';
}

function obtenerChecklistParaEquipo(equipo, tipo) {
    const key = normalizarCategoriaKey(equipo ? equipo.categoria : '');
    const mapa = (tipo === 'pre') ? checklistsPreOperativos : checklistsPostOperativos;
    return mapa[key] || mapa['default'];
}

// =========================================================================
// UTILIDADES
// =========================================================================

function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

function normalizarUrlImagen(url) {
    if (!url) return '';
    let u = String(url).trim();
    if (!u || u === '(local)') return '';

    let m = u.match(/^https?:\/\/drive\.google\.com\/thumbnail\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w600';

    m = u.match(/^https?:\/\/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w600';

    m = u.match(/^https?:\/\/drive\.google\.com\/open\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w600';

    m = u.match(/^https?:\/\/drive\.google\.com\/uc\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w600';

    return u;
}

function toTitleCase(str) {
    if (!str) return '';
    return str.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

function hoyYMD() {
    const t = new Date();
    const y = t.getFullYear();
    const m = String(t.getMonth() + 1).padStart(2, '0');
    const d = String(t.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function setFechaHoy() {
    const el = document.getElementById('fecha');
    if (el) el.value = hoyYMD();
}

function showLoadingOverlay() {
    const overlay = document.getElementById('overlay');
    if (overlay) overlay.classList.add('active');
}
function hideLoadingOverlay() {
    const overlay = document.getElementById('overlay');
    if (overlay) overlay.classList.remove('active');
}

function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
function scrollToBottom() { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }

window.onscroll = function() {
    const scrollTopBtn = document.getElementById('scroll-top-button');
    const scrollBottomBtn = document.getElementById('scroll-bottom-button');
    if (document.body.scrollTop > 200 || document.documentElement.scrollTop > 200) {
        scrollTopBtn.style.display = 'flex';
    } else {
        scrollTopBtn.style.display = 'none';
    }
    if ((window.innerHeight + window.scrollY) < document.body.offsetHeight - 300) {
        scrollBottomBtn.style.display = 'flex';
    } else {
        scrollBottomBtn.style.display = 'none';
    }
};

function generarIDUnico(extra) {
    const ts = Date.now();
    const rand = Math.random().toString(36).substring(2, 8);
    const hash = Math.random().toString(36).substring(2, 6);
    const extraKey = (extra || 'X').replace(/\s+/g, '_').substring(0, 20);
    return `${ts}-${rand}-${hash}-${extraKey}`;
}

function formatearTiempoTranscurrido(ms) {
    if (!ms || ms < 0) return '';
    const seg = Math.floor(ms / 1000);
    const min = Math.floor(seg / 60);
    const hor = Math.floor(min / 60);
    const dia = Math.floor(hor / 24);

    if (dia >= 1) {
        const hResto = hor % 24;
        return `${dia}d ${hResto}h`;
    }
    if (hor >= 1) {
        const mResto = min % 60;
        return `${hor}h ${mResto}m`;
    }
    if (min >= 1) {
        const sResto = seg % 60;
        return `${min}m ${sResto}s`;
    }
    return `${seg}s`;
}

function parseFechaAsignacion(str) {
    if (!str) return null;
    const s = String(str).trim();

    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (m) {
        const dt = new Date(parseInt(m[1],10), parseInt(m[2],10)-1, parseInt(m[3],10), parseInt(m[4],10), parseInt(m[5],10), m[6]?parseInt(m[6],10):0);
        return isNaN(dt.getTime()) ? null : dt;
    }

    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (m) {
        const dt = new Date(parseInt(m[3],10), parseInt(m[2],10)-1, parseInt(m[1],10), parseInt(m[4],10), parseInt(m[5],10), m[6]?parseInt(m[6],10):0);
        return isNaN(dt.getTime()) ? null : dt;
    }

    const dt = new Date(s);
    return isNaN(dt.getTime()) ? null : dt;
}

// =========================================================================
// CONFIG: MODO ADMIN
// =========================================================================

function cargarConfiguracion() {
    try {
        const raw = localStorage.getItem(LS_CONFIG);
        if (raw) {
            const parsed = JSON.parse(raw);
            appConfig = Object.assign({ modoAdmin: false }, parsed);
        }
    } catch (e) {}

    try {
        const pwd = sessionStorage.getItem(SESSION_ADMIN_KEY);
        if (pwd) { passwordAdmin = pwd; appConfig.modoAdmin = true; }
        else { appConfig.modoAdmin = false; passwordAdmin = null; }
    } catch (e) { appConfig.modoAdmin = false; passwordAdmin = null; }

    aplicarEstadoAdminUI();
}

function guardarConfiguracion() {
    try { localStorage.setItem(LS_CONFIG, JSON.stringify(appConfig)); } catch (e) {}
}

function aplicarEstadoAdminUI() {
    const btnConfig = document.getElementById('btn-config');
    const tog = document.getElementById('toggle-modo-admin');

    if (appConfig.modoAdmin) {
        if (btnConfig) btnConfig.classList.add('admin-active');
        if (tog) tog.checked = true;
    } else {
        if (btnConfig) btnConfig.classList.remove('admin-active');
        if (tog) tog.checked = false;
    }

    const firmaRespCont = document.getElementById('firma-responsable-container');
    const firmaEvalCont = document.getElementById('firma-evaluador-container');
    if (firmaRespCont) firmaRespCont.style.display = appConfig.modoAdmin ? 'none' : '';
    if (firmaEvalCont) firmaEvalCont.style.display = appConfig.modoAdmin ? 'none' : '';

    try { verificarFormulario(); } catch (e) {}
}

async function toggleModoAdmin(activar) {
    const toggle = document.getElementById('toggle-modo-admin');
    toggle.checked = !activar;

    const modal = bootstrap.Modal.getInstance(document.getElementById('modalConfig'));
    if (modal) modal.hide();
    await new Promise(r => setTimeout(r, 250));

    if (activar) {
        const result = await Swal.fire({
            title: 'Activar Modo Administrador',
            html: '<p>Ingresa la contraseña de administrador.</p><p class="small text-muted">En este modo podrás registrar movimientos sin fotos ni checklist, y eliminar pendientes.</p>',
            input: 'password',
            inputPlaceholder: 'Contraseña',
            inputAttributes: { autocapitalize: 'off', autocomplete: 'off' },
            showCancelButton: true,
            confirmButtonText: 'Activar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#2ecc71',
            allowOutsideClick: false
        });
        if (!result.isConfirmed) { setTimeout(abrirConfiguracion, 200); return; }
        const pwd = result.value;
        if (!pwd) {
            Swal.fire('Atención', 'Debes ingresar la contraseña.', 'warning');
            setTimeout(abrirConfiguracion, 200);
            return;
        }
        if (!(window.PibrisaAuth && window.PibrisaAuth.verifyAdminPassword(pwd))) {
            Swal.fire('Contraseña incorrecta', 'No se pudo activar el modo administrador.', 'error');
            setTimeout(abrirConfiguracion, 200);
            return;
        }

        appConfig.modoAdmin = true;
        passwordAdmin = pwd;
        try { sessionStorage.setItem(SESSION_ADMIN_KEY, pwd); } catch (e) {}
        guardarConfiguracion();
        aplicarEstadoAdminUI();
        verificarFormulario();

        Swal.fire({
            icon: 'success',
            title: 'Modo Administrador activado',
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2200
        });
    } else {
        appConfig.modoAdmin = false;
        passwordAdmin = null;
        try { sessionStorage.removeItem(SESSION_ADMIN_KEY); } catch (e) {}
        guardarConfiguracion();
        aplicarEstadoAdminUI();
        verificarFormulario();

        Swal.fire({
            icon: 'info',
            title: 'Modo Administrador desactivado',
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2000
        });
    }
}

function abrirConfiguracion() {
    const tog = document.getElementById('toggle-modo-admin');
    if (tog) tog.checked = appConfig.modoAdmin;
    new bootstrap.Modal(document.getElementById('modalConfig')).show();
}

// =========================================================================
// REINICIO DE CACHÉ
// =========================================================================

async function reiniciarCachePagina() {
    let numPendientes = 0;
    try {
        if (isDbInitialized) {
            const pend = await dbGetAllPendientes();
            numPendientes = pend.length;
        }
    } catch (e) { console.warn('No se pudo leer pendientes:', e); }

    const htmlAdvertencia = `
        <div style="text-align:left; font-size:0.95em;">
            <p style="margin-bottom:10px;">
                <i class="fas fa-exclamation-triangle" style="color:#e74c3c;"></i>
                <b>Esto borrará TODOS los datos guardados localmente:</b>
            </p>
            <ul style="margin: 0 0 12px 18px; padding:0;">
                <li>Reportes pendientes de sincronizar</li>
                <li>Fotos y firmas en memoria</li>
                <li>Sesión en curso (formulario a medio llenar)</li>
                <li>Caché de equipos y colaboradores</li>
            </ul>
            ${numPendientes > 0
                ? `<p style="color:#e74c3c; font-weight:700;">
                       ⚠️ Tienes <u>${numPendientes} reporte(s) pendiente(s)</u> sin sincronizar.
                       Si continúas, se perderán permanentemente.
                   </p>`
                : `<p style="color:#28a745; font-weight:600;">
                       ✅ No hay reportes pendientes en este momento.
                   </p>`}
            <p style="margin-top:10px;">
                <b>Asegúrate de haber sincronizado todos los reportes pendientes del día.</b>
                La página se recargará al terminar.
            </p>
        </div>
    `;

    const r1 = await Swal.fire({
        title: 'Reiniciar caché de la página',
        html: htmlAdvertencia,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Entiendo, continuar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#e74c3c',
        cancelButtonColor: '#6c757d',
        allowOutsideClick: false
    });
    if (!r1.isConfirmed) return;

    const r2 = await Swal.fire({
        title: '¿Estás 100% seguro?',
        html: `<p>Esta acción es <b>irreversible</b>. Después de reiniciar no podrás recuperar los datos borrados.</p>`,
        icon: 'error',
        showCancelButton: true,
        confirmButtonText: 'Sí, borrar todo y recargar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#e74c3c',
        cancelButtonColor: '#6c757d',
        allowOutsideClick: false
    });
    if (!r2.isConfirmed) return;

    showLoadingOverlay();
    const loadingMsg = document.getElementById('loadingMessage');
    if (loadingMsg) {
        const h4 = loadingMsg.querySelector('h4');
        if (h4) h4.textContent = 'Borrando datos locales...';
    }

    try {
        if (db) {
            try { db.close(); } catch (e) {}
            db = null;
            isDbInitialized = false;
        }
        await new Promise((resolve) => {
            const req = indexedDB.deleteDatabase(DB_NAME);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
            req.onblocked = () => resolve();
            setTimeout(resolve, 3000);
        });

        try {
            localStorage.removeItem(LS_CACHE_EQUIPOS);
            localStorage.removeItem(LS_CACHE_COLABORADORES);
            localStorage.removeItem(LS_CACHE_TIMESTAMP);
            localStorage.removeItem(LS_CONFIG);
            Object.keys(localStorage).forEach(k => {
                if (k && (k.indexOf('cache') === 0 || k.indexOf('gestionEquipos') === 0)) {
                    localStorage.removeItem(k);
                }
            });
        } catch (e) { console.warn('Error limpiando localStorage:', e); }

        try {
            sessionStorage.removeItem(SESSION_ADMIN_KEY);
            Object.keys(sessionStorage).forEach(k => {
                if (k && k.indexOf('gestionEquipos') === 0) sessionStorage.removeItem(k);
            });
        } catch (e) { console.warn('Error limpiando sessionStorage:', e); }

        await Swal.fire({
            icon: 'success',
            title: 'Caché reiniciado',
            html: '<p>Los datos locales fueron eliminados. La página se recargará ahora.</p>',
            confirmButtonText: 'Recargar',
            allowOutsideClick: false,
            confirmButtonColor: '#2c3e50'
        });

        window.location.reload();
    } catch (error) {
        console.error('Error reiniciando caché:', error);
        hideLoadingOverlay();
        Swal.fire('Error', 'No se pudo reiniciar la caché: ' + error.message, 'error');
    }
}

// =========================================================================
// CONEXIÓN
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
        tooltip.textContent = 'Conectado a internet (mantén presionado para refrescar datos)';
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
window.addEventListener('online', () => { actualizarEstadoConexion(); cargarDatos({ silencioso: true }); intentarAutoSync(); });
window.addEventListener('offline', () => { actualizarEstadoConexion(); });

// =========================================================================
// AUTOSYNC + REVALIDACIÓN PERIÓDICA + TIMER DE "HACE X"
// =========================================================================

function iniciarAutoSync() {
    if (_autoSyncTimer) clearInterval(_autoSyncTimer);
    _autoSyncTimer = setInterval(intentarAutoSync, AUTO_SYNC_INTERVAL_MS);
    setTimeout(intentarAutoSync, 4000);
}

function iniciarRevalidacionPeriodica() {
    if (_revalidateTimer) clearInterval(_revalidateTimer);
    _revalidateTimer = setInterval(() => {
        if (!navigator.onLine) return;
        if (document.visibilityState !== 'visible') return;
        if (cacheEstaVencido()) {
            cargarDatos({ silencioso: true });
        }
    }, REVALIDATE_INTERVAL_MS);
}

function iniciarTimerTranscurrido() {
    if (_timerTranscurrido) clearInterval(_timerTranscurrido);
    _timerTranscurrido = setInterval(() => {
        if (document.visibilityState !== 'visible') return;
        actualizarTiemposTranscurridosUI();
    }, 60000);
}

function actualizarTiemposTranscurridosUI() {
    $('.eq-list-item[data-fecha-asignacion]').each(function() {
        const $eq = $(this);
        const fechaStr = $eq.attr('data-fecha-asignacion');
        const $cont = $eq.find('.tiempo-transcurrido');
        if (!$cont.length) return;
        const fecha = parseFechaAsignacion(fechaStr);
        if (!fecha) return;
        const ms = Date.now() - fecha.getTime();
        const texto = formatearTiempoTranscurrido(ms);
        if (texto) {
            $cont.html(`<i class="fas fa-clock"></i> Hace ${escapeHtml(texto)}`);
        }
    });
}

function cacheEstaVencido() {
    try {
        const ts = parseInt(localStorage.getItem(LS_CACHE_TIMESTAMP) || '0', 10);
        if (!ts) return true;
        return (Date.now() - ts) > CACHE_TTL_MS;
    } catch (e) { return true; }
}

async function intentarAutoSync() {
    if (_autoSyncInProgress) return;
    if (sincronizando) return;
    if (!navigator.onLine) return;
    if (!isDbInitialized) return;

    try {
        const pend = await dbGetAllPendientes();
        if (pend.length === 0) return;

        _autoSyncInProgress = true;
        await ejecutarSync(pend, { silencioso: true });
    } catch (e) {
        console.warn('AutoSync error:', e);
    } finally {
        _autoSyncInProgress = false;
    }
}

// =========================================================================
// INDEXEDDB
// =========================================================================

async function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
            const d = event.target.result;
            if (!d.objectStoreNames.contains(STORE_IMAGES)) d.createObjectStore(STORE_IMAGES, { keyPath: 'id', autoIncrement: true });
            if (!d.objectStoreNames.contains(STORE_SESSION)) d.createObjectStore(STORE_SESSION, { keyPath: 'id' });
            if (!d.objectStoreNames.contains(STORE_PENDING)) {
                const store = d.createObjectStore(STORE_PENDING, { keyPath: 'id' });
                store.createIndex('fechaEnvio', 'fechaEnvio', { unique: false });
            }
            if (!d.objectStoreNames.contains(STORE_EQUIPOS)) d.createObjectStore(STORE_EQUIPOS, { keyPath: 'id' });
            else if (event.oldVersion < 6) {
                event.target.transaction.objectStore(STORE_EQUIPOS).clear();
            }
            if (!d.objectStoreNames.contains(STORE_COLABORADORES)) d.createObjectStore(STORE_COLABORADORES, { keyPath: 'id' });
        };
        request.onsuccess = (event) => { db = event.target.result; isDbInitialized = true; resolve(db); };
        request.onerror = (event) => reject(event.target.error);
    });
}

async function saveDataToStore(storeName, key, data) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('DB no inicializada');
        const tx = db.transaction([storeName], 'readwrite');
        tx.objectStore(storeName).put({ id: key, data: data }).onsuccess = () => resolve();
    });
}
async function getDataFromStore(storeName, key) {
    return new Promise((resolve, reject) => {
        if (!db) return reject('DB no inicializada');
        const tx = db.transaction([storeName], 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = (e) => resolve(e.target.result ? e.target.result.data : null);
    });
}

async function saveImageToDB(base64Data) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_IMAGES], 'readwrite');
        const req = tx.objectStore(STORE_IMAGES).add({ image: base64Data });
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
    });
}
async function getImageFromDB(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_IMAGES], 'readonly');
        const req = tx.objectStore(STORE_IMAGES).get(id);
        req.onsuccess = (e) => resolve(e.target.result ? e.target.result.image : null);
    });
}
async function deleteImageFromDB(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_IMAGES], 'readwrite');
        const req = tx.objectStore(STORE_IMAGES).delete(id);
        req.onsuccess = () => resolve();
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

// =========================================================================
// SESIÓN
// =========================================================================

async function saveSession() {
    if (!isDbInitialized) return;
    const estadoActual = getEstadoActual();
    estadoActual.colaborador = $('#colaborador').val();
    estadoActual.area = $('#area').val();
    if (equipoSeleccionado && equipoSeleccionado.categoria) {
        estadoActual.categoriaSeleccionada = equipoSeleccionado.categoria;
    }

    const sessionData = {
        modoActual,
        equipoSeleccionadoNombre: equipoSeleccionado ? equipoSeleccionado.nombre : null,
        estadoSalidas, estadoEntradas,
        firmaRespData: isCanvasBlank(canvas) ? null : canvas.toDataURL('image/png'),
        firmaEvalData: isCanvasBlank(canvasEval) ? null : canvasEval.toDataURL('image/png'),
        timestamp: Date.now()
    };
    try { await saveDataToStore(STORE_SESSION, 'currentSession', sessionData); }
    catch (error) { console.error('Error guardando sesión:', error); }
}

async function loadSession() {
    if (!isDbInitialized) return;
    try {
        const sessionData = await getDataFromStore(STORE_SESSION, 'currentSession');
        if (!sessionData) return;

        if (sessionData.estadoSalidas) estadoSalidas = sessionData.estadoSalidas;
        if (sessionData.estadoEntradas) estadoEntradas = sessionData.estadoEntradas;

        modoActual = sessionData.modoActual || 'salidas';
        actualizarUImodo();

        const estadoActual = getEstadoActual();
        $('#colaborador').val(estadoActual.colaborador || '');
        $('#area').val(estadoActual.area || (modoActual === 'entradas' ? 'Bodega' : ''));

        if (sessionData.equipoSeleccionadoNombre && equipos.length > 0) {
            const index = equipos.findIndex(e => !e.esCategoria && e.nombre === sessionData.equipoSeleccionadoNombre);
            if (index !== -1) {
                equipoSeleccionado = equipos[index];
                estadoActual.categoriaSeleccionada = equipoSeleccionado.categoria || estadoActual.categoriaSeleccionada;
                if (modoActual === "entradas") {
                    $('#colaborador').prop('disabled', true);
                    $('#area').prop('disabled', true).val("Bodega");
                }
            }
        }

        mostrarEquiposEnUI();

        if (equipoSeleccionado) {
            selectedFiles = {};
            await restaurarChecklistCompleto(estadoActual.checklist);
        }
        if (sessionData.firmaRespData) {
            initializeCanvasFor(firmaResp);
            if (firmaResp.pad) {
                firmaResp.pad.loadDataURL(sessionData.firmaRespData, true);
                setTimeout(verificarFormulario, 150);
            }
        }
        if (sessionData.firmaEvalData) {
            initializeCanvasFor(firmaEval);
            if (firmaEval.pad) {
                firmaEval.pad.loadDataURL(sessionData.firmaEvalData, true);
                setTimeout(verificarFormulario, 150);
            }
        }
        verificarFormulario();
    } catch (error) { console.error('Error cargando sesión:', error); }
}

async function clearSession() {
    try {
        const tx = db.transaction([STORE_SESSION], 'readwrite');
        await new Promise((res) => {
            const req = tx.objectStore(STORE_SESSION).delete('currentSession');
            req.onsuccess = () => res();
        });
        estadoSalidas = { colaborador: '', area: '', categoriaSeleccionada: null, checklist: { respuestas: [], observaciones: "", fotos: {} } };
        estadoEntradas = { colaborador: '', area: 'Bodega', categoriaSeleccionada: null, checklist: { respuestas: [], observaciones: "", fotos: {} } };
        selectedFiles = {};
        equipoSeleccionado = null;
        $('#colaborador').val('');
        $('#area').val('');
        $('#buscador').val('').prop('disabled', false);
        ocultarChecklist();
        clearSignature(firmaResp, true);
        clearSignature(firmaEval, true);

        modoActual = 'salidas';
        actualizarUImodo();
        setFechaHoy();

        mostrarEquiposEnUI();

        verificarFormulario();
        await saveSession();
    } catch (error) { console.error('Error limpiando sesión:', error); }
}

async function checkForSavedSession() {
    try {
        const sessionData = await getDataFromStore(STORE_SESSION, 'currentSession');
        if (!sessionData) return;
        const hasData = sessionData.equipoSeleccionadoNombre
            || (sessionData.estadoSalidas && (sessionData.estadoSalidas.colaborador || (sessionData.estadoSalidas.checklist.respuestas || []).length > 0))
            || (sessionData.estadoEntradas && (sessionData.estadoEntradas.colaborador || (sessionData.estadoEntradas.checklist.respuestas || []).length > 0));
        if (!hasData) { await clearSession(); return; }

        Swal.fire({
            title: 'Trabajo Pendiente',
            text: 'Detectamos un trabajo de gestión que no fue enviado. ¿Deseas recuperarlo?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, recuperar',
            cancelButtonText: 'No, empezar de cero',
            allowOutsideClick: false
        }).then(async (result) => {
            if (result.isConfirmed) {
                await loadSession();
                Swal.fire('¡Listo!', 'Tu sesión ha sido restaurada.', 'success');
            } else if (result.isDismissed) {
                Swal.fire({
                    title: '¿Estás 100% seguro?',
                    html: "Esta acción es irreversible y todo su progreso se perderá.",
                    icon: 'error',
                    showCancelButton: true,
                    confirmButtonText: 'Sí, borrar todo',
                    cancelButtonText: 'Cancelar',
                    confirmButtonColor: '#e74c3c'
                }).then(async (r) => {
                    if (r.isConfirmed) {
                        await clearSession();
                        Swal.fire('Eliminado', 'Se ha borrado el progreso anterior.', 'success');
                    } else {
                        await loadSession();
                        Swal.fire('¡Restaurado!', 'Tu sesión ha sido restaurada.', 'success');
                    }
                });
            }
        });
    } catch (error) { console.error('Error verificando sesión:', error); }
}

// =========================================================================
// CHECKLIST
// =========================================================================

function ocultarChecklist() {
    $('#checklist-section').hide();
    $('#checklistContainer').empty();
    $('#checklistObservaciones').val('');
    $('#progressBar').css('width', '0%');
    $('#progressText').text('0% completado');
}

function obtenerRespuestasPreviasParaResaltar() {
    if (!equipoSeleccionado) return null;
    if (modoActual === 'entradas') {
        const u = equipoSeleccionado.ultimoPreoperativo;
        if (u && Array.isArray(u.respuestas)) return u.respuestas;
    } else {
        const u = equipoSeleccionado.ultimoPostoperativo;
        if (u && Array.isArray(u.respuestas)) return u.respuestas;
    }
    return null;
}

async function mostrarChecklist() {
    if (!equipoSeleccionado) { ocultarChecklist(); return; }
    if (appConfig.modoAdmin) { ocultarChecklist(); return; }

    const tipo = modoActual === 'salidas' ? 'pre' : 'post';
    const titulo = tipo === 'pre' ? 'Checklist Preoperativo' : 'Checklist Postoperativo';
    const subtitulo = tipo === 'pre' ? 'Verificación antes del uso' : 'Verificación después del uso';
    const catTxt = equipoSeleccionado.categoria ? ` (${escapeHtml(equipoSeleccionado.categoria)})` : '';
    $('#checklistTitulo').text(titulo);
    $('#checklistSubtitulo').html(`${subtitulo} - Para: <strong>${escapeHtml(equipoSeleccionado.nombre)}</strong>${catTxt}`);

    const checklistData = obtenerChecklistParaEquipo(equipoSeleccionado, tipo);
    generarChecklistUI(checklistData);

    const estadoActual = getChecklistEstadoActual();
    if (estadoActual.respuestas) restaurarEstadoChecklist(estadoActual.respuestas);
    const obs = document.getElementById('checklistObservaciones');
    if (obs) {
        obs.value = estadoActual.observaciones || '';
        obs.removeEventListener('input', guardarEstadoChecklist);
        obs.addEventListener('input', () => { guardarEstadoChecklist(); saveSession(); });
    }
    actualizarProgresoChecklist();
    $('#checklist-section').show();
}

function restaurarEstadoChecklist(respuestasGuardadas) {
    const items = document.querySelectorAll('.checklist-item');
    items.forEach((item, index) => {
        if (respuestasGuardadas[index]) {
            const respuesta = respuestasGuardadas[index];
            item.querySelectorAll('.check-button, .x-button, .na-button').forEach(b => b.classList.remove('selected'));
            if (respuesta === '✔') item.querySelector('.check-button').classList.add('selected');
            else if (respuesta === 'X') item.querySelector('.x-button').classList.add('selected');
            else if (respuesta === 'N/A') {
                item.querySelector('.na-button').classList.add('selected');
                const fotoSection = document.getElementById(`foto-section-${index}`);
                if (fotoSection) fotoSection.style.display = 'none';
            }
        }
    });
}

function generarChecklistUI(checklist) {
    const container = document.getElementById('checklistContainer');
    if (!container) return;
    container.innerHTML = '';
    const estadoActual = getChecklistEstadoActual();
    if (!estadoActual.fotos) estadoActual.fotos = {};
    selectedFiles = {};

    const respuestasPrevias = obtenerRespuestasPreviasParaResaltar();

    checklist.forEach((item, index) => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'checklist-item';

        const previa = respuestasPrevias && respuestasPrevias[index];
        const resaltarNoCumplia = (previa === 'X');
        const resaltarNoAplicaba = (previa === 'N/A');
        if (resaltarNoCumplia) itemDiv.classList.add('resaltado-no-cumplia');
        else if (resaltarNoAplicaba) itemDiv.classList.add('resaltado-no-aplicaba');

        const numFotos = (estadoActual.fotos[index] || []).length;
        if (!estadoActual.fotos[index]) estadoActual.fotos[index] = [];

        let etiquetaHtml = '';
        if (resaltarNoCumplia) {
            etiquetaHtml = `<span class="etiqueta-previa no-cumplia"><i class="fas fa-exclamation-triangle"></i> Antes: No Cumplía</span>`;
        } else if (resaltarNoAplicaba) {
            etiquetaHtml = `<span class="etiqueta-previa no-aplicaba"><i class="fas fa-minus-circle"></i> Antes: No Aplicaba</span>`;
        }

        itemDiv.innerHTML = `
            ${etiquetaHtml}
            <label>${escapeHtml(item)}</label>
            <div class="checklist-buttons">
                <button type="button" class="check-button" onclick="seleccionarRespuesta(${index}, '✔')">Cumple</button>
                <button type="button" class="x-button" onclick="seleccionarRespuesta(${index}, 'X')">No<br>Cumple</button>
                <button type="button" class="na-button" onclick="seleccionarRespuesta(${index}, 'N/A')">N/A</button>
            </div>
            <div class="checklist-item-fotos" id="foto-section-${index}">
                <div class="pb-evidencia-bloque pb-evidencia-compact pb-evidencia-header-only ${numFotos > 0 ? 'has-fotos' : ''}" id="foto-bloque-${index}">
                    <div class="pb-evidencia-header">
                        <div class="pb-evidencia-header-info">
                            <span class="pb-evidencia-titulo"><i class="fas fa-images"></i> Fotos</span>
                            <span class="pb-evidencia-contador ${numFotos > 0 ? 'activo' : ''}" id="foto-count-${index}">${numFotos}</span>
                        </div>
                        <div class="pb-evidencia-header-actions">
                            <button type="button" class="pb-evidencia-btn-add" onclick="abrirCamaraParaItem(${index})">
                                <i class="fas fa-plus"></i>
                                <span>Agregar</span>
                            </button>
                        </div>
                    </div>
                    <input type="file" id="foto-input-${index}" accept="image/*" capture="environment" style="display: none;" onchange="manejarInputFoto(event, ${index})">
                    <div class="pb-evidencia-grid foto-preview" id="foto-preview-${index}"></div>
                </div>
            </div>
        `;
        container.appendChild(itemDiv);
        setupDragAndDrop(`foto-bloque-${index}`, index);
    });

    setTimeout(() => { checklist.forEach((_, idx) => renderizarPreviews(idx)); }, 100);
}

function seleccionarRespuesta(index, respuesta) {
    const item = document.querySelectorAll('.checklist-item')[index];
    if (!item) return;
    item.querySelectorAll('.check-button, .x-button, .na-button').forEach(btn => btn.classList.remove('selected'));
    if (respuesta === '✔') item.querySelector('.check-button').classList.add('selected');
    else if (respuesta === 'X') item.querySelector('.x-button').classList.add('selected');
    else if (respuesta === 'N/A') item.querySelector('.na-button').classList.add('selected');

    const fotoSection = document.getElementById(`foto-section-${index}`);
    if (fotoSection) fotoSection.style.display = (respuesta === 'N/A') ? 'none' : 'block';

    guardarEstadoChecklist();
    actualizarProgresoChecklist();
    saveSession();
}

function guardarEstadoChecklist() {
    const estadoActual = getChecklistEstadoActual();
    if (appConfig.modoAdmin) {
        estadoActual.respuestas = [];
    } else {
        const respuestas = [];
        document.querySelectorAll('.checklist-item').forEach(item => {
            const selected = item.querySelector('.selected');
            if (selected) {
                if (selected.classList.contains('check-button')) respuestas.push('✔');
                else if (selected.classList.contains('x-button')) respuestas.push('X');
                else if (selected.classList.contains('na-button')) respuestas.push('N/A');
            } else respuestas.push('');
        });
        estadoActual.respuestas = respuestas;
    }
    const obs = document.getElementById('checklistObservaciones');
    estadoActual.observaciones = obs ? obs.value : '';
}

function actualizarProgresoChecklist() {
    const estadoActual = getChecklistEstadoActual();
    const items = document.querySelectorAll('.checklist-item');
    const totalItems = items.length;
    let itemsCompletados = 0;
    if (!estadoActual.fotos) estadoActual.fotos = {};

    items.forEach((item, index) => {
        const resp = item.querySelector('.selected');
        const esNA = resp && resp.classList.contains('na-button');
        const esCheck = resp && resp.classList.contains('check-button');
        const esX = resp && resp.classList.contains('x-button');
        if (esNA) itemsCompletados++;
        else if (esCheck || esX) {
            const hayFotos = estadoActual.fotos[index] && estadoActual.fotos[index].length > 0;
            if (hayFotos) itemsCompletados++;
        }
    });

    const porcentaje = totalItems > 0 ? Math.round((itemsCompletados / totalItems) * 100) : 0;
    document.getElementById('progressBar').style.width = porcentaje + '%';
    document.getElementById('progressText').textContent = porcentaje + '% completado';
}

async function restaurarChecklistCompleto(estado) {
    if (!equipoSeleccionado) return;
    if (appConfig.modoAdmin) {
        $('#checklist-section').hide();
        return;
    }
    const container = document.getElementById('checklistContainer');
    if (container) container.innerHTML = '';
    selectedFiles = {};

    const tipo = modoActual === 'salidas' ? 'pre' : 'post';
    const titulo = tipo === 'pre' ? 'Checklist Preoperativo' : 'Checklist Postoperativo';
    const subtitulo = tipo === 'pre' ? 'Verificación antes del uso' : 'Verificación después del uso';
    const catTxt = equipoSeleccionado.categoria ? ` (${escapeHtml(equipoSeleccionado.categoria)})` : '';
    $('#checklistTitulo').text(titulo);
    $('#checklistSubtitulo').html(`${subtitulo} - Para: <strong>${escapeHtml(equipoSeleccionado.nombre)}</strong>${catTxt}`);

    const checklistData = obtenerChecklistParaEquipo(equipoSeleccionado, tipo);
    generarChecklistUI(checklistData);

    if (estado.respuestas) restaurarEstadoChecklist(estado.respuestas);
    $('#checklistObservaciones').val(estado.observaciones || '');

    if (estado.fotos) {
        const estadoActual = getChecklistEstadoActual();
        estadoActual.fotos = JSON.parse(JSON.stringify(estado.fotos));
        selectedFiles = JSON.parse(JSON.stringify(estado.fotos));
        for (const index in estado.fotos) {
            const fotosArray = estado.fotos[index];
            if (fotosArray && fotosArray.length > 0) {
                estadoActual.fotos[index] = [...new Set(fotosArray)];
                await renderizarPreviews(parseInt(index));
            }
        }
    }
    actualizarProgresoChecklist();
    $('#checklist-section').show();
}

// =========================================================================
// CÁMARA
// =========================================================================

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
function getPinchDistance(t1, t2) {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
}

function abrirCamaraParaItem(index) {
    currentPreviewId = index;
    isMobileDevice = esDispositivoMovil();
    if (esIOS() && estaEnPWAInstalada()) { dispararInputFotoEstatico(index); return; }
    openCameraModal();
}

function dispararInputFotoEstatico(index) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.capture = 'environment';
    input.onchange = function(ev) {
        const file = ev.target.files && ev.target.files[0];
        if (file) { currentPreviewId = index; procesarArchivoFoto(file); }
    };
    input.click();
}

async function procesarArchivoFoto(file) {
    if (currentPreviewId === null) return;
    try {
        const base64Data = await compressImage(file, 0.5, 1280);
        const newId = await saveImageToDB(base64Data);
        const estadoActual = getChecklistEstadoActual();
        if (!estadoActual.fotos[currentPreviewId]) estadoActual.fotos[currentPreviewId] = [];
        estadoActual.fotos[currentPreviewId].push(newId);
        await renderizarPreviews(currentPreviewId);
        actualizarProgresoChecklist();
        saveSession();
    } catch (err) {
        console.error(err);
        Swal.fire('Error', 'No se pudo procesar la foto.', 'error');
    }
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
            if (flashBtn) {
                flashBtn.disabled = !torchSupported;
                flashBtn.title = !torchSupported ? 'Tu cámara no soporta linterna' : 'Encender/Apagar linterna';
            }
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
    if (cameraStream) { cameraStream.getTracks().forEach(function(track) { track.stop(); }); cameraStream = null; }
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
    if (dataUrl) dataUrl = await estamparFechaHoraFoto(dataUrl);

    fotoPendientePreview = { base64: dataUrl };
    const imgPreview = document.getElementById('foto-capturada-preview');
    if (imgPreview) { imgPreview.src = dataUrl; imgPreview.style.display = 'block'; }
    const controlsEl = document.getElementById('camera-controls-captura');
    if (controlsEl) controlsEl.style.display = 'none';
    const fotoPrevControls = document.getElementById('fotoPreviewControls');
    if (fotoPrevControls) fotoPrevControls.style.display = 'flex';

    visualCaptureEffect();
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

function estamparFechaHoraFoto(dataUrl) {
    return new Promise((resolve) => {
        if (!dataUrl || typeof dataUrl !== 'string') { resolve(dataUrl); return; }
        const img = new Image();
        img.onload = () => {
            try {
                const canvasEl = document.createElement('canvas');
                canvasEl.width = img.width;
                canvasEl.height = img.height;
                const ctx2 = canvasEl.getContext('2d', { alpha: false });
                ctx2.drawImage(img, 0, 0, canvasEl.width, canvasEl.height);

                const ahora = new Date();
                const fechaStr = ahora.toLocaleDateString('es-HN') + ' ' + ahora.toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' });
                const barH = Math.max(40, Math.round(canvasEl.width * 0.0625));
                const fontSize = Math.max(20, Math.round(barH * 0.6));
                const padRight = Math.max(14, Math.round(canvasEl.width * 0.025));

                ctx2.fillStyle = 'rgba(0, 0, 0, 0.5)';
                ctx2.fillRect(0, canvasEl.height - barH, canvasEl.width, barH);
                ctx2.font = 'bold ' + fontSize + 'px Arial';
                ctx2.fillStyle = '#ffffff';
                ctx2.textAlign = 'right';
                ctx2.textBaseline = 'middle';
                ctx2.fillText(fechaStr, canvasEl.width - padRight, canvasEl.height - Math.round(barH / 2));

                const out = canvasEl.toDataURL('image/jpeg', 0.88);
                canvasEl.width = 0;
                canvasEl.height = 0;
                img.src = '';
                resolve(out);
            } catch (e) {
                resolve(dataUrl);
            }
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
    const fotoPrevControls = document.getElementById('fotoPreviewControls');
    if (fotoPrevControls) fotoPrevControls.style.display = 'none';
    const controlsEl = document.getElementById('camera-controls-captura');
    if (controlsEl) controlsEl.style.display = 'flex';
}

async function aceptarFotoCapturada() {
    if (!fotoPendientePreview || !fotoPendientePreview.base64) return;
    if (currentPreviewId === null) return;
    const base64Captura = fotoPendientePreview.base64;
    fotoPendientePreview = null;
    const imgPreview = document.getElementById('foto-capturada-preview');
    if (imgPreview) { imgPreview.src = ''; imgPreview.style.display = 'none'; }

    const camModal = bootstrap.Modal.getInstance(document.getElementById('cameraCaptureModal'));
    if (camModal) camModal.hide();

    try {
        const base64Data = await compressImage(base64Captura, 0.5, 1280);
        let pesoKB = Math.round((base64Data.length * 3) / 4 / 1024);
        let finalBase64 = base64Data;
        if (pesoKB > 900) {
            finalBase64 = await compressImage(base64Data, 0.55, 960);
        }

        const newId = await saveImageToDB(finalBase64);
        const estadoActual = getChecklistEstadoActual();
        if (!estadoActual.fotos[currentPreviewId]) estadoActual.fotos[currentPreviewId] = [];
        estadoActual.fotos[currentPreviewId].push(newId);

        await renderizarPreviews(currentPreviewId);
        actualizarProgresoChecklist();
        saveSession();
    } catch (err) {
        console.error('Error aceptando foto:', err);
        Swal.fire('Error', 'No se pudo guardar la foto capturada.', 'error');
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
        Swal.fire({ icon: 'info', title: 'Linterna no disponible', text: 'Tu dispositivo o navegador no permite encender la linterna desde la web.', toast: true, position: 'top-end', showConfirmButton: false, timer: 2500 });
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
        Swal.fire({ icon: 'error', title: 'No se pudo activar la linterna', toast: true, position: 'top-end', showConfirmButton: false, timer: 2500 });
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
                    ctx2.imageSmoothingEnabled = true;
                    ctx2.imageSmoothingQuality = 'high';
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
    if (typeof file === 'string') return file;

    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(file);
            let w = bitmap.width, h = bitmap.height;
            if (w > maxWidth) { const r = maxWidth / w; w = maxWidth; h = Math.round(h * r); }
            const canvasEl = document.createElement('canvas');
            canvasEl.width = w; canvasEl.height = h;
            const ctx2 = canvasEl.getContext('2d', { alpha: false });
            ctx2.fillStyle = '#ffffff';
            ctx2.fillRect(0, 0, w, h);
            ctx2.imageSmoothingEnabled = true;
            ctx2.imageSmoothingQuality = 'high';
            ctx2.drawImage(bitmap, 0, 0, w, h);
            if (bitmap.close) bitmap.close();
            const result = canvasEl.toDataURL('image/jpeg', quality);
            canvasEl.width = 0; canvasEl.height = 0;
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
                    const canvasEl = document.createElement('canvas');
                    const ctx2 = canvasEl.getContext('2d', { alpha: false });
                    ctx2.fillStyle = '#ffffff';
                    ctx2.fillRect(0, 0, canvasEl.width, canvasEl.height);
                    ctx2.imageSmoothingEnabled = true;
                    ctx2.imageSmoothingQuality = 'high';
                    let width = img.width, height = img.height;
                    if (width > maxWidth) { const ratio = maxWidth / width; width = maxWidth; height = Math.round(height * ratio); }
                    canvasEl.width = width; canvasEl.height = height;
                    ctx2.drawImage(img, 0, 0, width, height);
                    const compressedBase64 = canvasEl.toDataURL('image/jpeg', quality);
                    canvasEl.width = 0; canvasEl.height = 0;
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

// =========================================================================
// DRAG & DROP
// =========================================================================

function setupDragAndDrop(targetId, index) {
    const bloque = document.getElementById(targetId);
    if (!bloque) return;
    const handleFiles = async (files) => {
        let procesadas = 0;
        for (let i = 0; i < files.length; i++) {
            if (!files[i].type.match('image.*')) continue;
            try {
                const base64Data = await compressImage(files[i], 0.5, 1280);
                const stampedData = await estamparFechaHoraFoto(base64Data);
                const newId = await saveImageToDB(stampedData);
                const estadoActual = getChecklistEstadoActual();
                if (!estadoActual.fotos[index]) estadoActual.fotos[index] = [];
                estadoActual.fotos[index].push(newId);
                procesadas++;
            } catch {}
        }
        await renderizarPreviews(index);
        if (procesadas > 0) saveSession();
    };
    if (window.PibrisaUI && typeof window.PibrisaUI.bindEvidenceDropzone === 'function') {
        window.PibrisaUI.bindEvidenceDropzone(bloque, handleFiles);
    }
}

async function manejarInputFoto(event, index) {
    if (!isDbInitialized) { Swal.fire('Error', 'Base de datos no inicializada.', 'error'); return; }
    const files = event.target.files;
    if (!files || files.length === 0) return;
    try {
        const base64Data = await compressImage(files[0], 0.5, 1280);
        const stampedData = await estamparFechaHoraFoto(base64Data);
        const newId = await saveImageToDB(stampedData);
        const estadoActual = getChecklistEstadoActual();
        if (!estadoActual.fotos[index]) estadoActual.fotos[index] = [];
        estadoActual.fotos[index].push(newId);
        await renderizarPreviews(index);
        actualizarProgresoChecklist();
        saveSession();
        event.target.value = "";
    } catch (error) {
        Swal.fire('Error', 'No se pudo procesar la imagen.', 'error');
    }
}

async function renderizarPreviews(index) {
    const previewContainer = document.getElementById(`foto-preview-${index}`);
    if (!previewContainer) return;
    const estadoActual = getChecklistEstadoActual();
    const idArray = estadoActual.fotos[index] || [];
    if (idArray.length > 0) estadoActual.fotos[index] = [...new Set(idArray)];

    while (previewContainer.firstChild) previewContainer.removeChild(previewContainer.firstChild);
    const bloque = document.getElementById(`foto-bloque-${index}`);
    if (idArray.length === 0) {
        previewContainer.className = 'pb-evidencia-grid foto-preview empty';
        if (window.PibrisaUI && bloque) window.PibrisaUI.syncEvidenceBlock(bloque, 0);
        actualizarProgresoChecklist();
        return;
    }
    previewContainer.className = 'pb-evidencia-grid foto-preview';

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < idArray.length; i++) {
        const id = idArray[i];
        try {
            const base64String = await getImageFromDB(id);
            if (base64String) {
                if (previewContainer.querySelector(`[data-id="${id}"]`)) continue;
                const div = document.createElement("div");
                div.className = "image-preview-item";
                div.setAttribute('data-id', id);
                div.setAttribute('data-preview-index', index);
                div.onclick = () => openPhotoPreview(index, i);
                const img = document.createElement("img");
                img.src = base64String;
                img.alt = `Vista previa ${i + 1}`;
                div.appendChild(img);
                fragment.appendChild(div);
            } else {
                estadoActual.fotos[index] = estadoActual.fotos[index].filter(dbId => dbId !== id);
            }
        } catch (error) { console.error(`Error imagen ${id}:`, error); }
    }
    previewContainer.appendChild(fragment);
    const totalFinal = estadoActual.fotos[index] ? estadoActual.fotos[index].length : 0;
    if (window.PibrisaUI && bloque) {
        window.PibrisaUI.syncEvidenceBlock(bloque, totalFinal);
    } else {
        const countSpan = document.getElementById(`foto-count-${index}`);
        if (countSpan) countSpan.textContent = totalFinal;
    }
    actualizarProgresoChecklist();
}

// =========================================================================
// VISTA PREVIA DE FOTOS
// =========================================================================

async function openPhotoPreview(previewIndex, startIndex = 0) {
    const estadoActual = getChecklistEstadoActual();
    const idArray = [...(estadoActual.fotos[previewIndex] || [])];
    if (idArray.length === 0) return;
    currentPhotoPreview = { previewIndex, photoIds: idArray, currentIndex: startIndex, totalPhotos: idArray.length };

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
                            openPhotoPreview(previewIndex, index);
                            return;
                        }
                        try {
                            await deleteImageFromDB(item.id);
                            const st = getChecklistEstadoActual();
                            if (st.fotos[previewIndex]) {
                                st.fotos[previewIndex] = st.fotos[previewIndex].filter(id => id !== item.id);
                            }
                            await renderizarPreviews(previewIndex);
                            try { saveSession(); } catch {}
                            const remaining = (st.fotos[previewIndex] || []).length;
                            if (remaining > 0) {
                                openPhotoPreview(previewIndex, Math.min(index, remaining - 1));
                            }
                        } catch (error) {
                            Swal.fire('Error', 'No se pudo eliminar.', 'error');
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
            $('#photo-loading').hide();
            $('#preview-photo').show();
            updateNavigationButtons();
            updateActiveThumbnail();
        }
    } catch (error) { $('#photo-loading').html('<span>Error cargando la foto</span>'); }
}

async function generatePhotoThumbnails() {
    if (!currentPhotoPreview) return;
    const { photoIds } = currentPhotoPreview;
    const $th = $('#photo-thumbnails');
    $th.empty();
    for (let i = 0; i < photoIds.length; i++) {
        try {
            const base64String = await getImageFromDB(photoIds[i]);
            if (base64String) {
                const $t = $('<div>').addClass('photo-thumbnail').attr('data-index', i);
                if (i === currentPhotoPreview.currentIndex) $t.addClass('active');
                $t.on('click', () => {
                    const idx = parseInt($t.attr('data-index'));
                    if (idx !== currentPhotoPreview.currentIndex) {
                        currentPhotoPreview.currentIndex = idx;
                        updatePhotoCounter();
                        loadPhotoForPreview();
                    }
                });
                $t.html(`<img src="${base64String}" alt="Miniatura ${i + 1}" loading="lazy" decoding="async"><div class="photo-thumbnail-index">${i + 1}</div>`);
                $th.append($t);
            }
        } catch (e) { console.error(e); }
    }
}

function updateActiveThumbnail() {
    if (!currentPhotoPreview) return;
    $('.photo-thumbnail').removeClass('active');
    const $active = $(`.photo-thumbnail[data-index="${currentPhotoPreview.currentIndex}"]`).addClass('active');
    if ($active[0]) $active[0].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
}

function updatePhotoCounter() {
    if (!currentPhotoPreview) return;
    $('#photo-counter').text(`${currentPhotoPreview.currentIndex + 1} de ${currentPhotoPreview.totalPhotos}`);
}

function updateNavigationButtons() {
    if (!currentPhotoPreview) return;
    const { currentIndex, totalPhotos } = currentPhotoPreview;
    $('#prev-photo').toggleClass('disabled', currentIndex === 0);
    $('#next-photo').toggleClass('disabled', currentIndex === totalPhotos - 1);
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
                link.download = `foto_checklist_${currentId}.jpg`;
                document.body.appendChild(link); link.click(); document.body.removeChild(link);
                Swal.fire({ icon: 'success', title: 'Foto descargada', toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
            }
        } catch (e) { Swal.fire('Error', 'No se pudo descargar.', 'error'); }
    });
    $('#delete-photo').off('click').on('click', async function() {
        if (!currentPhotoPreview) return;
        const { previewIndex, photoIds, currentIndex } = currentPhotoPreview;
        const currentId = photoIds[currentIndex];
        if (!currentId) return;
        Swal.fire({
            title: '¿Eliminar esta foto?', text: "Esta acción no se puede deshacer.", icon: 'warning',
            showCancelButton: true, confirmButtonColor: '#ef5350', cancelButtonColor: '#6c757d',
            confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await deleteImageFromDB(currentId);
                    const estadoActual = getChecklistEstadoActual();
                    if (estadoActual.fotos[previewIndex]) {
                        estadoActual.fotos[previewIndex] = estadoActual.fotos[previewIndex].filter(id => id !== currentId);
                    }
                    currentPhotoPreview.photoIds = estadoActual.fotos[previewIndex] || [];
                    currentPhotoPreview.totalPhotos = currentPhotoPreview.photoIds.length;
                    if (currentPhotoPreview.totalPhotos === 0) {
                        const inst = bootstrap.Modal.getInstance(document.getElementById('photoPreviewModal'));
                        if (inst) inst.hide();
                    } else {
                        if (currentPhotoPreview.currentIndex >= currentPhotoPreview.totalPhotos) currentPhotoPreview.currentIndex = currentPhotoPreview.totalPhotos - 1;
                        updatePhotoCounter();
                        loadPhotoForPreview();
                        generatePhotoThumbnails();
                    }
                    await renderizarPreviews(previewIndex);
                    saveSession();
                } catch (error) { Swal.fire('Error', 'No se pudo eliminar.', 'error'); }
            }
        });
    });

    $('#photoPreviewModal').off('shown.bs.modal').on('shown.bs.modal', function() {
        $(document).on('keydown.photoPreview', function(e) {
            if (!currentPhotoPreview) return;
            if (e.key === 'ArrowLeft' && currentPhotoPreview.currentIndex > 0) { e.preventDefault(); currentPhotoPreview.currentIndex--; updatePhotoCounter(); loadPhotoForPreview(); }
            else if (e.key === 'ArrowRight' && currentPhotoPreview.currentIndex < currentPhotoPreview.totalPhotos - 1) { e.preventDefault(); currentPhotoPreview.currentIndex++; updatePhotoCounter(); loadPhotoForPreview(); }
        });
    });
    $('#photoPreviewModal').off('hidden.bs.modal').on('hidden.bs.modal', function() {
        $(document).off('keydown.photoPreview');
        currentPhotoPreview = null;
    });
}

// =========================================================================
// FIRMAS
// =========================================================================

let _firmaSaveTimer = null;
function scheduleFirmaSessionSave() {
    clearTimeout(_firmaSaveTimer);
    _firmaSaveTimer = setTimeout(() => { try { saveSession(); } catch {} }, 400);
}

function initializeCanvasFor(firma) {
    if (!firma || !firma.canvas) return null;
    if (!firma.pad && window.PibrisaSignature && typeof window.PibrisaSignature.create === 'function') {
        firma.pad = window.PibrisaSignature.create(firma.canvas, {
            title: firma.title,
            required: !!firma.required,
            containerId: firma.containerId,
            eraserButtonId: firma.eraserBtnId,
            undoButtonId: firma.undoBtnId,
            redoButtonId: firma.redoBtnId,
            clearButtonId: firma.clearBtnId,
            onChange: () => {
                setTimeout(verificarFormulario, 30);
                scheduleFirmaSessionSave();
            }
        });
    } else if (firma.pad) {
        firma.pad.resize(true);
    }
    return firma.pad;
}

function updateButtonStates(firma) {
    if (firma && firma.pad) firma.pad.syncStatus(true);
}

function clearSignature(firma, silent) {
    if (!firma) return;
    if (firma.pad) {
        firma.pad.clear(!!silent);
    }
    if (!silent) {
        setTimeout(() => { verificarFormulario(); scheduleFirmaSessionSave(); }, 60);
    }
}

function setupSignatureEventsFor(firma) {
    initializeCanvasFor(firma);
}

function isCanvasBlank(cnv) {
    if (!cnv) return true;
    if (window.PibrisaSignature && typeof window.PibrisaSignature.isBlank === 'function') {
        return window.PibrisaSignature.isBlank(cnv);
    }
    return true;
}

// =========================================================================
// VALIDACIÓN
// =========================================================================

function verificarFormulario() {
    let colaborador = $("#colaborador").val();
    const esAdmin = appConfig.modoAdmin;
    const hayFirmaResp = esAdmin ? true : !isCanvasBlank(canvas);
    const hayFirmaEval = esAdmin ? true : !isCanvasBlank(canvasEval);

    let colaboradorValido;
    if (modoActual === "salidas") colaboradorValido = allColaboradores.includes(colaborador);
    else colaboradorValido = colaborador !== '';

    if (modoActual === "salidas") {
        $("#colaborador").css("border-color", colaborador && !colaboradorValido ? "red" : (colaborador ? "#28a745" : "#ddd"));
    }

    canvas.style.borderColor = hayFirmaResp ? "#28a745" : "#ddd";
    canvas.style.borderWidth = hayFirmaResp ? "2px" : "1px";
    canvasEval.style.borderColor = hayFirmaEval ? "#28a745" : "#ddd";
    canvasEval.style.borderWidth = hayFirmaEval ? "2px" : "1px";

    if (equipoSeleccionado && colaborador && colaboradorValido && hayFirmaResp && hayFirmaEval) {
        $('#btnConfirmar').prop('disabled', false);
    } else {
        $('#btnConfirmar').prop('disabled', true);
    }
}

// =========================================================================
// MODOS
// =========================================================================

function actualizarUImodo() {
    const esSalidas = modoActual === 'salidas';
    $('#tab-salidas').toggleClass('active', esSalidas);
    $('#tab-entradas').toggleClass('active', !esSalidas);
    $('#titulo-equipos').text(esSalidas
        ? 'Seleccione la categoría y luego el equipo a prestar:'
        : 'Seleccione la categoría y luego el equipo a devolver:');
    $('#titulo-principal').text(esSalidas ? 'Gestión de Equipos - Salidas' : 'Gestión de Equipos - Entradas');

    if (!esSalidas) {
        $('#colaborador').prop('disabled', true);
        $('#area').prop('disabled', true).val("Bodega");
    } else {
        $('#colaborador').prop('disabled', false);
        $('#area').prop('disabled', false);
    }
    $('#buscador').prop('disabled', false);
}

async function cambiarModo(modo) {
    if (modo === modoActual) {
        mostrarEquiposEnUI();
        actualizarUImodo();
        return;
    }

    const estadoAnterior = getEstadoActual();
    estadoAnterior.colaborador = $('#colaborador').val();
    estadoAnterior.area = $('#area').val();
    if (modoActual === 'salidas') estadoSalidas = estadoAnterior;
    else estadoEntradas = estadoAnterior;

    modoActual = modo;

    if (equipoSeleccionado) {
        const valido = (modo === 'salidas' && equipoSeleccionado.disponible) ||
                       (modo === 'entradas' && equipoSeleccionado.ocupada);
        if (!valido) {
            equipoSeleccionado = null;
            ocultarChecklist();
            if (modo === 'entradas') {
                $('#colaborador').val('');
                $('#area').val('Bodega');
            }
        }
    }

    const estadoNuevo = getEstadoActual();
    actualizarUImodo();
    $('#colaborador').val(estadoNuevo.colaborador || '');
    $('#area').val(estadoNuevo.area || (modo === 'entradas' ? 'Bodega' : ''));
    $('#buscador').val('');

    mostrarEquiposEnUI();

    if (equipoSeleccionado) {
        const valido = (modo === 'salidas' && equipoSeleccionado.disponible) ||
                       (modo === 'entradas' && equipoSeleccionado.ocupada);
        if (valido) {
            if (appConfig.modoAdmin) ocultarChecklist();
            else mostrarChecklist();
        }
    } else {
        ocultarChecklist();
        $('#btnConfirmar').prop('disabled', true);
    }

    verificarFormulario();
    saveSession();
}

// =========================================================================
// EQUIPOS - SELECTOR POR CATEGORÍA Y MÁQUINA (ESTILO REPORTE DE FALLAS)
// =========================================================================

function agruparEquiposPorCategoria() {
    const debeMostrarEquipo = (eq) => {
        if (!eq || eq.esCategoria || (eq.nombre && eq.nombre.startsWith("-"))) return false;
        if (modoActual === "salidas") return !eq.ocupada;
        return !!eq.ocupada;
    };

    const categoriasMap = [];
    let catActualObj = null;

    for (let i = 0; i < equipos.length; i++) {
        const item = equipos[i];
        if (item.esCategoria || (item.nombre && item.nombre.startsWith("-"))) {
            const nombreCat = item.nombre.startsWith("-") ? item.nombre.substring(1).trim() : item.nombre;
            catActualObj = {
                nombre: nombreCat,
                imagen: '',
                equipos: []
            };
            categoriasMap.push(catActualObj);
            continue;
        }

        if (!catActualObj) {
            catActualObj = { nombre: item.categoria || 'Otros', imagen: '', equipos: [] };
            categoriasMap.push(catActualObj);
        }

        // Guardar imagen representativa de la categoría aunque alguna máquina esté prestada
        if (!catActualObj.imagen && item.imagen && item.imagen !== '(local)') {
            catActualObj.imagen = normalizarUrlImagen(item.imagen);
        }

        if (debeMostrarEquipo(item)) {
            catActualObj.equipos.push({ ...item, _globalIndex: i });
        }
    }

    return categoriasMap.filter(c => c.equipos.length > 0);
}

function construirCardEquipoHTML(eq, mostrarCategoria = false) {
    const imgSrc = normalizarUrlImagen(eq.imagen || '');
    const tieneNC = (eq.noConformidades && eq.noConformidades.trim() !== "")
        ? '<span class="badge-no-conformidades" title="Tiene no conformidades previas"><i class="fas fa-exclamation-triangle"></i></span>'
        : '';

    let estadoHtml = '';
    let tiempoHtml = '';
    let dataFechaAttr = '';
    let extraClass = '';

    const isSelected = equipoSeleccionado && equipoSeleccionado.nombre === eq.nombre;
    if (isSelected) extraClass += ' selected';

    if (modoActual === "salidas") {
        const estOp = eq.estadoOperativo || 'Sin estado';
        if (estOp === 'Funcional' && eq.disponible) {
            estadoHtml = `<span class="disponible"><i class="fas fa-check-circle"></i> Disponible</span>`;
        } else if (estOp === 'Mantenimiento') {
            extraClass += ' equipo-bloqueado bloqueo-mant';
            estadoHtml = `<span class="badge-estado-bloqueo mant"><i class="fas fa-wrench"></i> En Mantenimiento</span><small class="motivo-bloqueo">No disponible para salida</small>`;
        } else if (estOp === 'Fuera de servicio') {
            extraClass += ' equipo-bloqueado bloqueo-fuera';
            estadoHtml = `<span class="badge-estado-bloqueo fuera"><i class="fas fa-ban"></i> Fuera de servicio</span><small class="motivo-bloqueo">No disponible para salida</small>`;
        } else {
            extraClass += ' equipo-bloqueado bloqueo-sin';
            estadoHtml = `<span class="badge-estado-bloqueo sin"><i class="fas fa-question-circle"></i> Sin estado</span><small class="motivo-bloqueo">No habilitada para salida</small>`;
        }
    } else {
        estadoHtml = `<span class="no-disponible">Ocupada por: ${escapeHtml(eq.asignadoA)}</span>`;
        if (eq.fechaAsignacion) {
            const fecha = parseFechaAsignacion(eq.fechaAsignacion);
            if (fecha) {
                const ms = Date.now() - fecha.getTime();
                const texto = formatearTiempoTranscurrido(ms);
                if (texto) tiempoHtml = `<span class="tiempo-transcurrido"><i class="fas fa-clock"></i> Hace ${escapeHtml(texto)}</span>`;
                dataFechaAttr = ` data-fecha-asignacion="${escapeHtml(eq.fechaAsignacion)}"`;
            }
        }
    }

    const catTag = mostrarCategoria && eq.categoria
        ? `<div class="eq-item-cat">${escapeHtml(eq.categoria)}</div>`
        : '';

    return `
        <div class="eq-list-item ${extraClass.trim()}" id="equipo-${eq._globalIndex}" data-index="${eq._globalIndex}"${dataFechaAttr} onclick="seleccionarEquipo(${eq._globalIndex})">
            ${tieneNC}
            ${imgSrc ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(eq.nombre)}" onerror="this.style.display='none'" loading="lazy" decoding="async">` : '<i class="fas fa-tools" style="font-size:24px;color:#bdc3c7;"></i>'}
            ${catTag}
            <div class="eq-item-nombre">${escapeHtml(eq.nombre)}</div>
            ${estadoHtml}
            ${tiempoHtml}
        </div>
    `;
}

function mostrarEquiposEnUI() {
    const $catsGrid = $('#cats-grid');
    const $eqPanel = $('#eq-panel');
    const $eqList = $('#eq-list');
    const $eqResumen = $('#eq-resumen');
    const $searchPanel = $('#eq-search-panel');

    const textoBuscador = ($('#buscador').val() || '').trim();
    if (textoBuscador !== '') {
        filtrarEquipos();
        return;
    }

    $searchPanel.removeClass('active');
    $catsGrid.show();

    const categorias = agruparEquiposPorCategoria();
    $catsGrid.empty();

    if (categorias.length === 0) {
        const msg = modoActual === "salidas"
            ? "No hay equipos disponibles o registrados para salida."
            : "No hay equipos prestados pendientes de devolución.";
        $catsGrid.html(`<div class="empty-state"><i class="fas fa-box-open"></i><p>${msg}</p></div>`);
        $eqPanel.removeClass('active');
        $eqList.empty();
        $eqResumen.removeClass('active').text('');
        return;
    }

    const estadoActual = getEstadoActual();
    let catActivaNombre = (equipoSeleccionado && equipoSeleccionado.categoria)
        ? equipoSeleccionado.categoria
        : estadoActual.categoriaSeleccionada;

    if (catActivaNombre && !categorias.some(c => c.nombre === catActivaNombre)) {
        catActivaNombre = null;
        estadoActual.categoriaSeleccionada = null;
    }

    categorias.forEach((cat, idx) => {
        const imgHtml = cat.imagen
            ? `<img loading="lazy" decoding="async" src="${escapeHtml(cat.imagen)}" onerror="this.style.display='none';this.parentNode.innerHTML='<i class=\\'fas fa-tools\\'></i>';" alt="">`
            : '<i class="fas fa-tools"></i>';

        let countText = '';
        let countClass = '';
        if (modoActual === 'salidas') {
            const dispCount = cat.equipos.filter(e => e.disponible).length;
            countText = `${dispCount} disponible${dispCount !== 1 ? 's' : ''}`;
            if (dispCount < cat.equipos.length) {
                countText += ` · ${cat.equipos.length} total`;
            }
            if (dispCount > 0) countClass = 'has-avail';
        } else {
            countText = `${cat.equipos.length} por devolver`;
        }

        const isCatSelected = catActivaNombre === cat.nombre;

        $catsGrid.append(`
            <div class="cat-card ${isCatSelected ? 'selected' : ''}" data-cat-nombre="${escapeHtml(cat.nombre)}">
                <div class="cat-img">${imgHtml}</div>
                <div class="cat-name">${escapeHtml(cat.nombre)}</div>
                <div class="cat-count ${countClass}">${countText}</div>
            </div>
        `);
    });

    $catsGrid.off('click', '.cat-card').on('click', '.cat-card', function() {
        const nombre = this.getAttribute('data-cat-nombre');
        if (nombre !== null) seleccionarCategoriaUI(nombre);
    });

    if (catActivaNombre) {
        const catObj = categorias.find(c => c.nombre === catActivaNombre);
        if (catObj) {
            $eqPanel.addClass('active');
            $('#eq-panel-cat-name').text(`${catObj.nombre} — Selecciona la máquina`);
            $eqList.html(catObj.equipos.map(eq => construirCardEquipoHTML(eq, false)).join(''));

            if (equipoSeleccionado && equipoSeleccionado.categoria === catObj.nombre) {
                $eqResumen
                    .html(`<i class="fas fa-check-circle"></i> Equipo seleccionado: <b>${escapeHtml(equipoSeleccionado.nombre)}</b> (${escapeHtml(catObj.nombre)})`)
                    .addClass('active');
            } else {
                $eqResumen.removeClass('active').text('');
            }
            return;
        }
    }

    $eqPanel.removeClass('active');
    $eqList.empty();
    $eqResumen.removeClass('active').text('');
}

function seleccionarCategoriaUI(nombreCategoria) {
    const estadoActual = getEstadoActual();
    const cambioCategoria = estadoActual.categoriaSeleccionada !== nombreCategoria;

    estadoActual.categoriaSeleccionada = nombreCategoria;
    setEstadoActual(estadoActual);

    if (cambioCategoria && equipoSeleccionado && equipoSeleccionado.categoria !== nombreCategoria) {
        equipoSeleccionado = null;
        ocultarChecklist();
        if (modoActual === 'entradas') {
            $('#colaborador').val('');
            $('#area').val('Bodega');
            estadoActual.colaborador = '';
        }
    }

    mostrarEquiposEnUI();
    verificarFormulario();
    saveSession();

    const panel = document.getElementById('eq-panel');
    if (panel && panel.classList.contains('active')) {
        setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
    }
}

function filtrarEquipos() {
    const texto = ($('#buscador').val() || '').toLowerCase().trim();
    const $catsGrid = $('#cats-grid');
    const $eqPanel = $('#eq-panel');
    const $searchPanel = $('#eq-search-panel');
    const $searchList = $('#eq-search-list');

    if (texto === '') {
        $searchPanel.removeClass('active');
        $catsGrid.show();
        mostrarEquiposEnUI();
        return;
    }

    $catsGrid.hide();
    $eqPanel.removeClass('active');

    const categorias = agruparEquiposPorCategoria();
    const coincidencias = [];
    categorias.forEach(cat => {
        cat.equipos.forEach(eq => {
            if ((eq.nombre || '').toLowerCase().includes(texto) || (cat.nombre || '').toLowerCase().includes(texto)) {
                coincidencias.push(eq);
            }
        });
    });

    $searchPanel.addClass('active');
    if (coincidencias.length === 0) {
        $searchList.html('<div class="empty-state"><i class="fas fa-search"></i><p>No se encontraron equipos con ese nombre.</p></div>');
        return;
    }

    $searchList.html(coincidencias.map(eq => construirCardEquipoHTML(eq, true)).join(''));
}

async function seleccionarEquipo(index) {
    const equipo = equipos[index];
    if (!equipo || equipo.esCategoria) return;

    if (modoActual === "salidas") {
        if (equipo.ocupada) {
            Swal.fire('No disponible', `Este equipo ya está prestado a ${equipo.asignadoA || 'otro colaborador'}.`, 'warning');
            return;
        }
        if (equipo.estadoOperativo === 'Mantenimiento') {
            Swal.fire('Equipo en Mantenimiento', 'Este equipo se encuentra actualmente en mantenimiento y no puede ser retirado.', 'warning');
            return;
        }
        if (equipo.estadoOperativo === 'Fuera de servicio') {
            Swal.fire('Equipo Fuera de Servicio', 'Este equipo está fuera de servicio y no puede ser retirado.', 'error');
            return;
        }
        if (equipo.estadoOperativo !== 'Funcional') {
            Swal.fire('Equipo No Habilitado', 'Este equipo no está marcado como funcional y no puede ser retirado.', 'warning');
            return;
        }
    }

    if (modoActual === "entradas" && !equipo.ocupada) {
        Swal.fire('No disponible', 'Este equipo no está actualmente prestado.', 'warning');
        return;
    }

    const anterior = equipoSeleccionado;
    equipoSeleccionado = equipo;

    const estadoActual = getEstadoActual();
    estadoActual.categoriaSeleccionada = equipo.categoria || estadoActual.categoriaSeleccionada;

    if (anterior && normalizarCategoriaKey(anterior.categoria) !== normalizarCategoriaKey(equipo.categoria)) {
        estadoActual.checklist = {
            respuestas: [],
            observaciones: estadoActual.checklist ? (estadoActual.checklist.observaciones || '') : '',
            fotos: {}
        };
        setEstadoActual(estadoActual);
    }

    if (modoActual === "entradas") {
        if (equipo.asignadoA) {
            $('#colaborador').val(equipo.asignadoA);
            estadoActual.colaborador = equipo.asignadoA;
            setEstadoActual(estadoActual);
        }
        $('#area').val("Bodega");
        estadoActual.area = "Bodega";
    } else {
        $('#colaborador').prop('disabled', false);
        $('#area').prop('disabled', false);
        $('#colaborador').val(estadoActual.colaborador || '');
        $('#area').val(estadoActual.area || '');
    }

    // Limpiar buscador para mostrar el panel de su categoría con el resumen seleccionado
    if ($('#buscador').val().trim() !== '') {
        $('#buscador').val('');
    }
    mostrarEquiposEnUI();

    if (!anterior || anterior.nombre !== equipo.nombre) {
        if (appConfig.modoAdmin) ocultarChecklist();
        else mostrarChecklist();
    }
    verificarFormulario();
    saveSession();
}

// =========================================================================
// AUTOCOMPLETE
// =========================================================================

function initAutocomplete() {
    const input = document.getElementById('colaborador');
    input.addEventListener('input', function() {
        const value = this.value.toLowerCase();
        filteredColaboradores = allColaboradores.filter(col => col.toLowerCase().includes(value));
        showSuggestions(filteredColaboradores);
        verificarFormulario();
        saveSession();
    });
    input.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); highlightSuggestion('down'); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); highlightSuggestion('up'); }
        else if (e.key === 'Enter') { e.preventDefault(); selectHighlightedSuggestion(); }
        else if (e.key === 'Escape') hideSuggestions();
    });
    input.addEventListener('blur', () => setTimeout(hideSuggestions, 200));
    document.addEventListener('click', (e) => {
        const sugg = document.getElementById('colaborador-suggestions');
        if (!input.contains(e.target) && !sugg.contains(e.target)) hideSuggestions();
    });
}

function showSuggestions(sugerencias) {
    const c = document.getElementById('colaborador-suggestions');
    c.innerHTML = '';
    if (sugerencias.length === 0) { hideSuggestions(); return; }
    sugerencias.forEach((s, i) => {
        const div = document.createElement('div');
        div.className = 'autocomplete-suggestion';
        div.textContent = s;
        div.dataset.index = i;
        div.addEventListener('mousedown', (e) => { e.preventDefault(); selectSuggestion(s); });
        div.addEventListener('mouseover', () => highlightSuggestionIndex(i));
        c.appendChild(div);
    });
    c.style.display = 'block';
    selectedColaboradorIndex = -1;
}

function hideSuggestions() {
    document.getElementById('colaborador-suggestions').style.display = 'none';
    selectedColaboradorIndex = -1;
}

function highlightSuggestion(dir) {
    const sugg = document.querySelectorAll('.autocomplete-suggestion');
    if (sugg.length === 0) return;
    sugg.forEach(s => s.classList.remove('highlighted'));
    if (dir === 'down') selectedColaboradorIndex = (selectedColaboradorIndex + 1) % sugg.length;
    else selectedColaboradorIndex = (selectedColaboradorIndex - 1 + sugg.length) % sugg.length;
    sugg[selectedColaboradorIndex].classList.add('highlighted');
    sugg[selectedColaboradorIndex].scrollIntoView({ block: 'nearest' });
}

function highlightSuggestionIndex(index) {
    const sugg = document.querySelectorAll('.autocomplete-suggestion');
    sugg.forEach(s => s.classList.remove('highlighted'));
    selectedColaboradorIndex = index;
    if (index >= 0 && index < sugg.length) sugg[index].classList.add('highlighted');
}

function selectHighlightedSuggestion() {
    if (selectedColaboradorIndex >= 0 && filteredColaboradores[selectedColaboradorIndex]) {
        selectSuggestion(filteredColaboradores[selectedColaboradorIndex]);
    }
}

function selectSuggestion(s) {
    document.getElementById('colaborador').value = s;
    hideSuggestions();
    verificarFormulario();
    saveSession();
}

// =========================================================================
// CARGA DE DATOS
// =========================================================================

function guardarCacheDatos() {
    try {
        localStorage.setItem(LS_CACHE_EQUIPOS, JSON.stringify(equipos));
        localStorage.setItem(LS_CACHE_COLABORADORES, JSON.stringify(allColaboradores));
        localStorage.setItem(LS_CACHE_TIMESTAMP, String(Date.now()));
    } catch (e) { console.warn("No se pudo guardar cache:", e); }
}
function cargarCacheDatos() {
    try {
        const eq = localStorage.getItem(LS_CACHE_EQUIPOS);
        const col = localStorage.getItem(LS_CACHE_COLABORADORES);
        if (eq) equipos = JSON.parse(eq);
        if (col) { colaboradores = JSON.parse(col); allColaboradores = colaboradores; }
        return (eq && eq.length > 0);
    } catch (e) { return false; }
}

async function aplicarPendientesAlInventario() {
    if (!isDbInitialized) return;
    try {
        const pendientes = await dbGetAllPendientes();
        if (pendientes.length === 0) return;

        pendientes.forEach(p => {
            const idx = equipos.findIndex(e => !e.esCategoria && e.nombre === p.equipo);
            if (idx === -1) return;
            if (p.tipo === 'salidas') {
                equipos[idx].ocupada = true;
                equipos[idx].disponible = false;
                equipos[idx].asignadoA = p.colaborador;
            } else if (p.tipo === 'entradas') {
                equipos[idx].ocupada = false;
                equipos[idx].asignadoA = '';
                equipos[idx].disponible = (equipos[idx].estadoOperativo === 'Funcional');
            }
        });
    } catch (e) { console.warn('Error aplicando pendientes al inventario:', e); }
}

async function cargarDatos(opciones) {
    opciones = opciones || {};
    const silencioso = !!opciones.silencioso;

    if (!navigator.onLine) {
        const hayCache = cargarCacheDatos() || (await cargarDesdeDB());
        if (hayCache) {
            await aplicarPendientesAlInventario();
            guardarCacheDatos();
            mostrarEquiposEnUI();
            llenarSelects();
        }
        return;
    }

    if (!silencioso) showLoadingOverlay();
    try {
        const data = await $.get(SCRIPT_URL);
        if (!silencioso) hideLoadingOverlay();
        if (data.error) throw new Error(data.mensaje || 'Error al cargar datos');

        const warnings = data.warnings || [];
        const colaboradoresNuevos = (data.colaboradores || []).map(toTitleCase);
        const equiposNuevos = data.equipos || [];

        const hayWarningColabs = warnings.some(w => /Activos|colaboradores/i.test(w));
        const colabsVacios = colaboradoresNuevos.length === 0;

        equipos = equiposNuevos;
        if (hayWarningColabs || colabsVacios) {
            const colPrev = (allColaboradores && allColaboradores.length > 0)
                ? allColaboradores
                : (() => {
                    try {
                        const c = localStorage.getItem(LS_CACHE_COLABORADORES);
                        return c ? JSON.parse(c) : [];
                    } catch (e) { return []; }
                })();
            if (colPrev.length > 0) {
                colaboradores = colPrev;
                allColaboradores = colPrev;
            } else {
                colaboradores = colaboradoresNuevos;
                allColaboradores = colaboradoresNuevos;
            }
            if (!silencioso) {
                Swal.fire({
                    icon: 'warning',
                    title: 'No se pudo refrescar la lista de colaboradores',
                    html: `<p>El servidor respondió, pero no devolvió la lista de "Activos".</p><p class="small text-muted">${escapeHtml(warnings.join(' · '))}</p>`,
                    confirmButtonColor: '#f39c12'
                });
            } else {
                console.warn('Warnings del doGet:', warnings);
            }
        } else {
            colaboradores = colaboradoresNuevos;
            allColaboradores = colaboradoresNuevos;
        }

        (data.areas || []).forEach(a => { if (!areas.includes(a)) areas.push(a); });

        await aplicarPendientesAlInventario();

        await saveDataToStore(STORE_EQUIPOS, 'equipos', equipos);
        await saveDataToStore(STORE_COLABORADORES, 'colaboradores', colaboradores);
        guardarCacheDatos();

        mostrarEquiposEnUI();
        llenarSelects();
    } catch (error) {
        if (!silencioso) hideLoadingOverlay();
        console.error("Error cargando datos:", error);
        const hayCache = cargarCacheDatos() || (await cargarDesdeDB());
        if (hayCache) {
            await aplicarPendientesAlInventario();
            guardarCacheDatos();
            mostrarEquiposEnUI();
            llenarSelects();
            if (!silencioso) {
                Swal.fire({
                    icon: 'warning', title: 'Sin conexión al servidor',
                    html: `<p>Se usaron datos guardados localmente.</p>`,
                    confirmButtonColor: '#f39c12'
                });
            }
        } else if (!silencioso) {
            Swal.fire('Error', 'No se pudo conectar al servidor y no hay datos guardados.', 'error');
        }
    }
}

async function cargarDesdeDB() {
    try {
        const cachedEquipos = await getDataFromStore(STORE_EQUIPOS, 'equipos');
        const cachedColabs = await getDataFromStore(STORE_COLABORADORES, 'colaboradores');
        if (cachedEquipos && cachedColabs) {
            equipos = cachedEquipos;
            colaboradores = cachedColabs;
            allColaboradores = cachedColabs;
            return true;
        }
    } catch (e) { console.warn(e); }
    return false;
}

function llenarSelects() {
    const $area = $('#area');
    $area.find('option:not(:first)').remove();
    areas.forEach(a => $area.append(`<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`));
}

// =========================================================================
// ACTUALIZACIÓN LOCAL DEL INVENTARIO
// =========================================================================

async function aplicarCambioInventarioLocal(nombreEquipo, tipo, colaborador) {
    const idx = equipos.findIndex(e => !e.esCategoria && e.nombre === nombreEquipo);
    if (idx === -1) return;

    const ahoraStr = (function() {
        const d = new Date();
        const y = d.getFullYear();
        const mo = String(d.getMonth() + 1).padStart(2, '0');
        const da = String(d.getDate()).padStart(2, '0');
        const h = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        const s = String(d.getSeconds()).padStart(2, '0');
        return `${y}-${mo}-${da} ${h}:${mi}:${s}`;
    })();

    if (tipo === 'salidas') {
        equipos[idx].ocupada = true;
        equipos[idx].disponible = false;
        equipos[idx].asignadoA = colaborador;
        equipos[idx].fechaAsignacion = ahoraStr;
        if (equipoSeleccionado && equipoSeleccionado.nombre === nombreEquipo) {
            equipoSeleccionado.ocupada = true;
            equipoSeleccionado.disponible = false;
            equipoSeleccionado.asignadoA = colaborador;
            equipoSeleccionado.fechaAsignacion = ahoraStr;
        }
    } else {
        equipos[idx].ocupada = false;
        equipos[idx].asignadoA = '';
        equipos[idx].fechaAsignacion = '';
        equipos[idx].disponible = (equipos[idx].estadoOperativo === 'Funcional');
        if (equipoSeleccionado && equipoSeleccionado.nombre === nombreEquipo) {
            equipoSeleccionado.ocupada = false;
            equipoSeleccionado.asignadoA = '';
            equipoSeleccionado.fechaAsignacion = '';
            equipoSeleccionado.disponible = (equipoSeleccionado.estadoOperativo === 'Funcional');
        }
    }

    try {
        await saveDataToStore(STORE_EQUIPOS, 'equipos', equipos);
        guardarCacheDatos();
    } catch (e) { console.warn('No se pudo persistir cambio de inventario:', e); }

    mostrarEquiposEnUI();
}

// =========================================================================
// PENDIENTES
// =========================================================================

async function guardarReportePendiente(datosReporte) {
    await dbAddPendiente(datosReporte);
    await actualizarBadgePendientes();
}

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

// =========================================================================
// VALIDACIÓN Y PROCESAMIENTO
// =========================================================================

function validarFormularioCompleto() {
    setFechaHoy();
    const fecha = $("#fecha").val();
    const colaborador = $("#colaborador").val();
    const area = $("#area").val();
    const esAdmin = appConfig.modoAdmin;

    let colaboradorValido = modoActual === "salidas" ? allColaboradores.includes(colaborador) : colaborador !== '';

    if (!fecha || !colaborador || !area || !colaboradorValido) {
        Swal.fire('Datos Incompletos', 'Por favor completa los campos de Colaborador (válido) y Destino.', 'warning');
        return;
    }
    if (!equipoSeleccionado) {
        Swal.fire('Equipo no seleccionado', 'Por favor selecciona un equipo.', 'warning');
        return;
    }
    const estadoActual = getChecklistEstadoActual();

    if (!esAdmin) {
        const items = document.querySelectorAll('.checklist-item');
        const totalItems = items.length;
        let itemsCompletados = 0, hayNoCumple = false;
        if (!estadoActual.fotos) estadoActual.fotos = {};

        items.forEach((item, index) => {
            const sel = item.querySelector('.selected');
            const esNA = sel && sel.classList.contains('na-button');
            const esCheck = sel && sel.classList.contains('check-button');
            const esX = sel && sel.classList.contains('x-button');
            if (esNA) itemsCompletados++;
            else if (esCheck || esX) {
                const hayFotos = estadoActual.fotos[index] && estadoActual.fotos[index].length > 0;
                if (hayFotos) itemsCompletados++;
                if (esX) hayNoCumple = true;
            }
        });
        if (itemsCompletados !== totalItems) {
            Swal.fire('Checklist Incompleto', 'Debes completar todos los puntos. Los items "Cumple" o "No Cumple" requieren al menos una foto.', 'warning');
            return;
        }
        const obs = document.getElementById('checklistObservaciones').value.trim();
        if (hayNoCumple && obs === '') {
            Swal.fire('Observaciones Requeridas', 'Hay items marcados como "No Cumple". Debes escribir las observaciones.', 'warning');
            return;
        }

        if (isCanvasBlank(canvas)) { Swal.fire('Firma Faltante', 'La firma del responsable es obligatoria.', 'warning'); return; }
        if (isCanvasBlank(canvasEval)) { Swal.fire('Firma Faltante', 'La firma del evaluador es obligatoria.', 'warning'); return; }
    }

    const checklistRespuestas = esAdmin ? [] : (() => {
        const r = [];
        document.querySelectorAll('.checklist-item').forEach(item => {
            const sel = item.querySelector('.selected');
            if (sel) {
                if (sel.classList.contains('check-button')) r.push('✔');
                else if (sel.classList.contains('x-button')) r.push('X');
                else if (sel.classList.contains('na-button')) r.push('N/A');
            } else r.push('');
        });
        return r;
    })();

    const tipoCheck = modoActual === 'salidas' ? 'pre' : 'post';
    const checklistActual = obtenerChecklistParaEquipo(equipoSeleccionado, tipoCheck);

    const noConformidadesActuales = [];
    checklistRespuestas.forEach((resp, idx) => {
        if (resp === 'X' && checklistActual[idx]) noConformidadesActuales.push(checklistActual[idx]);
    });

    ultimaTransaccion = {
        fecha, colaborador, area,
        equipo: equipoSeleccionado.nombre,
        categoria: equipoSeleccionado.categoria || '',
        tipo: modoActual,
        sinRevision: esAdmin,
        checklistRespuestas,
        observaciones: document.getElementById('checklistObservaciones').value,
        fotosChecklist: estadoActual.fotos,
        noConformidadesActuales: noConformidadesActuales.join(';'),
        observacionesActuales: document.getElementById('checklistObservaciones').value,
        esAdmin
    };

    mostrarConfirmacionFinal();
}

function mostrarConfirmacionFinal() {
    const tipoMov = ultimaTransaccion.tipo === 'salidas' ? 'préstamo' : 'devolución';
    const accion = ultimaTransaccion.tipo === 'salidas' ? 'solicitar' : 'devolver';
    const esSinRev = ultimaTransaccion.sinRevision;

    Swal.fire({
        title: `Confirmar ${tipoMov}`,
        html: `
            <div style="text-align: left;">
                <p><strong>Fecha:</strong> ${escapeHtml(ultimaTransaccion.fecha)}</p>
                <p><strong>Colaborador:</strong> ${escapeHtml(ultimaTransaccion.colaborador)}</p>
                <p><strong>Área:</strong> ${escapeHtml(ultimaTransaccion.area)}</p>
                <p><strong>Equipo:</strong> ${escapeHtml(ultimaTransaccion.equipo)}</p>
                ${esSinRev ? `<p><strong style="color: #ff9800;"><i class="fas fa-bolt"></i> Modo administrador (sin firma ni checklist)</strong></p>` : ''}
                ${ultimaTransaccion.observaciones ? `<p><strong>Observaciones:</strong> ${escapeHtml(ultimaTransaccion.observaciones)}</p>` : ''}
                ${!isOnline ? '<p style="color:#e74c3c; font-weight:600;"><i class="fas fa-wifi-slash"></i> Modo offline</p>' : ''}
            </div>
        `,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: `Sí, ${accion}`,
        cancelButtonText: 'No, revisar',
        confirmButtonColor: '#28a745',
        cancelButtonColor: '#6c757d',
        width: '500px'
    }).then((result) => {
        if (result.isConfirmed) procesarYGenerarPDF();
    });
}

async function procesarYGenerarPDF() {
    showLoadingOverlay();
    try {
        await generarPDF();
        await aplicarCambioInventarioLocal(ultimaTransaccion.equipo, ultimaTransaccion.tipo, ultimaTransaccion.colaborador);
        await clearSession();
    } catch (error) {
        console.error("Error al generar PDF:", error);
        hideLoadingOverlay();
        Swal.fire('Error', 'No se pudo generar el reporte: ' + error.message, 'error');
        return;
    }

    await actualizarBadgePendientes();
    setTimeout(intentarAutoSync, 500);

    await Swal.fire({
        title: '¡Reporte Guardado!',
        html: `
            <div class="text-center">
                <i class="fas fa-check-circle fa-3x text-success mb-3"></i>
                <p>El reporte está listo y el inventario se actualizó localmente.</p>
                <p class="small text-muted">${isOnline ? 'Se sincronizará automáticamente en segundo plano o presiona <i class="fas fa-cloud-upload-alt"></i> para hacerlo ahora.' : '<i class="fas fa-wifi-slash"></i> Sin conexión: se sincronizará automáticamente cuando vuelva el internet.'}</p>
            </div>
        `,
        icon: 'success',
        allowOutsideClick: false,
        confirmButtonText: 'Aceptar',
        confirmButtonColor: '#2c3e50'
    });

    hideLoadingOverlay();
}

// =========================================================================
// GENERACIÓN DE PDF
// =========================================================================

async function generarPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', format: 'letter', unit: 'mm' });

    doc.setFont("times", "normal");
    const tipoMovimiento = ultimaTransaccion.tipo === 'salidas' ? 'Acta de Compromiso' : 'Acta de Recepción';
    const tituloChecklist = ultimaTransaccion.tipo === 'salidas' ? 'Checklist Preoperativo' : 'Checklist Postoperativo';
    const [yyyy, mm, dd] = ultimaTransaccion.fecha.split('-');
    const meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
    const mesTexto = meses[parseInt(mm) - 1];
    let y = 15;
    const margin = 15;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const textWidth = pageWidth - (2 * margin);

    doc.setFontSize(16);
    doc.setTextColor(34, 49, 63);
    doc.setFont("times", "bold");
    doc.text(tipoMovimiento, pageWidth / 2, y, { align: 'center' });
    y += 8;
    doc.setDrawColor(200, 200, 200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 10;
    doc.setFontSize(12);
    doc.setTextColor(50, 50, 50);
    doc.setFont("times", "normal");

    if (ultimaTransaccion.tipo === 'salidas') {
        const textoCompleto = `Yo ${ultimaTransaccion.colaborador} mediante la presente Acta de Compromiso hago constar que en esta fecha estoy recibiendo el equipo ${ultimaTransaccion.equipo}, el cual será utilizado para el desempeño de mis funciones.`;
        const lineas = doc.splitTextToSize(textoCompleto, textWidth);
        doc.text(lineas, margin, y); y += (lineas.length * 6) + 4;
        doc.setFont("times", "bold");
        doc.text("Habiendo recibido me comprometo a lo siguiente:", margin, y); y += 7;
        doc.setFont("times", "normal");
        const compromisos = [
            "- Cuidar y hacer buen uso del mismo, durante el tiempo que esté bajo mi cargo en beneficio de las actividades del negocio.",
            "- En caso de accidente, daño por mal uso y cualquier situación que bajo mi uso dañe el equipo se procederá a realizar la deducción del valor completo proporcionando uno nuevo.",
            "- Me comprometo a cuidar todos y cada uno de los componentes del equipo."
        ];
        compromisos.forEach(c => {
            const sp = doc.splitTextToSize(c, textWidth - 5);
            doc.text(sp, margin + 5, y);
            y += (sp.length * 5) + 3;
        });
        y += 5;
        const textoFinal = `Firmo la presente en la ciudad de Tegucigalpa a los ${dd} días del mes de ${mesTexto} del ${yyyy}.`;
        const lineasFinal = doc.splitTextToSize(textoFinal, textWidth);
        doc.text(lineasFinal, margin, y);
        y += (lineasFinal.length * 6) + 10;
    } else {
        const textoCompleto = `Yo ${ultimaTransaccion.colaborador} mediante la presente Acta de Recepción hago constar que en esta fecha estoy entregando el equipo ${ultimaTransaccion.equipo}, el cual fue utilizado para el desempeño de mis funciones y ahora estoy retornando.`;
        const lineas = doc.splitTextToSize(textoCompleto, textWidth);
        doc.text(lineas, margin, y); y += (lineas.length * 6) + 4;
        doc.setFont("times", "bold");
        doc.text("Al entregarlo declaro lo siguiente:", margin, y); y += 7;
        doc.setFont("times", "normal");
        const declaraciones = [
            "- El equipo se encuentra en las mismas condiciones en las que me fue entregado.",
            "- Fui responsable y cuidadoso en el uso del equipo y todos sus componentes.",
            "- Cualquier daño, accidente o mal uso fue reportado en tiempo y forma."
        ];
        declaraciones.forEach(d => {
            const sp = doc.splitTextToSize(d, textWidth - 5);
            doc.text(sp, margin + 5, y);
            y += (sp.length * 5) + 3;
        });
        y += 5;
        const textoFinal = `Firmo la presente en la ciudad de Tegucigalpa a los ${dd} días del mes de ${mesTexto} del ${yyyy}.`;
        const lineasFinal = doc.splitTextToSize(textoFinal, textWidth);
        doc.text(lineasFinal, margin, y);
        y += (lineasFinal.length * 6) + 10;
    }

    const firmaWidth = 60, firmaHeight = 25;
    const firmaX = (pageWidth - firmaWidth) / 2;

    if (!ultimaTransaccion.esAdmin) {
        doc.addImage(canvas.toDataURL('image/png'), 'PNG', firmaX, y, firmaWidth, firmaHeight);
        y += firmaHeight + 2;
        doc.line(firmaX, y, firmaX + firmaWidth, y);
        y += 4;
        doc.setFontSize(12);
        doc.setTextColor(80, 80, 80);
        doc.setFont("times", "bold");
        doc.text(ultimaTransaccion.colaborador, pageWidth / 2, y, { align: 'center' });
        y += 8;
        doc.setFont("times", "normal");
        doc.text("Firma del Responsable", pageWidth / 2, y, { align: 'center' });
        y += 12;

        doc.addImage(canvasEval.toDataURL('image/png'), 'PNG', firmaX, y, firmaWidth, firmaHeight);
        y += firmaHeight + 2;
        doc.line(firmaX, y, firmaX + firmaWidth, y);
        y += 4;
        doc.setFont("times", "bold");
        doc.text("Revisado por", pageWidth / 2, y, { align: 'center' });
        y += 8;
    } else {
        doc.setFont("times", "italic");
        doc.setTextColor(120, 120, 120);
        doc.text("Registrado en Modo Administrador (sin firma)", pageWidth / 2, y, { align: 'center' });
        y += 8;
    }
    doc.line(margin, y, pageWidth - margin, y);
    y += 10;

    if (!ultimaTransaccion.sinRevision && ultimaTransaccion.checklistRespuestas.length > 0) {
        if (y > 200) { doc.addPage(); y = 15; }
        doc.setFontSize(14);
        doc.setTextColor(34, 49, 63);
        doc.setFont("times", "bold");
        doc.text(tituloChecklist, pageWidth / 2, y, { align: 'center' });
        y += 8;

        const tipoCheck = ultimaTransaccion.tipo === 'salidas' ? 'pre' : 'post';
        const checklistData = obtenerChecklistParaEquipo({ categoria: ultimaTransaccion.categoria }, tipoCheck);
        const tableRows = ultimaTransaccion.checklistRespuestas.map((resp, index) => {
            const pregunta = checklistData[index] || `Item ${index + 1}`;
            if (resp === "✔") return [pregunta, { content: "X", styles: { fillColor: [46, 204, 113], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' } }, "", ""];
            if (resp === "X") return [pregunta, "", { content: "X", styles: { fillColor: [231, 76, 60], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' } }, ""];
            if (resp === "N/A") return [pregunta, "", "", { content: "X", styles: { fillColor: [108, 117, 125], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' } }];
            return [pregunta, "", "", ""];
        });

        let fontSize = 9, cellPadding = 2, rowHeight = 5;
        if (ultimaTransaccion.checklistRespuestas.length > 10) { fontSize = 8; cellPadding = 1.5; rowHeight = 4; }

        const ancho = pageWidth - (2 * margin);
        const col1 = ancho * 0.55;
        const colOther = (ancho - col1) / 3;

        doc.autoTable({
            startY: y,
            head: [["Punto de Verificación", "Cumple", "No Cumple", "N/A"]],
            body: tableRows,
            theme: 'grid',
            tableWidth: ancho,
            margin: { left: margin, right: margin },
            headStyles: { fillColor: [0, 123, 255], textColor: [255, 255, 255], fontStyle: 'bold', fontSize, font: "times", cellPadding, minCellHeight: rowHeight, halign: 'center' },
            styles: { fontSize, cellPadding, textColor: [50, 50, 50], lineColor: [200, 200, 200], lineWidth: 0.1, font: "times", minCellHeight: rowHeight },
            columnStyles: {
                0: { cellWidth: col1, fontStyle: 'bold', halign: 'left' },
                1: { cellWidth: colOther, halign: 'center' },
                2: { cellWidth: colOther, halign: 'center' },
                3: { cellWidth: colOther, halign: 'center' }
            },
            pageBreak: 'auto',
            showHead: 'everyPage'
        });
        y = doc.autoTable.previous.finalY + 10;
    }

    if (ultimaTransaccion.observaciones && ultimaTransaccion.observaciones.trim() !== '') {
        if (y + 30 > pageHeight) { doc.addPage(); y = 15; }
        doc.setFontSize(12);
        doc.setTextColor(34, 49, 63);
        doc.setFont("times", "bold");
        doc.text("Observaciones:", margin, y);
        y += 5;
        doc.setFontSize(10);
        doc.setTextColor(50, 50, 50);
        doc.setFont("times", "normal");
        const obsLines = doc.splitTextToSize(ultimaTransaccion.observaciones, textWidth);
        doc.text(obsLines, margin, y);
        y += (obsLines.length * 4) + 10;
    }

    const fotosAgregadas = ultimaTransaccion.fotosChecklist && Object.keys(ultimaTransaccion.fotosChecklist).some(k => ultimaTransaccion.fotosChecklist[k].length > 0);
    if (fotosAgregadas) y = await addChecklistPhotosToPDF(doc, y);

    const [yStr, mStr, dStr] = ultimaTransaccion.fecha.split('-');
    const tipoNombre = ultimaTransaccion.tipo === 'salidas' ? 'Salida' : 'Entrada';
    const pdfName = `${dStr}-${mStr}-${yStr} - ${tipoNombre} - ${ultimaTransaccion.equipo} - ${ultimaTransaccion.colaborador}.pdf`;

    const pdfBlob = doc.output('blob');
    const pdfBase64 = await blobToBase64(pdfBlob);

    const reporte = {
        id: generarIDUnico(ultimaTransaccion.equipo + '_' + ultimaTransaccion.colaborador),
        tipo: ultimaTransaccion.tipo,
        fecha: ultimaTransaccion.fecha,
        colaborador: ultimaTransaccion.colaborador,
        area: ultimaTransaccion.area,
        equipo: ultimaTransaccion.equipo,
        checklistRespuestas: ultimaTransaccion.checklistRespuestas,
        observaciones: ultimaTransaccion.observaciones,
        noConformidadesActuales: ultimaTransaccion.noConformidadesActuales,
        observacionesActuales: ultimaTransaccion.observacionesActuales,
        esAdmin: !!ultimaTransaccion.esAdmin,
        nombreArchivo: pdfName,
        pdfBase64: pdfBase64.split(',')[1],
        creadoEn: Date.now(),
        syncAttempts: 0
    };

    await guardarReportePendiente(reporte);
}

async function compressImageForPDF(base64String, quality = 0.7) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const cnv = document.createElement('canvas');
            const c = cnv.getContext('2d');
            const maxWidth = 800;
            let width = img.width, height = img.height;
            if (width > maxWidth) { const r = maxWidth / width; width = maxWidth; height *= r; }
            cnv.width = width; cnv.height = height;
            c.drawImage(img, 0, 0, width, height);
            resolve(cnv.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => resolve(null);
        img.src = base64String;
    });
}

async function addChecklistPhotosToPDF(doc, startY) {
    const fotosChecklist = ultimaTransaccion.fotosChecklist || {};
    const respuestas = ultimaTransaccion.checklistRespuestas || [];
    const fotosFiltradas = {};
    for (const idx in fotosChecklist) {
        if (respuestas[parseInt(idx)] !== 'N/A') fotosFiltradas[idx] = fotosChecklist[idx];
    }
    const todasLasFotos = Object.values(fotosFiltradas).flat();
    if (todasLasFotos.length === 0) return startY;

    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const pageWidth = doc.internal.pageSize.getWidth();
    let currentY = startY;
    if (currentY + 20 > pageHeight - margin) { doc.addPage(); currentY = 15; }

    doc.setFontSize(14);
    doc.setFont("times", "bold");
    doc.text("Evidencia Fotográfica", pageWidth / 2, currentY, { align: 'center' });
    currentY += 10;

    const imgW = 60, imgH = 40, spacingX = 65, spacingY = 45;
    let currentX = margin, imagesInRow = 0;

    for (const index in fotosFiltradas) {
        for (const id of (fotosFiltradas[index] || [])) {
            try {
                const base64 = await getImageFromDB(id);
                if (!base64) continue;
                const comp = await compressImageForPDF(base64, 0.7);
                if (!comp) continue;

                if (imagesInRow === 3) { imagesInRow = 0; currentX = margin; currentY += spacingY; }
                if (currentY + imgH > pageHeight - margin) { doc.addPage(); currentY = 15; currentX = margin; imagesInRow = 0; }
                doc.addImage(comp, 'JPEG', currentX, currentY, imgW, imgH);
                currentX += spacingX; imagesInRow++;
            } catch (e) { console.error(e); }
        }
    }
    if (imagesInRow > 0) currentY += spacingY;
    return currentY;
}

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

// =========================================================================
// MODAL SYNC
// =========================================================================

async function abrirModalSync() {
    const pend = await dbGetAllPendientes();
    const $lista = $('#lista-pendientes');
    const $contador = $('#contador-pendientes');
    $('#check-all-pendientes').prop('checked', false);

    $contador.text(`${pend.length} pendiente${pend.length !== 1 ? 's' : ''}`);

    if (pend.length === 0) {
        $lista.html(`
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <h3 style="font-size:1rem;">No hay reportes pendientes</h3>
                <p style="font-size:0.85rem;">Los reportes que generes aparecerán aquí para sincronizar.</p>
            </div>
        `);
        actualizarBotonesSel();
        $('#modal-sync').addClass('active');
        return;
    }

    $lista.empty();
    pend.forEach(req => {
        const fechaStr = new Date(req.creadoEn).toLocaleString();
        const origenTexto = req.tipo === 'salidas' ? 'Salida' : 'Entrada';
        const origenClase = req.tipo === 'salidas' ? 'salida' : 'entrada';
        const $item = $('<div>').addClass('pend-item').attr('data-id', req.id);

        const detalleHtml = `
            <table>
                <tbody>
                    <tr><td><strong>Área:</strong></td><td>${escapeHtml(req.area || '-')}</td></tr>
                    <tr><td><strong>Archivo PDF:</strong></td><td style="word-break:break-all;">${escapeHtml(req.nombreArchivo || '-')}</td></tr>
                    ${req.esAdmin ? '<tr><td><strong>Modo:</strong></td><td>Administrador (sin firma)</td></tr>' : ''}
                    ${req.noConformidadesActuales ? `<tr><td><strong>No Conformidades:</strong></td><td>${escapeHtml(req.noConformidadesActuales.substring(0, 100))}${req.noConformidadesActuales.length > 100 ? '...' : ''}</td></tr>` : ''}
                    ${req.observaciones ? `<tr><td><strong>Observaciones:</strong></td><td>${escapeHtml(req.observaciones.substring(0, 100))}${req.observaciones.length > 100 ? '...' : ''}</td></tr>` : ''}
                </tbody>
            </table>
        `;

        $item.html(`
            <div class="pend-item-header">
                <input type="checkbox" class="check-pend" value="${req.id}" checked>
                <div class="pend-item-info">
                    <div class="titulo">
                        <span class="badge-origen ${origenClase}">${origenTexto}</span>
                        <i class="fas fa-user"></i> ${escapeHtml(req.colaborador)}
                        <span style="background:var(--secondary-color); color:white; padding:2px 8px; border-radius:10px; font-size:0.7rem; font-weight:bold;">${escapeHtml(req.equipo)}</span>
                    </div>
                    <div class="meta">
                        <i class="fas fa-calendar"></i> ${escapeHtml(req.fecha)} &nbsp;·&nbsp;
                        <i class="fas fa-clock"></i> ${fechaStr}
                    </div>
                </div>
                <i class="fas fa-chevron-right pend-expand-icon"></i>
            </div>
            <div class="pend-item-detail">${detalleHtml}</div>
        `);

        $item.find('.pend-item-header').on('click', function(e) {
            if ($(e.target).is('input[type="checkbox"]')) return;
            $item.toggleClass('expanded');
        });
        $item.find('.check-pend').on('change', actualizarBotonesSel);

        $lista.append($item);
    });

    $('#modal-sync').addClass('active');
    actualizarBotonesSel();
}

function cerrarModalSync() {
    if (sincronizando) return;
    $('#modal-sync').removeClass('active');
}

function actualizarBotonesSel() {
    const sel = $('.check-pend:checked').length;
    const total = $('.check-pend').length;
    const $btnSinc = $('#btn-sincronizar-seleccionados');
    $btnSinc.prop('disabled', sel === 0 || sincronizando || !isOnline);
    $btnSinc.attr('title', !isOnline ? 'Sin conexión - No se puede sincronizar' : 'Sincronizar pendientes');

    const $btnDel = $('#btn-delete-sel');
    if (!appConfig.modoAdmin) {
        $btnDel.prop('disabled', true);
        $btnDel.attr('title', 'Solo disponible en Modo Administrador');
    } else {
        $btnDel.prop('disabled', sel === 0 || sincronizando);
        $btnDel.attr('title', 'Eliminar pendientes');
    }

    const $checkAll = $('#check-all-pendientes');
    if (total === 0) $checkAll.prop('checked', false);
    else $checkAll.prop('checked', sel === total);
    $checkAll.prop('disabled', sincronizando);
}

// =========================================================================
// EJECUTAR SYNC (USA EL NUEVO SCRIPT UNIFICADO)
// =========================================================================

async function ejecutarSync(pendientes, opciones) {
    opciones = opciones || {};
    const silencioso = !!opciones.silencioso;
    if (pendientes.length === 0) return { exitos: 0, errores: 0 };

    let exitos = 0, errores = 0;
    const idsOk = [];

    for (const reporte of pendientes) {
        try {
            let retornable = 'Sí';
            const eqData = equipos.find(e => !e.esCategoria && e.nombre === reporte.equipo);
            if (eqData && eqData.devolucion) retornable = eqData.devolucion;

            const params = new URLSearchParams();
            params.append('id', reporte.id);
            params.append('fecha', reporte.fecha);
            params.append('colaborador', reporte.colaborador);
            params.append('area', reporte.area);
            params.append('equipo', reporte.equipo);
            params.append('tipo', reporte.tipo); // 'salidas' o 'entradas'
            params.append('checklist', JSON.stringify(reporte.checklistRespuestas || []));
            params.append('observaciones', reporte.observaciones || "");
            params.append('noConformidades', reporte.noConformidadesActuales || "");
            params.append('observacionesActuales', reporte.observacionesActuales || "");
            params.append('pdfBase64', reporte.pdfBase64 || "");
            if (reporte.tipo === 'salidas') params.append('retornable', retornable);

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 90000);
            const response = await fetch(SCRIPT_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
                body: params.toString(),
                redirect: 'follow',
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error('HTTP ' + response.status + ' ' + response.statusText);
            }

            const textResp = await response.text();
            if (textResp && /^Error:/i.test(textResp.trim())) {
                throw new Error(textResp.trim());
            }

            idsOk.push(reporte.id);
            exitos++;
        } catch (error) {
            console.error("Error subiendo reporte:", error);
            errores++;
            if (!silencioso && errores === 1) {
                const errMsg = error.name === 'AbortError'
                    ? 'La solicitud tardó demasiado (timeout).'
                    : (error.message || 'Error desconocido');
                Swal.fire({
                    title: 'Error al sincronizar',
                    html: `
                        <div class="text-start" style="font-size:0.9em;">
                            <p>${escapeHtml(errMsg)}</p>
                            <p class="small text-muted mt-2">Verifica que el script unificado de Google Apps Script esté desplegado con permisos "Cualquier persona" y que SCRIPT_URL sea correcta.</p>
                        </div>
                    `,
                    icon: 'error',
                    confirmButtonColor: '#e74c3c'
                });
            }
        }
        await new Promise(r => setTimeout(r, 800));
    }

    for (const id of idsOk) await dbDeletePendiente(id);
    await actualizarBadgePendientes();

    if (exitos > 0) {
        if (navigator.onLine) {
            await cargarDatos({ silencioso: true });
        } else {
            mostrarEquiposEnUI();
        }
    }

    return { exitos, errores };
}

async function sincronizarSeleccionados() {
    if (sincronizando) return;
    if (!navigator.onLine) {
        Swal.fire({ title: 'Sin conexión', html: `<p>No hay conexión a internet.</p>`, icon: 'warning', confirmButtonColor: '#f39c12' });
        return;
    }
    const ids = $('.check-pend:checked').map((_, c) => c.value).get();
    if (ids.length === 0) return;

    const todos = await dbGetAllPendientes();
    const aEnviar = todos.filter(r => ids.includes(r.id));

    sincronizando = true;
    const $btn = $('#btn-sincronizar-seleccionados');
    const $btnDel = $('#btn-delete-sel');
    const $close = $('#close-modal-sync');
    const originalHtml = $btn.html();

    $btn.html('<i class="fas fa-spinner fa-spin"></i> Sincronizando...').prop('disabled', true);
    $btnDel.prop('disabled', true);
    $close.prop('disabled', true);
    $('#check-all-pendientes').prop('disabled', true);
    $('.check-pend').prop('disabled', true);

    const result = await ejecutarSync(aEnviar, { silencioso: false });

    sincronizando = false;
    $btn.html(originalHtml).prop('disabled', false);
    $btnDel.prop('disabled', false);
    $close.prop('disabled', false);
    $('#check-all-pendientes').prop('disabled', false);

    if (result.errores === 0) {
        $('#modal-sync').removeClass('active');
        Swal.fire({
            icon: 'success', title: 'Proceso Completado',
            html: `✅ Se enviaron ${result.exitos} reporte(s) correctamente.<br>📄 Los PDFs fueron subidos a Google Drive.`,
            confirmButtonColor: '#28a745'
        });
    } else {
        Swal.fire({
            title: 'Proceso Finalizado',
            html: `✅ Enviados: ${result.exitos}<br>❌ Con errores: ${result.errores}<br><small>Los que fallaron se mantienen pendientes.</small>`,
            icon: 'warning'
        });
    }
}

async function eliminarSeleccionados() {
    if (sincronizando) return;
    if (!appConfig.modoAdmin) {
        Swal.fire('Acceso restringido', 'Solo en Modo Administrador puedes eliminar reportes pendientes. Esto es para garantizar que los movimientos se sincronicen.', 'warning');
        return;
    }
    const ids = $('.check-pend:checked').map((_, c) => c.value).get();
    if (ids.length === 0) return;

    const r = await Swal.fire({
        title: '¿Descartar cambios?',
        text: `Se eliminarán ${ids.length} reporte(s) pendientes sin aplicar.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e74c3c',
        confirmButtonText: 'Sí, descartar',
        cancelButtonText: 'Cancelar'
    });
    if (!r.isConfirmed) return;

    for (const id of ids) await dbDeletePendiente(id);
    await actualizarBadgePendientes();

    if (navigator.onLine) {
        await cargarDatos({ silencioso: true });
    } else {
        mostrarEquiposEnUI();
    }

    abrirModalSync();
}

// =========================================================================
// EVENTOS
// =========================================================================

function configurarEventos() {
    $('#buscador').on('input', filtrarEquipos);

    $("#colaborador, #area").on("change input", function() {
        const estadoActual = getEstadoActual();
        estadoActual.colaborador = $('#colaborador').val();
        estadoActual.area = $('#area').val();
        setEstadoActual(estadoActual);
        verificarFormulario();
        saveSession();
    });

    $("#checklistObservaciones").on("input", () => { guardarEstadoChecklist(); saveSession(); });

    $('#btn-sync').on('click', abrirModalSync);
    $('#check-all-pendientes').on('change', function() {
        $('.check-pend').prop('checked', $(this).is(':checked'));
        actualizarBotonesSel();
    });
    $(document).on('change', '.check-pend', actualizarBotonesSel);

    document.getElementById('capture-btn').addEventListener('click', capturePhoto);
    document.getElementById('btn-aceptar-foto').addEventListener('click', aceptarFotoCapturada);
    document.getElementById('btn-reintentar-foto').addEventListener('click', reintentarFotoCapturada);
    document.getElementById('flash-toggle').addEventListener('click', toggleFlash);
    document.getElementById('zoom-in').addEventListener('click', zoomIn);
    document.getElementById('zoom-out').addEventListener('click', zoomOut);

    document.getElementById('btn-config').addEventListener('click', abrirConfiguracion);
    document.getElementById('toggle-modo-admin').addEventListener('change', function() {
        toggleModoAdmin(this.checked);
    });

    document.getElementById('btn-recargar-datos').addEventListener('click', async function() {
        const modal = bootstrap.Modal.getInstance(document.getElementById('modalConfig'));
        if (modal) modal.hide();
        await new Promise(r => setTimeout(r, 200));
        await cargarDatos({ silencioso: false });
        Swal.fire({
            icon: 'success',
            title: 'Datos recargados',
            text: 'Colaboradores y equipos se actualizaron desde el servidor.',
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2200
        });
    });

    document.getElementById('btn-reiniciar-cache').addEventListener('click', async function() {
        const modal = bootstrap.Modal.getInstance(document.getElementById('modalConfig'));
        if (modal) modal.hide();
        await new Promise(r => setTimeout(r, 250));
        reiniciarCachePagina();
    });

    (function setupLongPressRefresh() {
        const ind = document.getElementById('conexion-indicator');
        if (!ind) return;
        let pressTimer = null;
        const iniciar = () => {
            pressTimer = setTimeout(async () => {
                pressTimer = null;
                if (!navigator.onLine) {
                    Swal.fire({ icon: 'warning', title: 'Sin conexión', text: 'No puedes refrescar datos sin internet.', toast: true, position: 'top-end', showConfirmButton: false, timer: 2200 });
                    return;
                }
                await cargarDatos({ silencioso: false });
                Swal.fire({ icon: 'success', title: 'Datos recargados', toast: true, position: 'top-end', showConfirmButton: false, timer: 1800 });
            }, 800);
        };
        const cancelar = () => {
            if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
        };
        ind.addEventListener('mousedown', iniciar);
        ind.addEventListener('touchstart', iniciar, { passive: true });
        ind.addEventListener('mouseup', cancelar);
        ind.addEventListener('mouseleave', cancelar);
        ind.addEventListener('touchend', cancelar);
        ind.addEventListener('touchcancel', cancelar);
    })();

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            actualizarTiemposTranscurridosUI();
        }
    });
}

// =========================================================================
// INICIALIZACIÓN
// =========================================================================

document.addEventListener('DOMContentLoaded', async function() {
    try {
        if (navigator.onLine) showLoadingOverlay();

        await initDB();

        initializeCanvasFor(firmaResp);
        setupSignatureEventsFor(firmaResp);
        initializeCanvasFor(firmaEval);
        setupSignatureEventsFor(firmaEval);

        setFechaHoy();
        cargarConfiguracion();

        configurarEventos();
        initAutocomplete();
        actualizarEstadoConexion();
        await actualizarBadgePendientes();

        await cargarDatos({ silencioso: false });

        await checkForSavedSession();

        setFechaHoy();
        aplicarEstadoAdminUI();

        iniciarAutoSync();
        iniciarRevalidacionPeriodica();
        iniciarTimerTranscurrido();

    } catch (error) {
        console.error("Error en inicialización:", error);
        hideLoadingOverlay();
        Swal.fire('Error', 'Hubo un error al inicializar la aplicación: ' + error.message, 'error');
    }
});
