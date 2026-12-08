// =========================================================================
// CONFIGURACIÓN
// =========================================================================

const SCRIPT_URL = window.PIBRISA_ENDPOINTS.MAQUINAS_MANTENIMIENTO;
const DB_NAME = "MantenimientoEquiposDB";
const DB_VERSION = 4;
const STORE_PENDING = "pending_changes";
const STORE_INVENTARIO = "inventario_batch";

const MAX_FOTOS_MANT = 5;

const IMAGENES_DEFECTO = [
    "https://lh3.googleusercontent.com/rd-d/ALs6j_FcovGElIUs4i6raudQlkCOCGtGrFSwW4WuMDGt3RswEnGRJUJlfNN5VaTiUnPpIAhIYYMtGhVy2eMaeY11DfDTbL44zItICkIQsiDv9lpXd4FFp892yPjICw8V0w7YVwDWk2TqTIwh7oPYksDaIMivyA24OWgfpbvq65xo81bVn1kYTlZqQWng2LHbhL85TLvFQC7JlTgaoZfjuu3xrq181iLosNsVtWOIFXd8j75a5KtMtvDWu_tTBSjCQzQePtpE1tcxY-HYv0Jqyyg5aTWfUsi1tF6HUoI0WDvY3MTRSG9pqbwdLKYevV4J-4Q07uKEXxRKaUfcqqS45UyQCHqb4rRN6oBFGE_lQ8Lq2xH4f77JCTHfm5QSuMoIhbCsNDg0EFtvr8sWvEoVK1iJoMX-oyYu82GoBWCLTxLyAujE0iN_8nOTokyUroeOW8LNGa2zk23VHY4qsly1F0MnutwipQBy4WPzm6gHFAf5ZcrOseEOwGRZ3C6br2LKpEpjKdtSPesB7_LG0wWfQTOFu4JFkuoA6bNpjpLwdjpxjFPEuxP1hKSX9ueN8HaPvusO8OX3yk4hS8RlBfC__K6a1SQJl6zSmwjj8cQHQ9Ya3D6mTCXyOnJ9V0Cki6FtkuzQlfYoCv0qMzKFBiobq9OR_glkTg7wwK36zTskYERoLtFWXs9epyn8H_6Y_T-oELB2vfPibeMMCLgLIeaCTvmlOI1nNwqqwxl8HcQOeeEqU7qCnMrGbPAzuMmA8azDWwGqnixsGi96u1h-kSIouclfHGZLBYs0aIelhTZ4zgZK1gnYvCM5JSBaEF1xspGjdarERME2lWOSFg5pm3eECfmoQlkIe99zT4P0vTcYAVL8cMtAoHRLQL5YABIku8m0gkuMLE1NO71l3cxSI0CWZGNSKAM46j5u1H-WH6PUYwiFL3rYrjBM49hsMgGm5ZaVzS1ojg8hTBzim1kARu0n4QYSDloXUeZSy_ZFFCCk5bykrHTe5NTgAPaf2hCuBTiAtOL8S9OJ4N4Rho9pBSjQ2e6QY2_JbPKpzkUYjL1U5Yhy2XP4l7AI76X0xQlc-X0fbaoiLa8F2wFzYZTGAyYYymzPIfmgKjks-RQfMr0dZtFOPHOVQWvXJU0vMGEvsBkLKZ6nQuecUB7UoHgE=w1920-h912",
    "https://lh3.googleusercontent.com/rd-d/ALs6j_G9tfD_6YcP8h2KZhKIUsu1f5YKMALHj1LXsPu2jsP4XvUpMfHC4_Jj9AnI_HxMuys0ZCVxuonvsWMJArf3w0Ov2MzeY_Jb21nNGhRYg89gkpYwH6LLicY4rEPQQVj-5AxSZGLXDn9IRuOFVi257Ut9a2GpVAR0aZmQPjQhyIa3DvZtU6ufzxfRBSs6XuSxOiSqhh0Cb1LsUCkmmH9lFO-rSxv6OM0HpCoNuR-am3qglGCBopxap8Qxg4QQFqTzCr_Lr80MwR6fTpQGRdfiQxLWOXKFsEVNLWk0LH46uWDHdUyEXFUrBv9kgPrG2dj1VhZ_74--QSeb7WD87UFvHgfAGXOFh-aYTAs0C0wf1-cPDeGE0IApAp7sfgbp9wMC-H6DTO0iBALPUCh23Cmp6518tgaPWy2fylzbCoYqsAwB517Sr34GYJcFN3epm_hkYlFM2mTFdOE6HdBDguRoerWjyw7jAF_NjsIolQwT5rzPSC8z6O95cgvolEl4Dm-ZSdQKmL_2nvqeDz-sKhBh11ZhbhoSlrldfNu1RCnx3d2JDdT0pj-0i5iEoaABsYWynnd_vkpu-SaMLzHNsxCv3EoXnBkdj90BAZ0DrrNIA9keK6Bt6YCwjO2YQdde6zEJCVKWQgILBRbdV3amzZfWGaZj2w959a92qW8J74zUCgCgbIZI-mnEnVyufNRJeQ8Y2VScpHBKYmZPOJwH-oZstwS1jJ8SQyusCSJhVxgXd_s5jI02L83B47JCz7eSMIQhbP08alQd6ddhclGoyQLMTzm7Yc9yoO7_r_6D5ReN9ZUORpQVOJF9l7maEZ_tEQLCbhbm9kRkOhKyBuw6m3l9wo0O-bn4Y99bGPQPzjdIJZyCPHj9mAO0DOT4-tA8JT0Gwmvq2QYj4AzfESo73Mg5CeODpp0N5WT5ZZYzFaK35DEgggVpPU9fbtExwYWkJ80YyW4qrq05ocP7sbeYj0xKUf73LesU7p8z4KXoRFRfmaRoJY_J13BlUOFb8J3YIP_VHYkkawUV6pR8d8e1tz3EsVkqy3EAUxuwo_bRZAAv92XSZVLR-gldq2Ml4E5jAcwX6qfzl1LhxVAUZu0IaDxxm36RJpIqrNhBXKWhjpmfWqJQE1tTf6IlrDA-1LSCX3D_WOg2GWqz_uR9ww=w1606-h912",
    "https://lh3.googleusercontent.com/rd-d/ALs6j_FZHpWwDxBrj-4vDw_TE0yZ5TH7782rhHTkiBA-cBwH-ztBej45NnCEvpjsTk8f23CY-2ps12G9VbiuP-cuQ-VB539YiuhJDKjkinIylr9T5uPWBdGAimEXFyS7b5f2zGglMQcCYeHTNID5cRueytbB_tuI2iVPdCxfOJLvj4susIMt3CrWYyB8P7UamL2yvIROn2AKLGrQhqiS6mjvyw-UQuK8PlB-wNSXaI0zBoKydz8ZKZyJ7AAgGOGdmJRSQKzn8XzcbS6mMYKU12kKjpwOBrJ4-NAMRnZFPyZMbgg7B1_hR7pkeC6cCfP8hTFq2DKUyiJ8EoI8MvyuBtt6eaJlYz46pVKWWzIdDGbWy6Pidl7wMKzBgcfOXBcjc8P1oeT0E9SEz9nwsq1B0qKfdQ7e2vw5pl4N6slzSBRf3jvPWrSR6hmEolK5w3k2fy13Tr15kf_tXOusNM0O_epDuAVLBab-lRrgikFe-pmeTpaPw9brysIMASzPA5qR_fbf0gg0CfRuInvHzpX2Cy10Py6Y13-90eh4sIj6zAWOL-TRu02sjNki5QsWq2UdAs4stoUj6_azqkrduKj2nsMEENM71hshKqurqD8-LLHt7CnUnsBJYalRnyFWGbTt70lSGPUc7wTKBtpW5zsok2YDVMcVsG6pL2ql1A2f2UYT06ULiYZAlFC_k2z_xYUG2adRoIa8H3APSEavNF6yUxJB7p9umX8dXFQBJNd_Lu7Ge9F3XpGLAXISWW9wMU47Le5vMAYEuqRBwa9tRtYEQCQLyZQ6MOnFJUbN4Q9HIgAlTOq7p4Yue6Cw3dCZjXouPScMmrc0l0myiYo97-TUu4yybcukqjgb490JX7AyCDt24iDFyn0VtqttDHyJ3xioUDa0MGQJ1cIArwb79ub5btvpPWUCXJZU-2hDFM0u4dC8dWSPn8u46CSZQxzp0JarXg0uVCdtQtZrr7QytQdeJVzYX_PrMjgFPV-mrF2TN6pMIo97t7SCgEMdrhHMAu1SYOmK4eflijXI1Rk7RiA6Ev5oZASb11AHfbV093H3xotgN5RpxO1e8DMcVGscKpe-UQ2ow3wMo6HYhZHfpMTvqcBCDrk73s_T7--PAj8D-p8pAGfToT4PYS5oc_ju1T1kdT3soeK5UnXSo14v4g=w1606-h912",
    "https://lh3.googleusercontent.com/rd-d/ALs6j_GrDN91vlU1quBICYCUOvo68Z2zsJPsL3f047vsJoxQVzvM21WLyVOJh2FadOyLXz7lRMyDTv1EpZ-TxOqPqYcEczKUauSAp7tKyfYzRiy1xGby-2ZCYgFTY0rIxKl2vMJNggMdHiGCUoljmGDpFpU3mYBOtmW8B8e10V_ydnWH-O_EP6rc6cN28stzAOS-kFWv3_o4hS25RaCCMxivSORi6vfXvsFwgBL3lXLQ-8wXyBk64bEIkZTFx-UdiwTu2yZhHlmeWKu1LFuusyzoG3u2D1Acys2btGmgayjVS1GGMTW5mC92_RGPxoSIawhs1LUE4Y3Ziu76HBpRx-1byMrRJF46TxUJtVNb0nyKvnJY1F0-_arNNtKbMcBYrTzS4OR2CL0wwFduaIrH5qc6LjKxzlExRzIzzEr448PTM1PB0gxY1yvP-62_UXzyq5EUevs9NPG0XiFe_axy6xQ_u8iYqbXN7KIE_3i3NPVxHVQWDOwCKFH5BC4__y-PueFN0MGzOy70DpjlvR6NEHpceNUuM8amxtf469MoF_WcyCdCTCP_t1Y0WfXR-uILhm3H9zgPj4YQE59urkgBrq92Lh-9lzCwkxZ9O187XwCwwiVM2HbqwD0-WrO20TbO6-VHAFdXgESra4kC3GdKCcQ0mY4UsHb7Lz37sQMlt71TQ2R7oTEDLsZxhr5DygW_9H6UpHzvrZhyfkbR6YsZ-JRm9Vy4ofhXw7lQzHtYCSDbvUltBh1jpRFRwxgMsYlTnJ4_phKDgayX0Wjjpzq8dunUOlLedVY5M5iY3dRYl15qFusyn9hKezZK7a2eQZepAyegij2x6PAaCr6VAg86cGdrxUlqtEselOM6EKgTyyTrk9r9e8y8YlXgoYhCL0F0y4e5ktnN2BD-1jeM97UAlvUTw-f7nr---cbyxyUAYxyv7Be15xp-_llqIz68uBqJWTMArZ75RR1zLr104TnxN4imP_EhCIDQqI1DjpPEUAp-LhfAsYanQySDBfPLAedebjCnuI_4aah5VSOERwWJghfPXQ9I-mZxAhyitMo_XG_G74V0C33UAidbtkgTfP58P1FDr0tgK2jF8bu88NfbV6JMpQt2O581rQsU_wTwdyUtpNY5fxkForJL7A-gXO35TdO4nip0bB-LWOFZ=w1606-h912",
    "https://lh3.googleusercontent.com/rd-d/ALs6j_F4DiW2zeezGqS4C5EWuLu3YdPgx1qdW8yuZmZxAn6LOEy6XVnDBJBSLek1OXL5c28uIkUN50vSqJYLi-5_umwYnEDUdkCjeloHnHF_Uv3rLWT2vY2RBPVga5ZiHI8Wp3GWO7c-rHylddW54vMz0XKKYbrcaQ1se8zLAWLi-Ma4H2EY0OO-QUIEGtO-Ab0bRpZednY-XA7UiupU013dHZ-fPbdrnQObJfb--KxavAbJZ6_YWTRnCBkAxmlng9ACFbSZjK8UZUawoyYN8xLWckj_ci3RqizburaKFOAmvzcgGiArWlO2w0SSH4J-UH9rCjJ92MetznWQ_XsM5v056VjGDBEO8pzyhD2Qeft3wyqfEa2i2XF2hfDSt3n-ihEvBDj3ktKjpzIqtghBLqDYaba-cXI-B17ep4vhxNVsfTT95rhEaUF4x3DBsXZuZ8K9ismwvUkMU7E-eb3vUEXah21_fXzVTnd4Qg1cgBpIfBN0x8QmGTzWW4lmMjuDhkdWi5CEJ58Htx0_A-hnJMygm90p4sywxC8F0f4l2FU2QeoElOQP6awKmYqAuYCWFl9FlkKVtOisXMeL095aPMRJwNUBqeNOql5X9KzEESncFbZN8n5ALxLsWt9Dzvraj9l4U9iafS3jOvs-3WD2yS6M56Yj3msGmYLiDW5FbBPzia4bi_xpqUpA7fLpHw34cuHVj0yqgQyFzd59FAnxRq5gKxIVV4O_W2MZu4EgaYphB4AsLEmgujDwHPKqoBVCrhINK-l2xJDqg6PgJ0HflJis0wISofthHr9TkeZJg6uWYrXzxahXaYB1mJN4EA_lPibZ9oaMKtMdMzeVgTKarPtgyHvQaSXdIru8g1j0KROS5A7q7KUHAIx2l7oeOQURuHXNbjF-pdzUHDqXByYj80D4BYIR4SSRGJGSg-t_6m4eB2_gc7P6Vl1ucl5JAWN8CxuNhwCsoo7b9KfhXPZXpVdFledko6YlkQqGZzsF1DVYeP8yI-1XsTMqJByjt23dw_2zQ30ma1M0ZGOZV_xo61N1XIXRssM2d95BzEhe3uq84Mrp7l4M2b3Bp3_TOuWAErg31jq3RASjQtpoVOpJ5PWOPhZGRgf2pFlM3Sg4Sl8Ylb4eYk652KdfPWfGz9IzxK2xTR1HpocHPl_dlg=w1606-h912"
];

let db = null;
let inventarioBase = [];
let inventarioTrabajo = [];
let pendingMaintenances = [];
let pendingInventarioChanges = [];
let historialActual = [];
let fallasActuales = [];
let imagenLocalPendiente = null;

let fotosMantPendientes = [];

// Estado del formulario de mantenimiento: categoría/equipo seleccionados
let mantCatSeleccionada = null;
let mantEquipoSeleccionado = null;

// Visor de fotos
let visorFotos = { urls: [], index: 0 };

// Estado de la cámara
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
let camaraIniciada = false;

const dragState = {
    active: false,
    maquina: null,
    catOrigen: null,
    indexOriginal: null
};

// =========================================================================
// NORMALIZACIÓN DE URLS DE GOOGLE DRIVE
// =========================================================================

function normalizarUrlImagen(url) {
    if (!url) return '';
    let u = String(url).trim();
    if (u === '') return '';
    if (u === '(local)') return '';

    let m = u.match(/^https?:\/\/drive\.google\.com\/thumbnail\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';

    m = u.match(/^https?:\/\/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';

    m = u.match(/^https?:\/\/drive\.google\.com\/open\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';

    m = u.match(/^https?:\/\/drive\.google\.com\/uc\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';

    return u;
}

function generarIDMantenimiento() {
    const ts = Date.now();
    const r = Math.random().toString(36).substring(2, 8);
    return "MNT-" + ts + "-" + r;
}

// =========================================================================
// INICIALIZACIÓN
// =========================================================================

document.addEventListener('DOMContentLoaded', async () => {
    await initDB();
    await cargarPendientes();
    await cargarInventario();

    const hoy = new Date();
    document.getElementById('mant-fecha').value =
        hoy.getFullYear() + '-' + String(hoy.getMonth()+1).padStart(2,'0') + '-' + String(hoy.getDate()).padStart(2,'0');

    document.getElementById('form-mantenimiento').addEventListener('submit', async (e) => {
        e.preventDefault();
        await guardarMantenimiento();
    });

    document.getElementById('btn-sync').addEventListener('click', () => {
        renderizarModalSync();
        new bootstrap.Modal(document.getElementById('modalSync')).show();
    });

    document.getElementById('buscadorEquipos').addEventListener('input', function() {
        filtrarMaquinas(this.value.toLowerCase().trim());
    });

    document.getElementById('check-all-pendientes').addEventListener('change', function() {
        document.querySelectorAll('.check-pendiente').forEach(c => c.checked = this.checked);
        actualizarBotonesSeleccion();
    });
    document.addEventListener('change', (e) => {
        if (e.target.classList.contains('check-pendiente')) actualizarBotonesSeleccion();
    });

    document.getElementById('btn-sincronizar-seleccionados').addEventListener('click', async () => {
        const ids = Array.from(document.querySelectorAll('.check-pendiente:checked')).map(c => c.value);
        if (ids.length === 0) return;
        await sincronizarCambios(ids);
    });

    document.getElementById('btn-delete-pendientes-sel').addEventListener('click', () => eliminarSeleccionados());

    ['filtroMesHist','filtroAnioHist','filtroTipoHist','filtroTextoHist'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', aplicarFiltrosHistorial);
        if (el) el.addEventListener('change', aplicarFiltrosHistorial);
    });

    const filtroTextoFallas = document.getElementById('filtroTextoFallas');
    if (filtroTextoFallas) filtroTextoFallas.addEventListener('input', aplicarFiltrosFallas);
    const filtroCategoriaFallas = document.getElementById('filtroCategoriaFallas');
    if (filtroCategoriaFallas) filtroCategoriaFallas.addEventListener('change', aplicarFiltrosFallas);

    document.getElementById('photoViewerPrev').addEventListener('click', () => moverVisorFoto(-1));
    document.getElementById('photoViewerNext').addEventListener('click', () => moverVisorFoto(1));
    document.getElementById('photoViewerDownload').addEventListener('click', descargarFotoActual);

    document.addEventListener('keydown', function(e) {
        const modalVisor = document.getElementById('photoViewerModal');
        if (!modalVisor.classList.contains('show')) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); moverVisorFoto(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); moverVisorFoto(1); }
    });

    // Fotos mantenimiento: elegir cámara o galería + drag & drop
    if (window.PibrisaUI && typeof window.PibrisaUI.bindEvidenceDropzone === 'function') {
        window.PibrisaUI.bindEvidenceDropzone(
            'bloque-fotos-mant',
            (files) => cargarFotosDesdeGaleria({ target: { files, value: '' } }),
            elegirOrigenFoto
        );
        window.PibrisaUI.bindEvidenceDropzone(
            'bloque-imagen-maquina',
            (files) => {
                const file = Array.from(files || []).find(f => !f.type || f.type.startsWith('image/'));
                if (file) cargarImagenLocal({ target: { files: [file] } });
            },
            () => document.getElementById('maquina-imagen-input')?.click()
        );
    } else {
        document.getElementById('btn-add-foto-mant').addEventListener('click', elegirOrigenFoto);
    }
    document.getElementById('mant-imagen-input').addEventListener('change', cargarFotosDesdeGaleria);

    // Cámara
    document.getElementById('capture-btn').addEventListener('click', capturePhoto);
    document.getElementById('btn-aceptar-foto').addEventListener('click', aceptarFotoCapturada);
    document.getElementById('btn-reintentar-foto').addEventListener('click', reintentarFotoCapturada);
    document.getElementById('flash-toggle').addEventListener('click', toggleFlash);
    document.getElementById('zoom-in').addEventListener('click', zoomIn);
    document.getElementById('zoom-out').addEventListener('click', zoomOut);

    document.addEventListener('dragend', () => {
        if (dragState.active) limpiarIndicadoresDrag();
    });
});

function cambiarSeccion(sec) {
    document.getElementById('seccion-equipos').style.display = 'none';
    document.getElementById('seccion-mantenimiento').style.display = 'none';
    document.getElementById('seccion-historial').style.display = 'none';
    document.querySelectorAll('.tab-button').forEach(t => t.classList.remove('active'));

    if (sec === 'equipos') {
        document.getElementById('seccion-equipos').style.display = 'block';
        document.getElementById('tab-equipos').classList.add('active');
    } else if (sec === 'mantenimiento') {
        document.getElementById('seccion-mantenimiento').style.display = 'block';
        document.getElementById('tab-mantenimiento').classList.add('active');
        renderCategoriasMant();
    } else if (sec === 'historial') {
        document.getElementById('seccion-historial').style.display = 'block';
        document.getElementById('tab-historial').classList.add('active');
        const subActiva = document.querySelector('.subtab-button.active');
        if (subActiva && subActiva.id === 'subtab-fallas') {
            cambiarSubtab('fallas');
        } else {
            cambiarSubtab('mantenimiento');
        }
    }
}

function cambiarSubtab(sub) {
    const subMant = document.getElementById('subseccion-hist-mant');
    const subFallas = document.getElementById('subseccion-hist-fallas');
    document.querySelectorAll('.subtab-button').forEach(t => t.classList.remove('active'));

    if (sub === 'mantenimiento') {
        subMant.style.display = 'block';
        subFallas.style.display = 'none';
        document.getElementById('subtab-mantenimiento').classList.add('active');
        renderizarHistorial();
    } else if (sub === 'fallas') {
        subMant.style.display = 'none';
        subFallas.style.display = 'block';
        document.getElementById('subtab-fallas').classList.add('active');
        renderizarFallas();
    }
}

// =========================================================================
// INDEXEDDB
// =========================================================================

function initDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const d = e.target.result;
            if (d.objectStoreNames.contains('pending_actions')) d.deleteObjectStore('pending_actions');
            if (d.objectStoreNames.contains('synced_actions')) d.deleteObjectStore('synced_actions');
            if (d.objectStoreNames.contains(STORE_PENDING)) d.deleteObjectStore(STORE_PENDING);
            if (d.objectStoreNames.contains(STORE_INVENTARIO)) d.deleteObjectStore(STORE_INVENTARIO);
            d.createObjectStore(STORE_PENDING, { keyPath: 'id', autoIncrement: true });
            d.createObjectStore(STORE_INVENTARIO, { keyPath: 'id' });
        };
        req.onsuccess = (e) => { db = e.target.result; resolve(); };
        req.onerror = (e) => reject(e.target.error);
    });
}

function addPendingMant(data) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDING], 'readwrite');
        const req = tx.objectStore(STORE_PENDING).add(data);
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
    });
}
function getAllPendingMants() {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDING], 'readonly');
        const req = tx.objectStore(STORE_PENDING).getAll();
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error);
    });
}
function deletePendingMant(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_PENDING], 'readwrite');
        const req = tx.objectStore(STORE_PENDING).delete(id);
        req.onsuccess = () => resolve();
        req.onerror = (e) => reject(e.target.error);
    });
}

function getInventarioBatch() {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_INVENTARIO], 'readonly');
        const req = tx.objectStore(STORE_INVENTARIO).get(1);
        req.onsuccess = (e) => resolve(e.target.result ? e.target.result.actions : []);
        req.onerror = (e) => reject(e.target.error);
    });
}
function saveInventarioBatch(actions) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_INVENTARIO], 'readwrite');
        const store = tx.objectStore(STORE_INVENTARIO);
        if (actions.length === 0) {
            store.delete(1).onsuccess = () => resolve();
        } else {
            store.put({ id: 1, actions: actions }).onsuccess = () => resolve();
        }
        tx.onerror = (e) => reject(e.target.error);
    });
}

// =========================================================================
// CARGA
// =========================================================================

async function cargarInventario() {
    showLoading("Por favor espera un momento...");
    try {
        const res = await fetch(SCRIPT_URL + '?t=' + Date.now());
        const data = await res.json();
        if (!data.success) {
            Swal.fire('Error', 'No se pudo cargar: ' + (data.error || ''), 'error');
            return;
        }
        inventarioBase = data.rows || [];
        historialActual = data.historial || [];
        fallasActuales = data.fallas || [];
        reconstruirInventarioConCambiosLocales();
        llenarFiltroCategoriasFallas();
    } catch (err) {
        console.error(err);
        Swal.fire('Error', 'No se pudo conectar al servidor', 'error');
    } finally {
        hideLoading();
    }
}

function reconstruirInventarioConCambiosLocales() {
    let rows = JSON.parse(JSON.stringify(inventarioBase));
    pendingInventarioChanges.forEach(c => { rows = aplicarCambioLocal(rows, c); });

    inventarioTrabajo = [];
    let currentCat = null;
    rows.forEach(row => {
        const colA = (row.colA || '').trim();
        if (colA.indexOf('-') === 0) {
            currentCat = { nombre: colA.substring(1).trim(), maquinas: [] };
            inventarioTrabajo.push(currentCat);
            return;
        }
        if (currentCat && colA) {
            let estado = 'Sin estado';
            const b = (row.funcional || '').toLowerCase();
            const c = (row.mantenimiento || '').toLowerCase();
            const d = (row.fueraServicio || '').toLowerCase();
            const esX = v => v === 'x' || v === '✗' || v === '✓';
            if (esX(b)) estado = 'Funcional';
            else if (esX(c)) estado = 'Mantenimiento';
            else if (esX(d)) estado = 'Fuera de servicio';

            currentCat.maquinas.push({
                rowNumber: row.rowNumber,
                nombre: colA,
                estado: estado,
                imagen: row.imagen || '',
                _localId: row._localId || null,
                _isNew: row._isNew || false,
                _catActual: currentCat.nombre
            });
        }
    });
    renderizarInventario();
    actualizarBadgePendientes();
}

function aplicarCambioLocal(rows, cambio) {
    const p = cambio.payload;
    switch (cambio.action) {
        case 'addMachine': {
            const newRow = {
                rowNumber: null, _localId: cambio._localId, _isNew: true,
                colA: p.nombre,
                funcional: p.estado === 'Funcional' ? 'X' : '',
                mantenimiento: p.estado === 'Mantenimiento' ? 'X' : '',
                fueraServicio: p.estado === 'Fuera de servicio' ? 'X' : '',
                imagen: p.imagen || (p.imagenLocal ? '(local)' : '')
            };
            let insertIdx = rows.length;
            if (p.categoria) {
                for (let i = 0; i < rows.length; i++) {
                    const colA = (rows[i].colA || '').trim();
                    if (colA.indexOf('-') === 0 && colA.substring(1).trim().toLowerCase() === p.categoria.toLowerCase()) {
                        let nextCat = rows.length;
                        for (let j = i + 1; j < rows.length; j++) {
                            const v = (rows[j].colA || '').trim();
                            if (v.indexOf('-') === 0) { nextCat = j; break; }
                        }
                        insertIdx = nextCat;
                        break;
                    }
                }
            }
            rows.splice(insertIdx, 0, newRow);
            return rows;
        }
        case 'updateMachine': {
            const idx = rows.findIndex(r => r.rowNumber === p.rowNumber || r._localId === p.rowNumber);
            if (idx >= 0) {
                if (p.nombre) rows[idx].colA = p.nombre;
                rows[idx].funcional = p.estado === 'Funcional' ? 'X' : '';
                rows[idx].mantenimiento = p.estado === 'Mantenimiento' ? 'X' : '';
                rows[idx].fueraServicio = p.estado === 'Fuera de servicio' ? 'X' : '';
                if (p.imagen !== undefined && !p.imagenLocal) rows[idx].imagen = p.imagen;
            }
            return rows;
        }
        case 'deleteMachine': {
            const idx = rows.findIndex(r => r.rowNumber === p.rowNumber || r._localId === p.rowNumber);
            if (idx >= 0) rows.splice(idx, 1);
            return rows;
        }
        case 'addCategory': {
            rows.push({
                rowNumber: null, _localId: cambio._localId, _isNew: true,
                colA: '- ' + p.nombre,
                funcional: '', mantenimiento: '', fueraServicio: '', imagen: ''
            });
            return rows;
        }
        case 'deleteCategory': {
            let catIdx = -1;
            for (let i = 0; i < rows.length; i++) {
                const colA = (rows[i].colA || '').trim();
                if (colA.indexOf('-') === 0 && colA.substring(1).trim().toLowerCase() === p.nombre.toLowerCase()) {
                    catIdx = i; break;
                }
            }
            if (catIdx === -1) return rows;
            let nextCatIdx = rows.length;
            for (let j = catIdx + 1; j < rows.length; j++) {
                const v = (rows[j].colA || '').trim();
                if (v.indexOf('-') === 0) { nextCatIdx = j; break; }
            }
            rows.splice(catIdx, nextCatIdx - catIdx);
            return rows;
        }
        case 'moveMachineAt':
        case 'moveMachine': {
            var nombreMaquina = (p.maquina || '').toString().trim();
            if (!nombreMaquina) return rows;

            let machineIdx = -1;
            for (let i = 0; i < rows.length; i++) {
                const v = (rows[i].colA || '').trim();
                if (v && v.indexOf('-') !== 0 && v.toLowerCase() === nombreMaquina.toLowerCase()) {
                    machineIdx = i;
                    break;
                }
            }
            if (machineIdx === -1) return rows;
            const machineData = rows[machineIdx];
            rows.splice(machineIdx, 1);

            var catDestino = (p.categoria === null || p.categoria === undefined) ? '' : p.categoria.toString().trim();
            var posFinal;
            if (p.posicion === null || p.posicion === undefined || p.posicion === '') posFinal = null;
            else { var num = parseInt(p.posicion); posFinal = isNaN(num) ? null : num; }

            let insertIdx = rows.length;

            if (catDestino !== '') {
                for (let i = 0; i < rows.length; i++) {
                    const colA = (rows[i].colA || '').trim();
                    if (colA.indexOf('-') === 0 && colA.substring(1).trim().toLowerCase() === catDestino.toLowerCase()) {
                        let nextCat = rows.length;
                        for (let j = i + 1; j < rows.length; j++) {
                            const v = (rows[j].colA || '').trim();
                            if (v.indexOf('-') === 0) { nextCat = j; break; }
                        }
                        let totalMaquinasCat = 0;
                        for (let k = i + 1; k < nextCat; k++) {
                            const v = (rows[k].colA || '').trim();
                            if (v && v.indexOf('-') !== 0) totalMaquinasCat++;
                        }
                        if (posFinal === null || posFinal > totalMaquinasCat) posFinal = totalMaquinasCat;
                        if (posFinal < 0) posFinal = 0;
                        if (posFinal < totalMaquinasCat) {
                            let seen = 0;
                            insertIdx = nextCat;
                            for (let k = i + 1; k < nextCat; k++) {
                                const v = (rows[k].colA || '').trim();
                                if (v && v.indexOf('-') !== 0) {
                                    if (seen === posFinal) { insertIdx = k; break; }
                                    seen++;
                                }
                            }
                        } else {
                            insertIdx = nextCat;
                        }
                        break;
                    }
                }
            }
            rows.splice(insertIdx, 0, machineData);
            return rows;
        }
        default:
            return rows;
    }
}

// =========================================================================
// RENDER INVENTARIO
// =========================================================================

function renderizarInventario() {
    const cont = document.getElementById('maquinasContainer');
    cont.innerHTML = '';

    if (inventarioTrabajo.length === 0) {
        cont.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-tools"></i>
                <h3>No hay máquinas registradas</h3>
                <p>Usa "Nueva Categoría" y "Nueva Máquina" para empezar</p>
            </div>`;
        return;
    }

    inventarioTrabajo.forEach((cat) => {
        const catDiv = document.createElement('div');
        catDiv.className = 'category-separator';
        catDiv.dataset.cat = cat.nombre;
        catDiv.innerHTML = `
            <div>
                <strong>${escapeHTML(cat.nombre)}</strong>
                <span class="toggle-icon">▼</span>
            </div>
            <button class="btn-cat-delete" onclick="event.stopPropagation(); confirmarEliminarCategoria('${escapeAttr(cat.nombre)}', ${cat.maquinas.length})">
                <i class="fas fa-trash"></i>
            </button>
        `;

        const grid = document.createElement('div');
        grid.className = 'maquinas-grid';
        grid.dataset.cat = cat.nombre;

        cat.maquinas.forEach((m, idx) => {
            const estadoClass = m.estado === 'Funcional' ? 'estado-funcional'
                              : m.estado === 'Mantenimiento' ? 'estado-mantenimiento'
                              : m.estado === 'Fuera de servicio' ? 'estado-fuera'
                              : 'estado-sin';
            const imagenNorm = normalizarUrlImagen(m.imagen);

            const card = document.createElement('div');
            card.className = 'maquina-card';
            card.draggable = true;
            card.dataset.maquina = m.nombre;
            card.dataset.cat = cat.nombre;
            card.dataset.index = idx;
            card.innerHTML = `
                <div class="maquina-card-header">
                    <div class="maquina-imagen">
                        ${imagenNorm ? `<img src="${escapeAttr(imagenNorm)}" onerror="this.style.display='none'" loading="lazy" decoding="async">` : '<i class="fas fa-tools" style="font-size:22px;color:#ccc;"></i>'}
                    </div>
                    <div class="maquina-nombre">
                        ${escapeHTML(m.nombre)}
                        ${m._isNew ? '<span class="badge-local">LOCAL</span>' : ''}
                    </div>
                    <i class="fas fa-grip-vertical drag-handle" title="Arrastra para mover"></i>
                </div>
                <span class="estado-badge ${estadoClass}">${escapeHTML(m.estado)}</span>
                <div class="maquina-acciones">
                    <button class="btn-accion btn-editar" onclick="abrirModalEditarMaquina(${m.rowNumber || 'null'}, '${m._localId || ''}')">
                        <i class="fas fa-edit"></i> Editar
                    </button>
                    <button class="btn-accion btn-mant" onclick="irANuevoMantenimiento('${escapeAttr(m.nombre)}')">
                        <i class="fas fa-wrench"></i> Mant.
                    </button>
                    <button class="btn-accion btn-fallas" onclick="irAFallasDeMaquina('${escapeAttr(m.nombre)}')">
                        <i class="fas fa-exclamation-triangle"></i> Fallas
                    </button>
                    <button class="btn-accion btn-eliminar" onclick="confirmarEliminarMaquina(${m.rowNumber || 'null'}, '${m._localId || ''}', '${escapeAttr(m.nombre)}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            configurarEventosDragCard(card, m, cat.nombre, idx);
            grid.appendChild(card);
        });

        const endDrop = document.createElement('div');
        endDrop.className = 'grid-end-drop';
        grid.appendChild(endDrop);

        grid.addEventListener('dragover', function(e) {
            if (!dragState.active) return;
            if (e.target === grid || e.target === endDrop) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                limpiarIndicadoresVisuales();
                endDrop.classList.add('active');
                grid.classList.add('drop-target');
            }
        });
        grid.addEventListener('dragleave', function(e) {
            if (!grid.contains(e.relatedTarget)) {
                grid.classList.remove('drop-target');
                endDrop.classList.remove('active');
            }
        });
        grid.addEventListener('drop', async function(e) {
            if (e.target !== grid && e.target !== endDrop) return;
            e.preventDefault();
            const catDestino = grid.dataset.cat;
            const posicionDestino = cat.maquinas.length;
            const origen = dragState.catOrigen;
            const idxOrigen = dragState.indexOriginal;
            const maquina = dragState.maquina;
            limpiarIndicadoresDrag();
            if (!maquina) return;
            if (catDestino === origen && idxOrigen === posicionDestino) return;
            let finalIndex = posicionDestino;
            if (catDestino === origen && idxOrigen < posicionDestino) finalIndex = posicionDestino - 1;
            await moverMaquinaA(maquina, catDestino, finalIndex);
        });

        cont.appendChild(catDiv);
        cont.appendChild(grid);

        catDiv.addEventListener('click', function() {
            const g = catDiv.nextElementSibling;
            const icon = catDiv.querySelector('.toggle-icon');
            if (g.style.display === 'none') {
                g.style.display = 'grid';
                icon.innerHTML = '▼';
                catDiv.classList.remove('collapsed');
            } else {
                g.style.display = 'none';
                icon.innerHTML = '▶';
                catDiv.classList.add('collapsed');
            }
        });

        catDiv.addEventListener('dragover', function(e) {
            if (!dragState.active) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            limpiarIndicadoresVisuales();
            catDiv.classList.add('drop-target');
        });
        catDiv.addEventListener('dragleave', function(e) {
            if (!catDiv.contains(e.relatedTarget)) catDiv.classList.remove('drop-target');
        });
        catDiv.addEventListener('drop', async function(e) {
            e.preventDefault();
            const catDestino = catDiv.dataset.cat;
            const posicionDestino = cat.maquinas.length;
            const origen = dragState.catOrigen;
            const idxOrigen = dragState.indexOriginal;
            const maquina = dragState.maquina;
            limpiarIndicadoresDrag();
            if (!maquina) return;
            if (catDestino === origen && idxOrigen === posicionDestino) return;
            let finalIndex = posicionDestino;
            if (catDestino === origen && idxOrigen < posicionDestino) finalIndex = posicionDestino - 1;
            await moverMaquinaA(maquina, catDestino, finalIndex);
        });
    });
}

function configurarEventosDragCard(card, maquina, catNombre, index) {
    card.addEventListener('dragstart', function(e) {
        dragState.active = true;
        dragState.maquina = maquina.nombre;
        dragState.catOrigen = catNombre;
        dragState.indexOriginal = index;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', maquina.nombre);
    });
    card.addEventListener('dragend', function() {
        card.classList.remove('dragging');
        limpiarIndicadoresDrag();
    });
    card.addEventListener('dragover', function(e) {
        if (!dragState.active) return;
        if (dragState.maquina === maquina.nombre && dragState.catOrigen === catNombre && dragState.indexOriginal === index) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'move';
        limpiarIndicadoresVisuales();
        const rect = card.getBoundingClientRect();
        const midpoint = rect.top + rect.height / 2;
        if (e.clientY < midpoint) card.classList.add('insert-before');
        else card.classList.add('insert-after');
    });
    card.addEventListener('dragleave', function(e) {
        if (!card.contains(e.relatedTarget)) card.classList.remove('insert-before', 'insert-after');
    });
    card.addEventListener('drop', async function(e) {
        e.preventDefault();
        e.stopPropagation();
        const insertBefore = card.classList.contains('insert-before');
        const catDestino = catNombre;
        const idxTarjeta = index;
        const posicionDestino = insertBefore ? idxTarjeta : (idxTarjeta + 1);
        const origen = dragState.catOrigen;
        const idxOrigen = dragState.indexOriginal;
        const maquina = dragState.maquina;
        limpiarIndicadoresDrag();
        if (!maquina) return;
        let finalIndex = posicionDestino;
        if (catDestino === origen && idxOrigen < posicionDestino) finalIndex = posicionDestino - 1;
        if (catDestino === origen && finalIndex === idxOrigen) return;
        await moverMaquinaA(maquina, catDestino, finalIndex);
    });
}

function limpiarIndicadoresVisuales() {
    document.querySelectorAll('.maquina-card').forEach(c => c.classList.remove('insert-before', 'insert-after'));
    document.querySelectorAll('.category-separator').forEach(s => s.classList.remove('drop-target'));
    document.querySelectorAll('.maquinas-grid').forEach(g => {
        g.classList.remove('drop-target');
        const endDrop = g.querySelector('.grid-end-drop');
        if (endDrop) endDrop.classList.remove('active');
    });
}

function limpiarIndicadoresDrag() {
    limpiarIndicadoresVisuales();
    document.querySelectorAll('.maquina-card.dragging').forEach(c => c.classList.remove('dragging'));
    dragState.active = false;
    dragState.maquina = null;
    dragState.catOrigen = null;
    dragState.indexOriginal = null;
}

async function moverMaquinaA(nombre, categoriaDestino, posicion) {
    var cat = (categoriaDestino === null || categoriaDestino === undefined) ? '' : categoriaDestino.toString().trim();
    var pos = (posicion === null || posicion === undefined || posicion === '') ? null : parseInt(posicion);
    if (isNaN(pos)) pos = null;
    await registrarCambioInventario('moveMachineAt', { maquina: nombre, categoria: cat, posicion: pos }, `Mover "${nombre}" a ${cat || '(sin categoría)'}`);
    reconstruirInventarioConCambiosLocales();
    Swal.fire({ icon: 'success', title: 'Movido', text: `"${nombre}" → ${cat || '(sin categoría)'}`, toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
}

function filtrarMaquinas(termino) {
    const catDivs = document.querySelectorAll('#maquinasContainer > .category-separator');
    const grids = document.querySelectorAll('#maquinasContainer > .maquinas-grid');
    if (!termino) {
        catDivs.forEach(d => { d.style.display = 'flex'; });
        grids.forEach(g => {
            g.style.display = 'grid';
            g.querySelectorAll('.maquina-card').forEach(c => c.style.display = '');
        });
        return;
    }
    catDivs.forEach((catDiv, i) => {
        const grid = grids[i];
        let coincide = false;
        grid.querySelectorAll('.maquina-card').forEach(c => {
            const nombre = c.querySelector('.maquina-nombre').textContent.toLowerCase();
            if (nombre.includes(termino)) { c.style.display = ''; coincide = true; }
            else c.style.display = 'none';
        });
        if (coincide) { catDiv.style.display = 'flex'; grid.style.display = 'grid'; }
        else { catDiv.style.display = 'none'; grid.style.display = 'none'; }
    });
}

// =========================================================================
// GALERÍA DE IMÁGENES POR DEFECTO
// =========================================================================

function renderizarGaleriaImagenes(imagenActual) {
    const cont = document.getElementById('galeriaImagenes');
    if (!cont) return;
    cont.innerHTML = '';
    const imgActual = (imagenActual || '').trim();
    const imgActualNorm = normalizarUrlImagen(imgActual);
    IMAGENES_DEFECTO.forEach((url, idx) => {
        const item = document.createElement('div');
        item.className = 'galeria-item';
        item.dataset.url = url;
        item.dataset.index = idx;
        const urlNorm = normalizarUrlImagen(url);
        if (url === imgActual || urlNorm === imgActualNorm) item.classList.add('selected');
        item.innerHTML = `<img src="${escapeAttr(urlNorm)}" alt="Imagen ${idx + 1}" loading="lazy">`;
        item.addEventListener('click', () => seleccionarImagenDefecto(url, idx));
        cont.appendChild(item);
    });
}

function seleccionarImagenDefecto(url, idx) {
    document.querySelectorAll('#galeriaImagenes .galeria-item').forEach(g => g.classList.remove('selected'));
    const item = document.querySelector(`#galeriaImagenes .galeria-item[data-index="${idx}"]`);
    if (item) item.classList.add('selected');
    document.getElementById('maquina-imagen').value = url;
    const urlNorm = normalizarUrlImagen(url);
    renderPreviewImagenMaquina(urlNorm);
    imagenLocalPendiente = null;
    Swal.fire({ icon: 'success', title: 'Imagen seleccionada', toast: true, position: 'top-end', showConfirmButton: false, timer: 1200 });
}

function renderPreviewImagenMaquina(src) {
    const cont = document.getElementById('maquina-imagen-preview');
    if (!cont) return;
    cont.innerHTML = '';
    if (src) {
        const thumb = document.createElement('div');
        thumb.className = 'pb-evidencia-thumb';
        const img = document.createElement('img');
        img.src = src;
        img.alt = 'Imagen de la máquina';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('click', () => {
            if (typeof abrirVisorFotos === 'function') abrirVisorFotos([src], 0, 'Imagen de la Máquina');
            else if (window.PibrisaUI) window.PibrisaUI.openPhotoViewer([src], 0, 'Imagen de la Máquina', { icon: 'fas fa-image', useNativeOverlay: true });
        });
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pb-thumb-remove';
        btn.title = 'Quitar imagen';
        btn.innerHTML = '<i class="fas fa-times"></i>';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            limpiarImagenMaquina();
        });
        thumb.appendChild(img);
        thumb.appendChild(btn);
        cont.appendChild(thumb);
    }
    if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
        window.PibrisaUI.syncEvidenceBlock('bloque-imagen-maquina', src ? 1 : 0);
    }
}

function actualizarPreviewUrlMaquina() {
    const val = (document.getElementById('maquina-imagen')?.value || '').trim();
    if (val) {
        imagenLocalPendiente = null;
        renderPreviewImagenMaquina(normalizarUrlImagen(val));
    } else if (!imagenLocalPendiente) {
        renderPreviewImagenMaquina('');
    }
}

function limpiarImagenMaquina() {
    document.getElementById('maquina-imagen').value = '';
    const fileInput = document.getElementById('maquina-imagen-input');
    if (fileInput) fileInput.value = '';
    renderPreviewImagenMaquina('');
    imagenLocalPendiente = null;
    document.querySelectorAll('#galeriaImagenes .galeria-item').forEach(g => g.classList.remove('selected'));
}

// =========================================================================
// MODAL AGREGAR / EDITAR MÁQUINA
// =========================================================================

function abrirModalAgregarMaquina() {
    document.getElementById('modalMaquinaTitulo').textContent = 'Nueva Máquina';
    document.getElementById('maquina-modo').value = 'add';
    document.getElementById('maquina-row-number').value = '';
    document.getElementById('maquina-nombre').value = '';
    document.getElementById('maquina-estado').value = 'Funcional';
    document.getElementById('maquina-categoria-group').style.display = 'block';
    document.getElementById('maquina-imagen').value = '';
    const _mInput = document.getElementById('maquina-imagen-input');
    if (_mInput) _mInput.value = '';
    renderPreviewImagenMaquina('');
    imagenLocalPendiente = null;
    const sel = document.getElementById('maquina-categoria');
    sel.innerHTML = '<option value="">(Sin categoría — al final)</option>';
    inventarioTrabajo.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.nombre;
        opt.textContent = c.nombre;
        sel.appendChild(opt);
    });
    renderizarGaleriaImagenes('');
    new bootstrap.Modal(document.getElementById('modalMaquina')).show();
}

function abrirModalEditarMaquina(rowNumber, localId) {
    let encontrada = null;
    for (const cat of inventarioTrabajo) {
        const m = cat.maquinas.find(x => (rowNumber && x.rowNumber === rowNumber) || (localId && x._localId === parseInt(localId)));
        if (m) { encontrada = m; break; }
    }
    if (!encontrada) return;
    document.getElementById('modalMaquinaTitulo').textContent = 'Editar Máquina';
    document.getElementById('maquina-modo').value = 'edit';
    document.getElementById('maquina-row-number').value = encontrada.rowNumber || '';
    document.getElementById('maquina-row-number').dataset.localId = encontrada._localId || '';
    document.getElementById('maquina-nombre').value = encontrada.nombre;
    document.getElementById('maquina-estado').value = encontrada.estado === 'Sin estado' ? 'Funcional' : encontrada.estado;
    document.getElementById('maquina-categoria-group').style.display = 'none';
    const imgActual = encontrada.imagen === '(local)' ? '' : (encontrada.imagen || '');
    document.getElementById('maquina-imagen').value = imgActual;
    imagenLocalPendiente = null;
    if (encontrada.imagen && encontrada.imagen !== '(local)') {
        renderPreviewImagenMaquina(normalizarUrlImagen(encontrada.imagen));
    } else {
        renderPreviewImagenMaquina('');
    }
    renderizarGaleriaImagenes(imgActual);
    new bootstrap.Modal(document.getElementById('modalMaquina')).show();
}

async function cargarImagenLocal(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
        const base64 = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
        const comprimido = await comprimirImagen(base64, 800, 0.75);
        imagenLocalPendiente = { base64: comprimido, fileName: file.name || ('img_' + Date.now() + '.jpg') };
        renderPreviewImagenMaquina(comprimido);
        document.getElementById('maquina-imagen').value = '';
        document.querySelectorAll('#galeriaImagenes .galeria-item').forEach(g => g.classList.remove('selected'));
        Swal.fire({icon:'info', title:'Imagen cargada', text:'Se subirá a Drive al sincronizar los cambios.', toast:true, position:'top-end', showConfirmButton:false, timer:2000});
    } catch (err) {
        console.error(err);
        Swal.fire('Error', 'No se pudo cargar la imagen', 'error');
    }
}

async function comprimirImagen(base64, maxWidth, quality) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let w = img.width, h = img.height;
            if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth; }
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = base64;
    });
}

async function registrarCambioInventario(action, payload, descripcion) {
    const localId = Date.now() + Math.floor(Math.random() * 1000);
    const cambio = { action, payload, descripcion, _localId: localId, creadoEn: Date.now() };
    if (payload.imagenPendiente) {
        cambio.payload.imagenLocal = payload.imagenPendiente;
        delete cambio.payload.imagenPendiente;
    }
    pendingInventarioChanges.push(cambio);
    await saveInventarioBatch(pendingInventarioChanges);
    actualizarBadgePendientes();
}

async function guardarMaquina() {
    const modo = document.getElementById('maquina-modo').value;
    const nombre = document.getElementById('maquina-nombre').value.trim();
    const estado = document.getElementById('maquina-estado').value;
    const categoria = document.getElementById('maquina-categoria').value.trim();
    let imagen = document.getElementById('maquina-imagen').value.trim();
    if (!nombre) {
        Swal.fire('Falta nombre', 'Ingresa el nombre de la máquina', 'warning');
        return;
    }
    let imagenPendienteData = null;
    if (imagenLocalPendiente) {
        imagenPendienteData = { fileName: imagenLocalPendiente.fileName, base64: imagenLocalPendiente.base64.split(',')[1] };
        imagen = '';
    }
    if (modo === 'add') {
        await registrarCambioInventario('addMachine', { nombre, categoria, estado, imagen, imagenPendiente: imagenPendienteData }, `Agregar máquina: ${nombre}`);
    } else {
        const rowNumber = parseInt(document.getElementById('maquina-row-number').value) || null;
        const localId = parseInt(document.getElementById('maquina-row-number').dataset.localId) || null;
        await registrarCambioInventario('updateMachine', { rowNumber: rowNumber || localId, nombre, estado, imagen, imagenPendiente: imagenPendienteData }, `Editar máquina: ${nombre}`);
    }
    imagenLocalPendiente = null;
    bootstrap.Modal.getInstance(document.getElementById('modalMaquina')).hide();
    reconstruirInventarioConCambiosLocales();
    Swal.fire({icon:'success', title:'Cambio registrado localmente', toast:true, position:'top-end', showConfirmButton:false, timer:1800});
}

function abrirModalAgregarCategoria() {
    document.getElementById('categoria-nombre').value = '';
    new bootstrap.Modal(document.getElementById('modalCategoria')).show();
}

async function guardarCategoria() {
    const nombre = document.getElementById('categoria-nombre').value.trim();
    if (!nombre) {
        Swal.fire('Falta nombre', 'Ingresa el nombre de la categoría', 'warning');
        return;
    }
    await registrarCambioInventario('addCategory', { nombre }, `Agregar categoría: ${nombre}`);
    bootstrap.Modal.getInstance(document.getElementById('modalCategoria')).hide();
    reconstruirInventarioConCambiosLocales();
    Swal.fire({icon:'success', title:'Cambio registrado localmente', toast:true, position:'top-end', showConfirmButton:false, timer:1800});
}

async function confirmarEliminarCategoria(nombre, numMaquinas) {
    const r = await Swal.fire({
        title: '¿Eliminar categoría?',
        html: `Se eliminará <b>${escapeHTML(nombre)}</b> y sus <b>${numMaquinas}</b> máquina(s).<br><small class="text-muted">Se aplicará cuando sincronices.</small>`,
        icon: 'warning', showCancelButton: true, confirmButtonColor: '#e74c3c', confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar'
    });
    if (!r.isConfirmed) return;
    await registrarCambioInventario('deleteCategory', { nombre }, `Eliminar categoría: ${nombre}`);
    reconstruirInventarioConCambiosLocales();
    Swal.fire({icon:'success', title:'Cambio registrado localmente', toast:true, position:'top-end', showConfirmButton:false, timer:1800});
}

async function confirmarEliminarMaquina(rowNumber, localId, nombre) {
    const r = await Swal.fire({
        title: '¿Eliminar máquina?',
        html: `Se eliminará <b>${escapeHTML(nombre)}</b>.<br><small class="text-muted">Se aplicará cuando sincronices.</small>`,
        icon: 'warning', showCancelButton: true, confirmButtonColor: '#e74c3c', confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar'
    });
    if (!r.isConfirmed) return;
    const id = rowNumber || parseInt(localId);
    await registrarCambioInventario('deleteMachine', { rowNumber: id }, `Eliminar máquina: ${nombre}`);
    reconstruirInventarioConCambiosLocales();
    Swal.fire({icon:'success', title:'Cambio registrado localmente', toast:true, position:'top-end', showConfirmButton:false, timer:1800});
}

// =========================================================================
// MANTENIMIENTO - Selector Categoría + Equipo (estilo Fallas)
// =========================================================================

function seleccionarTipoMant(tipo) {
    document.getElementById('mant-tipo').value = tipo;
    document.querySelectorAll('.tipo-mant-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.tipo === tipo);
    });
}

function renderCategoriasMant() {
    const grid = document.getElementById('mant-cats-grid');
    if (!grid) return;

    if (inventarioTrabajo.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:20px; color:#7f8c8d;"><i class="fas fa-inbox" style="font-size:2rem;display:block;margin-bottom:8px;color:#ccc;"></i>No hay categorías disponibles.</div>';
        document.getElementById('mant-eq-panel').classList.remove('active');
        return;
    }

    // Imagen de la categoría: usar la primera máquina con imagen
    grid.innerHTML = inventarioTrabajo.map((cat, idx) => {
        let imgCat = '';
        for (const m of cat.maquinas) {
            if (m.imagen && m.imagen !== '(local)') { imgCat = m.imagen; break; }
        }
        const imgHtml = imgCat
            ? `<img loading="lazy" decoding="async" src="${escapeAttr(normalizarUrlImagen(imgCat))}" onerror="this.style.display='none';this.parentNode.innerHTML='<i class=\\'fas fa-tools\\'></i>';" alt="">`
            : '<i class="fas fa-tools"></i>';
        return `
            <div class="cat-card ${mantCatSeleccionada && mantCatSeleccionada.nombre === cat.nombre ? 'selected' : ''}" data-cat-idx="${idx}">
                <div class="cat-img">${imgHtml}</div>
                <div class="cat-name">${escapeHTML(cat.nombre)}</div>
                <div class="cat-count">${cat.maquinas.length} equipo${cat.maquinas.length !== 1 ? 's' : ''}</div>
            </div>
        `;
    }).join('');

    grid.querySelectorAll('.cat-card').forEach(card => {
        card.addEventListener('click', function() {
            const i = parseInt(this.getAttribute('data-cat-idx'), 10);
            seleccionarCategoriaMant(i);
        });
    });

    // Re-render panel si hay categoría seleccionada
    if (mantCatSeleccionada) {
        const idx = inventarioTrabajo.findIndex(c => c.nombre === mantCatSeleccionada.nombre);
        if (idx !== -1) {
            // mantener selección actual
            renderEquiposMant(idx);
        } else {
            mantCatSeleccionada = null;
            mantEquipoSeleccionado = null;
            document.getElementById('mant-eq-panel').classList.remove('active');
        }
    }
}

function seleccionarCategoriaMant(idx) {
    const cat = inventarioTrabajo[idx];
    if (!cat) return;
    mantCatSeleccionada = cat;
    mantEquipoSeleccionado = null;

    document.querySelectorAll('#mant-cats-grid .cat-card').forEach(c => c.classList.remove('selected'));
    const card = document.querySelector(`#mant-cats-grid .cat-card[data-cat-idx="${idx}"]`);
    if (card) card.classList.add('selected');

    document.getElementById('mant-eq-panel').classList.add('active');
    document.getElementById('mant-eq-panel-title').textContent = cat.nombre + ' — Selecciona la máquina';
    renderEquiposMant(idx);

    document.getElementById('mant-eq-resumen').classList.remove('active');
    document.getElementById('mant-eq-resumen').textContent = '';
}

function renderEquiposMant(idx) {
    const cat = inventarioTrabajo[idx];
    if (!cat) return;
    const list = document.getElementById('mant-eq-list');
    if (cat.maquinas.length === 0) {
        list.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:20px; color:#7f8c8d;"><i class="fas fa-inbox"></i> Esta categoría no tiene equipos.</div>';
        return;
    }
    list.innerHTML = cat.maquinas.map((eq, i) => {
        const dotClass = eq.estado === 'Funcional' ? 'funcional'
                       : eq.estado === 'Mantenimiento' ? 'mantenimiento'
                       : eq.estado === 'Fuera de servicio' ? 'fuera'
                       : 'sin';
        return `
            <div class="eq-list-item" data-eq-idx="${i}">
                <span class="eq-estado-dot ${dotClass}" title="${escapeAttr(eq.estado)}"></span>
                <span>${escapeHTML(eq.nombre)}</span>
            </div>
        `;
    }).join('');

    list.querySelectorAll('.eq-list-item').forEach(el => {
        el.addEventListener('click', function() {
            const eqIdx = parseInt(this.getAttribute('data-eq-idx'), 10);
            seleccionarEquipoMant(eqIdx);
        });
    });

    // Si hay un equipo previamente seleccionado en esta misma categoría, marcarlo
    if (mantEquipoSeleccionado && mantEquipoSeleccionado.categoria === cat.nombre) {
        const idxEq = cat.maquinas.findIndex(e => e.nombre === mantEquipoSeleccionado.nombre);
        if (idxEq !== -1) {
            const item = document.querySelector(`#mant-eq-list .eq-list-item[data-eq-idx="${idxEq}"]`);
            if (item) item.classList.add('selected');
            const res = document.getElementById('mant-eq-resumen');
            res.innerHTML = `<i class="fas fa-check-circle"></i> Equipo seleccionado: <b>${escapeHTML(mantEquipoSeleccionado.nombre)}</b> (${escapeHTML(cat.nombre)})`;
            res.classList.add('active');
        }
    }
}

function seleccionarEquipoMant(eqIdx) {
    if (!mantCatSeleccionada) return;
    const eq = mantCatSeleccionada.maquinas[eqIdx];
    if (!eq) return;
    mantEquipoSeleccionado = {
        nombre: eq.nombre,
        estado: eq.estado,
        imagen: eq.imagen,
        categoria: mantCatSeleccionada.nombre
    };
    document.querySelectorAll('#mant-eq-list .eq-list-item').forEach(el => el.classList.remove('selected'));
    const item = document.querySelector(`#mant-eq-list .eq-list-item[data-eq-idx="${eqIdx}"]`);
    if (item) {
        item.classList.add('selected');
        item.scrollIntoView({ block: 'nearest' });
    }
    const res = document.getElementById('mant-eq-resumen');
    res.innerHTML = `<i class="fas fa-check-circle"></i> Equipo seleccionado: <b>${escapeHTML(eq.nombre)}</b> (${escapeHTML(mantCatSeleccionada.nombre)})`;
    res.classList.add('active');
}

function irANuevoMantenimiento(nombreMaquina) {
    // Buscar la categoría que contiene esa máquina
    let cat = null;
    for (const c of inventarioTrabajo) {
        if (c.maquinas.some(m => m.nombre === nombreMaquina)) { cat = c; break; }
    }
    if (!cat) { cambiarSeccion('mantenimiento'); return; }

    mantCatSeleccionada = cat;
    const idxEq = cat.maquinas.findIndex(m => m.nombre === nombreMaquina);
    mantEquipoSeleccionado = idxEq !== -1 ? {
        nombre: cat.maquinas[idxEq].nombre,
        estado: cat.maquinas[idxEq].estado,
        imagen: cat.maquinas[idxEq].imagen,
        categoria: cat.nombre
    } : null;

    cambiarSeccion('mantenimiento');
    setTimeout(() => {
        // Re-render y marcar
        renderCategoriasMant();
        const idxCat = inventarioTrabajo.findIndex(c => c.nombre === cat.nombre);
        if (idxCat !== -1) {
            const card = document.querySelector(`#mant-cats-grid .cat-card[data-cat-idx="${idxCat}"]`);
            if (card) card.classList.add('selected');
            document.getElementById('mant-eq-panel').classList.add('active');
            document.getElementById('mant-eq-panel-title').textContent = cat.nombre + ' — Selecciona la máquina';
            renderEquiposMant(idxCat);
        }
    }, 100);
}

// =========================================================================
// FOTOS MANTENIMIENTO (origen: cámara o galería)
// =========================================================================

function elegirOrigenFoto() {
    if (fotosMantPendientes.length >= MAX_FOTOS_MANT) {
        Swal.fire('Límite alcanzado', `Máximo ${MAX_FOTOS_MANT} fotos por mantenimiento.`, 'info');
        return;
    }
    Swal.fire({
        title: 'Añadir foto',
        text: '¿Cómo quieres obtener la imagen?',
        icon: 'question',
        showDenyButton: true,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-camera"></i> Tomar foto',
        denyButtonText: '<i class="fas fa-images"></i> Desde galería',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#3498db',
        denyButtonColor: '#2c3e50',
        reverseButtons: true
    }).then((result) => {
        if (result.isConfirmed) {
            abrirCamara();
        } else if (result.isDenied) {
            document.getElementById('mant-imagen-input').click();
        }
    });
}

async function cargarFotosDesdeGaleria(event) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    const espacio = MAX_FOTOS_MANT - fotosMantPendientes.length;
    if (espacio <= 0) {
        Swal.fire('Límite alcanzado', `Máximo ${MAX_FOTOS_MANT} fotos por mantenimiento.`, 'info');
        event.target.value = '';
        return;
    }
    const aCargar = files.slice(0, espacio);
    if (files.length > espacio) {
        Swal.fire('Aviso', `Solo se agregarán ${espacio} foto(s) (límite ${MAX_FOTOS_MANT}).`, 'info');
    }
    for (const file of aCargar) {
        try {
            const base64 = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            const comprimido = await comprimirImagen(base64, 1280, 0.6);
            fotosMantPendientes.push({ dataUrl: comprimido });
        } catch (e) {
            console.error('Error procesando foto:', e);
        }
    }
    event.target.value = '';
    renderImgsPreviewMant();
}

function renderImgsPreviewMant() {
    const cont = document.getElementById('mant-imgs-preview');
    cont.innerHTML = fotosMantPendientes.map((img, i) =>
        `<div class="img-preview-item">
            <img src="${img.dataUrl}" alt="Foto de mantenimiento ${i + 1}" data-idx="${i}" style="cursor: zoom-in;" loading="lazy" decoding="async">
            <button type="button" class="remove-img" onclick="eliminarFotoMant(${i})"><i class="fas fa-times"></i></button>
        </div>`
    ).join('');
    cont.querySelectorAll('img[data-idx]').forEach(el => {
        el.addEventListener('click', function() {
            const idx = parseInt(this.getAttribute('data-idx'), 10) || 0;
            abrirVisorFotos(fotosMantPendientes.map(x => x.dataUrl), idx, 'Foto de Mantenimiento');
        });
    });
    if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
        window.PibrisaUI.syncEvidenceBlock('bloque-fotos-mant', fotosMantPendientes.length, MAX_FOTOS_MANT);
    }
}

function eliminarFotoMant(idx) {
    fotosMantPendientes.splice(idx, 1);
    renderImgsPreviewMant();
}

async function guardarMantenimiento() {
    const fecha = document.getElementById('mant-fecha').value;
    const responsable = document.getElementById('mant-responsable').value.trim();
    const tipo = document.getElementById('mant-tipo').value;
    const observaciones = document.getElementById('mant-observaciones').value.trim();

    if (!fecha || !responsable) {
        Swal.fire('Campos incompletos', 'Fecha y Responsable son obligatorios', 'warning');
        return;
    }
    if (!mantCatSeleccionada) {
        Swal.fire('Falta categoría', 'Selecciona la categoría del equipo.', 'warning');
        return;
    }
    if (!mantEquipoSeleccionado) {
        Swal.fire('Falta equipo', 'Selecciona la máquina de la lista.', 'warning');
        return;
    }
    if (!tipo) {
        Swal.fire('Falta tipo', 'Selecciona Preventivo o Correctivo', 'warning');
        return;
    }

    const now = new Date();
    const hora = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
    const preventivo = tipo === 'preventivo' ? 'X' : '';
    const correctivo = tipo === 'correctivo' ? 'X' : '';
    const maquina = mantEquipoSeleccionado.nombre;
    const fotosBase64 = fotosMantPendientes.map(f => f.dataUrl);
    const idMant = generarIDMantenimiento();

    const cambio = {
        action: 'addMaintenance',
        payload: {
            id: idMant,
            fecha, hora, responsable, maquina,
            preventivo, correctivo, observaciones,
            imagenesBase64: fotosBase64
        },
        descripcion: `Mantenimiento: ${maquina} (${fecha})`,
        creadoEn: Date.now()
    };
    const id = await addPendingMant(cambio);
    pendingMaintenances.push({ id, ...cambio });
    actualizarBadgePendientes();

    fotosMantPendientes = [];
    limpiarFormMantenimiento();
    Swal.fire({icon:'success', title:'Cambio registrado localmente', toast:true, position:'top-end', showConfirmButton:false, timer:1800});
}

function limpiarFormMantenimiento() {
    document.getElementById('mant-responsable').value = '';
    document.getElementById('mant-observaciones').value = '';
    document.getElementById('mant-tipo').value = '';
    document.querySelectorAll('.tipo-mant-btn').forEach(b => b.classList.remove('active'));
    const hoy = new Date();
    document.getElementById('mant-fecha').value =
        hoy.getFullYear() + '-' + String(hoy.getMonth()+1).padStart(2,'0') + '-' + String(hoy.getDate()).padStart(2,'0');
    fotosMantPendientes = [];
    renderImgsPreviewMant();

    mantCatSeleccionada = null;
    mantEquipoSeleccionado = null;
    document.getElementById('mant-eq-panel').classList.remove('active');
    document.getElementById('mant-eq-list').innerHTML = '';
    document.getElementById('mant-eq-resumen').classList.remove('active');
    document.getElementById('mant-eq-resumen').textContent = '';
    renderCategoriasMant();
}

// =========================================================================
// HISTORIAL MANTENIMIENTO
// =========================================================================

function renderizarHistorial() {
    const selAnio = document.getElementById('filtroAnioHist');
    const selMes = document.getElementById('filtroMesHist');

    const añosSet = new Set();
    historialActual.forEach(h => {
        const f = parseFechaHist(h.fecha);
        if (f) añosSet.add(f.getFullYear());
    });
    const años = Array.from(añosSet).sort((a,b) => b - a);
    const currentAnio = selAnio.value;
    selAnio.innerHTML = '<option value="todos">Año</option>';
    años.forEach(a => {
        const o = document.createElement('option');
        o.value = a; o.textContent = a;
        selAnio.appendChild(o);
    });
    if (currentAnio && años.includes(parseInt(currentAnio))) selAnio.value = currentAnio;

    const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const currentMes = selMes.value;
    selMes.innerHTML = '<option value="todos">Mes</option>';
    meses.forEach((m, i) => {
        const o = document.createElement('option');
        o.value = String(i+1).padStart(2,'0');
        o.textContent = m;
        selMes.appendChild(o);
    });
    selMes.value = currentMes || 'todos';

    aplicarFiltrosHistorial();
}

function parseFechaHist(fechaStr) {
    if (!fechaStr) return null;
    let m = fechaStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return new Date(parseInt(m[3]), parseInt(m[2]) - 1, parseInt(m[1]));
    m = fechaStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
    const d = new Date(fechaStr);
    if (!isNaN(d.getTime())) return d;
    return null;
}

function aplicarFiltrosHistorial() {
    const mes = document.getElementById('filtroMesHist').value;
    const anio = document.getElementById('filtroAnioHist').value;
    const tipo = document.getElementById('filtroTipoHist').value;
    const texto = document.getElementById('filtroTextoHist').value.toLowerCase().trim();

    let filtrados = historialActual.filter(h => {
        const f = parseFechaHist(h.fecha);
        const hMes = f ? String(f.getMonth() + 1).padStart(2,'0') : '';
        const hAnio = f ? String(f.getFullYear()) : '';
        if (mes !== 'todos' && hMes !== mes) return false;
        if (anio !== 'todos' && hAnio !== anio) return false;
        if (tipo === 'preventivo' && !h.preventivo) return false;
        if (tipo === 'correctivo' && !h.correctivo) return false;
        if (texto) {
            const blob = ((h.maquina||'') + ' ' + (h.responsable||'') + ' ' + (h.observaciones||'')).toLowerCase();
            if (!blob.includes(texto)) return false;
        }
        return true;
    });

    filtrados.sort((a,b) => {
        const fa = parseFechaHist(a.fecha);
        const fb = parseFechaHist(b.fecha);
        if (!fa) return 1;
        if (!fb) return -1;
        return fb - fa;
    });

    const tbody = document.getElementById('histTbody');
    tbody.innerHTML = '';

    if (filtrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="padding:30px;color:#999;"><i class="fas fa-inbox" style="font-size:2rem;display:block;margin-bottom:10px;color:#ccc;"></i>No hay registros con los filtros seleccionados</td></tr>`;
        document.getElementById('totalRegistrosHist').textContent = '0';
        return;
    }

    window._historialFiltrado = filtrados;

    filtrados.forEach((h, idxFila) => {
        const prev = h.preventivo ? '<span class="badge-prev">SÍ</span>' : '<span class="badge-na">—</span>';
        const corr = h.correctivo ? '<span class="badge-corr">SÍ</span>' : '<span class="badge-na">—</span>';
        const tieneFotos = h.imagenesUrls && h.imagenesUrls.length > 0;
        const badgeFotos = tieneFotos
            ? `<span class="badge-fotos-count"><i class="fas fa-camera"></i> ${h.imagenesUrls.length}</span>`
            : '';
        const dataIndexAttr = tieneFotos ? `data-hist-index="${idxFila}"` : '';

        tbody.innerHTML += `
            <tr ${dataIndexAttr} class="${tieneFotos ? 'falla-fila-clickeable' : ''}">
                <td>${escapeHTML(h.fecha || '-')}</td>
                <td>${escapeHTML(h.responsable || '-')}</td>
                <td style="font-weight:bold;">${escapeHTML(h.maquina || '-')}${badgeFotos}</td>
                <td>${prev}</td>
                <td>${corr}</td>
                <td style="text-align:left;font-size:0.8rem;">${escapeHTML(h.observaciones || '-')}</td>
            </tr>`;
    });

    tbody.querySelectorAll('tr.falla-fila-clickeable').forEach(tr => {
        tr.addEventListener('click', function() {
            const idx = parseInt(this.getAttribute('data-hist-index'), 10);
            const h = window._historialFiltrado[idx];
            if (h && h.imagenesUrls && h.imagenesUrls.length > 0) {
                abrirVisorFotos(h.imagenesUrls, 0, h.maquina ? `Mantenimiento — ${h.maquina}` : 'Fotos de Mantenimiento');
            }
        });
    });

    document.getElementById('totalRegistrosHist').textContent = filtrados.length;
}

// =========================================================================
// HISTORIAL FALLAS
// =========================================================================

function llenarFiltroCategoriasFallas() {
    const sel = document.getElementById('filtroCategoriaFallas');
    if (!sel) return;
    const catsSet = new Set();
    fallasActuales.forEach(f => { if (f.categoria) catsSet.add(f.categoria); });
    const cats = Array.from(catsSet).sort();
    const current = sel.value;
    sel.innerHTML = '<option value="todos">Toda categoría</option>';
    cats.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        sel.appendChild(opt);
    });
    if (current && cats.includes(current)) sel.value = current;
}

function renderizarFallas() {
    aplicarFiltrosFallas();
}

function normalizarFechaFalla(f) {
    if (!f) return { fecha: '', hora: '' };
    if (f instanceof Date) {
        const y = f.getFullYear();
        const m = String(f.getMonth() + 1).padStart(2, '0');
        const d = String(f.getDate()).padStart(2, '0');
        const hh = String(f.getHours()).padStart(2, '0');
        const mm = String(f.getMinutes()).padStart(2, '0');
        return { fecha: `${y}-${m}-${d}`, hora: `${hh}:${mm}` };
    }
    const s = String(f).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return { fecha: `${m[1]}-${m[2]}-${m[3]}`, hora: '' };
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) {
        const dd = String(m[1]).padStart(2, '0');
        const mo = String(m[2]).padStart(2, '0');
        return { fecha: `${m[3]}-${mo}-${dd}`, hora: '' };
    }
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
        const y = d.getFullYear();
        const mo = String(d.getMonth() + 1).padStart(2, '0');
        const da = String(d.getDate()).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        return { fecha: `${y}-${mo}-${da}`, hora: `${hh}:${mi}` };
    }
    return { fecha: s, hora: '' };
}

function aplicarFiltrosFallas() {
    const texto = (document.getElementById('filtroTextoFallas').value || '').toLowerCase().trim();
    const categoria = document.getElementById('filtroCategoriaFallas').value;

    let filtradas = fallasActuales.filter(f => {
        if (categoria && categoria !== 'todos' && f.categoria !== categoria) return false;
        if (texto) {
            const blob = ((f.equipo||'') + ' ' + (f.falla||'') + ' ' + (f.descripcion||'') + ' ' + (f.reportadoPor||'') + ' ' + (f.area||'')).toLowerCase();
            if (!blob.includes(texto)) return false;
        }
        return true;
    });

    filtradas.sort((a, b) => {
        const fa = parseFechaHist(a.fecha);
        const fb = parseFechaHist(b.fecha);
        if (!fa) return 1;
        if (!fb) return -1;
        return fb - fa;
    });

    const tbody = document.getElementById('fallasTbody');
    tbody.innerHTML = '';

    if (filtradas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="padding:30px;color:#999;"><i class="fas fa-inbox" style="font-size:2rem;display:block;margin-bottom:10px;color:#ccc;"></i>No hay fallas con los filtros seleccionados</td></tr>`;
        document.getElementById('totalFallasMostradas').textContent = '0';
        return;
    }

    filtradas.forEach((f, idxFila) => {
        const infoFecha = normalizarFechaFalla(f.fecha);
        const horaMostrar = f.hora || infoFecha.hora || '';
        const tieneFotos = f.imagenesUrls && f.imagenesUrls.length > 0;
        const badgeFotos = tieneFotos
            ? `<span class="badge-fotos-count"><i class="fas fa-camera"></i> ${f.imagenesUrls.length}</span>`
            : '';
        const dataIndexAttr = tieneFotos ? `data-falla-index="${idxFila}"` : '';
        tbody.innerHTML += `
            <tr ${dataIndexAttr} class="${tieneFotos ? 'falla-fila-clickeable' : ''}">
                <td style="white-space:nowrap;">${escapeHTML(infoFecha.fecha || '-')}<br><small style="color:#7f8c8d;">${escapeHTML(horaMostrar)}</small></td>
                <td style="font-weight:bold;">${escapeHTML(f.equipo || '-')}</td>
                <td class="fallas-falla-titulo">${escapeHTML(f.falla || '-')}${badgeFotos}</td>
                <td class="fallas-descripcion">${escapeHTML(f.descripcion || '-')}</td>
                <td>${escapeHTML(f.reportadoPor || '-')}</td>
                <td>${escapeHTML(f.area || '-')}</td>
            </tr>`;
    });

    window._fallasFiltradas = filtradas;

    document.querySelectorAll('#fallasTbody tr.falla-fila-clickeable').forEach(tr => {
        tr.addEventListener('click', function() {
            const idxFalla = parseInt(this.getAttribute('data-falla-index'), 10);
            const falla = window._fallasFiltradas[idxFalla];
            if (falla && falla.imagenesUrls && falla.imagenesUrls.length > 0) {
                abrirVisorFotos(falla.imagenesUrls, 0, falla.equipo ? `Falla — ${falla.equipo}` : 'Fotos de Falla');
            }
        });
    });

    document.getElementById('totalFallasMostradas').textContent = filtradas.length;
}

function irAFallasDeMaquina(nombre) {
    cambiarSeccion('historial');
    setTimeout(() => {
        cambiarSubtab('fallas');
        const filtro = document.getElementById('filtroTextoFallas');
        const filtroCat = document.getElementById('filtroCategoriaFallas');
        if (filtro) filtro.value = nombre;
        if (filtroCat) filtroCat.value = 'todos';
        aplicarFiltrosFallas();
    }, 150);
}

// =========================================================================
// VISOR DE FOTOS
// =========================================================================

function abrirVisorFotos(urls, startIndex, titulo) {
    if (!Array.isArray(urls) || urls.length === 0) return;
    if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
        window.PibrisaUI.openPhotoViewer(urls, startIndex || 0, titulo || 'Evidencia Fotográfica', {
            icon: 'fas fa-images',
            useNativeOverlay: true
        });
    }
}

function moverVisorFoto(delta) {
    const total = visorFotos.urls.length;
    if (total === 0) return;
    let nuevo = visorFotos.index + delta;
    if (nuevo < 0) nuevo = 0;
    if (nuevo >= total) nuevo = total - 1;
    if (nuevo === visorFotos.index) return;
    visorFotos.index = nuevo;
    document.getElementById('photoViewerLoading').style.display = 'flex';
    const img = document.getElementById('photoViewerImg');
    img.style.display = 'none';
    img.onload = function() {
        document.getElementById('photoViewerLoading').style.display = 'none';
        img.style.display = 'block';
    };
    img.onerror = function() {
        document.getElementById('photoViewerLoading').style.display = 'none';
        img.style.display = 'block';
    };
    img.src = visorFotos.urls[visorFotos.index];
    actualizarContadorVisor();
    actualizarThumbsActivo();
}

function actualizarContadorVisor() {
    document.getElementById('photoViewerCounter').textContent = (visorFotos.index + 1) + ' de ' + visorFotos.urls.length;
    document.getElementById('photoViewerPrev').classList.toggle('disabled', visorFotos.index === 0);
    document.getElementById('photoViewerNext').classList.toggle('disabled', visorFotos.index === visorFotos.urls.length - 1);
}

function renderThumbsVisor() {
    const cont = document.getElementById('photoViewerThumbs');
    cont.innerHTML = '';
    visorFotos.urls.forEach((url, idx) => {
        const t = document.createElement('div');
        t.className = 'photo-thumbnail' + (idx === visorFotos.index ? ' active' : '');
        t.dataset.index = idx;
        t.innerHTML = `<img src="${escapeAttr(url)}" alt="Miniatura ${idx + 1}" loading="lazy" decoding="async"><div class="photo-thumbnail-index">${idx + 1}</div>`;
        t.addEventListener('click', () => {
            if (idx === visorFotos.index) return;
            visorFotos.index = idx;
            document.getElementById('photoViewerLoading').style.display = 'flex';
            const img = document.getElementById('photoViewerImg');
            img.style.display = 'none';
            img.onload = function() {
                document.getElementById('photoViewerLoading').style.display = 'none';
                img.style.display = 'block';
            };
            img.onerror = function() {
                document.getElementById('photoViewerLoading').style.display = 'none';
                img.style.display = 'block';
            };
            img.src = visorFotos.urls[visorFotos.index];
            actualizarContadorVisor();
            actualizarThumbsActivo();
        });
        cont.appendChild(t);
    });
}

function actualizarThumbsActivo() {
    document.querySelectorAll('#photoViewerThumbs .photo-thumbnail').forEach((t, idx) => {
        t.classList.toggle('active', idx === visorFotos.index);
    });
    const activo = document.querySelector('#photoViewerThumbs .photo-thumbnail.active');
    if (activo) activo.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
}

async function descargarFotoActual() {
    if (!visorFotos.urls.length) return;
    const url = visorFotos.urls[visorFotos.index];
    try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const blob = await resp.blob();
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = 'foto_' + (visorFotos.index + 1) + '.jpg';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        Swal.fire({ icon: 'success', title: 'Foto descargada', toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
    } catch (e) {
        console.warn('fetch falló, abriendo en pestaña nueva:', e);
        window.open(url, '_blank');
    }
}

// =========================================================================
// CÁMARA (igual que Reporte de Fallas)
// =========================================================================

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
    if (fotosMantPendientes.length >= MAX_FOTOS_MANT) {
        Swal.fire('Límite alcanzado', `Máximo ${MAX_FOTOS_MANT} fotos por mantenimiento.`, 'info');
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

    camaraIniciada = false;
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
        const base64Data = await comprimirImagen(base64Captura, 1280, 0.6);
        fotosMantPendientes.push({ dataUrl: base64Data });
        renderImgsPreviewMant();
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

// =========================================================================
// CARGA DE PENDIENTES
// =========================================================================

async function cargarPendientes() {
    pendingMaintenances = await getAllPendingMants();
    pendingInventarioChanges = await getInventarioBatch();
    actualizarBadgePendientes();
}

function actualizarBadgePendientes() {
    const badge = document.getElementById('badge-pendientes');
    let total = 0;
    if (pendingInventarioChanges.length > 0) total += 1;
    total += pendingMaintenances.length;
    if (total > 0) {
        badge.textContent = total;
        badge.style.display = 'inline-block';
    } else {
        badge.style.display = 'none';
    }
}

// =========================================================================
// MODAL SYNC
// =========================================================================

function renderizarModalSync() {
    const list = document.getElementById('lista-pendientes');
    list.innerHTML = '';
    document.getElementById('check-all-pendientes').checked = false;

    const totalItems = (pendingInventarioChanges.length > 0 ? 1 : 0) + pendingMaintenances.length;

    if (totalItems === 0) {
        list.innerHTML = '<div class="text-center p-4 text-muted small">No hay cambios pendientes.</div>';
        actualizarBotonesSeleccion();
        return;
    }

    if (pendingInventarioChanges.length > 0) {
        const numCambios = pendingInventarioChanges.length;
        const tieneImagenes = pendingInventarioChanges.some(c => c.payload && c.payload.imagenLocal);
        list.innerHTML += `
            <div class="list-group-item d-flex align-items-center">
                <input class="form-check-input check-pendiente me-2" type="checkbox" value="inv-batch" checked>
                <div class="flex-grow-1">
                    <div class="fw-bold text-dark">
                        <i class="fas fa-boxes me-2 text-warning"></i>Cambios en Inventario
                        <span class="badge-count-acciones">${numCambios} acción(es)</span>
                        ${tieneImagenes ? '<span class="badge bg-info ms-1" style="font-size:0.6rem;">📷 imagen</span>' : ''}
                    </div>
                    <small class="text-muted">Todos los cambios de equipos se envían juntos</small>
                </div>
            </div>`;
    }

    pendingMaintenances.forEach(p => {
        const fecha = new Date(p.creadoEn).toLocaleString();
        const conFotos = p.payload && Array.isArray(p.payload.imagenesBase64) && p.payload.imagenesBase64.length > 0;
        const fotosInfo = conFotos ? ` <span class="badge bg-info" style="font-size:0.6rem;">📷 ${p.payload.imagenesBase64.length}</span>` : '';
        list.innerHTML += `
            <div class="list-group-item d-flex align-items-center" id="row-pend-${p.id}">
                <input class="form-check-input check-pendiente me-2" type="checkbox" value="mant-${p.id}" checked>
                <div class="flex-grow-1">
                    <div class="fw-bold text-dark">
                        <i class="fas fa-wrench me-2 text-warning"></i>${escapeHTML(p.descripcion)}${fotosInfo}
                    </div>
                    <small class="text-muted">${fecha}</small>
                </div>
                <div class="status-wrapper ms-2"></div>
            </div>`;
    });

    document.getElementById('check-all-pendientes').checked = true;
    actualizarBotonesSeleccion();
}

function actualizarBotonesSeleccion() {
    const p = document.querySelectorAll('.check-pendiente:checked').length;
    document.getElementById('btn-sincronizar-seleccionados').disabled = p === 0;
    document.getElementById('btn-delete-pendientes-sel').disabled = p === 0;
}

async function sincronizarCambios(ids) {
    if (ids.length === 0) return;
    const modal = document.getElementById('modalSync');
    const btnSync = document.getElementById('btn-sincronizar-seleccionados');
    const btnDelete = document.getElementById('btn-delete-pendientes-sel');
    const btnClose = document.getElementById('btn-close-sync');
    const checkAll = document.getElementById('check-all-pendientes');

    const originalHtml = btnSync.innerHTML;
    btnSync.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i> Procesando...';
    btnSync.disabled = true;
    btnDelete.style.display = 'none';
    btnClose.style.display = 'none';
    checkAll.disabled = true;
    modal.querySelectorAll('.check-pendiente').forEach(c => c.disabled = true);

    try {
        if (ids.includes('inv-batch') && pendingInventarioChanges.length > 0) {
            for (const cambio of pendingInventarioChanges) {
                if (cambio.payload && cambio.payload.imagenLocal) {
                    try {
                        const resImg = await fetch(SCRIPT_URL, {
                            method: 'POST',
                            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                            body: JSON.stringify({ action: 'uploadImage', payload: cambio.payload.imagenLocal })
                        });
                        const dataImg = await resImg.json();
                        if (dataImg.success && dataImg.url) {
                            cambio.payload.imagen = dataImg.url;
                            delete cambio.payload.imagenLocal;
                        } else {
                            throw new Error('No se pudo subir la imagen: ' + (dataImg.error || ''));
                        }
                    } catch (e) {
                        console.error('Error subiendo imagen:', e);
                        Swal.fire('Error', 'No se pudo subir una imagen: ' + e.message, 'error');
                        throw e;
                    }
                }
            }
            await saveInventarioBatch(pendingInventarioChanges);
        }

        let exitos = 0, errores = 0, duplicados = 0;

        if (ids.includes('inv-batch') && pendingInventarioChanges.length > 0) {
            const acciones = pendingInventarioChanges.map((c, idx) => ({
                clientId: 'inv-' + idx,
                action: c.action,
                payload: c.payload
            }));
            const res = await fetch(SCRIPT_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action: 'syncAll', payload: { actions: acciones } })
            });
            const data = await res.json();
            if (data.success) {
                const todosOk = data.results.every(r => r.success);
                if (todosOk) {
                    pendingInventarioChanges = [];
                    await saveInventarioBatch([]);
                    exitos++;
                } else {
                    const fallidos = data.results.filter(r => !r.success);
                    Swal.fire('Advertencia', `Algunos cambios fallaron: ${fallidos.map(f => f.error).join(', ')}`, 'warning');
                    exitos += (data.results.length - fallidos.length);
                    errores += fallidos.length;
                }
            } else {
                errores++;
                throw new Error(data.error || 'Error en inventario');
            }
        }

        const mantIds = ids.filter(i => i.startsWith('mant-')).map(i => parseInt(i.replace('mant-', '')));
        if (mantIds.length > 0) {
            const acciones = mantIds.map(id => {
                const p = pendingMaintenances.find(x => x.id === id);
                return { clientId: 'mant-' + id, action: p.action, payload: p.payload };
            });
            const res = await fetch(SCRIPT_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action: 'syncAll', payload: { actions: acciones } })
            });
            const data = await res.json();
            if (data.success && Array.isArray(data.results)) {
                for (const r of data.results) {
                    if (r.success) {
                        const id = parseInt(r.clientId.replace('mant-', ''));
                        await deletePendingMant(id);
                        if (r.duplicated) duplicados++;
                        else exitos++;
                    } else {
                        errores++;
                    }
                }
            } else {
                errores += mantIds.length;
            }
        }

        await cargarPendientes();
        await cargarInventario();
        bootstrap.Modal.getInstance(modal).hide();

        let texto = `${exitos} cambio(s) aplicados.`;
        if (duplicados > 0) texto += ` ${duplicados} duplicado(s) omitido(s).`;
        if (errores > 0) texto += ` ${errores} con error.`;
        await Swal.fire({ icon: errores > 0 ? 'warning' : 'success', title: 'Sincronización completada', text: texto });
    } catch (err) {
        console.error(err);
        await Swal.fire('Error', 'No se pudo sincronizar: ' + err.message, 'error');
    } finally {
        btnSync.innerHTML = originalHtml;
        btnSync.disabled = false;
        btnDelete.style.display = '';
        btnClose.style.display = '';
        checkAll.disabled = false;
        modal.querySelectorAll('.check-pendiente').forEach(c => c.disabled = false);
        actualizarBotonesSeleccion();
    }
}

async function eliminarSeleccionados() {
    const ids = Array.from(document.querySelectorAll('.check-pendiente:checked')).map(c => c.value);
    if (ids.length === 0) return;
    const r = await Swal.fire({
        title: '¿Descartar cambios?',
        text: `Se eliminarán ${ids.length} item(s) pendientes sin aplicar.`,
        icon: 'warning', showCancelButton: true, confirmButtonColor: '#e74c3c', confirmButtonText: 'Sí, descartar', cancelButtonText: 'Cancelar'
    });
    if (!r.isConfirmed) return;
    if (ids.includes('inv-batch')) {
        pendingInventarioChanges = [];
        await saveInventarioBatch([]);
    }
    for (const id of ids.filter(i => i.startsWith('mant-'))) {
        await deletePendingMant(parseInt(id.replace('mant-', '')));
    }
    await cargarPendientes();
    reconstruirInventarioConCambiosLocales();
    renderizarModalSync();
}

// =========================================================================
// HELPERS
// =========================================================================

function showLoading(msg, sub = '') {
    document.querySelector('#loadingMessage h4').textContent = msg || 'Por favor espera un momento...';
    document.querySelector('#loadingMessage p').textContent = sub;
    document.getElementById('overlay').style.display = 'flex';
}
function hideLoading() {
    document.getElementById('overlay').style.display = 'none';
}
function escapeHTML(s) {
    if (!s) return '';
    return s.toString().replace(/[&<>"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
}
function escapeAttr(s) {
    if (!s) return '';
    return s.toString().replace(/['"\\]/g, '\\$&');
}
