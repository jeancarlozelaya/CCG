    // =========================================================================
    // URLS Y CONSTANTES
    // =========================================================================
    const URL_INVENTARIO_GENERAL  = window.PIBRISA_ENDPOINTS.INVENTARIO_GENERAL;
    const URL_PRODUCTOS_OBTENER   = window.PIBRISA_ENDPOINTS.PRODUCTOS_OBTENER;
    const URL_PRODUCTOS_GUARDAR   = window.PIBRISA_ENDPOINTS.PRODUCTOS_GUARDAR;
    const URL_MAQUINAS            = window.PIBRISA_ENDPOINTS.INVENTARIO_MAQUINAS;
    const URL_QUIMICOS_INVENTARIO = window.PIBRISA_ENDPOINTS.QUIMICOS_INVENTARIO;
    const URL_QUIMICOS_ENTRADAS   = window.PIBRISA_ENDPOINTS.QUIMICOS_ENTRADAS;
    const URL_QUIMICOS_SALIDAS    = window.PIBRISA_ENDPOINTS.QUIMICOS_SALIDAS;
    const URL_QUIMICOS_REGISTRO   = window.PIBRISA_ENDPOINTS.QUIMICOS_REGISTRO;
    const URL_INVENTARIO_EPP      = URL_INVENTARIO_GENERAL + "?type=inventarioEPP";
    const URL_INVENTARIO_AREAS    = window.PIBRISA_ENDPOINTS.INVENTARIO_INSUMOS + "?action=obtenerInventarioConsolidado";
    const URL_MAQUINAS_MANT       = window.PIBRISA_ENDPOINTS.MAQUINAS_MANTENIMIENTO;

    const SS_ADMIN_KEY   = "pb_inv_modoAdmin";
    const SS_UNSAVED_DRAFT_KEY = "pb_inv_unsaved_draft";

    const DB_NAME          = "GestionProductosDB";
    const DB_VERSION       = 1;
    const STORE_PENDIENTES = "recepciones_pendientes";

    const LS_CACHE_CATEGORIAS     = "gp_cache_categorias";
    const LS_CACHE_CATEGORIAS_EPP = "gp_cache_categorias_epp";
    const LS_CACHE_HISTORIAL_REC  = "gp_cache_historial_recepciones";

    // =========================================================================
    // ESTADO GLOBAL
    // =========================================================================
    let modoAdmin = false;
    try { modoAdmin = sessionStorage.getItem(SS_ADMIN_KEY) === 'true'; } catch (e) { modoAdmin = false; }

    let dbRecepciones = null;
    let isOnline = navigator.onLine;
    let sincronizando = false;

    // Catálogo unificado (compatible con PRODUCTOS_OBTENER / PRODUCTOS_GUARDAR)
    let categoriasAdmin = [];
    let categoriasEPPAdmin = [];
    let productosOriginales = [];
    let productosOriginalesEPP = [];
    let catalogoAdminCargado = false;

    let filtroAdminGeneral = 'todos';
    let filtroAdminEPP = 'todos';
    let sortableCatsGeneral = null;
    let sortablesProdsGeneral = [];
    let sortableCatsEPP = null;
    let sortablesProdsEPP = [];

    let modalProductoBS = null;
    let modalCategoriaBS = null;
    let contextoModalCatalogo = 'general'; // 'general' | 'epp'
    let productoEditandoId = null;
    let categoriaEditandoId = null;
    let imagenSeleccionada = null;
    let imagenActualUrl = '';
    let imagenCambiada = false;
    let imagenSubiendo = false;
    let hayCambiosPendientesProductos = false;
    let unsavedHistoryGuardActive = false;

    // Vistas derivadas para PDF / consulta normal
    let inventarioGeneral = [];
    let inventarioAreas = [];
    let inventarioAreasAgrupado = [];
    let inventarioAreasCargado = false;
    let inventarioAreasError = null;
    let subSeccionInventarioActual = 'bodega'; // 'bodega' | 'areas' | 'registrar-recepcion' | 'recepciones'

    // Historial de Recepciones (solo lectura) + Borrador Recepción (admin)
    let historialRecepciones = [];
    let historialRecepcionesFiltrado = [];
    let filtroOrigenRec = 'todos';
    let recepcionesBorrador = [];
    let acRecepcionLista = [];
    let acRecepcionIdx = -1;
    let recepcionOrigenSeleccionado = '';

    // Máquinas
    let inventarioMaquinas = [];
    let historialMantenimiento = [];
    let historialMantFiltrado = [];
    let historialMantDesdeScriptCompleto = false;
    let fallasActuales = [];
    let fallasFiltradas = [];

    // Químicos & Aromas
    let quimicosInventario = [];
    let productosQuimicosValidos = [];
    let historialEntradas = [];
    let historialSalidas = [];
    let movimientosPendientesQuimicos = [];

    // EPP
    let productosEPP = [];
    let historialEPP = [];
    let historialEPPFiltrado = [];
    const filasExpandidasEPP = new Set();
    const imagenesPorNombreEPP = new Map();

    // =========================================================================
    // NORMALIZACIÓN DE URLS DE GOOGLE DRIVE
    // =========================================================================
    function normalizarUrlImagen(url) {
        if (!url) return '';
        let u = String(url).trim();
        if (u === '' || u === '(local)' || u.startsWith('__PENDIENTE__')) return '';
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

    // =========================================================================
    // INDEXEDDB PARA RECEPCIONES PENDIENTES (ADMIN)
    // =========================================================================
    function initDBRecepciones() {
        return new Promise((resolve) => {
            if (!window.indexedDB) { resolve(); return; }
            try {
                const req = indexedDB.open(DB_NAME, DB_VERSION);
                req.onupgradeneeded = (e) => {
                    const d = e.target.result;
                    if (!d.objectStoreNames.contains(STORE_PENDIENTES)) {
                        const store = d.createObjectStore(STORE_PENDIENTES, { keyPath: 'id' });
                        store.createIndex('createdAt', 'createdAt', { unique: false });
                    }
                };
                req.onsuccess = (e) => { dbRecepciones = e.target.result; resolve(); };
                req.onerror = () => resolve();
            } catch (e) { resolve(); }
        });
    }
    function dbAddPendiente(item) {
        return new Promise((resolve, reject) => {
            if (!dbRecepciones) return reject(new Error('Almacenamiento local no disponible'));
            const tx = dbRecepciones.transaction([STORE_PENDIENTES], 'readwrite');
            const req = tx.objectStore(STORE_PENDIENTES).add(item);
            req.onsuccess = () => resolve();
            req.onerror = (e) => reject(e.target.error);
        });
    }
    function dbGetAllPendientes() {
        return new Promise((resolve) => {
            if (!dbRecepciones) return resolve([]);
            try {
                const tx = dbRecepciones.transaction([STORE_PENDIENTES], 'readonly');
                const req = tx.objectStore(STORE_PENDIENTES).getAll();
                req.onsuccess = (e) => {
                    const arr = e.target.result || [];
                    arr.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                    resolve(arr);
                };
                req.onerror = () => resolve([]);
            } catch (e) { resolve([]); }
        });
    }
    function dbDeletePendiente(id) {
        return new Promise((resolve, reject) => {
            if (!dbRecepciones) return resolve();
            const tx = dbRecepciones.transaction([STORE_PENDIENTES], 'readwrite');
            const req = tx.objectStore(STORE_PENDIENTES).delete(id);
            req.onsuccess = () => resolve();
            req.onerror = (e) => reject(e.target.error);
        });
    }
    function dbUpdatePendiente(item) {
        return new Promise((resolve, reject) => {
            if (!dbRecepciones) return resolve();
            const tx = dbRecepciones.transaction([STORE_PENDIENTES], 'readwrite');
            const req = tx.objectStore(STORE_PENDIENTES).put(item);
            req.onsuccess = () => resolve();
            req.onerror = (e) => reject(e.target.error);
        });
    }

    // =========================================================================
    // CACHE LOCAL Y ESTADO DE CONEXIÓN
    // =========================================================================
    function guardarCacheCatalogoLocal() {
        try {
            localStorage.setItem(LS_CACHE_CATEGORIAS, JSON.stringify(categoriasAdmin));
            localStorage.setItem(LS_CACHE_CATEGORIAS_EPP, JSON.stringify(categoriasEPPAdmin));
            localStorage.setItem(LS_CACHE_HISTORIAL_REC, JSON.stringify(historialRecepciones));
        } catch (e) { console.warn('No se pudo guardar cache local:', e); }
    }

    function cargarCacheCatalogoLocal() {
        try {
            const c = localStorage.getItem(LS_CACHE_CATEGORIAS);
            const ce = localStorage.getItem(LS_CACHE_CATEGORIAS_EPP);
            const r = localStorage.getItem(LS_CACHE_HISTORIAL_REC);
            if (c) categoriasAdmin = JSON.parse(c);
            if (ce) categoriasEPPAdmin = JSON.parse(ce);
            if (r) historialRecepciones = JSON.parse(r);
            return Boolean(c || ce);
        } catch (e) { return false; }
    }

    function actualizarEstadoConexion() {
        isOnline = navigator.onLine;
        const indicator = document.getElementById('conexion-indicator');
        const icon = document.getElementById('conexion-icon');
        const tooltip = document.getElementById('conexion-tooltip');
        const banner = document.getElementById('offline-banner');
        const btnSync = document.getElementById('btn-sync');

        if (indicator && icon && tooltip) {
            if (isOnline) {
                indicator.className = 'conexion-indicator online';
                icon.className = 'fas fa-wifi';
                tooltip.textContent = 'Conectado a internet';
                if (banner) banner.classList.remove('active');
                if (btnSync) btnSync.title = 'Revisar y sincronizar recepciones pendientes';
            } else {
                indicator.className = 'conexion-indicator offline';
                icon.className = 'fas fa-plug-circle-xmark';
                tooltip.textContent = 'Sin conexión - Modo offline';
                if (banner) banner.classList.add('active');
                if (btnSync) btnSync.title = 'Sin conexión - Se guardará localmente';
            }
        }
        actualizarBotonesModalSync();
    }

    window.addEventListener('online', () => actualizarEstadoConexion());
    window.addEventListener('offline', () => actualizarEstadoConexion());

    // =========================================================================
    // MODO ADMINISTRADOR (MISMA CONTRASEÑA Y MODAL QUE GESTIÓN DE EMPLEADOS)
    // =========================================================================
    function abrirConfig() {
        const toggle = document.getElementById('toggle-modo-admin');
        if (toggle) toggle.checked = modoAdmin;
        document.getElementById('cfgModalBackdrop')?.classList.add('show');
        document.getElementById('cfgModalWrapper')?.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    function cerrarConfig() {
        document.getElementById('cfgModalBackdrop')?.classList.remove('show');
        document.getElementById('cfgModalWrapper')?.classList.remove('show');
        document.body.style.overflow = '';
    }

    async function manejarToggleAdmin(activar) {
        const toggle = document.getElementById('toggle-modo-admin');
        if (toggle) toggle.checked = !activar;

        cerrarConfig();
        await new Promise(resolve => setTimeout(resolve, 200));

        if (activar) {
            const result = await Swal.fire({
                title: 'Activar Modo Administrador',
                html: '<p>Ingresa la contraseña para habilitar la administración de productos, recepciones y movimientos de químicos.</p>',
                input: 'password',
                inputPlaceholder: 'Contraseña',
                inputAttributes: { autocapitalize: 'off', autocomplete: 'off' },
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Activar',
                confirmButtonColor: '#2ecc71',
                cancelButtonText: 'Cancelar',
                allowOutsideClick: false
            });

            if (!result.isConfirmed) {
                setTimeout(abrirConfig, 180);
                return;
            }
            if (!(window.PibrisaAuth && window.PibrisaAuth.verifyAdminPassword(result.value))) {
                Swal.fire('Contraseña incorrecta', 'No se pudo activar el modo administrador.', 'error');
                return;
            }

            modoAdmin = true;
            try { sessionStorage.setItem(SS_ADMIN_KEY, 'true'); } catch (e) {}
            aplicarEstadoAdminUI();
            if (!catalogoAdminCargado && navigator.onLine) {
                await cargarCatalogoUnificado(false);
            }
            await actualizarBadgePendientes();
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Modo Administrador activado', showConfirmButton: false, timer: 1800 });
        } else {
            if (hayCambiosPendientesProductos) {
                const conf = await Swal.fire({
                    title: 'Hay cambios sin guardar',
                    text: 'Tienes cambios pendientes en el catálogo de productos. ¿Deseas salir del Modo Administrador sin guardarlos?',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Salir sin guardar',
                    cancelButtonText: 'Seguir editando',
                    confirmButtonColor: '#e74c3c'
                });
                if (!conf.isConfirmed) {
                    if (toggle) toggle.checked = true;
                    return;
                }
                categoriasAdmin = JSON.parse(JSON.stringify(productosOriginales));
                categoriasEPPAdmin = JSON.parse(JSON.stringify(productosOriginalesEPP));
                cambiosGuardadosExitosamente();
                sincronizarVistasDesdeCatalogo();
            }

            modoAdmin = false;
            try { sessionStorage.removeItem(SS_ADMIN_KEY); } catch (e) {}
            aplicarEstadoAdminUI();
            Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: 'Modo Administrador desactivado', showConfirmButton: false, timer: 1600 });
        }
    }

    function aplicarEstadoAdminUI() {
        const btnConfig = document.getElementById('btnConfig');
        const btnSync = document.getElementById('btn-sync');
        const tabRegRec = document.getElementById('subtab-inv-registrar-recepcion');
        const toolbarGen = document.getElementById('admin-toolbar-general');
        const saveWrapGen = document.getElementById('admin-save-wrap-general');
        const toolbarEPP = document.getElementById('admin-toolbar-epp');
        const saveWrapEPP = document.getElementById('admin-save-wrap-epp');
        const bloqueQuimMov = document.getElementById('bloque-registrar-movimiento-quimicos');
        const toggle = document.getElementById('toggle-modo-admin');
        const pendingInd = document.getElementById('pendingChangesIndicator');

        if (toggle) toggle.checked = modoAdmin;
        if (btnConfig) btnConfig.classList.toggle('admin-active', modoAdmin);
        if (btnSync) btnSync.style.display = modoAdmin ? 'flex' : 'none';
        if (tabRegRec) tabRegRec.style.display = modoAdmin ? '' : 'none';

        if (toolbarGen) toolbarGen.style.display = modoAdmin ? 'block' : 'none';
        if (saveWrapGen) saveWrapGen.style.display = modoAdmin ? 'block' : 'none';
        if (toolbarEPP) toolbarEPP.style.display = modoAdmin ? 'block' : 'none';
        if (saveWrapEPP) saveWrapEPP.style.display = modoAdmin ? 'block' : 'none';
        if (bloqueQuimMov) bloqueQuimMov.style.display = modoAdmin ? 'block' : 'none';
        if (pendingInd && !modoAdmin) pendingInd.style.display = 'none';
        else if (pendingInd && modoAdmin && hayCambiosPendientesProductos) pendingInd.style.display = 'flex';

        if (!modoAdmin) {
            filtroAdminGeneral = 'todos';
            filtroAdminEPP = 'todos';
            document.querySelectorAll('#filtros-productos-general .filter-chip, #filtros-productos-epp .filter-chip').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.filter === 'todos');
            });
            if (subSeccionInventarioActual === 'registrar-recepcion') {
                cambiarSubSeccionInventario('bodega');
            }
        }

        mostrarInventarioGeneral();
        mostrarInventarioEPP();
    }

    // =========================================================================
    // NAVEGACIÓN PRINCIPAL Y SUB-SECCIONES
    // =========================================================================
    function cambiarSeccion(seccion) {
        ['inventario', 'maquinas', 'quimicos', 'epp'].forEach(s => {
            document.getElementById('seccion-' + s).style.display = 'none';
            document.getElementById('tab-' + s).classList.remove('active');
        });

        document.getElementById('seccion-' + seccion).style.display = 'block';
        document.getElementById('tab-' + seccion).classList.add('active');

        if (seccion === 'inventario') {
            actualizarBadgeInventarioGeneral();
            if (subSeccionInventarioActual === 'areas') {
                mostrarInventarioAreas();
            } else if (subSeccionInventarioActual === 'registrar-recepcion') {
                prepararSubtabRegistrarRecepcion();
            } else if (subSeccionInventarioActual === 'recepciones') {
                filtrarHistorialRecepciones();
            }
        } else if (seccion === 'maquinas') {
            const inv = document.getElementById('maquinas-inventario');
            const hist = document.getElementById('maquinas-historial');
            const fall = document.getElementById('maquinas-fallas');
            if (inv.style.display === 'block') {
                mostrarInventarioMaquinas();
            } else if (hist.style.display === 'block') {
                aplicarFiltrosMantenimiento();
            } else if (fall.style.display === 'block') {
                aplicarFiltrosFallas();
            }
        } else if (seccion === 'quimicos') {
            if (document.getElementById('quimicos-inventario').style.display === 'block') {
                mostrarInventarioQuimicos(quimicosInventario);
            } else {
                cargarHistorialQuimicos();
            }
        } else if (seccion === 'epp') {
            if (document.getElementById('epp-inventario').style.display === 'block') {
                mostrarInventarioEPP();
            } else {
                aplicarFiltrosEPP();
            }
        }
    }

    function actualizarBadgeInventarioGeneral() {
        const labelEl = document.getElementById('labelStatsGeneral');
        const valEl = document.getElementById('totalProductosGeneral');
        const btnPdf = document.getElementById('btnPDFGeneral');
        if (!labelEl || !valEl) return;
        if (btnPdf) btnPdf.style.display = subSeccionInventarioActual === 'registrar-recepcion' ? 'none' : '';
        if (subSeccionInventarioActual === 'areas') {
            labelEl.textContent = 'Total áreas:';
            valEl.textContent = String(inventarioAreasAgrupado.length);
        } else if (subSeccionInventarioActual === 'registrar-recepcion') {
            labelEl.textContent = 'En lote:';
            valEl.textContent = String(recepcionesBorrador.length);
        } else if (subSeccionInventarioActual === 'recepciones') {
            labelEl.textContent = 'Total recepciones:';
            valEl.textContent = String(historialRecepcionesFiltrado.length);
        } else {
            const totalProductos = inventarioGeneral.reduce((sum, cat) => sum + cat.productos.length, 0);
            labelEl.textContent = 'Total productos:';
            valEl.textContent = String(totalProductos);
        }
    }

    function cambiarSubSeccionInventario(subSeccion) {
        const bodegaDiv = document.getElementById('inventario-bodega');
        const areasDiv = document.getElementById('inventario-areas');
        const regRecDiv = document.getElementById('inventario-registrar-recepcion');
        const recDiv = document.getElementById('inventario-recepciones');
        const tabBodega = document.getElementById('subtab-inv-bodega');
        const tabAreas = document.getElementById('subtab-inv-areas');
        const tabRegRec = document.getElementById('subtab-inv-registrar-recepcion');
        const tabRec = document.getElementById('subtab-inv-recepciones');
        if (!bodegaDiv || !areasDiv || !recDiv) return;

        if (subSeccion === 'areas') subSeccionInventarioActual = 'areas';
        else if (subSeccion === 'registrar-recepcion' && modoAdmin) subSeccionInventarioActual = 'registrar-recepcion';
        else if (subSeccion === 'recepciones') subSeccionInventarioActual = 'recepciones';
        else subSeccionInventarioActual = 'bodega';

        if (tabBodega) tabBodega.classList.toggle('active', subSeccionInventarioActual === 'bodega');
        if (tabAreas) tabAreas.classList.toggle('active', subSeccionInventarioActual === 'areas');
        if (tabRegRec) tabRegRec.classList.toggle('active', subSeccionInventarioActual === 'registrar-recepcion');
        if (tabRec) tabRec.classList.toggle('active', subSeccionInventarioActual === 'recepciones');

        bodegaDiv.style.display = subSeccionInventarioActual === 'bodega' ? 'block' : 'none';
        areasDiv.style.display = subSeccionInventarioActual === 'areas' ? 'block' : 'none';
        if (regRecDiv) regRecDiv.style.display = subSeccionInventarioActual === 'registrar-recepcion' ? 'block' : 'none';
        recDiv.style.display = subSeccionInventarioActual === 'recepciones' ? 'block' : 'none';

        if (subSeccionInventarioActual === 'areas') {
            if (!inventarioAreasCargado && !inventarioAreasError) {
                cargarInventarioAreas();
            } else {
                mostrarInventarioAreas();
            }
        } else if (subSeccionInventarioActual === 'registrar-recepcion') {
            prepararSubtabRegistrarRecepcion();
        } else if (subSeccionInventarioActual === 'recepciones') {
            filtrarHistorialRecepciones();
        }
        actualizarBadgeInventarioGeneral();
    }

    function descargarPDFInventarioActual() {
        if (subSeccionInventarioActual === 'areas') {
            descargarPDFAreas();
        } else if (subSeccionInventarioActual === 'recepciones') {
            descargarPDFRecepciones();
        } else if (subSeccionInventarioActual === 'bodega') {
            descargarPDFGeneral();
        }
    }

    function cambiarSubSeccionMaquinas(subSeccion) {
        const inv = document.getElementById('maquinas-inventario');
        const hist = document.getElementById('maquinas-historial');
        const fall = document.getElementById('maquinas-fallas');
        const tabInv = document.getElementById('subtab-maq-inventario');
        const tabHist = document.getElementById('subtab-maq-historial');
        const tabFall = document.getElementById('subtab-maq-fallas');

        [tabInv, tabHist, tabFall].forEach(t => t && t.classList.remove('active'));

        if (subSeccion === 'inventario') {
            inv.style.display = 'block'; hist.style.display = 'none'; fall.style.display = 'none';
            tabInv.classList.add('active');
            mostrarInventarioMaquinas();
        } else if (subSeccion === 'historial') {
            inv.style.display = 'none'; hist.style.display = 'block'; fall.style.display = 'none';
            tabHist.classList.add('active');
            aplicarFiltrosMantenimiento();
        } else if (subSeccion === 'fallas') {
            inv.style.display = 'none'; hist.style.display = 'none'; fall.style.display = 'block';
            tabFall.classList.add('active');
            aplicarFiltrosFallas();
        }
    }

    function cambiarSubSeccionQuimicos(subSeccion) {
        const inventarioDiv = document.getElementById('quimicos-inventario');
        const historialDiv = document.getElementById('quimicos-historial');
        const subtabInv = document.getElementById('subtab-inventario');
        const subtabHist = document.getElementById('subtab-historial');

        if (subSeccion === 'inventario') {
            inventarioDiv.style.display = 'block'; historialDiv.style.display = 'none';
            subtabInv.classList.add('active'); subtabHist.classList.remove('active');
            mostrarInventarioQuimicos(quimicosInventario);
        } else {
            inventarioDiv.style.display = 'none'; historialDiv.style.display = 'block';
            subtabInv.classList.remove('active'); subtabHist.classList.add('active');
            cargarHistorialQuimicos();
        }
    }

    function cambiarSubSeccionEPP(subSeccion) {
        const inv = document.getElementById('epp-inventario');
        const hist = document.getElementById('epp-historial');
        const tabInv = document.getElementById('subtab-epp-inventario');
        const tabHist = document.getElementById('subtab-epp-historial');

        if (subSeccion === 'inventario') {
            inv.style.display = 'block'; hist.style.display = 'none';
            tabInv.classList.add('active'); tabHist.classList.remove('active');
            mostrarInventarioEPP();
        } else {
            inv.style.display = 'none'; hist.style.display = 'block';
            tabInv.classList.remove('active'); tabHist.classList.add('active');
            aplicarFiltrosEPP();
        }
    }

    // =========================================================================
    // CATÁLOGO UNIFICADO (GENERAL + EPP + HISTORIAL DE RECEPCIONES)
    // =========================================================================
    function asegurarIdsLista(lista, pref) {
        for (let i = 0; i < lista.length; i++) {
            if (!lista[i].id) {
                lista[i].id = `cat_${pref}_` + Date.now() + '_' + i + '_' + Math.random().toString(36).substr(2, 5);
            }
            if (!Array.isArray(lista[i].productos)) lista[i].productos = [];
            for (let j = 0; j < lista[i].productos.length; j++) {
                if (!lista[i].productos[j].id) {
                    lista[i].productos[j].id = `prod_${pref}_` + Date.now() + '_' + i + '_' + j + '_' + Math.random().toString(36).substr(2, 5);
                }
            }
        }
    }

    function construirVistaDesdeCatalogo(listaCats) {
        return (listaCats || []).map(cat => ({
            id: cat.id,
            nombre: cat.nombre,
            productos: (cat.productos || []).map(p => {
                const cantidad = p.cantidad;
                let cantidadDisplay = cantidad;
                let cantidadClass = '';
                if (cantidad === '-') { cantidadDisplay = 'No Medible'; cantidadClass = 'ilimitado'; }
                else if (cantidad === 0 || cantidad === '0') { cantidadDisplay = '0'; cantidadClass = 'agotado'; }
                else { cantidadDisplay = cantidad; cantidadClass = ''; }
                return {
                    id: p.id,
                    nombre: p.nombre || 'Sin nombre',
                    cantidad: cantidad,
                    cantidadDisplay: cantidadDisplay,
                    cantidadClass: cantidadClass,
                    imagen: p.imagen || '',
                    imagenPreview: p.imagenPreview || '',
                    retornable: Boolean(p.retornable)
                };
            })
        }));
    }

    function sincronizarVistasDesdeCatalogo() {
        inventarioGeneral = construirVistaDesdeCatalogo(categoriasAdmin);
        productosEPP = construirVistaDesdeCatalogo(categoriasEPPAdmin);

        imagenesPorNombreEPP.clear();
        productosEPP.forEach(cat => {
            cat.productos.forEach(p => {
                const src = (p.imagen && !p.imagen.startsWith('__PENDIENTE__')) ? p.imagen : (p.imagenPreview || '');
                if (!imagenesPorNombreEPP.has(p.nombre)) {
                    imagenesPorNombreEPP.set(p.nombre, normalizarUrlImagen(src));
                }
            });
        });

        const totalEPP = productosEPP.reduce((sum, cat) => sum + cat.productos.length, 0);
        const elEPP = document.getElementById('totalProductosEPP');
        if (elEPP) elEPP.innerText = String(totalEPP);

        actualizarBadgeInventarioGeneral();
        mostrarInventarioGeneral();
        mostrarInventarioEPP();
    }

    async function cargarCatalogoUnificado(silencioso = true) {
        if (!navigator.onLine) {
            if (cargarCacheCatalogoLocal()) {
                asegurarIdsLista(categoriasAdmin, 'g');
                asegurarIdsLista(categoriasEPPAdmin, 'e');
                productosOriginales = JSON.parse(JSON.stringify(categoriasAdmin));
                productosOriginalesEPP = JSON.parse(JSON.stringify(categoriasEPPAdmin));
                catalogoAdminCargado = true;
                sincronizarVistasDesdeCatalogo();
                filtrarHistorialRecepciones();
            }
            return;
        }

        if (!silencioso) showLoading();
        try {
            const [dataProd, dataRec] = await Promise.all([
                $.get(URL_PRODUCTOS_OBTENER + '?modulo=productos'),
                $.get(URL_PRODUCTOS_OBTENER + '?tipo=recepciones')
            ]);

            if (dataProd && !dataProd.error) {
                categoriasAdmin = (dataProd.categorias || []).filter(c => c.nombre !== 'Químicos & Aromas');
                categoriasEPPAdmin = dataProd.categoriasEPP || [];
                asegurarIdsLista(categoriasAdmin, 'g');
                asegurarIdsLista(categoriasEPPAdmin, 'e');
                productosOriginales = JSON.parse(JSON.stringify(categoriasAdmin));
                productosOriginalesEPP = JSON.parse(JSON.stringify(categoriasEPPAdmin));
                catalogoAdminCargado = true;
                cambiosGuardadosExitosamente();
                sincronizarVistasDesdeCatalogo();
            }

            if (dataRec && Array.isArray(dataRec.recepciones)) {
                historialRecepciones = dataRec.recepciones;
                filtrarHistorialRecepciones();
            }

            guardarCacheCatalogoLocal();
        } catch (err) {
            console.error('Error cargando catálogo unificado:', err);
            if (cargarCacheCatalogoLocal()) {
                asegurarIdsLista(categoriasAdmin, 'g');
                asegurarIdsLista(categoriasEPPAdmin, 'e');
                productosOriginales = JSON.parse(JSON.stringify(categoriasAdmin));
                productosOriginalesEPP = JSON.parse(JSON.stringify(categoriasEPPAdmin));
                catalogoAdminCargado = true;
                sincronizarVistasDesdeCatalogo();
                filtrarHistorialRecepciones();
            } else {
                // Fallback a endpoint clásico de inventario general
                await cargarInventarioGeneralClasico().catch(() => {});
            }
        } finally {
            if (!silencioso) hideLoading();
        }
    }

    function cargarInventarioGeneralClasico() {
        return new Promise((resolve, reject) => {
            $.get(URL_INVENTARIO_GENERAL, function(data) {
                if (data.error) { reject(data.error); return; }
                const categoriasMap = new Map();
                let currentCategory = null;
                (data.productos || []).forEach(producto => {
                    if (producto.nombre && producto.nombre.startsWith('-')) {
                        currentCategory = producto.nombre.substring(1).trim();
                        if (currentCategory !== 'Químicos & Aromas' && !categoriasMap.has(currentCategory)) {
                            categoriasMap.set(currentCategory, []);
                        }
                        return;
                    }
                    if (currentCategory && currentCategory !== 'Químicos & Aromas' && categoriasMap.has(currentCategory)) {
                        const cant = producto.cantidad;
                        if (!cant && cant !== 0) return;
                        categoriasMap.get(currentCategory).push({
                            id: producto.id || ('prod_g_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)),
                            nombre: producto.nombre || 'Sin nombre',
                            cantidad: cant,
                            imagen: producto.imagen || '',
                            retornable: Boolean(producto.devolucion)
                        });
                    }
                });
                const arr = [];
                for (const [nombre, prods] of categoriasMap.entries()) {
                    if (prods.length > 0) arr.push({ nombre, productos: prods });
                }
                categoriasAdmin = arr;
                asegurarIdsLista(categoriasAdmin, 'g');
                productosOriginales = JSON.parse(JSON.stringify(categoriasAdmin));
                sincronizarVistasDesdeCatalogo();
                resolve();
            }).fail(reject);
        });
    }

    async function recargarCatalogoAdmin() {
        if (hayCambiosPendientesProductos) {
            await confirmarCambiosSinGuardar({
                titulo: '¿Recargar catálogo?',
                texto: 'Tienes cambios sin guardar en el catálogo. ¿Qué deseas hacer antes de recargar?',
                textoDescartar: 'Recargar sin guardar',
                alContinuar: async () => {
                    await cargarCatalogoUnificado(false);
                    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Catálogo actualizado', showConfirmButton: false, timer: 1500 });
                }
            });
            return;
        }
        await cargarCatalogoUnificado(false);
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Catálogo actualizado', showConfirmButton: false, timer: 1500 });
    }

    // =========================================================================
    // RENDERIZADO DE TARJETAS (NORMAL Y MODO ADMINISTRADOR CON DRAG & DROP)
    // =========================================================================
    function getListaCatalogo(tipo) {
        return tipo === 'epp' ? categoriasEPPAdmin : categoriasAdmin;
    }
    function setListaCatalogo(tipo, nuevaLista) {
        if (tipo === 'epp') categoriasEPPAdmin = nuevaLista;
        else categoriasAdmin = nuevaLista;
    }

    function actualizarStatsProductosAdmin(tipo) {
        const statsEl = document.getElementById(tipo === 'epp' ? 'stats-productos-epp' : 'stats-productos-general');
        if (!statsEl) return;
        const lista = getListaCatalogo(tipo);
        let totalProds = 0, agotados = 0, bajos = 0, retornables = 0;
        lista.forEach(cat => {
            (cat.productos || []).forEach(p => {
                totalProds++;
                if (p.retornable) retornables++;
                if (p.cantidad !== '-') {
                    const num = parseInt(p.cantidad, 10) || 0;
                    if (num === 0) agotados++;
                    else if (num <= 5) bajos++;
                }
            });
        });
        statsEl.innerHTML = `
            <div class="stat-pill"><i class="fas fa-folder text-primary"></i> Categorías: <span class="stat-val">${lista.length}</span></div>
            <div class="stat-pill"><i class="fas fa-box text-primary"></i> Productos: <span class="stat-val">${totalProds}</span></div>
            <div class="stat-pill danger"><i class="fas fa-exclamation-circle text-danger"></i> Agotados: <span class="stat-val">${agotados}</span></div>
            <div class="stat-pill warning"><i class="fas fa-battery-quarter text-warning"></i> Stock Bajo: <span class="stat-val">${bajos}</span></div>
            <div class="stat-pill success"><i class="fas fa-undo text-success"></i> Retornables: <span class="stat-val">${retornables}</span></div>
        `;
    }

    function destruirSortables(tipo) {
        if (tipo === 'epp') {
            if (sortableCatsEPP) { sortableCatsEPP.destroy(); sortableCatsEPP = null; }
            sortablesProdsEPP.forEach(s => s.destroy());
            sortablesProdsEPP = [];
        } else {
            if (sortableCatsGeneral) { sortableCatsGeneral.destroy(); sortableCatsGeneral = null; }
            sortablesProdsGeneral.forEach(s => s.destroy());
            sortablesProdsGeneral = [];
        }
    }

    function renderizarCatalogoTarjetas(tipo) {
        const esEPP = tipo === 'epp';
        const container = document.getElementById(esEPP ? 'productosEPPContainer' : 'productosContainer');
        if (!container) return;

        destruirSortables(tipo);
        container.innerHTML = '';

        const listaAdmin = getListaCatalogo(tipo);
        const listaVista = esEPP ? productosEPP : inventarioGeneral;
        const datos = modoAdmin ? listaAdmin : listaVista.filter(c => c.productos && c.productos.length > 0);

        if (modoAdmin) actualizarStatsProductosAdmin(tipo);

        if (!datos || datos.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas ${esEPP ? 'fa-first-aid' : 'fa-box-open'}"></i>
                    <h3>No hay productos disponibles</h3>
                    <p>${modoAdmin ? 'Crea una nueva categoría para comenzar.' : 'No se encontraron productos en el inventario.'}</p>
                </div>`;
            return;
        }

        const sortablesArr = [];

        datos.forEach(categoria => {
            const catBlock = document.createElement('div');
            catBlock.className = 'cat-block';
            catBlock.setAttribute('data-categoria-id', categoria.id || '');

            const categoryDiv = document.createElement('div');
            categoryDiv.className = 'category-separator' + (modoAdmin ? ' admin-cat-header' : '');

            if (modoAdmin) {
                const catIdEsc = escapeAttr(categoria.id);
                categoryDiv.innerHTML = `
                    <div class="cat-title-wrap">
                        <i class="fas fa-grip-vertical cat-drag-handle"></i>
                        <strong>${escapeHTML(categoria.nombre)}</strong>
                        <span class="cat-count-badge">${(categoria.productos || []).length}</span>
                    </div>
                    <div class="cat-admin-actions">
                        <button type="button" onclick="event.stopPropagation(); abrirModalProductoNuevo('${tipo}', '${catIdEsc}')" title="Agregar producto">
                            <i class="fas fa-plus"></i> Producto
                        </button>
                        <button type="button" onclick="event.stopPropagation(); abrirModalCategoriaEditar('${tipo}', '${catIdEsc}')" title="Editar categoría">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button type="button" onclick="event.stopPropagation(); eliminarCategoriaAdmin('${tipo}', '${catIdEsc}')" title="Eliminar categoría">
                            <i class="fas fa-trash"></i>
                        </button>
                        <button type="button" class="btn-cat-collapse" onclick="event.stopPropagation(); toggleCategoriaBlock(this)" title="Colapsar / Expandir">
                            <span class="toggle-icon">▼</span>
                        </button>
                    </div>`;
            } else {
                categoryDiv.innerHTML = `<strong>${escapeHTML(categoria.nombre)}</strong><span class="toggle-icon">▼</span>`;
                categoryDiv.addEventListener('click', function(e) {
                    e.stopPropagation();
                    catBlock.classList.toggle('collapsed');
                });
            }

            const productosGrid = document.createElement('div');
            productosGrid.className = 'productos-grid';
            productosGrid.setAttribute('data-categoria-id', categoria.id || '');

            (categoria.productos || []).forEach(producto => {
                const esNoMedible = producto.cantidad === '-';
                const numCant = esNoMedible ? -1 : (parseInt(producto.cantidad, 10) || 0);
                const esAgotado = !esNoMedible && numCant === 0;
                const esBajo = !esNoMedible && numCant > 0 && numCant <= 5;

                let cantidadClass = '';
                if (esNoMedible) cantidadClass = 'ilimitado';
                else if (esAgotado) cantidadClass = 'agotado';
                else if (modoAdmin && esBajo) cantidadClass = 'stock-bajo-badge';

                const badgeTexto = esNoMedible
                    ? 'No Medible'
                    : `${escapeHTML(String(numCant))} disponible${numCant !== 1 && numCant !== 0 ? 's' : ''}`;

                let imgSegura = '';
                let esImgPendiente = false;
                if (producto.imagen && String(producto.imagen).startsWith('__PENDIENTE__')) {
                    esImgPendiente = true;
                    imgSegura = producto.imagenPreview || '';
                } else if (producto.imagen) {
                    imgSegura = normalizarUrlImagen(producto.imagen);
                } else if (producto.imagenPreview) {
                    imgSegura = producto.imagenPreview;
                }

                const productCard = document.createElement('div');
                let extraClasses = '';
                if (modoAdmin) {
                    extraClasses += ' admin-card';
                    if (esEPP) extraClasses += ' epp-card';
                    if (esAgotado) extraClasses += ' stock-agotado';
                    else if (esBajo) extraClasses += ' stock-bajo';
                }
                productCard.className = 'producto-card' + extraClasses;
                productCard.setAttribute('data-producto-id', producto.id || '');

                const prodIdEsc = escapeAttr(producto.id || '');
                const iconoFallback = esEPP ? 'fa-first-aid' : 'fa-box';

                productCard.innerHTML = `
                    ${modoAdmin ? '<i class="fas fa-grip-vertical card-drag-grip" title="Arrastrar para reordenar"></i>' : ''}
                    <div class="producto-imagen${imgSegura ? ' is-clickable' : ''}"${imgSegura ? ' title="Ver foto"' : ''}>
                        ${imgSegura
                            ? `<img src="${escapeHTML(imgSegura)}" alt="${escapeHTML(producto.nombre)}" onerror="this.style.display='none'" loading="lazy" decoding="async">`
                            : `<i class="fas ${iconoFallback}" style="font-size: 28px; color: #ccc;"></i>`}
                    </div>
                    <div class="producto-info">
                        <h4>${escapeHTML(producto.nombre)}</h4>
                        <div class="producto-meta-badges">
                            <span class="cantidad-badge ${cantidadClass}">${badgeTexto}</span>
                            ${modoAdmin && producto.retornable ? '<span class="badge-tag badge-retornable">Retornable</span>' : ''}
                            ${modoAdmin && esImgPendiente ? '<span class="badge-tag badge-pendiente-img">Img pendiente</span>' : ''}
                        </div>
                    </div>
                    ${modoAdmin ? `
                        <div class="producto-card-actions">
                            <button type="button" class="btn-card-edit" onclick="event.stopPropagation(); abrirModalProductoEditar('${tipo}', '${prodIdEsc}')" title="Editar producto">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button type="button" class="btn-card-delete" onclick="event.stopPropagation(); eliminarProductoAdmin('${tipo}', '${prodIdEsc}')" title="Eliminar producto">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>` : ''}
                `;

                if (imgSegura) {
                    const imgWrap = productCard.querySelector('.producto-imagen');
                    if (imgWrap) {
                        imgWrap.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            abrirVisorFotos([imgSegura], 0, producto.nombre);
                        });
                    }
                }
                productosGrid.appendChild(productCard);
            });

            catBlock.appendChild(categoryDiv);
            catBlock.appendChild(productosGrid);
            container.appendChild(catBlock);

            if (modoAdmin && typeof Sortable !== 'undefined') {
                const sp = new Sortable(productosGrid, {
                    group: 'productos_grid_' + tipo,
                    animation: 180,
                    filter: 'button, .producto-card-actions, .producto-imagen',
                    preventOnFilter: false,
                    onEnd: function(evt) {
                        sincronizarOrdenProductosDesdeDOM(tipo, evt.from, evt.to);
                        marcarCambiosPendientes();
                    }
                });
                sortablesArr.push(sp);
            }
        });

        if (modoAdmin && typeof Sortable !== 'undefined') {
            const sc = new Sortable(container, {
                animation: 180,
                handle: '.category-separator',
                filter: 'button',
                preventOnFilter: false,
                onEnd: function() {
                    reordenarCategoriasDesdeDOM(tipo);
                    marcarCambiosPendientes();
                }
            });
            if (esEPP) {
                sortableCatsEPP = sc;
                sortablesProdsEPP = sortablesArr;
            } else {
                sortableCatsGeneral = sc;
                sortablesProdsGeneral = sortablesArr;
            }
        }

        if (esEPP) configurarBuscadorEPP();
        else configurarBuscadorGeneral();

        aplicarFiltrosYBusquedaCatalogo(tipo);
    }

    function mostrarInventarioGeneral() {
        renderizarCatalogoTarjetas('general');
    }

    function mostrarInventarioEPP() {
        renderizarCatalogoTarjetas('epp');
    }

    function toggleCategoriaBlock(btn) {
        const block = btn.closest('.cat-block');
        if (block) block.classList.toggle('collapsed');
    }

    function toggleTodasCategorias(tipo, expandir) {
        const containerId = tipo === 'epp' ? 'productosEPPContainer' : 'productosContainer';
        document.querySelectorAll(`#${containerId} .cat-block`).forEach(el => {
            el.classList.toggle('collapsed', !expandir);
        });
    }

    function sincronizarOrdenProductosDesdeDOM(tipo, fromGrid, toGrid) {
        const listaActual = getListaCatalogo(tipo);
        const mapa = {};
        listaActual.forEach(c => c.productos.forEach(p => { mapa[p.id] = p; }));

        const actualizarGrid = (gridEl) => {
            if (!gridEl) return;
            const catId = gridEl.getAttribute('data-categoria-id');
            const cat = listaActual.find(c => c.id === catId);
            if (!cat) return;
            const nuevos = [];
            gridEl.querySelectorAll('.producto-card').forEach(el => {
                const p = mapa[el.getAttribute('data-producto-id')];
                if (p) nuevos.push(p);
            });
            cat.productos = nuevos;
            const badge = gridEl.closest('.cat-block')?.querySelector('.cat-count-badge');
            if (badge) badge.textContent = String(nuevos.length);
        };

        actualizarGrid(fromGrid);
        if (toGrid && toGrid !== fromGrid) actualizarGrid(toGrid);
        actualizarStatsProductosAdmin(tipo);
    }

    function reordenarCategoriasDesdeDOM(tipo) {
        const listaActual = getListaCatalogo(tipo);
        const containerId = tipo === 'epp' ? 'productosEPPContainer' : 'productosContainer';
        const nuevas = [];
        document.querySelectorAll(`#${containerId} > .cat-block`).forEach(el => {
            const c = listaActual.find(cat => cat.id === el.getAttribute('data-categoria-id'));
            if (c) nuevas.push(c);
        });
        setListaCatalogo(tipo, nuevas);
    }

    function configurarBuscadorGeneral() {
        const buscador = document.getElementById('buscadorGeneral');
        if (!buscador || buscador.dataset.bound === '1') return;
        buscador.dataset.bound = '1';
        buscador.addEventListener('input', () => aplicarFiltrosYBusquedaCatalogo('general'));
    }

    function configurarBuscadorEPP() {
        const buscador = document.getElementById('buscadorEPP');
        if (!buscador || buscador.dataset.bound === '1') return;
        buscador.dataset.bound = '1';
        buscador.addEventListener('input', () => aplicarFiltrosYBusquedaCatalogo('epp'));
    }

    function aplicarFiltroProductosAdmin(tipo, filtro) {
        if (tipo === 'epp') filtroAdminEPP = filtro;
        else filtroAdminGeneral = filtro;
        const contId = tipo === 'epp' ? 'filtros-productos-epp' : 'filtros-productos-general';
        document.querySelectorAll(`#${contId} .filter-chip`).forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filtro);
        });
        aplicarFiltrosYBusquedaCatalogo(tipo);
    }

    function aplicarFiltrosYBusquedaCatalogo(tipo) {
        const esEPP = tipo === 'epp';
        const buscador = document.getElementById(esEPP ? 'buscadorEPP' : 'buscadorGeneral');
        const container = document.getElementById(esEPP ? 'productosEPPContainer' : 'productosContainer');
        if (!container) return;

        const texto = (buscador ? buscador.value : '').trim().toLowerCase();
        const filtro = modoAdmin ? (esEPP ? filtroAdminEPP : filtroAdminGeneral) : 'todos';
        const hayFiltro = texto !== '' || filtro !== 'todos';

        // Desactivar Sortable mientras se filtra para no alterar el orden real
        const sc = esEPP ? sortableCatsEPP : sortableCatsGeneral;
        const sps = esEPP ? sortablesProdsEPP : sortablesProdsGeneral;
        if (sc) sc.option('disabled', hayFiltro);
        sps.forEach(s => s.option('disabled', hayFiltro));

        const listaDatos = modoAdmin ? getListaCatalogo(tipo) : (esEPP ? productosEPP : inventarioGeneral);

        const blocks = container.querySelectorAll(':scope > .cat-block');
        blocks.forEach((catEl, idx) => {
            const catId = catEl.getAttribute('data-categoria-id');
            const catObj = listaDatos.find(c => c.id === catId) || listaDatos[idx];
            if (!catObj) return;

            const catCoincide = texto !== '' && (catObj.nombre || '').toLowerCase().includes(texto);
            let visibles = 0;

            const cards = catEl.querySelectorAll('.producto-card');
            cards.forEach((cardEl, pIdx) => {
                const prodId = cardEl.getAttribute('data-producto-id');
                const prod = (catObj.productos || []).find(p => p.id === prodId) || (catObj.productos || [])[pIdx];
                if (!prod) return;

                const pasaTexto = texto === '' || (prod.nombre || '').toLowerCase().includes(texto) || catCoincide;
                let pasaFiltro = true;
                if (filtro === 'agotado') {
                    pasaFiltro = prod.cantidad !== '-' && (parseInt(prod.cantidad, 10) || 0) === 0;
                } else if (filtro === 'bajo') {
                    const n = parseInt(prod.cantidad, 10) || 0;
                    pasaFiltro = prod.cantidad !== '-' && n > 0 && n <= 5;
                } else if (filtro === 'no_medible') {
                    pasaFiltro = prod.cantidad === '-';
                } else if (filtro === 'retornable') {
                    pasaFiltro = Boolean(prod.retornable);
                }

                if (pasaTexto && pasaFiltro) {
                    cardEl.classList.remove('oculto');
                    visibles++;
                } else {
                    cardEl.classList.add('oculto');
                }
            });

            if (!hayFiltro || visibles > 0 || (catCoincide && filtro === 'todos')) {
                catEl.classList.remove('oculto');
                if (hayFiltro) catEl.classList.remove('collapsed');
            } else {
                catEl.classList.add('oculto');
            }
        });
    }

    // =========================================================================
    // CRUD CATEGORÍAS Y PRODUCTOS (MODO ADMINISTRADOR)
    // =========================================================================
    function abrirModalCategoria(tipo) {
        if (!modoAdmin) return;
        contextoModalCatalogo = tipo === 'epp' ? 'epp' : 'general';
        categoriaEditandoId = null;
        document.getElementById('modalCategoriaTitulo').textContent = contextoModalCatalogo === 'epp'
            ? 'Nueva Categoría (EPP + Botiquín)'
            : 'Nueva Categoría';
        document.getElementById('categoriaNombre').value = '';
        modalCategoriaBS.show();
    }

    function abrirModalCategoriaEditar(tipo, categoriaId) {
        if (!modoAdmin) return;
        contextoModalCatalogo = tipo === 'epp' ? 'epp' : 'general';
        const cat = getListaCatalogo(contextoModalCatalogo).find(c => c.id === categoriaId);
        if (!cat) return;
        categoriaEditandoId = categoriaId;
        document.getElementById('modalCategoriaTitulo').textContent = 'Editar Categoría';
        document.getElementById('categoriaNombre').value = cat.nombre;
        modalCategoriaBS.show();
    }

    function guardarCategoriaAdmin() {
        const listaActual = getListaCatalogo(contextoModalCatalogo);
        const nombre = document.getElementById('categoriaNombre').value.trim();
        if (!nombre) {
            Swal.fire('Error', 'El nombre de la categoría es requerido', 'warning');
            return;
        }
        const duplicada = listaActual.some(c =>
            c.id !== categoriaEditandoId && c.nombre.toLowerCase() === nombre.toLowerCase()
        );
        if (duplicada) {
            Swal.fire('Nombre duplicado', `Ya existe una categoría llamada "${escapeHTML(nombre)}".`, 'warning');
            return;
        }

        if (categoriaEditandoId) {
            const cat = listaActual.find(c => c.id === categoriaEditandoId);
            if (cat) cat.nombre = nombre;
            categoriaEditandoId = null;
        } else {
            listaActual.push({
                id: `cat_${contextoModalCatalogo}_` + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
                nombre: nombre,
                productos: []
            });
        }

        modalCategoriaBS.hide();
        sincronizarVistasDesdeCatalogo();
        marcarCambiosPendientes();
    }

    function eliminarCategoriaAdmin(tipo, categoriaId) {
        if (!modoAdmin) return;
        const listaActual = getListaCatalogo(tipo);
        const cat = listaActual.find(c => c.id === categoriaId);
        if (!cat) return;

        Swal.fire({
            title: '¿Eliminar categoría?',
            text: `¿Estás seguro de eliminar "${cat.nombre}"? Sus ${cat.productos.length} producto(s) también se eliminarán.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#e74c3c'
        }).then((res) => {
            if (res.isConfirmed) {
                setListaCatalogo(tipo, listaActual.filter(c => c.id !== categoriaId));
                sincronizarVistasDesdeCatalogo();
                marcarCambiosPendientes();
            }
        });
    }

    function llenarSelectCategoriasModal(tipo, selectedCatId) {
        const sel = document.getElementById('productoCategoriaSelect');
        sel.innerHTML = '';
        getListaCatalogo(tipo).forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.nombre;
            if (c.id === selectedCatId) opt.selected = true;
            sel.appendChild(opt);
        });
    }

    function abrirModalProductoNuevo(tipo, categoriaId) {
        if (!modoAdmin) return;
        contextoModalCatalogo = tipo === 'epp' ? 'epp' : 'general';
        productoEditandoId = null;
        llenarSelectCategoriasModal(contextoModalCatalogo, categoriaId);
        document.getElementById('productoEditandoCategoriaId').value = categoriaId;
        document.getElementById('productoNombre').value = '';
        document.getElementById('productoNombreOriginal').value = '';
        document.getElementById('productoCantidad').value = '0';
        document.getElementById('productoCantidadOriginal').value = '0';
        document.getElementById('productoRetornable').checked = false;
        document.getElementById('productoImagenUrl').value = '';
        document.getElementById('productoImagenFile').value = '';
        actualizarBloqueImagenProducto('');
        imagenSeleccionada = null;
        imagenCambiada = false;
        imagenActualUrl = '';
        document.getElementById('modalProductoTitulo').textContent = 'Agregar Producto';
        modalProductoBS.show();
    }

    function abrirModalProductoEditar(tipo, productoId) {
        if (!modoAdmin) return;
        contextoModalCatalogo = tipo === 'epp' ? 'epp' : 'general';
        const listaActual = getListaCatalogo(contextoModalCatalogo);
        let prodEncontrado = null, catEncontrada = null;
        for (const cat of listaActual) {
            const p = cat.productos.find(x => x.id === productoId);
            if (p) { prodEncontrado = p; catEncontrada = cat; break; }
        }
        if (!prodEncontrado) return;

        productoEditandoId = productoId;
        llenarSelectCategoriasModal(contextoModalCatalogo, catEncontrada.id);
        document.getElementById('productoEditandoCategoriaId').value = catEncontrada.id;
        document.getElementById('productoNombre').value = prodEncontrado.nombre;
        document.getElementById('productoNombreOriginal').value = prodEncontrado.nombre;
        document.getElementById('productoCantidad').value = prodEncontrado.cantidad === '-' ? '-' : prodEncontrado.cantidad;
        document.getElementById('productoCantidadOriginal').value = prodEncontrado.cantidad === '-' ? '-1' : prodEncontrado.cantidad;
        document.getElementById('productoRetornable').checked = Boolean(prodEncontrado.retornable);
        document.getElementById('productoImagenFile').value = '';

        imagenSeleccionada = null;
        imagenCambiada = false;
        const urlInput = document.getElementById('productoImagenUrl');

        if (prodEncontrado.imagen && prodEncontrado.imagen.startsWith('__PENDIENTE__') && prodEncontrado.imagenPreview) {
            actualizarBloqueImagenProducto(prodEncontrado.imagenPreview);
            imagenActualUrl = prodEncontrado.imagenPreview;
            urlInput.value = '';
        } else if (prodEncontrado.imagen && !prodEncontrado.imagen.startsWith('__PENDIENTE__')) {
            const srcNorm = normalizarUrlImagen(prodEncontrado.imagen);
            actualizarBloqueImagenProducto(srcNorm || prodEncontrado.imagen);
            imagenActualUrl = prodEncontrado.imagen;
            urlInput.value = prodEncontrado.imagen;
        } else {
            actualizarBloqueImagenProducto('');
            imagenActualUrl = '';
            urlInput.value = '';
        }

        document.getElementById('modalProductoTitulo').textContent = 'Editar Producto';
        modalProductoBS.show();
    }

    function actualizarBloqueImagenProducto(srcUrl) {
        const previewContainer = document.getElementById('imagePreviewContainer');
        const previewImg = document.getElementById('imagePreview');
        const bloque = document.getElementById('bloqueImagenProducto');
        const tiene = Boolean(srcUrl && String(srcUrl).trim());
        if (previewImg) previewImg.src = tiene ? srcUrl : '';
        if (previewContainer) previewContainer.style.display = tiene ? 'flex' : 'none';
        if (window.PibrisaUI && bloque) {
            window.PibrisaUI.syncEvidenceBlock(bloque, tiene ? 1 : 0);
        }
    }

    function configurarDragAndDropImagen() {
        const bloque = document.getElementById('bloqueImagenProducto');
        const dropzone = document.getElementById('dropzone');
        if (!bloque) return;
        if (window.PibrisaUI && typeof window.PibrisaUI.bindEvidenceDropzone === 'function') {
            window.PibrisaUI.bindEvidenceDropzone(bloque, (files) => handleFileSelect(files));
        }
        if (dropzone && !dropzone.__pbClickBound) {
            dropzone.__pbClickBound = true;
            dropzone.addEventListener('click', () => document.getElementById('productoImagenFile').click());
        }
    }

    function handleFileSelect(files) {
        if (!files || files.length === 0) return;
        const file = files[0];
        if (!file.type.startsWith('image/')) {
            Swal.fire('Error', 'Selecciona una imagen válida (JPG, PNG, WEBP, GIF)', 'warning');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            Swal.fire('Error', 'La imagen no puede superar los 5MB', 'warning');
            return;
        }
        imagenSeleccionada = file;
        imagenCambiada = true;
        const reader = new FileReader();
        reader.onload = e => {
            actualizarBloqueImagenProducto(e.target.result);
            document.getElementById('productoImagenUrl').value = '';
        };
        reader.readAsDataURL(file);
    }

    function onUrlImagenInput() {
        const url = document.getElementById('productoImagenUrl').value.trim();
        imagenSeleccionada = null;
        document.getElementById('productoImagenFile').value = '';
        imagenCambiada = true;
        actualizarBloqueImagenProducto(normalizarUrlImagen(url) || url);
    }

    function limpiarImagenSeleccionada() {
        imagenSeleccionada = null;
        imagenActualUrl = '';
        imagenCambiada = true;
        document.getElementById('productoImagenFile').value = '';
        document.getElementById('productoImagenUrl').value = '';
        actualizarBloqueImagenProducto('');
    }

    function guardarProductoAdmin() {
        const listaActual = getListaCatalogo(contextoModalCatalogo);
        const origenCatId = document.getElementById('productoEditandoCategoriaId').value;
        const destinoCatId = document.getElementById('productoCategoriaSelect').value || origenCatId;
        const nombre = document.getElementById('productoNombre').value.trim();
        const nombreOriginal = document.getElementById('productoNombreOriginal').value;
        let cantidad = document.getElementById('productoCantidad').value.trim();
        const imagenUrlInput = document.getElementById('productoImagenUrl').value.trim();
        const retornable = document.getElementById('productoRetornable').checked;
        const cantidadOriginal = document.getElementById('productoCantidadOriginal').value;

        if (!nombre) {
            Swal.fire('Error', 'El nombre del producto es requerido', 'warning');
            return;
        }
        if (nombre.startsWith('-')) {
            Swal.fire('Nombre no válido', 'Un producto no puede iniciar con "-" porque ese prefijo identifica categorías.', 'warning');
            return;
        }

        const esEdicion = productoEditandoId !== null;
        for (const cat of listaActual) {
            for (const prod of cat.productos) {
                if (esEdicion && prod.id === productoEditandoId) continue;
                if (prod.nombre.toLowerCase() === nombre.toLowerCase()) {
                    Swal.fire({
                        title: 'Nombre duplicado',
                        html: `El producto <strong>"${escapeHTML(nombre)}"</strong> ya existe en la categoría <strong>"${escapeHTML(cat.nombre)}"</strong>.`,
                        icon: 'warning'
                    });
                    return;
                }
            }
        }

        if (cantidad !== '-' && (isNaN(parseInt(cantidad, 10)) || parseInt(cantidad, 10) < 0)) {
            cantidad = '0';
        }

        const catDestino = listaActual.find(c => c.id === destinoCatId);
        const catOrigen = listaActual.find(c => c.id === origenCatId);
        if (!catDestino) {
            Swal.fire('Error', 'Categoría no encontrada', 'error');
            return;
        }

        const estabaNormal = esEdicion && cantidadOriginal !== '-1' && parseInt(cantidadOriginal, 10) > 0;
        const ahoraNoMedible = cantidad === '-';

        const ejecutar = () => {
            if (imagenSeleccionada) {
                const reader = new FileReader();
                reader.onloadend = () => {
                    aplicarGuardadoProductoAdmin(catOrigen, catDestino, {
                        nombre, nombreOriginal, cantidad,
                        imagenFinal: '__PENDIENTE__' + Date.now(),
                        imagenPreview: reader.result,
                        imagenPendiente: { file: imagenSeleccionada, preview: reader.result },
                        retornable, esEdicion
                    });
                };
                reader.readAsDataURL(imagenSeleccionada);
            } else {
                let urlFinal = '';
                let prevFinal = '';
                let pendFinal = null;

                if (imagenUrlInput) {
                    urlFinal = imagenUrlInput;
                    prevFinal = imagenUrlInput;
                } else if (!imagenCambiada && esEdicion) {
                    const prodPrev = catOrigen?.productos.find(p => p.id === productoEditandoId);
                    if (prodPrev) {
                        urlFinal = prodPrev.imagen || '';
                        prevFinal = prodPrev.imagenPreview || '';
                        pendFinal = prodPrev.imagenPendiente || null;
                    }
                }

                aplicarGuardadoProductoAdmin(catOrigen, catDestino, {
                    nombre, nombreOriginal, cantidad,
                    imagenFinal: urlFinal,
                    imagenPreview: prevFinal,
                    imagenPendiente: pendFinal,
                    retornable, esEdicion
                });
            }
        };

        if (esEdicion && estabaNormal && ahoraNoMedible) {
            Swal.fire({
                title: '¡Advertencia!',
                html: `Estás cambiando <strong>${escapeHTML(nombre)}</strong> de ${escapeHTML(cantidadOriginal)} unidades a <strong>No medible (-)</strong>.<br>Se perderá el registro de esa cantidad.`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Sí, cambiar',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: '#e74c3c'
            }).then(r => { if (r.isConfirmed) ejecutar(); });
        } else {
            ejecutar();
        }
    }

    function aplicarGuardadoProductoAdmin(catOrigen, catDestino, datos) {
        const cantParsed = datos.cantidad === '-' ? '-' : parseInt(datos.cantidad, 10);

        if (datos.esEdicion && productoEditandoId) {
            const idxOrigen = catOrigen.productos.findIndex(p => p.id === productoEditandoId);
            if (idxOrigen !== -1) {
                const actualizado = {
                    ...catOrigen.productos[idxOrigen],
                    nombre: datos.nombre,
                    cantidad: cantParsed,
                    imagen: datos.imagenFinal,
                    imagenPreview: datos.imagenPreview,
                    imagenPendiente: datos.imagenPendiente,
                    retornable: datos.retornable,
                    nombreOriginal: datos.nombreOriginal
                };
                if (catOrigen.id === catDestino.id) {
                    catOrigen.productos[idxOrigen] = actualizado;
                } else {
                    catOrigen.productos.splice(idxOrigen, 1);
                    catDestino.productos.push(actualizado);
                }
            }
        } else {
            catDestino.productos.push({
                id: `prod_${contextoModalCatalogo}_` + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
                nombre: datos.nombre,
                cantidad: cantParsed,
                imagen: datos.imagenFinal,
                imagenPreview: datos.imagenPreview,
                imagenPendiente: datos.imagenPendiente,
                retornable: datos.retornable,
                nombreOriginal: datos.nombreOriginal
            });
        }

        modalProductoBS.hide();
        sincronizarVistasDesdeCatalogo();
        marcarCambiosPendientes();
    }

    function eliminarProductoAdmin(tipo, productoId) {
        if (!modoAdmin) return;
        const listaActual = getListaCatalogo(tipo);
        let catEncontrada = null, prodEncontrado = null;
        for (const cat of listaActual) {
            const p = cat.productos.find(x => x.id === productoId);
            if (p) { catEncontrada = cat; prodEncontrado = p; break; }
        }
        if (!prodEncontrado) return;

        Swal.fire({
            title: '¿Eliminar producto?',
            text: `¿Estás seguro de eliminar "${prodEncontrado.nombre}"?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#e74c3c'
        }).then(r => {
            if (r.isConfirmed) {
                catEncontrada.productos = catEncontrada.productos.filter(p => p.id !== productoId);
                sincronizarVistasDesdeCatalogo();
                marcarCambiosPendientes();
            }
        });
    }

    function serializarCatalogoBorrador(lista) {
        return (lista || []).map(cat => ({
            ...cat,
            productos: (cat.productos || []).map(p => {
                const copia = { ...p };
                delete copia.imagenPendiente;
                return copia;
            })
        }));
    }

    function guardarBorradorPendienteSession() {
        try {
            sessionStorage.setItem(SS_UNSAVED_DRAFT_KEY, JSON.stringify({
                ts: Date.now(),
                categorias: serializarCatalogoBorrador(categoriasAdmin),
                categoriasEPP: serializarCatalogoBorrador(categoriasEPPAdmin)
            }));
        } catch (e) {}
    }

    function limpiarBorradorPendienteSession() {
        try { sessionStorage.removeItem(SS_UNSAVED_DRAFT_KEY); } catch (e) {}
    }

    function marcarCambiosPendientes() {
        const eraLimpio = !hayCambiosPendientesProductos;
        hayCambiosPendientesProductos = true;
        guardarBorradorPendienteSession();
        if (eraLimpio && !unsavedHistoryGuardActive) {
            try {
                history.pushState({ pbUnsavedGuard: true }, '', window.location.href);
                unsavedHistoryGuardActive = true;
            } catch (e) {}
        }
        const ind = document.getElementById('pendingChangesIndicator');
        if (ind && modoAdmin) ind.style.display = 'flex';
        document.querySelectorAll('.btn-guardar-catalogo').forEach(btn => {
            btn.classList.add('btn-guardar-pendiente');
            btn.innerHTML = '<i class="fas fa-save me-2"></i> ¡Guardar Cambios!';
        });
    }

    function cambiosGuardadosExitosamente() {
        hayCambiosPendientesProductos = false;
        limpiarBorradorPendienteSession();
        const ind = document.getElementById('pendingChangesIndicator');
        if (ind) ind.style.display = 'none';
        document.querySelectorAll('.btn-guardar-catalogo').forEach(btn => {
            btn.classList.remove('btn-guardar-pendiente');
            btn.innerHTML = '<i class="fas fa-save me-2"></i> Guardar Cambios';
        });
    }

    async function confirmarCambiosSinGuardar({ titulo, texto, textoDescartar, alContinuar, alCancelar }) {
        const res = await Swal.fire({
            title: titulo || 'Tienes cambios sin guardar',
            text: texto || 'Hay modificaciones pendientes en el catálogo de productos. ¿Qué deseas hacer?',
            icon: 'warning',
            showDenyButton: true,
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-save me-1"></i> Guardar cambios',
            denyButtonText: textoDescartar || 'Continuar sin guardar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#2ecc71',
            denyButtonColor: '#e74c3c',
            cancelButtonColor: '#6c757d'
        });

        if (res.isConfirmed) {
            await guardarCambiosCatalogo();
            if (!hayCambiosPendientesProductos && typeof alContinuar === 'function') {
                await alContinuar();
            } else if (typeof alCancelar === 'function') {
                alCancelar();
            }
        } else if (res.isDenied) {
            cambiosGuardadosExitosamente();
            if (typeof alContinuar === 'function') {
                await alContinuar();
            }
        } else if (typeof alCancelar === 'function') {
            alCancelar();
        }
    }

    async function verificarBorradorPendienteAlIniciar() {
        if (!modoAdmin) return;
        let raw = null;
        try { raw = sessionStorage.getItem(SS_UNSAVED_DRAFT_KEY); } catch (e) {}
        if (!raw) return;

        let draft = null;
        try { draft = JSON.parse(raw); } catch (e) { limpiarBorradorPendienteSession(); return; }
        if (!draft || (!Array.isArray(draft.categorias) && !Array.isArray(draft.categoriasEPP))) {
            limpiarBorradorPendienteSession();
            return;
        }

        const res = await Swal.fire({
            title: 'Cambios sin guardar',
            text: 'Se detectaron cambios pendientes del catálogo antes de recargar la página. ¿Deseas restaurarlos o descartarlos?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-undo me-1"></i> Restaurar cambios',
            cancelButtonText: 'Descartar',
            confirmButtonColor: '#2C73D2',
            cancelButtonColor: '#e74c3c',
            allowOutsideClick: false
        });

        if (res.isConfirmed) {
            if (Array.isArray(draft.categorias)) {
                categoriasAdmin = draft.categorias;
                asegurarIdsLista(categoriasAdmin, 'g');
            }
            if (Array.isArray(draft.categoriasEPP)) {
                categoriasEPPAdmin = draft.categoriasEPP;
                asegurarIdsLista(categoriasEPPAdmin, 'e');
            }
            sincronizarVistasDesdeCatalogo();
            marcarCambiosPendientes();
            Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: 'Cambios restaurados. Recuerda guardarlos.', showConfirmButton: false, timer: 2400 });
        } else {
            limpiarBorradorPendienteSession();
        }
    }

    // Interceptar atajos de recarga (F5 / Ctrl+R / Cmd+R) con nuestro mensaje propio
    window.addEventListener('keydown', (e) => {
        if (!hayCambiosPendientesProductos) return;
        const esRecarga = e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r');
        if (!esRecarga) return;
        e.preventDefault();
        confirmarCambiosSinGuardar({
            titulo: '¿Volver a cargar la página?',
            texto: 'Tienes cambios sin guardar en el catálogo. Si recargas sin guardar se perderán.',
            textoDescartar: 'Recargar sin guardar',
            alContinuar: () => window.location.reload()
        });
    });

    // Interceptar botón Atrás del navegador con nuestro mensaje propio
    window.addEventListener('popstate', () => {
        if (!hayCambiosPendientesProductos) {
            unsavedHistoryGuardActive = false;
            return;
        }
        confirmarCambiosSinGuardar({
            titulo: '¿Salir sin guardar?',
            texto: 'Tienes cambios sin guardar en el catálogo de productos. ¿Qué deseas hacer?',
            textoDescartar: 'Salir sin guardar',
            alContinuar: () => {
                unsavedHistoryGuardActive = false;
                history.back();
            },
            alCancelar: () => {
                try { history.pushState({ pbUnsavedGuard: true }, '', window.location.href); } catch (e) {}
            }
        });
    });

    async function subirImagenSiNecesaria(file, nombreProducto) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = function() {
                const base64Data = reader.result.split(',')[1];
                $.ajax({
                    url: URL_PRODUCTOS_GUARDAR,
                    method: 'POST',
                    data: {
                        accion: 'subirImagen',
                        nombreProducto: nombreProducto,
                        imagenBase64: base64Data,
                        tipoArchivo: file.type
                    },
                    dataType: 'json',
                    success: (res) => (res.status === 'success' && res.url) ? resolve(res.url) : reject(new Error(res.message || 'Error subiendo imagen')),
                    error: (_, __, err) => reject(new Error(err || 'Error de red al subir imagen'))
                });
            };
            reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen'));
            reader.readAsDataURL(file);
        });
    }

    async function procesarImagenesLista(listaClonada, listaOriginal) {
        for (let i = 0; i < listaClonada.length; i++) {
            for (let j = 0; j < listaClonada[i].productos.length; j++) {
                const prod = listaClonada[i].productos[j];
                const orig = listaOriginal[i].productos[j];
                if (prod.imagen && prod.imagen.startsWith('__PENDIENTE__') && orig.imagenPendiente?.file) {
                    const urlImagen = await subirImagenSiNecesaria(orig.imagenPendiente.file, prod.nombre);
                    prod.imagen = urlImagen;
                    prod.imagenPreview = urlImagen;
                    prod.imagenPendiente = null;
                    orig.imagen = urlImagen;
                    orig.imagenPreview = urlImagen;
                    orig.imagenPendiente = null;
                }
                delete prod.imagenPendiente;
                delete prod.imagenPreview;
            }
        }
    }

    async function guardarCambiosCatalogo(forzado = false) {
        if (!modoAdmin) return;
        if (!navigator.onLine) {
            Swal.fire('Sin conexión', 'Necesitas conexión a internet para guardar cambios del catálogo.', 'warning');
            return;
        }
        if (imagenSubiendo) return;

        showLoading();
        imagenSubiendo = true;

        try {
            const catsG = JSON.parse(JSON.stringify(categoriasAdmin));
            const catsE = JSON.parse(JSON.stringify(categoriasEPPAdmin));

            await procesarImagenesLista(catsG, categoriasAdmin);
            await procesarImagenesLista(catsE, categoriasEPPAdmin);

            const result = await $.ajax({
                url: URL_PRODUCTOS_GUARDAR,
                type: 'POST',
                data: {
                    accion: forzado ? 'guardarProductosForzado' : 'guardarProductos',
                    categorias: JSON.stringify(catsG),
                    nombresOriginales: JSON.stringify(productosOriginales),
                    categoriasEPP: JSON.stringify(catsE),
                    nombresOriginalesEPP: JSON.stringify(productosOriginalesEPP)
                },
                dataType: 'json',
                timeout: 45000
            });

            hideLoading();
            imagenSubiendo = false;

            if (result.status === 'warning') {
                const lista = (result.productosConHistorial || []).map(p => `• ${escapeHTML(p)}`).join('<br>');
                const conf = await Swal.fire({
                    title: 'Productos con historial',
                    html: `Los siguientes productos tienen historial en Requisiciones:<br><br><div style="text-align:left;max-height:180px;overflow:auto;">${lista}</div><br>¿Eliminarlos del inventario conservando su historial?`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Sí, continuar',
                    cancelButtonText: 'Cancelar',
                    confirmButtonColor: '#e74c3c'
                });
                if (conf.isConfirmed) await guardarCambiosCatalogo(true);
                return;
            }

            if (result.status === 'success') {
                categoriasAdmin = JSON.parse(JSON.stringify(catsG));
                categoriasEPPAdmin = JSON.parse(JSON.stringify(catsE));
                asegurarIdsLista(categoriasAdmin, 'g');
                asegurarIdsLista(categoriasEPPAdmin, 'e');
                productosOriginales = JSON.parse(JSON.stringify(categoriasAdmin));
                productosOriginalesEPP = JSON.parse(JSON.stringify(categoriasEPPAdmin));
                guardarCacheCatalogoLocal();
                cambiosGuardadosExitosamente();
                sincronizarVistasDesdeCatalogo();
                Swal.fire('Éxito', result.message || 'Los cambios se guardaron correctamente', 'success');
            } else {
                Swal.fire('Error', result.message || 'No se pudieron guardar los cambios', 'error');
            }
        } catch (err) {
            hideLoading();
            imagenSubiendo = false;
            Swal.fire('Error', 'Error al guardar: ' + (err.message || err.statusText || 'Conexión'), 'error');
        }
    }

    // =========================================================================
    // HISTORIAL DE RECEPCIONES (SOLO LECTURA, SIN MODO ADMIN)
    // =========================================================================
    function obtenerOrigenProductoPorNombre(nombreProducto) {
        const n = (nombreProducto || '').trim().toLowerCase();
        for (const cat of categoriasAdmin) {
            if ((cat.productos || []).some(p => (p.nombre || '').trim().toLowerCase() === n)) return 'general';
        }
        for (const cat of categoriasEPPAdmin) {
            if ((cat.productos || []).some(p => (p.nombre || '').trim().toLowerCase() === n)) return 'epp';
        }
        return 'general';
    }

    function normalizarItemsRecepcion(rec) {
        if (Array.isArray(rec.items) && rec.items.length > 0) return rec.items;
        const prods = rec.producto ? String(rec.producto).split(';').map(s => s.trim()).filter(Boolean) : [];
        const cants = rec.cantidad !== undefined ? String(rec.cantidad).split(';').map(s => s.trim()) : [];
        return prods.map((p, idx) => ({ producto: p, cantidad: cants[idx] ?? '' }));
    }

    function obtenerFilasPlanasRecepciones(datos) {
        const filas = [];
        (datos || []).forEach(rec => {
            const items = normalizarItemsRecepcion(rec);
            items.forEach(it => {
                const nombreProd = it.producto || '-';
                filas.push({
                    fecha: rec.fecha || '-',
                    producto: nombreProd,
                    cantidad: it.cantidad !== undefined ? it.cantidad : '',
                    origen: it.origen || obtenerOrigenProductoPorNombre(nombreProd)
                });
            });
        });
        return filas;
    }

    function aplicarFiltroOrigenRec(origen) {
        filtroOrigenRec = origen;
        document.querySelectorAll('#filtros-rec-origen .filter-chip').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.origen === origen);
        });
        filtrarHistorialRecepciones();
    }

    function filtrarHistorialRecepciones() {
        const input = document.getElementById('buscarRecepcion');
        const q = (input ? input.value : '').trim().toLowerCase();
        const todas = obtenerFilasPlanasRecepciones(historialRecepciones);

        const filtradas = todas.filter(fila => {
            if (filtroOrigenRec !== 'todos' && fila.origen !== filtroOrigenRec) return false;
            if (!q) return true;
            return (fila.fecha && String(fila.fecha).toLowerCase().includes(q)) ||
                   (fila.producto && String(fila.producto).toLowerCase().includes(q));
        });

        historialRecepcionesFiltrado = filtradas;
        mostrarHistorialRecepcionesFilas(filtradas);
        if (subSeccionInventarioActual === 'recepciones') {
            actualizarBadgeInventarioGeneral();
        }
    }

    function mostrarHistorialRecepcionesFilas(filas) {
        const tbody = document.querySelector('#tabla-recepciones-historial tbody');
        const totalEl = document.getElementById('totalRegistrosRecepciones');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (!filas || filas.length === 0) {
            tbody.innerHTML = `<tr><td colspan="3" style="padding:30px; color:#999; text-align:center;"><i class="fas fa-inbox" style="font-size:2rem; display:block; margin-bottom:10px; color:#ccc;"></i>No hay recepciones registradas</td></tr>`;
            if (totalEl) totalEl.textContent = '0';
            return;
        }

        filas.forEach(fila => {
            const badge = fila.origen === 'epp'
                ? '<span class="badge-origen epp ms-1">EPP</span>'
                : '<span class="badge-origen general ms-1">General</span>';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="text-align:center; white-space:nowrap;">${escapeHTML(fila.fecha)}</td>
                <td style="text-align:left; font-weight:600;">${escapeHTML(fila.producto)} ${badge}</td>
                <td style="text-align:center; font-weight:700;">${escapeHTML(String(fila.cantidad))}</td>
            `;
            tbody.appendChild(tr);
        });
        if (totalEl) totalEl.textContent = String(filas.length);
    }

    // =========================================================================
    // REGISTRAR RECEPCIÓN Y SINCRONIZACIÓN OFFLINE (SOLO ADMIN)
    // =========================================================================
    function prepararSubtabRegistrarRecepcion() {
        if (!modoAdmin) return;
        const fechaEl = document.getElementById('recepcionFecha');
        if (fechaEl && !fechaEl.value) {
            const hoy = new Date();
            fechaEl.value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
        }
        actualizarTablaRecepcionesBorrador();
    }

    function obtenerListaPlanaProductos() {
        const lista = [];
        categoriasAdmin.forEach(cat => {
            (cat.productos || []).forEach(p => {
                lista.push({
                    nombre: p.nombre,
                    cantidad: p.cantidad,
                    imagen: (p.imagen && !p.imagen.startsWith('__PENDIENTE__')) ? normalizarUrlImagen(p.imagen) : (p.imagenPreview || ''),
                    categoria: cat.nombre,
                    origen: 'general'
                });
            });
        });
        categoriasEPPAdmin.forEach(cat => {
            (cat.productos || []).forEach(p => {
                lista.push({
                    nombre: p.nombre,
                    cantidad: p.cantidad,
                    imagen: (p.imagen && !p.imagen.startsWith('__PENDIENTE__')) ? normalizarUrlImagen(p.imagen) : (p.imagenPreview || ''),
                    categoria: cat.nombre,
                    origen: 'epp'
                });
            });
        });
        return lista;
    }

    function configurarAutocompleteRecepcion() {
        const input = document.getElementById('recepcionProducto');
        const listEl = document.getElementById('autocompleteRecepcion');
        if (!input || !listEl || input.dataset.bound === '1') return;
        input.dataset.bound = '1';

        const renderList = () => {
            const term = input.value.trim().toLowerCase();
            const todos = obtenerListaPlanaProductos();
            acRecepcionLista = todos.filter(p => p.nombre.toLowerCase().includes(term)).slice(0, 45);

            if (acRecepcionLista.length === 0) {
                listEl.innerHTML = `<div class="p-2 text-center text-muted small">Sin coincidencias</div>`;
            } else {
                listEl.innerHTML = acRecepcionLista.map((p, idx) => {
                    const noMedible = p.cantidad === '-';
                    const imgHtml = p.imagen
                        ? `<img src="${escapeHTML(p.imagen)}" onerror="this.style.display='none'" loading="lazy" decoding="async">`
                        : `<i class="fas fa-box text-muted"></i>`;
                    const origenBadge = p.origen === 'epp'
                        ? `<span class="badge-origen epp">EPP</span>`
                        : `<span class="badge-origen general">General</span>`;
                    return `
                        <div class="autocomplete-item ${noMedible ? 'disabled-item' : ''}" data-idx="${idx}">
                            <div class="ac-left">
                                ${imgHtml}
                                <span class="text-truncate">${escapeHTML(p.nombre)}</span>
                                ${origenBadge}
                            </div>
                            <span class="ac-stock ${noMedible ? 'text-muted' : ''}">
                                ${noMedible ? 'No medible' : 'Stock: ' + escapeHTML(String(p.cantidad))}
                            </span>
                        </div>`;
                }).join('');

                listEl.querySelectorAll('.autocomplete-item').forEach(el => {
                    el.addEventListener('click', () => {
                        seleccionarAutocompleteRecepcion(parseInt(el.dataset.idx, 10));
                    });
                });
            }
            listEl.classList.add('active');
            acRecepcionIdx = -1;
        };

        input.addEventListener('input', renderList);
        input.addEventListener('focus', renderList);
        input.addEventListener('keydown', (e) => {
            if (!listEl.classList.contains('active')) return;
            const items = listEl.querySelectorAll('.autocomplete-item:not(.disabled-item)');
            if (items.length === 0) return;
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                acRecepcionIdx = Math.min(acRecepcionIdx + 1, items.length - 1);
                items.forEach((it, i) => it.classList.toggle('highlighted', i === acRecepcionIdx));
                items[acRecepcionIdx].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                acRecepcionIdx = Math.max(acRecepcionIdx - 1, 0);
                items.forEach((it, i) => it.classList.toggle('highlighted', i === acRecepcionIdx));
                items[acRecepcionIdx].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter' && acRecepcionIdx >= 0) {
                e.preventDefault();
                seleccionarAutocompleteRecepcion(parseInt(items[acRecepcionIdx].dataset.idx, 10));
            } else if (e.key === 'Escape') {
                listEl.classList.remove('active');
            }
        });

        document.addEventListener('click', (e) => {
            const wrap = input.closest('.autocomplete-wrapper');
            if (wrap && !wrap.contains(e.target)) listEl.classList.remove('active');
        });
    }

    function seleccionarAutocompleteRecepcion(idx) {
        const item = acRecepcionLista[idx];
        if (!item) return;
        if (item.cantidad === '-') {
            Swal.fire('No medible', `El producto "${item.nombre}" es no medible y no admite recepciones.`, 'info');
            return;
        }
        document.getElementById('recepcionProducto').value = item.nombre;
        recepcionOrigenSeleccionado = item.origen;
        document.getElementById('autocompleteRecepcion').classList.remove('active');
        document.getElementById('recepcionCantidad').focus();
    }

    function agregarRecepcionPendiente() {
        const productoNombre = document.getElementById('recepcionProducto').value.trim();
        const cantidad = parseInt(document.getElementById('recepcionCantidad').value, 10);

        if (!productoNombre) { Swal.fire('Error', 'Selecciona un producto válido', 'warning'); return; }
        if (isNaN(cantidad) || cantidad <= 0) { Swal.fire('Error', 'La cantidad debe ser mayor a 0', 'warning'); return; }

        const todos = obtenerListaPlanaProductos();
        const prodObj = todos.find(p => p.nombre === productoNombre && (!recepcionOrigenSeleccionado || p.origen === recepcionOrigenSeleccionado))
                     || todos.find(p => p.nombre === productoNombre);

        if (!prodObj) { Swal.fire('Error', `El producto "${productoNombre}" no existe en el catálogo.`, 'error'); return; }
        if (prodObj.cantidad === '-') { Swal.fire('Error', `El producto "${productoNombre}" es no medible y no admite recepciones.`, 'error'); return; }

        const existente = recepcionesBorrador.find(r => r.producto === prodObj.nombre && r.origen === prodObj.origen);
        if (existente) {
            existente.cantidad += cantidad;
        } else {
            recepcionesBorrador.push({
                producto: prodObj.nombre,
                origen: prodObj.origen,
                stockActual: prodObj.cantidad,
                imagen: prodObj.imagen,
                cantidad: cantidad
            });
        }

        document.getElementById('recepcionProducto').value = '';
        document.getElementById('recepcionCantidad').value = '';
        recepcionOrigenSeleccionado = '';
        actualizarTablaRecepcionesBorrador();
    }

    function actualizarTablaRecepcionesBorrador() {
        const container = document.getElementById('recepcionesPendientesContainer');
        const tbody = document.querySelector('#tabla-recepciones-pendientes tbody');
        if (!container || !tbody) return;

        if (recepcionesBorrador.length === 0) {
            container.style.display = 'none';
            tbody.innerHTML = '';
            actualizarBadgeInventarioGeneral();
            return;
        }

        container.style.display = 'block';
        tbody.innerHTML = '';
        recepcionesBorrador.forEach((rec, index) => {
            const badge = rec.origen === 'epp'
                ? '<span class="badge-origen epp">EPP</span>'
                : '<span class="badge-origen general">General</span>';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>
                    <div class="d-flex align-items-center gap-2 flex-wrap">
                        ${rec.imagen ? `<img src="${escapeHTML(rec.imagen)}" style="width:28px;height:28px;object-fit:contain;" onerror="this.style.display='none'" loading="lazy" decoding="async">` : ''}
                        <strong>${escapeHTML(rec.producto)}</strong>
                        ${badge}
                    </div>
                </td>
                <td class="text-center"><span class="badge bg-light text-dark border">${escapeHTML(String(rec.stockActual))}</span></td>
                <td class="text-center">
                    <input type="number" class="cantidad-input-pendiente" value="${rec.cantidad}" min="1" onchange="editarCantidadBorrador(${index}, this.value)">
                </td>
                <td class="text-center">
                    <button type="button" class="btn btn-sm btn-outline-danger" onclick="eliminarItemBorrador(${index})">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>`;
            tbody.appendChild(tr);
        });
        actualizarBadgeInventarioGeneral();
    }

    function editarCantidadBorrador(index, valor) {
        const cant = parseInt(valor, 10);
        if (!isNaN(cant) && cant > 0) recepcionesBorrador[index].cantidad = cant;
        else {
            Swal.fire('Error', 'La cantidad debe ser mayor a 0', 'warning');
            actualizarTablaRecepcionesBorrador();
        }
    }

    function eliminarItemBorrador(index) {
        recepcionesBorrador.splice(index, 1);
        actualizarTablaRecepcionesBorrador();
    }

    function limpiarLoteRecepcion() {
        recepcionesBorrador = [];
        actualizarTablaRecepcionesBorrador();
    }

    function formatearFechaInputDDMMYYYY(isoDate) {
        if (!isoDate) {
            const d = new Date();
            return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
        }
        const partes = isoDate.split('-');
        if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`;
        return isoDate;
    }

    async function guardarRecepcionEnPendientes() {
        if (!modoAdmin) return;
        if (recepcionesBorrador.length === 0) {
            Swal.fire('Sin productos', 'Agrega al menos un producto.', 'info');
            return;
        }

        const fechaInput = document.getElementById('recepcionFecha').value;
        const fechaStr = formatearFechaInputDDMMYYYY(fechaInput);
        const ahora = new Date();
        const horaStr = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}:${String(ahora.getSeconds()).padStart(2, '0')}`;
        const totalUnidades = recepcionesBorrador.reduce((s, r) => s + r.cantidad, 0);

        const resumenHtml = `
            <div style="text-align:left; font-size:0.9rem;">
                <p class="mb-2"><strong>Fecha:</strong> ${escapeHTML(fechaStr)} &nbsp;|&nbsp; <strong>Total unidades:</strong> ${totalUnidades}</p>
                <table class="table table-sm table-bordered mb-0">
                    <thead><tr><th>Producto</th><th class="text-center">Cantidad</th></tr></thead>
                    <tbody>
                        ${recepcionesBorrador.map(r => `<tr><td>${escapeHTML(r.producto)}</td><td class="text-center fw-bold">${r.cantidad}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>`;

        const conf = await Swal.fire({
            title: 'Confirmar Recepción',
            html: resumenHtml,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, guardar',
            cancelButtonText: 'Revisar',
            confirmButtonColor: '#2ecc71'
        });
        if (!conf.isConfirmed) return;

        const batchId = `REC-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
        const lotePendiente = {
            id: batchId,
            fecha: fechaStr,
            hora: horaStr,
            createdAt: Date.now(),
            totalUnidades: totalUnidades,
            syncAttempts: 0,
            items: recepcionesBorrador.map(r => ({
                producto: r.producto,
                origen: r.origen || 'general',
                cantidad: r.cantidad,
                imagen: r.imagen || ''
            }))
        };

        try {
            await dbAddPendiente(lotePendiente);
            await actualizarBadgePendientes();
            recepcionesBorrador = [];
            actualizarTablaRecepcionesBorrador();

            Swal.fire({
                icon: 'success',
                title: 'Recepción guardada localmente',
                html: `<p class="small text-muted mb-0">${isOnline ? 'Presiona el botón de la nube en el encabezado para sincronizar.' : 'Sin conexión: se sincronizará cuando vuelva el internet.'}</p>`,
                timer: 3500,
                confirmButtonColor: '#2ecc71'
            });
        } catch (err) {
            Swal.fire('Error', 'No se pudo guardar localmente: ' + err.message, 'error');
        }
    }

    async function actualizarBadgePendientes() {
        const badge = document.getElementById('badge-pendientes');
        if (!badge) return;
        const pend = await dbGetAllPendientes();
        if (pend.length > 0 && modoAdmin) {
            badge.textContent = pend.length > 99 ? '99+' : String(pend.length);
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }

    async function abrirModalSync() {
        if (!modoAdmin) return;
        const pend = await dbGetAllPendientes();
        const lista = document.getElementById('lista-pendientes');
        const contador = document.getElementById('contador-pendientes');
        if (!lista || !contador) return;

        contador.textContent = `${pend.length} pendiente${pend.length !== 1 ? 's' : ''}`;

        if (pend.length === 0) {
            lista.innerHTML = `
                <div class="text-center py-5 text-muted">
                    <i class="fas fa-inbox fa-3x mb-2" style="color:#bdc3c7;"></i>
                    <h6>No hay recepciones pendientes</h6>
                    <p class="small mb-0">Las recepciones que guardes aparecerán aquí para sincronizar.</p>
                </div>`;
            document.getElementById('modal-sync').classList.add('active');
            actualizarBotonesModalSync();
            return;
        }

        lista.innerHTML = '';
        pend.forEach(lote => {
            const item = document.createElement('div');
            item.className = 'pend-item';
            item.dataset.id = lote.id;
            const rowsHtml = (lote.items || []).map(p => `
                <tr>
                    <td>${escapeHTML(p.producto)}</td>
                    <td class="text-center fw-bold">${escapeHTML(String(p.cantidad))}</td>
                </tr>`).join('');
            item.innerHTML = `
                <div class="pend-item-header">
                    <input type="checkbox" class="check-pend" value="${escapeHTML(lote.id)}" checked>
                    <div class="pend-item-info">
                        <div class="titulo">
                            <span class="badge bg-primary">${lote.items.length} prod.</span>
                            <span class="badge bg-success">${lote.totalUnidades} uds.</span>
                        </div>
                        <div class="meta">
                            <i class="fas fa-calendar"></i> ${escapeHTML(lote.fecha)} &nbsp;·&nbsp;
                            <i class="fas fa-clock"></i> ${escapeHTML(lote.hora)}
                        </div>
                    </div>
                    <i class="fas fa-chevron-right pend-expand-icon"></i>
                </div>
                <div class="pend-item-detail">
                    <table>
                        <thead><tr><th>Producto</th><th class="text-center">Cantidad</th></tr></thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>`;

            const header = item.querySelector('.pend-item-header');
            const cb = item.querySelector('.check-pend');
            header.addEventListener('click', (e) => {
                if (e.target === cb) return;
                item.classList.toggle('expanded');
            });
            cb.addEventListener('change', actualizarBotonesModalSync);
            lista.appendChild(item);
        });

        document.getElementById('modal-sync').classList.add('active');
        actualizarBotonesModalSync();
    }

    function cerrarModalSync() {
        if (sincronizando) return;
        document.getElementById('modal-sync')?.classList.remove('active');
    }

    function actualizarBotonesModalSync() {
        const sel = document.querySelectorAll('.check-pend:checked').length;
        const tot = document.querySelectorAll('.check-pend').length;
        const btnSinc = document.getElementById('btn-sincronizar-seleccionados');
        const btnDel = document.getElementById('btn-delete-sel');
        const checkAll = document.getElementById('check-all-pendientes');
        if (btnSinc) btnSinc.disabled = sel === 0 || sincronizando || !isOnline;
        if (btnDel) btnDel.disabled = sel === 0 || sincronizando;
        if (checkAll) {
            checkAll.disabled = sincronizando || tot === 0;
            checkAll.checked = tot > 0 && sel === tot;
        }
    }

    async function sincronizarSeleccionados() {
        if (sincronizando || !modoAdmin) return;
        if (!navigator.onLine) {
            Swal.fire('Sin conexión', 'No hay internet. Los pendientes siguen guardados localmente.', 'warning');
            return;
        }

        const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => c.value);
        if (ids.length === 0) return;

        const pend = await dbGetAllPendientes();
        const aEnviar = pend.filter(r => ids.includes(r.id));

        sincronizando = true;
        const btn = document.getElementById('btn-sincronizar-seleccionados');
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sincronizando...';
        actualizarBotonesModalSync();
        document.getElementById('close-modal-sync').disabled = true;

        for (const lote of aEnviar) {
            lote.syncAttempts = (lote.syncAttempts || 0) + 1;
            await dbUpdatePendiente(lote);
        }

        try {
            const payload = {
                accion: 'syncRecepciones',
                payload: { recepciones: aEnviar }
            };
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 60000);
            const response = await fetch(URL_PRODUCTOS_GUARDAR, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(payload),
                redirect: 'follow',
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (!response.ok) throw new Error('HTTP ' + response.status);
            const data = JSON.parse(await response.text());
            if (!data.success && !data.idsProcesados && !data.idsExistentes) {
                throw new Error(data.message || 'Error en sincronización');
            }

            const procesados = data.idsProcesados || [];
            const existentes = data.idsExistentes || [];
            const conError = data.idsConError || [];

            for (const id of [...procesados, ...existentes]) {
                await dbDeletePendiente(id);
            }
            await actualizarBadgePendientes();
            document.getElementById('modal-sync').classList.remove('active');

            sincronizando = false;
            btn.innerHTML = originalHtml;
            document.getElementById('close-modal-sync').disabled = false;

            let icon = 'success', title = 'Sincronización Exitosa';
            if (conError.length > 0 && procesados.length === 0 && existentes.length === 0) { icon = 'error'; title = 'Error'; }
            else if (conError.length > 0) { icon = 'warning'; title = 'Sincronización Parcial'; }
            else if (existentes.length > 0 && procesados.length === 0) { icon = 'info'; title = 'Ya sincronizado'; }

            await Swal.fire({
                title, icon,
                html: `
                    <p>${escapeHTML(data.message || 'Sincronización completada.')}</p>
                    <div class="text-start bg-light p-2 rounded small">
                        <div class="text-success"><i class="fas fa-check-circle"></i> Sincronizados: ${procesados.length}</div>
                        ${existentes.length > 0 ? `<div class="text-warning"><i class="fas fa-exclamation-triangle"></i> Duplicados ignorados: ${existentes.length}</div>` : ''}
                        ${conError.length > 0 ? `<div class="text-danger"><i class="fas fa-times-circle"></i> Con error: ${conError.length}</div>` : ''}
                    </div>`
            });

            await cargarCatalogoUnificado(true);
        } catch (err) {
            sincronizando = false;
            btn.innerHTML = originalHtml;
            document.getElementById('close-modal-sync').disabled = false;
            actualizarBotonesModalSync();
            Swal.fire('Error', 'No se pudo sincronizar: ' + (err.message || 'Error de red'), 'error');
        }
    }

    async function eliminarPendientesSeleccionados() {
        if (sincronizando || !modoAdmin) return;
        const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => c.value);
        if (ids.length === 0) return;

        const r = await Swal.fire({
            title: '¿Descartar recepciones?',
            text: `Se eliminarán ${ids.length} recepción(es) pendiente(s) sin sincronizar.`,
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
    // INVENTARIO EN ÁREAS (unificado desde Inventario de Insumos)
    // =========================================================================
    function agruparInventarioAreas(listaRaw) {
        const areasMap = {};
        (listaRaw || []).forEach(item => {
            if (!item || !item.area) return;
            const areaNombre = String(item.area).trim();
            if (!areaNombre) return;
            if (!areasMap[areaNombre]) areasMap[areaNombre] = {};
            const prodNombre = String(item.producto || 'Sin nombre').trim();
            const qty = Number(item.cantidad);
            const qtyVal = Number.isNaN(qty) ? 0 : qty;
            if (!areasMap[areaNombre][prodNombre]) {
                areasMap[areaNombre][prodNombre] = {
                    nombre: prodNombre,
                    cantidad: qtyVal,
                    imagen: item.imagen || ''
                };
            } else {
                areasMap[areaNombre][prodNombre].cantidad += qtyVal;
                if (!areasMap[areaNombre][prodNombre].imagen && item.imagen) {
                    areasMap[areaNombre][prodNombre].imagen = item.imagen;
                }
            }
        });

        return Object.keys(areasMap)
            .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
            .map(area => ({
                area,
                productos: Object.values(areasMap[area]).sort((a, b) =>
                    a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })
                )
            }));
    }

    async function cargarInventarioAreas() {
        const container = document.getElementById('areasContainer');
        if (container && !inventarioAreasCargado) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><h3>Cargando inventario en áreas...</h3></div>';
        }
        const aplicarRespuesta = (response) => {
            if (!response || response.error || !Array.isArray(response.inventario)) {
                inventarioAreasError = (response && response.mensaje) || 'No se pudo cargar el inventario en áreas';
                inventarioAreasCargado = false;
                if (subSeccionInventarioActual === 'areas') mostrarInventarioAreas();
                return;
            }
            inventarioAreasError = null;
            inventarioAreas = response.inventario;
            inventarioAreasAgrupado = agruparInventarioAreas(inventarioAreas);
            inventarioAreasCargado = true;
            actualizarBadgeInventarioGeneral();
            if (subSeccionInventarioActual === 'areas') {
                mostrarInventarioAreas();
                filtrarInventarioAreas();
            }
        };

        try {
            const data = window.PibrisaCache
                ? await window.PibrisaCache.fetchJSON(URL_INVENTARIO_AREAS, {
                    cacheKey: 'inventario_insumos_consolidado',
                    ttlMs: 3 * 60 * 1000,
                    onUpdate: (fresh) => {
                        if (fresh && !fresh.error && Array.isArray(fresh.inventario)) {
                            aplicarRespuesta(fresh);
                        }
                    }
                })
                : await fetch(URL_INVENTARIO_AREAS).then(r => r.json());
            aplicarRespuesta(data);
        } catch (err) {
            console.error('Error cargando inventario en áreas:', err);
            inventarioAreasError = 'No se pudo conectar al servidor para cargar el inventario en áreas.';
            if (subSeccionInventarioActual === 'areas') mostrarInventarioAreas();
        }
    }

    function mostrarInventarioAreas() {
        const container = document.getElementById('areasContainer');
        if (!container) return;
        container.innerHTML = '';

        if (inventarioAreasError) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-circle"></i>
                    <h3>Error al cargar el inventario en áreas</h3>
                    <p>${escapeHTML(inventarioAreasError)}</p>
                </div>`;
            return;
        }
        if (!inventarioAreasCargado) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><h3>Cargando inventario en áreas...</h3></div>';
            return;
        }
        if (inventarioAreasAgrupado.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-map-marked-alt"></i>
                    <h3>No hay productos en áreas</h3>
                    <p>No hay registros de inventario consolidado actualmente</p>
                </div>`;
            return;
        }

        inventarioAreasAgrupado.forEach(grupo => {
            const card = document.createElement('div');
            card.className = 'area-card';

            const header = document.createElement('div');
            header.className = 'area-card-header';
            header.innerHTML = `
                <div class="area-card-title"><i class="fas fa-map-marker-alt"></i> <span>${escapeHTML(grupo.area)}</span></div>
                <div class="area-card-meta">
                    <span class="area-card-count">${grupo.productos.length} ${grupo.productos.length === 1 ? 'producto' : 'productos'}</span>
                    <span class="toggle-icon">▼</span>
                </div>`;

            const body = document.createElement('div');
            body.className = 'area-card-body';

            const list = document.createElement('div');
            list.className = 'area-product-list';

            grupo.productos.forEach(prod => {
                const imgSegura = normalizarUrlImagen(prod.imagen);
                const item = document.createElement('div');
                item.className = 'area-product-item';
                const qtyLabel = `${escapeHTML(prod.cantidad)} ${prod.cantidad === 1 ? 'unidad' : 'unidades'}`;
                item.innerHTML = `
                    ${imgSegura
                        ? `<div class="area-product-img-wrap is-clickable" title="Ver foto"><img loading="lazy" decoding="async" src="${escapeHTML(imgSegura)}" alt="${escapeHTML(prod.nombre)}"></div>`
                        : '<div class="area-no-image"><i class="fas fa-box"></i></div>'}
                    <span class="area-product-name">${escapeHTML(prod.nombre)}</span>
                    <span class="area-product-qty">${qtyLabel}</span>`;

                if (imgSegura) {
                    const imgWrap = item.querySelector('.area-product-img-wrap');
                    const imgEl = imgWrap && imgWrap.querySelector('img');
                    if (imgEl) {
                        imgEl.addEventListener('error', () => {
                            imgWrap.className = 'area-no-image';
                            imgWrap.removeAttribute('title');
                            imgWrap.innerHTML = '<i class="fas fa-box"></i>';
                        }, { once: true });
                    }
                    if (imgWrap) {
                        imgWrap.addEventListener('click', () => {
                            if (imgWrap.classList.contains('is-clickable')) {
                                abrirVisorFotos([imgSegura], 0, prod.nombre + ' — ' + grupo.area);
                            }
                        });
                    }
                }
                list.appendChild(item);
            });

            body.appendChild(list);
            card.appendChild(header);
            card.appendChild(body);
            container.appendChild(card);

            header.addEventListener('click', function() {
                const isHidden = body.style.display === 'none';
                body.style.display = isHidden ? 'block' : 'none';
                header.classList.toggle('collapsed', !isHidden);
                const icon = header.querySelector('.toggle-icon');
                if (icon) icon.textContent = isHidden ? '▼' : '▶';
            });
        });

        configurarBuscadorAreas();
    }

    function configurarBuscadorAreas() {
        const buscador = document.getElementById('buscadorAreas');
        if (!buscador || buscador.dataset.bound === '1') return;
        buscador.dataset.bound = '1';
        buscador.addEventListener('input', filtrarInventarioAreas);
    }

    function filtrarInventarioAreas() {
        const buscador = document.getElementById('buscadorAreas');
        const container = document.getElementById('areasContainer');
        if (!buscador || !container) return;
        const termino = buscador.value.toLowerCase().trim();
        const cards = container.querySelectorAll('.area-card');
        let hasResults = false;

        cards.forEach(card => {
            const header = card.querySelector('.area-card-header');
            const body = card.querySelector('.area-card-body');
            const areaNombre = (card.querySelector('.area-card-title')?.textContent || '').toLowerCase();
            const items = card.querySelectorAll('.area-product-item');

            if (termino === '') {
                card.style.display = '';
                items.forEach(it => { it.style.display = 'flex'; });
                if (header && body) {
                    const collapsed = header.classList.contains('collapsed');
                    body.style.display = collapsed ? 'none' : 'block';
                    const icon = header.querySelector('.toggle-icon');
                    if (icon) icon.textContent = collapsed ? '▶' : '▼';
                }
                hasResults = true;
                return;
            }

            const areaMatch = areaNombre.includes(termino);
            let prodMatch = false;
            items.forEach(it => {
                const pName = (it.querySelector('.area-product-name')?.textContent || '').toLowerCase();
                if (areaMatch || pName.includes(termino)) {
                    it.style.display = 'flex';
                    prodMatch = true;
                } else {
                    it.style.display = 'none';
                }
            });

            if (areaMatch || prodMatch) {
                card.style.display = '';
                if (body) body.style.display = 'block';
                hasResults = true;
            } else {
                card.style.display = 'none';
            }
        });

        let noResEl = container.querySelector('.area-no-results');
        if (!hasResults && cards.length > 0) {
            if (!noResEl) {
                noResEl = document.createElement('div');
                noResEl.className = 'area-no-results';
                noResEl.textContent = 'No se encontraron resultados';
                container.appendChild(noResEl);
            }
        } else if (noResEl) {
            noResEl.remove();
        }
    }

    // =========================================================================
    // MÁQUINAS
    // =========================================================================
    function cargarInventarioMaquinas() {
        const aplicarDatosMaquinas = (data) => {
            if (!data || data.error) throw new Error((data && data.error) || 'Error al cargar máquinas');
            inventarioMaquinas = data.categorias || [];
            if (!historialMantDesdeScriptCompleto) {
                historialMantenimiento = data.historial || [];
                actualizarSelectoresMantenimiento();
            }
            document.getElementById('totalMaquinas').innerText = data.total || 0;
            mostrarInventarioMaquinas();
        };

        const url = URL_MAQUINAS + '?modulo=inventario_maquinas';
        if (window.PibrisaCache && typeof window.PibrisaCache.fetchJSON === 'function') {
            return window.PibrisaCache.fetchJSON(url, {
                cacheKey: 'inv_maquinas_v1',
                ttlMs: 3 * 60 * 1000,
                maxStaleMs: 12 * 60 * 60 * 1000,
                onUpdate: (fresh) => {
                    try { aplicarDatosMaquinas(fresh); } catch {}
                }
            }).then(aplicarDatosMaquinas);
        }

        return new Promise((resolve, reject) => {
            $.get(url, function(data) {
                try {
                    aplicarDatosMaquinas(data);
                    resolve();
                } catch (err) {
                    reject(err);
                }
            }).fail(reject);
        });
    }

    function mostrarInventarioMaquinas() {
        const container = document.getElementById('maquinasContainer');
        container.innerHTML = '';
        if (inventarioMaquinas.length === 0) {
            container.innerHTML = `<div class="empty-state"><i class="fas fa-tools"></i><h3>No hay máquinas disponibles</h3><p>No se encontraron máquinas en el inventario</p></div>`;
            return;
        }
        inventarioMaquinas.forEach(categoria => {
            const categoryDiv = document.createElement('div');
            categoryDiv.className = 'category-separator';
            categoryDiv.innerHTML = `<strong>${escapeHTML(categoria.nombre)}</strong><span class="toggle-icon">▼</span>`;
            const productosGrid = document.createElement('div');
            productosGrid.className = 'productos-grid';
            categoria.maquinas.forEach(maquina => {
                let estadoClass = 'estado-sin';
                if (maquina.estado === 'Funcional') estadoClass = 'estado-funcional';
                else if (maquina.estado === 'Mantenimiento') estadoClass = 'estado-mantenimiento';
                else if (maquina.estado === 'Fuera de servicio') estadoClass = 'estado-fuera';
                const imgSegura = normalizarUrlImagen(maquina.imagen);
                const productCard = document.createElement('div');
                productCard.className = 'producto-card';
                productCard.innerHTML = `
                    <div class="producto-imagen${imgSegura ? ' is-clickable' : ''}"${imgSegura ? ' title="Ver foto"' : ''}>
                        ${imgSegura ? `<img src="${escapeHTML(imgSegura)}" alt="${escapeHTML(maquina.nombre)}" onerror="this.style.display='none'" loading="lazy" decoding="async">` : '<i class="fas fa-tools" style="font-size: 28px; color: #ccc;"></i>'}
                    </div>
                    <div class="producto-info">
                        <h4>${escapeHTML(maquina.nombre)}</h4>
                        <span class="estado-badge ${estadoClass}">${escapeHTML(maquina.estado)}</span>
                    </div>`;
                if (imgSegura) {
                    const imgWrap = productCard.querySelector('.producto-imagen');
                    if (imgWrap) {
                        imgWrap.addEventListener('click', () => abrirVisorFotos([imgSegura], 0, maquina.nombre));
                    }
                }
                productosGrid.appendChild(productCard);
            });
            container.appendChild(categoryDiv);
            container.appendChild(productosGrid);
            categoryDiv.addEventListener('click', function(e) {
                e.stopPropagation();
                const grid = this.nextElementSibling;
                const icon = this.querySelector('.toggle-icon');
                if (grid.style.display === 'none') { grid.style.display = 'grid'; icon.innerHTML = '▼'; this.classList.remove('collapsed'); }
                else { grid.style.display = 'none'; icon.innerHTML = '▶'; this.classList.add('collapsed'); }
            });
        });
        configurarBuscadorMaquinas();
    }

    function configurarBuscadorMaquinas() {
        const buscador = document.getElementById('buscadorMaquinas');
        if (!buscador || buscador.dataset.bound === '1') return;
        buscador.dataset.bound = '1';
        buscador.addEventListener('input', function() {
            const termino = this.value.toLowerCase().trim();
            const categorias = document.querySelectorAll('#maquinasContainer > .category-separator');
            const grids = document.querySelectorAll('#maquinasContainer > .productos-grid');
            if (termino === '') {
                categorias.forEach(cat => {
                    cat.style.display = 'flex';
                    const icon = cat.querySelector('.toggle-icon');
                    const grid = cat.nextElementSibling;
                    if (grid && grid.classList) {
                        if (cat.classList.contains('collapsed')) { grid.style.display = 'none'; if (icon) icon.innerHTML = '▶'; }
                        else { grid.style.display = 'grid'; if (icon) icon.innerHTML = '▼'; }
                    }
                });
                grids.forEach(grid => grid.querySelectorAll('.producto-card').forEach(p => p.style.display = 'flex'));
                return;
            }
            categorias.forEach((cat, index) => {
                const grid = grids[index];
                const productos = grid.querySelectorAll('.producto-card');
                let algunaCoincidencia = false;
                productos.forEach(producto => {
                    const nombre = producto.querySelector('h4').textContent.toLowerCase();
                    if (nombre.includes(termino)) { producto.style.display = 'flex'; algunaCoincidencia = true; }
                    else producto.style.display = 'none';
                });
                if (algunaCoincidencia) { cat.style.display = 'flex'; grid.style.display = 'grid'; }
                else { cat.style.display = 'none'; grid.style.display = 'none'; }
            });
        });
    }

    function parseFechaHist(fechaStr) {
        if (!fechaStr) return null;
        if (fechaStr instanceof Date && !isNaN(fechaStr.getTime())) return fechaStr;
        const s = String(fechaStr).trim();
        let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (m) return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
        m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (m) return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
        const d = new Date(s);
        if (!isNaN(d.getTime())) return d;
        return null;
    }

    function extraerFotosRegistro(reg) {
        if (!reg) return [];
        const raw = Array.isArray(reg.imagenesUrls)
            ? reg.imagenesUrls
            : (Array.isArray(reg.fotos) ? reg.fotos : (typeof reg.imagenesUrls === 'string' && reg.imagenesUrls.trim() ? reg.imagenesUrls.split(/[\n,;]+/) : []));
        return raw.map(normalizarUrlImagen).filter(Boolean);
    }

    function actualizarSelectoresMantenimiento() {
        const selAnio = document.getElementById('filtroAnioMant');
        const selMes = document.getElementById('filtroMesMant');
        if (!selAnio || !selMes) return;
        const currentAnio = selAnio.value;
        const currentMes = selMes.value;
        const añosSet = new Set();
        historialMantenimiento.forEach(h => {
            const f = parseFechaHist(h.fecha);
            if (f) añosSet.add(f.getFullYear());
        });
        const años = Array.from(añosSet).sort((a, b) => b - a);
        selAnio.innerHTML = '<option value="todos">Año</option>';
        años.forEach(a => {
            const o = document.createElement('option'); o.value = a; o.textContent = a; selAnio.appendChild(o);
        });
        if (currentAnio && años.includes(parseInt(currentAnio, 10))) selAnio.value = currentAnio;

        const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
        selMes.innerHTML = '<option value="todos">Mes</option>';
        meses.forEach((m, i) => {
            const o = document.createElement('option'); o.value = String(i + 1).padStart(2, '0'); o.textContent = m; selMes.appendChild(o);
        });
        selMes.value = currentMes || 'todos';
    }

    function aplicarFiltrosMantenimiento() {
        const mes = document.getElementById('filtroMesMant').value;
        const anio = document.getElementById('filtroAnioMant').value;
        const tipo = document.getElementById('filtroTipoMant').value;
        const texto = document.getElementById('filtroTextoMant').value.toLowerCase().trim();
        let filtrados = [...historialMantenimiento];
        filtrados = filtrados.filter(h => {
            const f = parseFechaHist(h.fecha);
            const hMes = f ? String(f.getMonth() + 1).padStart(2, '0') : '';
            const hAnio = f ? String(f.getFullYear()) : '';
            if (mes !== 'todos' && hMes !== mes) return false;
            if (anio !== 'todos' && hAnio !== String(anio)) return false;
            if (tipo === 'preventivo' && !h.preventivo) return false;
            if (tipo === 'correctivo' && !h.correctivo) return false;
            if (texto) {
                const blob = ((h.maquina||'') + ' ' + (h.responsable||'') + ' ' + (h.observaciones||'') + ' ' + (h.preventivo||'') + ' ' + (h.correctivo||'')).toLowerCase();
                if (!blob.includes(texto)) return false;
            }
            return true;
        });
        filtrados.sort((a, b) => {
            const fa = parseFechaHist(a.fecha);
            const fb = parseFechaHist(b.fecha);
            if (!fa) return 1;
            if (!fb) return -1;
            return fb - fa;
        });
        historialMantFiltrado = filtrados;
        mostrarTablaMantenimiento(filtrados);
    }

    function mostrarTablaMantenimiento(datos) {
        const tbody = document.querySelector('#tablaHistorialMant tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        if (datos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="padding:30px; color:#999;"><i class="fas fa-inbox" style="font-size:2rem; display:block; margin-bottom:10px; color:#ccc;"></i>No hay registros de mantenimiento con los filtros seleccionados</td></tr>`;
            document.getElementById('totalRegistrosMant').textContent = '0';
            return;
        }
        datos.forEach((h, idx) => {
            let fechaStr = h.fechaTexto && h.fechaTexto !== '' ? h.fechaTexto : (h.fecha || '-');
            if (fechaStr !== '-' && /^\d{4}-\d{2}-\d{2}T/.test(String(fechaStr))) {
                const f = parseFechaHist(fechaStr);
                if (f) {
                    fechaStr = `${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')}/${f.getFullYear()}`;
                }
            }
            const preventivoBadge = h.preventivo ? '<span class="badg-mant-preventivo">SÍ</span>' : '<span class="badg-mant-na">—</span>';
            const correctivoBadge = h.correctivo ? '<span class="badg-mant-correctivo">SÍ</span>' : '<span class="badg-mant-na">—</span>';
            const fotos = extraerFotosRegistro(h);
            const tieneFotos = fotos.length > 0;
            const badgeFotos = tieneFotos
                ? `<span class="badge-fotos-count" title="Ver ${fotos.length} foto${fotos.length === 1 ? '' : 's'}"><i class="fas fa-camera"></i> ${fotos.length}</span>`
                : '';

            const tr = document.createElement('tr');
            if (tieneFotos) {
                tr.classList.add('falla-fila-clickeable');
                tr.setAttribute('data-hist-idx', idx);
                tr.title = 'Clic para ver las fotos del mantenimiento';
                tr.addEventListener('click', function() {
                    const i = parseInt(this.getAttribute('data-hist-idx'), 10);
                    const reg = historialMantFiltrado[i];
                    const urls = extraerFotosRegistro(reg);
                    if (urls.length > 0) abrirVisorFotos(urls, 0, 'Mantenimiento — ' + (reg.maquina || 'Equipo'));
                });
            }
            tr.innerHTML = `
                <td style="text-align:center;">${escapeHTML(fechaStr)}</td>
                <td style="text-align:center;">${escapeHTML(h.responsable || '-')}</td>
                <td style="text-align:center; font-weight:bold;">${escapeHTML(h.maquina || '-')}${badgeFotos}</td>
                <td style="text-align:center;">${preventivoBadge}</td>
                <td style="text-align:center;">${correctivoBadge}</td>
                <td style="text-align:left; font-size:0.85rem;">${escapeHTML(h.observaciones || '-')}</td>`;
            tbody.appendChild(tr);
        });
        document.getElementById('totalRegistrosMant').textContent = datos.length;
    }

    function construirMaquinasDesdeRows(rows) {
        const categorias = [];
        let currentCat = null;
        let total = 0;
        (rows || []).forEach(row => {
            const colA = (row.colA || '').trim();
            if (colA.indexOf('-') === 0) {
                currentCat = { nombre: colA.substring(1).trim(), maquinas: [] };
                categorias.push(currentCat);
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
                currentCat.maquinas.push({ nombre: colA, estado: estado, imagen: row.imagen || '' });
                total++;
            }
        });
        return { categorias: categorias.filter(c => c.maquinas.length > 0), total };
    }

    async function cargarFallas() {
        const aplicarDatosMantYFallas = (data) => {
            if (data && data.success) {
                if (Array.isArray(data.historial)) {
                    historialMantenimiento = data.historial;
                    historialMantDesdeScriptCompleto = true;
                    actualizarSelectoresMantenimiento();
                    if (document.getElementById('maquinas-historial')?.style.display === 'block') {
                        aplicarFiltrosMantenimiento();
                    }
                }
                fallasActuales = Array.isArray(data.fallas) ? data.fallas : [];
                if (inventarioMaquinas.length === 0 && Array.isArray(data.rows) && data.rows.length > 0) {
                    const parsed = construirMaquinasDesdeRows(data.rows);
                    if (parsed.categorias.length > 0) {
                        inventarioMaquinas = parsed.categorias;
                        document.getElementById('totalMaquinas').innerText = parsed.total;
                        mostrarInventarioMaquinas();
                    }
                }
            } else {
                fallasActuales = [];
            }
            llenarFiltroCategoriasFallas();
            aplicarFiltrosFallas();
        };

        try {
            const data = window.PibrisaCache
                ? await window.PibrisaCache.fetchJSON(URL_MAQUINAS_MANT + '?t=' + Date.now(), {
                    cacheKey: 'inv_maquinas_mant_fallas',
                    ttlMs: 3 * 60 * 1000,
                    onUpdate: aplicarDatosMantYFallas
                })
                : await fetch(URL_MAQUINAS_MANT + '?t=' + Date.now()).then(r => r.json());
            aplicarDatosMantYFallas(data);
        } catch (err) {
            console.error('Error cargando historial y fallas de máquinas:', err);
            aplicarDatosMantYFallas(null);
        }
    }

    function llenarFiltroCategoriasFallas() {
        const sel = document.getElementById('filtroCategoriaFallas');
        if (!sel) return;
        const catsSet = new Set();
        fallasActuales.forEach(f => { if (f.categoria) catsSet.add(f.categoria); });
        const cats = Array.from(catsSet).sort();
        const current = sel.value;
        sel.innerHTML = '<option value="todos">Toda categoría</option>';
        cats.forEach(c => {
            const o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o);
        });
        if (current && cats.includes(current)) sel.value = current;
    }

    function normalizarFechaFalla(f) {
        if (!f) return { fecha: '', hora: '' };
        if (f instanceof Date) {
            return {
                fecha: `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`,
                hora: `${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}`
            };
        }
        const s = String(f).trim();
        let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return { fecha: `${m[1]}-${m[2]}-${m[3]}`, hora: '' };
        m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (m) return { fecha: `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`, hora: '' };
        const d = new Date(s);
        if (!isNaN(d.getTime())) {
            return {
                fecha: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
                hora: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
            };
        }
        return { fecha: s, hora: '' };
    }

    function aplicarFiltrosFallas() {
        const textoEl = document.getElementById('filtroTextoFallas');
        const catEl = document.getElementById('filtroCategoriaFallas');
        const texto = (textoEl ? textoEl.value : '').toLowerCase().trim();
        const categoria = catEl ? catEl.value : 'todos';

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
        fallasFiltradas = filtradas;
        mostrarTablaFallas(filtradas);
    }

    function mostrarTablaFallas(datos) {
        const tbody = document.querySelector('#tablaHistorialFallas tbody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (datos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="padding:30px; color:#999; text-align:center;"><i class="fas fa-inbox" style="font-size:2rem; display:block; margin-bottom:10px; color:#ccc;"></i>No hay fallas con los filtros seleccionados</td></tr>`;
            document.getElementById('totalRegistrosFallas').textContent = '0';
            return;
        }

        datos.forEach((f, idx) => {
            const infoFecha = normalizarFechaFalla(f.fecha);
            const horaMostrar = f.hora || infoFecha.hora || '';
            const fotos = extraerFotosRegistro(f);
            const tieneFotos = fotos.length > 0;
            const badgeFotos = tieneFotos
                ? `<span class="badge-fotos-count" title="Ver ${fotos.length} foto${fotos.length === 1 ? '' : 's'}"><i class="fas fa-camera"></i> ${fotos.length}</span>`
                : '';

            const tr = document.createElement('tr');
            if (tieneFotos) {
                tr.classList.add('falla-fila-clickeable');
                tr.setAttribute('data-falla-idx', idx);
                tr.title = 'Clic para ver las fotos de la falla';
                tr.addEventListener('click', function() {
                    const i = parseInt(this.getAttribute('data-falla-idx'), 10);
                    const falla = fallasFiltradas[i];
                    const urls = extraerFotosRegistro(falla);
                    if (urls.length > 0) abrirVisorFotos(urls, 0, 'Falla — ' + (falla.equipo || 'Equipo'));
                });
            }
            tr.innerHTML = `
                <td style="text-align:center; white-space:nowrap;">
                    ${escapeHTML(infoFecha.fecha || '-')}<br><small style="color:#7f8c8d;">${escapeHTML(horaMostrar)}</small>
                </td>
                <td style="text-align:center; font-weight:bold;">${escapeHTML(f.equipo || '-')}</td>
                <td class="fallas-falla-titulo">${escapeHTML(f.falla || '-')}${badgeFotos}</td>
                <td class="fallas-descripcion">${escapeHTML(f.descripcion || '-')}</td>
                <td style="text-align:center;">${escapeHTML(f.reportadoPor || '-')}</td>
                <td style="text-align:center;">${escapeHTML(f.area || '-')}</td>`;
            tbody.appendChild(tr);
        });
        document.getElementById('totalRegistrosFallas').textContent = datos.length;
    }

    // =========================================================================
    // VISOR DE FOTOS UNIFICADO
    // =========================================================================
    function abrirVisorFotos(urls, startIndex, titulo) {
        if (!Array.isArray(urls) || urls.length === 0) return;
        if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
            window.PibrisaUI.openPhotoViewer(urls, startIndex || 0, titulo || 'Vista Previa de Foto');
        }
    }

    // =========================================================================
    // QUÍMICOS & AROMAS (+ REGISTRAR MOVIMIENTO EN MODO ADMIN)
    // =========================================================================
    function aplicarDatosQuimicos(data) {
        if (!data) return;
        if (Array.isArray(data.inventario)) quimicosInventario = data.inventario;
        if (Array.isArray(data.productos) && data.productos.length > 0) {
            productosQuimicosValidos = data.productos;
        } else {
            const setNombres = new Set(quimicosInventario.map(r => r[0]).filter(Boolean));
            productosQuimicosValidos = Array.from(setNombres).sort((a, b) => a.localeCompare(b, 'es'));
        }
        if (document.getElementById('seccion-quimicos')?.style.display === 'block' &&
            document.getElementById('quimicos-inventario')?.style.display === 'block') {
            mostrarInventarioQuimicos(quimicosInventario);
        }
    }

    async function cargarInventarioQuimicos(forzarRed = false) {
        try {
            const url = forzarRed ? (URL_QUIMICOS_INVENTARIO + '?t=' + Date.now()) : URL_QUIMICOS_INVENTARIO;
            const data = (!forzarRed && window.PibrisaCache)
                ? await window.PibrisaCache.fetchJSON(url, {
                    cacheKey: 'inv_quimicos',
                    ttlMs: 3 * 60 * 1000,
                    onUpdate: (fresh) => aplicarDatosQuimicos(fresh)
                })
                : await fetch(url).then(r => r.json());
            aplicarDatosQuimicos(data);
            await cargarMovimientosQuimicos(forzarRed);
        } catch (error) {
            console.error('Error cargando químicos:', error);
            throw error;
        }
    }

    async function cargarMovimientosQuimicos(forzarRed = false) {
        try {
            const getCached = (url, key, onUpd) => (!forzarRed && window.PibrisaCache)
                ? window.PibrisaCache.fetchJSON(url, { cacheKey: key, ttlMs: 3 * 60 * 1000, onUpdate: onUpd })
                : fetch(url + (forzarRed ? ((url.includes('?') ? '&' : '?') + 't=' + Date.now()) : '')).then(r => r.json());
            const [entradas, salidas] = await Promise.all([
                getCached(URL_QUIMICOS_ENTRADAS + '?modulo=entradas', 'inv_quim_entradas', (fresh) => {
                    if (Array.isArray(fresh)) {
                        historialEntradas = fresh.map(e => [...e, 'entrada']);
                        actualizarSelectAnios();
                    }
                }),
                getCached(URL_QUIMICOS_SALIDAS + '?modulo=salidas', 'inv_quim_salidas', (fresh) => {
                    if (Array.isArray(fresh)) {
                        historialSalidas = fresh.map(s => [...s, 'salida']);
                        actualizarSelectAnios();
                    }
                })
            ]);
            historialEntradas = (entradas || []).map(e => [...e, 'entrada']);
            historialSalidas = (salidas || []).map(s => [...s, 'salida']);
            actualizarSelectAnios();
        } catch (error) {
            console.error('Error cargando movimientos químicos:', error);
        }
    }

    function actualizarSelectAnios() {
        const selectAnio = document.getElementById('filtroAnioHistorial');
        if (!selectAnio) return;
        const añosSet = new Set();
        [...historialEntradas, ...historialSalidas].forEach(item => {
            const fecha = new Date(item[0]);
            if (!isNaN(fecha.getTime())) añosSet.add(fecha.getFullYear());
        });
        const años = Array.from(añosSet).sort((a, b) => b - a);
        selectAnio.innerHTML = '<option value="todos">Año</option>';
        años.forEach(año => {
            const option = document.createElement('option');
            option.value = año; option.textContent = año;
            selectAnio.appendChild(option);
        });
        if (años.length === 0) {
            const añoActual = new Date().getFullYear();
            const option = document.createElement('option');
            option.value = añoActual; option.textContent = añoActual;
            selectAnio.appendChild(option);
        }
    }

    function formatearFechaVencDDMMYYYY(valor) {
        const fechaVen = new Date(valor);
        if (isNaN(fechaVen.getTime())) return String(valor || '-');
        const dia = String(fechaVen.getDate()).padStart(2, '0');
        const mes = String(fechaVen.getMonth() + 1).padStart(2, '0');
        const anio = fechaVen.getFullYear();
        return `${dia}/${mes}/${anio}`;
    }

    function mostrarInventarioQuimicos(datos) {
        const container = document.getElementById('quimicosContainer');
        const hoy = new Date();
        let totalUnidades = 0;
        if (!datos || datos.length === 0) {
            container.innerHTML = `<div class="empty-state"><i class="fas fa-flask"></i><h3>No hay productos químicos</h3><p>No se encontraron productos en el inventario de químicos</p></div>`;
            document.getElementById('totalQuimicos').textContent = '0';
            return;
        }
        const datosOrdenados = [...datos].sort((a, b) => new Date(a[1]) - new Date(b[1]));
        let html = `<div class="quimicos-container">
            <div class="quimicos-header">
                <h3><i class="fas fa-chart-line"></i> Inventario por Lote</h3>
                <div class="stats-badge" style="background: #f39c12; color: #333;"><i class="fas fa-calendar-alt"></i> Ordenado por vencimiento</div>
            </div>
            <div class="quimicos-table-container">
                <table class="quimicos-table" id="tablaQuimicos">
                    <thead><tr><th>Producto</th><th>Fecha de Vencimiento</th><th>Cantidad</th><th>Estado</th></tr></thead>
                    <tbody>`;
        datosOrdenados.forEach(fila => {
            const [producto, vencimiento, cantidad] = fila;
            const cantidadNum = parseInt(cantidad, 10) || 0;
            totalUnidades += cantidadNum;
            const fechaVen = new Date(vencimiento);
            const fechaStr = formatearFechaVencDDMMYYYY(vencimiento);
            const diffDias = (fechaVen - hoy) / (1000 * 60 * 60 * 24);
            let estado = '', clase = '';
            if (diffDias < 0) { estado = '<span class="badg-quimico-salida"><i class="fas fa-exclamation-circle"></i> VENCIDO</span>'; clase = 'vencimiento-expirado'; }
            else if (diffDias <= 60) { estado = `<span class="badg-quimico-entrada" style="background: #f39c12; color: #333;"><i class="fas fa-clock"></i> Por vencer (${Math.round(diffDias)} días)</span>`; clase = 'vencimiento-cercano'; }
            else { estado = '<span class="badg-quimico-entrada"><i class="fas fa-check-circle"></i> Vigente</span>'; }
            html += `<tr class="${clase}"><td style="text-align: center; font-weight: bold;">${escapeHTML(producto)}</td><td style="text-align: center;">${fechaStr}</td><td style="text-align: center; font-weight: bold;">${cantidadNum}</td><td style="text-align: center;">${estado}</td></tr>`;
        });
        html += `</tbody></table></div></div>`;
        container.innerHTML = html;
        document.getElementById('totalQuimicos').textContent = totalUnidades;
        configurarBuscadorQuimicos();
    }

    function configurarBuscadorQuimicos() {
        const buscador = document.getElementById('buscadorQuimicos');
        if (!buscador || buscador.dataset.bound === '1') return;
        buscador.dataset.bound = '1';
        buscador.addEventListener('input', function() {
            const termino = this.value.toLowerCase().trim();
            const tabla = document.getElementById('tablaQuimicos');
            if (!tabla) return;
            tabla.querySelectorAll('tbody tr').forEach(fila => {
                const producto = fila.cells[0].textContent.toLowerCase();
                fila.style.display = (termino === '' || producto.includes(termino)) ? '' : 'none';
            });
        });
    }

    function configurarRegistrarMovimientoQuimicos() {
        const input = document.getElementById('productoQuimicoMov');
        const contenedor = document.getElementById('sugerencias-quimico-mov');
        const btnAgregar = document.getElementById('agregarMovimientoQuimicoBtn');
        const btnProcesar = document.getElementById('procesarMovimientosQuimicosBtn');

        if (input && contenedor && input.dataset.bound !== '1') {
            input.dataset.bound = '1';
            const mostrarSugerencias = () => {
                const texto = input.value.toLowerCase().trim();
                const lista = texto.length >= 1
                    ? productosQuimicosValidos.filter(p => p.toLowerCase().includes(texto)).slice(0, 10)
                    : productosQuimicosValidos.slice(0, 10);
                if (lista.length === 0) {
                    contenedor.style.display = 'none';
                    return;
                }
                contenedor.innerHTML = '';
                lista.forEach(producto => {
                    const item = document.createElement('div');
                    item.className = 'sugerencia-producto';
                    item.textContent = producto;
                    item.onmousedown = (e) => {
                        e.preventDefault();
                        input.value = producto;
                        contenedor.style.display = 'none';
                    };
                    contenedor.appendChild(item);
                });
                contenedor.style.display = 'block';
            };
            input.addEventListener('input', mostrarSugerencias);
            input.addEventListener('focus', mostrarSugerencias);
            input.addEventListener('blur', () => setTimeout(() => { contenedor.style.display = 'none'; }, 180));
        }

        if (btnAgregar && btnAgregar.dataset.bound !== '1') {
            btnAgregar.dataset.bound = '1';
            btnAgregar.addEventListener('click', () => {
                if (!modoAdmin) return;
                const tipo = document.getElementById('tipoMovQuimico').value;
                const producto = document.getElementById('productoQuimicoMov').value.trim();
                const fechaInput = document.getElementById('fechaQuimicoMov').value;
                const cantidad = parseInt(document.getElementById('cantidadQuimicoMov').value, 10);

                if (!producto || !fechaInput || isNaN(cantidad) || cantidad <= 0) {
                    Swal.fire('Campos incompletos', 'Completa todos los campos correctamente.', 'warning');
                    return;
                }

                const productoValido = productosQuimicosValidos.find(p => p.toLowerCase() === producto.toLowerCase());
                if (!productoValido) {
                    Swal.fire('Producto no válido', 'Selecciona un producto que exista en el catálogo de químicos.', 'error');
                    return;
                }

                const [anio, mes, dia] = fechaInput.split('-');
                const fechaDDMMYYYY = `${dia.padStart(2, '0')}/${mes.padStart(2, '0')}/${anio}`;

                movimientosPendientesQuimicos.push({
                    tipo: tipo,
                    producto: productoValido,
                    fechaMostrar: fechaDDMMYYYY,
                    cantidad: cantidad
                });

                document.getElementById('productoQuimicoMov').value = '';
                document.getElementById('fechaQuimicoMov').value = '';
                document.getElementById('cantidadQuimicoMov').value = '';
                actualizarTablaPendientesQuimicos();
            });
        }

        if (btnProcesar && btnProcesar.dataset.bound !== '1') {
            btnProcesar.dataset.bound = '1';
            btnProcesar.addEventListener('click', procesarMovimientosQuimicos);
        }
    }

    function actualizarTablaPendientesQuimicos() {
        const container = document.getElementById('movimientosPendientesQuimicosContainer');
        const tbody = document.querySelector('#tabla-pendientes-quimicos tbody');
        if (!container || !tbody) return;

        if (movimientosPendientesQuimicos.length === 0) {
            container.style.display = 'none';
            tbody.innerHTML = '';
            return;
        }

        container.style.display = 'block';
        tbody.innerHTML = '';
        movimientosPendientesQuimicos.forEach((mov, index) => {
            const badge = mov.tipo === 'entrada'
                ? '<span class="badg-quimico-entrada">ENTRADA</span>'
                : '<span class="badg-quimico-salida">SALIDA</span>';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${badge}</td>
                <td class="fw-bold">${escapeHTML(mov.producto)}</td>
                <td>${escapeHTML(mov.fechaMostrar)}</td>
                <td class="text-center fw-bold">${mov.cantidad}</td>
                <td class="text-center">
                    <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" onclick="eliminarPendienteQuimico(${index})">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>`;
            tbody.appendChild(tr);
        });
    }

    function eliminarPendienteQuimico(index) {
        movimientosPendientesQuimicos.splice(index, 1);
        actualizarTablaPendientesQuimicos();
    }

    async function procesarMovimientosQuimicos() {
        if (!modoAdmin) return;
        if (!navigator.onLine) {
            Swal.fire('Sin conexión', 'Necesitas conexión a internet para registrar movimientos de químicos.', 'warning');
            return;
        }
        if (movimientosPendientesQuimicos.length === 0) {
            Swal.fire('Sin movimientos', 'Agrega al menos un movimiento antes de procesar.', 'info');
            return;
        }

        // Validar salidas directamente contra quimicosInventario (acumulando salidas repetidas)
        const salidasAcumuladas = {};
        for (const mov of movimientosPendientesQuimicos) {
            if (mov.tipo === 'salida') {
                const clave = `${mov.producto}|||${mov.fechaMostrar}`;
                salidasAcumuladas[clave] = (salidasAcumuladas[clave] || 0) + mov.cantidad;

                let encontrado = false;
                let disponible = 0;
                for (const fila of quimicosInventario) {
                    const prodInv = String(fila[0] || '').trim();
                    const vencInv = formatearFechaVencDDMMYYYY(fila[1]);
                    const cantInv = parseInt(fila[2], 10) || 0;
                    if (prodInv === mov.producto && vencInv === mov.fechaMostrar) {
                        encontrado = true;
                        disponible += cantInv;
                    }
                }

                if (!encontrado) {
                    Swal.fire('Error', `"${mov.producto}" (${mov.fechaMostrar}) no existe en el inventario actual.`, 'error');
                    return;
                }
                if (salidasAcumuladas[clave] > disponible) {
                    Swal.fire('Stock insuficiente', `Para "${mov.producto}" (${mov.fechaMostrar}) el stock disponible es ${disponible}.`, 'error');
                    return;
                }
            }
        }

        showLoading();
        let success = true;
        let successCount = 0;

        for (const mov of movimientosPendientesQuimicos) {
            try {
                await fetch(URL_QUIMICOS_REGISTRO, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        tipoMov: mov.tipo,
                        producto: mov.producto,
                        fechaVencimiento: mov.fechaMostrar,
                        cantidad: mov.cantidad
                    })
                });
                successCount++;
            } catch (e) {
                console.error('Error registrando movimiento químico:', e);
                success = false;
            }
        }

        if (window.PibrisaCache && successCount > 0) {
            window.PibrisaCache.clear('inv_quim');
            window.PibrisaCache.clear('quimicos_');
        }

        movimientosPendientesQuimicos = [];
        actualizarTablaPendientesQuimicos();

        try {
            await cargarInventarioQuimicos(true);
            mostrarInventarioQuimicos(quimicosInventario);
        } catch (e) {}

        hideLoading();
        Swal.fire({
            icon: success ? 'success' : 'warning',
            title: success ? 'Listo' : 'Atención',
            text: success ? `${successCount} movimiento(s) procesados correctamente.` : 'Algunos movimientos no pudieron enviarse.',
            timer: 2200
        });
    }

    async function cargarHistorialQuimicos() {
        showLoading();
        try {
            if (historialEntradas.length === 0 && historialSalidas.length === 0) {
                await cargarMovimientosQuimicos();
            }
            aplicarFiltrosHistorial();
        } catch (error) {
            console.error('Error cargando historial:', error);
            Swal.fire('Error', 'No se pudo cargar el historial', 'error');
        } finally {
            hideLoading();
        }
    }

    function aplicarFiltrosHistorial() {
        const tipo = document.getElementById('filtroTipoHistorial').value;
        const mes = document.getElementById('filtroMesHistorial').value;
        const anio = document.getElementById('filtroAnioHistorial').value;
        const producto = document.getElementById('filtroProductoHistorial').value.toLowerCase();
        let todos = [...historialEntradas, ...historialSalidas];
        todos = todos.filter(item => {
            const fecha = new Date(item[0]);
            const itemMes = String(fecha.getMonth() + 1).padStart(2, '0');
            const itemAnio = fecha.getFullYear().toString();
            if (tipo !== 'todos' && item[4] !== tipo) return false;
            if (mes !== 'todos' && itemMes !== mes) return false;
            if (anio !== 'todos' && itemAnio !== anio) return false;
            if (producto && !item[1].toLowerCase().includes(producto)) return false;
            return true;
        });
        todos.sort((a, b) => new Date(b[0]) - new Date(a[0]));
        mostrarTablaHistorial(todos);
    }

    function mostrarTablaHistorial(datos) {
        const tbody = document.querySelector('#tablaHistorialQuimicos tbody');
        if (!tbody) return;
        tbody.innerHTML = '';
        let totalUnidades = 0;
        datos.forEach(item => {
            const [fecha, producto, vencimiento, cantidad, tipo] = item;
            const cantidadNum = parseInt(cantidad, 10) || 0;
            totalUnidades += cantidadNum;
            const badge = tipo === 'entrada' ? '<span class="badg-quimico-entrada">ENTRADA</span>' : '<span class="badg-quimico-salida">SALIDA</span>';
            const fechaObj = new Date(fecha);
            const fechaFormateada = isNaN(fechaObj.getTime()) ? fecha : fechaObj.toLocaleDateString('es-MX').split('/').map(p => p.padStart(2, '0')).join('/');
            let vencimientoFormateado = '-';
            if (vencimiento) {
                const venObj = new Date(vencimiento);
                if (!isNaN(venObj.getTime())) {
                    vencimientoFormateado = `${String(venObj.getDate()).padStart(2, '0')}/${String(venObj.getMonth() + 1).padStart(2, '0')}/${venObj.getFullYear()}`;
                }
            }
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="text-align: center;">${fechaFormateada}</td>
                <td style="text-align: center;">${badge}</td>
                <td style="text-align: center; font-weight: bold;">${escapeHTML(producto)}</td>
                <td style="text-align: center;">${vencimientoFormateado}</td>
                <td style="text-align: center; font-weight: bold;">${cantidadNum}</td>`;
            tbody.appendChild(tr);
        });
        document.getElementById('totalCantidadHistorial').textContent = totalUnidades;
    }

    // =========================================================================
    // EPP (HISTORIAL + FALLBACK DE PRODUCTOS EPP)
    // =========================================================================
    function cargarInventarioEPP() {
        return new Promise((resolve, reject) => {
            $.get(URL_INVENTARIO_EPP, function(data) {
                if (data.error || data.success === false) { reject(data.error); return; }

                if (!catalogoAdminCargado && Array.isArray(data.productosEPP)) {
                    const categoriasMap = new Map();
                    let currentCategory = null;
                    data.productosEPP.forEach(producto => {
                        if (producto.nombre && producto.nombre.startsWith('-')) {
                            currentCategory = producto.nombre.substring(1).trim();
                            if (!categoriasMap.has(currentCategory)) categoriasMap.set(currentCategory, []);
                            return;
                        }
                        if (currentCategory && categoriasMap.has(currentCategory)) {
                            const cant = producto.cantidad;
                            if (!cant && cant !== 0) return;
                            categoriasMap.get(currentCategory).push({
                                id: producto.id || ('prod_e_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)),
                                nombre: producto.nombre || 'Sin nombre',
                                cantidad: cant,
                                imagen: producto.imagen || '',
                                retornable: Boolean(producto.devolucion)
                            });
                        }
                    });
                    const arr = [];
                    for (const [nombre, prods] of categoriasMap.entries()) {
                        if (prods.length > 0) arr.push({ nombre, productos: prods });
                    }
                    categoriasEPPAdmin = arr;
                    asegurarIdsLista(categoriasEPPAdmin, 'e');
                    productosOriginalesEPP = JSON.parse(JSON.stringify(categoriasEPPAdmin));
                    sincronizarVistasDesdeCatalogo();
                }

                const historialRaw = data.historialEPP || [];
                historialEPP = historialRaw.filter(h => {
                    const colab = (h.colaborador || '').trim().toLowerCase();
                    const id = (h.id || '').trim();
                    if (!colab) return false;
                    if (colab === 'colaborador' || colab === 'nombre') return false;
                    if (id.toLowerCase() === 'id') return false;
                    return true;
                });

                actualizarFiltrosEPP();
                resolve();
            }).fail(reject);
        });
    }

    function actualizarFiltrosEPP() {
        const selMes = document.getElementById('filtroMesEPP');
        const selAnio = document.getElementById('filtroAnioEPP');
        const selColab = document.getElementById('filtroColaboradorEPP');
        if (!selMes || !selAnio || !selColab) return;

        const añosSet = new Set();
        historialEPP.forEach(h => {
            const partes = (h.fecha || '').split('/');
            if (partes.length === 3) {
                const anio = parseInt(partes[2], 10);
                if (!isNaN(anio)) añosSet.add(anio);
            }
        });
        const años = Array.from(añosSet).sort((a, b) => b - a);
        selAnio.innerHTML = '<option value="todos">Año</option>';
        años.forEach(a => {
            const o = document.createElement('option'); o.value = a; o.textContent = a; selAnio.appendChild(o);
        });

        const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
        selMes.innerHTML = '<option value="todos">Mes</option>';
        meses.forEach((m, i) => {
            const o = document.createElement('option'); o.value = String(i + 1).padStart(2, '0'); o.textContent = m; selMes.appendChild(o);
        });

        const colabsSet = new Set();
        historialEPP.forEach(h => { if (h.colaborador) colabsSet.add(h.colaborador); });
        const colabs = Array.from(colabsSet).sort((a, b) => a.localeCompare(b));
        selColab.innerHTML = '<option value="todos">Colaborador</option>';
        colabs.forEach(c => {
            const o = document.createElement('option'); o.value = c; o.textContent = c; selColab.appendChild(o);
        });
    }

    function aplicarFiltrosEPP() {
        const mes = document.getElementById('filtroMesEPP').value;
        const anio = document.getElementById('filtroAnioEPP').value;
        const colab = document.getElementById('filtroColaboradorEPP').value;
        const texto = document.getElementById('filtroTextoEPP').value.toLowerCase().trim();

        let filtrados = [...historialEPP];
        filtrados = filtrados.filter(h => {
            const partes = (h.fecha || '').split('/');
            const hMes = partes.length === 3 ? partes[1].padStart(2, '0') : '';
            const hAnio = partes.length === 3 ? partes[2] : '';
            if (mes !== 'todos' && hMes !== mes) return false;
            if (anio !== 'todos' && hAnio !== String(anio)) return false;
            if (colab !== 'todos' && h.colaborador !== colab) return false;
            if (texto) {
                const blob = ((h.colaborador || '') + ' ' + (h.productos || []).map(p => p.producto).join(' ')).toLowerCase();
                if (!blob.includes(texto)) return false;
            }
            return true;
        });
        filtrados.sort((a, b) => parseFechaLocal(b) - parseFechaLocal(a));
        historialEPPFiltrado = filtrados;
        mostrarTablaEPP(filtrados);
    }

    function parseFechaLocal(h) {
        const partes = (h.fecha || '').split('/');
        if (partes.length === 3) {
            return new Date(parseInt(partes[2], 10), parseInt(partes[1], 10) - 1, parseInt(partes[0], 10)).getTime();
        }
        return 0;
    }

    function mostrarTablaEPP(datos) {
        const tbody = document.querySelector('#tablaHistorialEPP tbody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (datos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="padding:30px; color:#999; text-align:center;"><i class="fas fa-inbox" style="font-size:2rem; display:block; margin-bottom:10px; color:#ccc;"></i>No hay requisiciones EPP con los filtros seleccionados</td></tr>`;
            document.getElementById('totalRegistrosEPP').textContent = '0';
            return;
        }

        datos.forEach((h, idx) => {
            const rowKey = 'row-' + idx;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="text-align:center;">${escapeHTML(h.fecha || '-')}</td>
                <td style="text-align:center; font-weight:bold;">${escapeHTML(h.colaborador || '-')}</td>
                <td style="text-align:center;"><span class="badge-total-epp">${h.totalProductos || 0} prod.</span></td>
                <td style="text-align:center;"><span class="badge-total-epp">${h.totalUnidades || 0} u.</span></td>
                <td style="text-align:center;"><button class="btn-ver-detalle" onclick="toggleDetalleEPP('${rowKey}')"><i class="fas fa-eye"></i> Ver</button></td>`;
            tbody.appendChild(tr);

            const trDetalle = document.createElement('tr');
            trDetalle.className = 'fila-detalle-epp';
            trDetalle.id = 'detalle-epp-' + rowKey;
            trDetalle.style.display = filasExpandidasEPP.has(rowKey) ? '' : 'none';

            let detalleHTML = '';
            if (h.productos && h.productos.length > 0) {
                detalleHTML = `<div class="detalle-productos-epp">`;
                h.productos.forEach(p => {
                    const imgUrl = imagenesPorNombreEPP.get(p.producto) || '';
                    const imgHTML = imgUrl
                        ? `<img loading="lazy" decoding="async" src="${escapeHTML(imgUrl)}" alt="" class="prod-img-mini" onerror="this.replaceWith(document.createRange().createContextualFragment('<div class=\\'prod-img-placeholder\\'><i class=\\'fas fa-box\\'></i></div>'))">`
                        : `<div class="prod-img-placeholder"><i class="fas fa-box"></i></div>`;
                    detalleHTML += `
                        <div class="detalle-producto-item">
                            <div class="prod-info-mini">
                                ${imgHTML}
                                <span class="prod-nombre-mini">${escapeHTML(p.producto)}</span>
                            </div>
                            <strong>× ${p.cantidad}</strong>
                        </div>`;
                });
                detalleHTML += `</div>`;
            } else {
                detalleHTML = `<div style="text-align:center; color:#999; padding:10px;">Sin productos registrados</div>`;
            }

            trDetalle.innerHTML = `<td colspan="5">${detalleHTML}</td>`;
            tbody.appendChild(trDetalle);
        });
        document.getElementById('totalRegistrosEPP').textContent = datos.length;
    }

    function toggleDetalleEPP(rowKey) {
        const fila = document.getElementById('detalle-epp-' + rowKey);
        if (!fila) return;
        if (fila.style.display === 'none') { fila.style.display = ''; filasExpandidasEPP.add(rowKey); }
        else { fila.style.display = 'none'; filasExpandidasEPP.delete(rowKey); }
    }

    // =========================================================================
    // PDFs
    // =========================================================================
    function cargarImagenComoDataURL(url) {
        return new Promise((resolve, reject) => {
            if (url.startsWith('data:')) { resolve(url); return; }
            const existente = document.querySelector(`img[src="${CSS.escape(url)}"]`);
            if (existente && existente.complete && existente.naturalWidth > 0) {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = existente.naturalWidth;
                    canvas.height = existente.naturalHeight;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(existente, 0, 0);
                    resolve(canvas.toDataURL('image/png'));
                    return;
                } catch (e) {}
            }
            fetch(url, { mode: 'cors' })
                .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
                .then(blob => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const img = new Image();
                        img.onload = () => {
                            try {
                                const canvas = document.createElement('canvas');
                                canvas.width = img.naturalWidth;
                                canvas.height = img.naturalHeight;
                                const ctx = canvas.getContext('2d');
                                ctx.fillStyle = '#FFFFFF';
                                ctx.fillRect(0, 0, canvas.width, canvas.height);
                                ctx.drawImage(img, 0, 0);
                                resolve(canvas.toDataURL('image/png'));
                            } catch (e) { reject(e); }
                        };
                        img.onerror = () => reject(new Error('No se pudo decodificar imagen'));
                        img.src = reader.result;
                    };
                    reader.onerror = () => reject(new Error('Error leyendo blob'));
                    reader.readAsDataURL(blob);
                })
                .catch(err => reject(err));
        });
    }

    async function descargarPDFGeneral() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (inventarioGeneral.length === 0) { Swal.fire('Sin datos', 'No hay productos para exportar', 'info'); return; }
        const categoriasFiltradas = inventarioGeneral
            .map(cat => ({ nombre: cat.nombre, productos: cat.productos.filter(p => p.cantidadClass !== 'ilimitado') }))
            .filter(cat => cat.productos.length > 0);
        if (categoriasFiltradas.length === 0) { Swal.fire('Sin datos', 'No hay productos para exportar (solo hay productos no medibles)', 'info'); return; }
        showLoading();
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(44, 62, 80); doc.rect(0, 0, pageWidth, 25, 'F');
            doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
            doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
            doc.setFontSize(11); doc.setFont('helvetica', 'normal');
            doc.text('Inventario General', pageWidth / 2, 20, { align: 'center' });
            doc.setTextColor(100, 100, 100); doc.setFontSize(9);
            doc.text(`Generado: ${new Date().toLocaleString('es-MX')}`, pageWidth - 14, 32, { align: 'right' });
            let startY = 38;
            const imagenesCache = {};
            const tareasCarga = [];
            categoriasFiltradas.forEach(cat => {
                cat.productos.forEach(p => {
                    const u = normalizarUrlImagen(p.imagen) || p.imagenPreview || '';
                    if (u && !(u in imagenesCache)) {
                        imagenesCache[u] = null;
                        tareasCarga.push(cargarImagenComoDataURL(u).then(d => { imagenesCache[u] = d; }).catch(() => { imagenesCache[u] = null; }));
                    }
                });
            });
            await Promise.all(tareasCarga);
            for (const categoria of categoriasFiltradas) {
                if (startY > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); startY = 20; }
                doc.setFillColor(52, 152, 219);
                doc.rect(14, startY, pageWidth - 28, 8, 'F');
                doc.setTextColor(255, 255, 255); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
                doc.text(categoria.nombre, 16, startY + 5.5);
                startY += 10;
                const body = categoria.productos.map(p => ['', p.nombre, String(p.cantidadDisplay)]);
                doc.autoTable({
                    startY: startY,
                    head: [['Imagen', 'Producto', 'Cantidad']],
                    body: body,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 2.5, minCellHeight: 14 },
                    headStyles: { fillColor: [44, 62, 80], textColor: 255, fontStyle: 'bold' },
                    alternateRowStyles: { fillColor: [245, 247, 250] },
                    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 35, halign: 'center' } },
                    margin: { left: 14, right: 14 },
                    didDrawCell: function (data) {
                        if (data.section !== 'body' || data.column.index !== 0) return;
                        const producto = categoria.productos[data.row.index];
                        const u = producto ? (normalizarUrlImagen(producto.imagen) || producto.imagenPreview || '') : '';
                        if (!u || !imagenesCache[u]) return;
                        try {
                            const imgData = imagenesCache[u];
                            const cell = data.cell;
                            const padding = 1.5;
                            const maxW = cell.width - padding * 2;
                            const maxH = cell.height - padding * 2;
                            const imgProps = doc.getImageProperties(imgData);
                            const ratio = imgProps.width / imgProps.height;
                            let drawW = maxW, drawH = drawW / ratio;
                            if (drawH > maxH) { drawH = maxH; drawW = drawH * ratio; }
                            doc.addImage(imgData, 'PNG', cell.x + (cell.width - drawW) / 2, cell.y + (cell.height - drawH) / 2, drawW, drawH);
                        } catch (e) {}
                    },
                    didDrawPage: function () {
                        const pageCount = doc.internal.getNumberOfPages();
                        doc.setFontSize(8); doc.setTextColor(150);
                        doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
                    }
                });
                startY = doc.lastAutoTable.finalY + 8;
            }
            doc.save(`Inventario_General_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generando PDF:', error);
            Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
        } finally { hideLoading(); }
    }

    async function descargarPDFAreas() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (!inventarioAreasCargado || inventarioAreasAgrupado.length === 0) {
            Swal.fire('Sin datos', 'No hay inventario en áreas para exportar', 'info');
            return;
        }
        showLoading();
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(44, 62, 80); doc.rect(0, 0, pageWidth, 25, 'F');
            doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
            doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
            doc.setFontSize(11); doc.setFont('helvetica', 'normal');
            doc.text('Inventario General — En Áreas', pageWidth / 2, 20, { align: 'center' });
            doc.setTextColor(100, 100, 100); doc.setFontSize(9);
            doc.text(`Generado: ${new Date().toLocaleString('es-MX')}`, pageWidth - 14, 32, { align: 'right' });
            let startY = 38;
            const imagenesCache = {};
            const tareasCarga = [];
            inventarioAreasAgrupado.forEach(grupo => {
                grupo.productos.forEach(p => {
                    const u = normalizarUrlImagen(p.imagen);
                    if (u && !(u in imagenesCache)) {
                        imagenesCache[u] = null;
                        tareasCarga.push(cargarImagenComoDataURL(u).then(d => { imagenesCache[u] = d; }).catch(() => { imagenesCache[u] = null; }));
                    }
                });
            });
            await Promise.all(tareasCarga);
            for (const grupo of inventarioAreasAgrupado) {
                if (startY > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); startY = 20; }
                doc.setFillColor(52, 152, 219);
                doc.rect(14, startY, pageWidth - 28, 8, 'F');
                doc.setTextColor(255, 255, 255); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
                doc.text(grupo.area, 16, startY + 5.5);
                startY += 10;
                const body = grupo.productos.map(p => ['', p.nombre, `${p.cantidad} ${p.cantidad === 1 ? 'unidad' : 'unidades'}`]);
                doc.autoTable({
                    startY: startY,
                    head: [['Imagen', 'Producto', 'Cantidad']],
                    body: body,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 2.5, minCellHeight: 14 },
                    headStyles: { fillColor: [44, 62, 80], textColor: 255, fontStyle: 'bold' },
                    alternateRowStyles: { fillColor: [245, 247, 250] },
                    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 38, halign: 'center' } },
                    margin: { left: 14, right: 14 },
                    didDrawCell: function (data) {
                        if (data.section !== 'body' || data.column.index !== 0) return;
                        const prod = grupo.productos[data.row.index];
                        const u = prod ? normalizarUrlImagen(prod.imagen) : '';
                        if (!u || !imagenesCache[u]) return;
                        try {
                            const imgData = imagenesCache[u];
                            const cell = data.cell;
                            const padding = 1.5;
                            const maxW = cell.width - padding * 2;
                            const maxH = cell.height - padding * 2;
                            const imgProps = doc.getImageProperties(imgData);
                            const ratio = imgProps.width / imgProps.height;
                            let drawW = maxW, drawH = drawW / ratio;
                            if (drawH > maxH) { drawH = maxH; drawW = drawH * ratio; }
                            doc.addImage(imgData, 'PNG', cell.x + (cell.width - drawW) / 2, cell.y + (cell.height - drawH) / 2, drawW, drawH);
                        } catch (e) {}
                    },
                    didDrawPage: function () {
                        const pageCount = doc.internal.getNumberOfPages();
                        doc.setFontSize(8); doc.setTextColor(150);
                        doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
                    }
                });
                startY = doc.lastAutoTable.finalY + 8;
            }
            doc.save(`Inventario_En_Areas_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generando PDF de áreas:', error);
            Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
        } finally { hideLoading(); }
    }

    function descargarPDFRecepciones() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (!historialRecepcionesFiltrado || historialRecepcionesFiltrado.length === 0) {
            Swal.fire('Sin datos', 'No hay recepciones para exportar', 'info');
            return;
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.setFillColor(44, 62, 80); doc.rect(0, 0, pageWidth, 25, 'F');
        doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
        doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
        doc.setFontSize(11); doc.setFont('helvetica', 'normal');
        doc.text('Historial de Recepciones', pageWidth / 2, 20, { align: 'center' });
        doc.setTextColor(100, 100, 100); doc.setFontSize(9);
        doc.text(`Generado: ${new Date().toLocaleString('es-MX')}`, pageWidth - 14, 32, { align: 'right' });

        const body = historialRecepcionesFiltrado.map(f => [
            String(f.fecha || '-'),
            `${f.producto || '-'} (${f.origen === 'epp' ? 'EPP' : 'General'})`,
            String(f.cantidad ?? '')
        ]);
        doc.autoTable({
            startY: 38,
            head: [['Fecha', 'Producto', 'Cantidad']],
            body: body,
            theme: 'grid',
            styles: { fontSize: 9, cellPadding: 2.5 },
            headStyles: { fillColor: [44, 62, 80], textColor: 255, fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [245, 247, 250] },
            columnStyles: { 0: { cellWidth: 32, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 28, halign: 'center' } },
            margin: { left: 14, right: 14 },
            didDrawPage: function () {
                const pageCount = doc.internal.getNumberOfPages();
                doc.setFontSize(8); doc.setTextColor(150);
                doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
            }
        });
        doc.save(`Historial_Recepciones_${new Date().toISOString().split('T')[0]}.pdf`);
    }

    async function descargarPDFMaquinas() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (inventarioMaquinas.length === 0) { Swal.fire('Sin datos', 'No hay máquinas para exportar', 'info'); return; }
        showLoading();
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(22, 160, 133); doc.rect(0, 0, pageWidth, 25, 'F');
            doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
            doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
            doc.setFontSize(11); doc.setFont('helvetica', 'normal');
            doc.text('Inventario de Máquinas', pageWidth / 2, 20, { align: 'center' });
            doc.setTextColor(100, 100, 100); doc.setFontSize(9);
            doc.text(`Generado: ${new Date().toLocaleString('es-MX')}`, pageWidth - 14, 32, { align: 'right' });
            let startY = 38;
            const imagenesCache = {};
            const tareasCarga = [];
            inventarioMaquinas.forEach(cat => {
                cat.maquinas.forEach(m => {
                    const u = normalizarUrlImagen(m.imagen);
                    if (u && !(u in imagenesCache)) {
                        imagenesCache[u] = null;
                        tareasCarga.push(cargarImagenComoDataURL(u).then(d => { imagenesCache[u] = d; }).catch(() => { imagenesCache[u] = null; }));
                    }
                });
            });
            await Promise.all(tareasCarga);
            for (const categoria of inventarioMaquinas) {
                if (startY > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); startY = 20; }
                doc.setFillColor(26, 188, 156);
                doc.rect(14, startY, pageWidth - 28, 8, 'F');
                doc.setTextColor(255, 255, 255); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
                doc.text(categoria.nombre, 16, startY + 5.5);
                startY += 10;
                const body = categoria.maquinas.map(m => ['', m.nombre, m.estado]);
                doc.autoTable({
                    startY: startY,
                    head: [['Imagen', 'Máquina', 'Estado']],
                    body: body,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 2.5, minCellHeight: 14 },
                    headStyles: { fillColor: [22, 160, 133], textColor: 255, fontStyle: 'bold' },
                    alternateRowStyles: { fillColor: [235, 250, 246] },
                    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 40, halign: 'center' } },
                    margin: { left: 14, right: 14 },
                    didDrawCell: function (data) {
                        if (data.section !== 'body' || data.column.index !== 0) return;
                        const maquina = categoria.maquinas[data.row.index];
                        const u = maquina ? normalizarUrlImagen(maquina.imagen) : '';
                        if (!u || !imagenesCache[u]) return;
                        try {
                            const imgData = imagenesCache[u];
                            const cell = data.cell;
                            const padding = 1.5;
                            const maxW = cell.width - padding * 2;
                            const maxH = cell.height - padding * 2;
                            const imgProps = doc.getImageProperties(imgData);
                            const ratio = imgProps.width / imgProps.height;
                            let drawW = maxW, drawH = drawW / ratio;
                            if (drawH > maxH) { drawH = maxH; drawW = drawH * ratio; }
                            doc.addImage(imgData, 'PNG', cell.x + (cell.width - drawW) / 2, cell.y + (cell.height - drawH) / 2, drawW, drawH);
                        } catch (e) {}
                    },
                    didParseCell: function (data) {
                        if (data.section === 'body' && data.column.index === 2) {
                            const est = data.cell.raw;
                            if (est === 'Funcional') { data.cell.styles.textColor = [46, 204, 113]; data.cell.styles.fontStyle = 'bold'; }
                            else if (est === 'Mantenimiento') { data.cell.styles.textColor = [243, 156, 18]; data.cell.styles.fontStyle = 'bold'; }
                            else if (est === 'Fuera de servicio') { data.cell.styles.textColor = [231, 76, 60]; data.cell.styles.fontStyle = 'bold'; }
                        }
                    },
                    didDrawPage: function () {
                        const pageCount = doc.internal.getNumberOfPages();
                        doc.setFontSize(8); doc.setTextColor(150);
                        doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
                    }
                });
                startY = doc.lastAutoTable.finalY + 8;
            }
            doc.save(`Inventario_Maquinas_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generando PDF:', error);
            Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
        } finally { hideLoading(); }
    }

    function descargarPDFQuimicos() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (!quimicosInventario || quimicosInventario.length === 0) { Swal.fire('Sin datos', 'No hay productos químicos para exportar', 'info'); return; }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const pageWidth = doc.internal.pageSize.getWidth();
        const hoy = new Date();
        doc.setFillColor(230, 126, 34); doc.rect(0, 0, pageWidth, 25, 'F');
        doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
        doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
        doc.setFontSize(11); doc.setFont('helvetica', 'normal');
        doc.text('Químicos & Aromas', pageWidth / 2, 20, { align: 'center' });
        doc.setTextColor(100, 100, 100); doc.setFontSize(9);
        doc.text(`Generado: ${new Date().toLocaleString('es-MX')}`, pageWidth - 14, 32, { align: 'right' });
        const datosOrdenados = [...quimicosInventario].sort((a, b) => new Date(a[1]) - new Date(b[1]));
        const body = datosOrdenados.map(fila => {
            const [producto, vencimiento, cantidad] = fila;
            const fechaVen = new Date(vencimiento);
            const fechaVencStr = formatearFechaVencDDMMYYYY(vencimiento);
            const diffDias = (fechaVen - hoy) / (1000 * 60 * 60 * 24);
            let estado = 'Vigente';
            if (diffDias < 0) estado = 'VENCIDO';
            else if (diffDias <= 60) estado = `Por vencer (${Math.round(diffDias)} d)`;
            return [producto, fechaVencStr, String(cantidad), estado];
        });
        doc.autoTable({
            startY: 38,
            head: [['Producto', 'Vencimiento', 'Cantidad', 'Estado']],
            body: body,
            theme: 'grid',
            styles: { fontSize: 9, cellPadding: 2.5 },
            headStyles: { fillColor: [230, 126, 34], textColor: 255, fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [254, 249, 230] },
            columnStyles: { 0: { cellWidth: 'auto' }, 1: { cellWidth: 30, halign: 'center' }, 2: { cellWidth: 25, halign: 'center' }, 3: { cellWidth: 40, halign: 'center' } },
            margin: { left: 14, right: 14 },
            didParseCell: function (data) {
                if (data.section === 'body' && data.column.index === 3) {
                    const estado = data.cell.raw;
                    if (estado === 'VENCIDO') { data.cell.styles.textColor = [231, 76, 60]; data.cell.styles.fontStyle = 'bold'; }
                    else if (estado.startsWith('Por vencer')) { data.cell.styles.textColor = [243, 156, 18]; data.cell.styles.fontStyle = 'bold'; }
                    else { data.cell.styles.textColor = [46, 204, 113]; }
                }
            },
            didDrawPage: function () {
                const pageCount = doc.internal.getNumberOfPages();
                doc.setFontSize(8); doc.setTextColor(150);
                doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
            }
        });
        doc.save(`Quimicos_Aromas_${new Date().toISOString().split('T')[0]}.pdf`);
    }

    async function descargarPDFEPP() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (productosEPP.length === 0) { Swal.fire('Sin datos', 'No hay productos EPP para exportar', 'info'); return; }
        const categoriasFiltradas = productosEPP
            .map(cat => ({ nombre: cat.nombre, productos: cat.productos.filter(p => p.cantidadClass !== 'ilimitado') }))
            .filter(cat => cat.productos.length > 0);
        if (categoriasFiltradas.length === 0) { Swal.fire('Sin datos', 'No hay productos para exportar (solo hay productos no medibles)', 'info'); return; }
        showLoading();
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(108, 52, 131); doc.rect(0, 0, pageWidth, 25, 'F');
            doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
            doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
            doc.setFontSize(11); doc.setFont('helvetica', 'normal');
            doc.text('Inventario EPP + Botiquín', pageWidth / 2, 20, { align: 'center' });
            doc.setTextColor(100, 100, 100); doc.setFontSize(9);
            doc.text(`Generado: ${new Date().toLocaleString('es-MX')}`, pageWidth - 14, 32, { align: 'right' });
            let startY = 38;
            const imagenesCache = {};
            const tareasCarga = [];
            categoriasFiltradas.forEach(cat => {
                cat.productos.forEach(p => {
                    const u = normalizarUrlImagen(p.imagen) || p.imagenPreview || '';
                    if (u && !(u in imagenesCache)) {
                        imagenesCache[u] = null;
                        tareasCarga.push(cargarImagenComoDataURL(u).then(d => { imagenesCache[u] = d; }).catch(() => { imagenesCache[u] = null; }));
                    }
                });
            });
            await Promise.all(tareasCarga);
            for (const categoria of categoriasFiltradas) {
                if (startY > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); startY = 20; }
                doc.setFillColor(155, 89, 182);
                doc.rect(14, startY, pageWidth - 28, 8, 'F');
                doc.setTextColor(255, 255, 255); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
                doc.text(categoria.nombre, 16, startY + 5.5);
                startY += 10;
                const body = categoria.productos.map(p => ['', p.nombre, String(p.cantidadDisplay)]);
                doc.autoTable({
                    startY: startY,
                    head: [['Imagen', 'Producto', 'Cantidad']],
                    body: body,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 2.5, minCellHeight: 14 },
                    headStyles: { fillColor: [108, 52, 131], textColor: 255, fontStyle: 'bold' },
                    alternateRowStyles: { fillColor: [244, 236, 247] },
                    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 35, halign: 'center' } },
                    margin: { left: 14, right: 14 },
                    didDrawCell: function (data) {
                        if (data.section !== 'body' || data.column.index !== 0) return;
                        const producto = categoria.productos[data.row.index];
                        const u = producto ? (normalizarUrlImagen(producto.imagen) || producto.imagenPreview || '') : '';
                        if (!u || !imagenesCache[u]) return;
                        try {
                            const imgData = imagenesCache[u];
                            const cell = data.cell;
                            const padding = 1.5;
                            const maxW = cell.width - padding * 2;
                            const maxH = cell.height - padding * 2;
                            const imgProps = doc.getImageProperties(imgData);
                            const ratio = imgProps.width / imgProps.height;
                            let drawW = maxW, drawH = drawW / ratio;
                            if (drawH > maxH) { drawH = maxH; drawW = drawH * ratio; }
                            doc.addImage(imgData, 'PNG', cell.x + (cell.width - drawW) / 2, cell.y + (cell.height - drawH) / 2, drawW, drawH);
                        } catch (e) {}
                    },
                    didDrawPage: function () {
                        const pageCount = doc.internal.getNumberOfPages();
                        doc.setFontSize(8); doc.setTextColor(150);
                        doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
                    }
                });
                startY = doc.lastAutoTable.finalY + 8;
            }
            doc.save(`Inventario_EPP_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generando PDF EPP:', error);
            Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
        } finally { hideLoading(); }
    }

    // =========================================================================
    // HELPERS
    // =========================================================================
    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str).replace(/[&<>"']/g, function(m) {
            if (m === '&') return '&amp;';
            if (m === '<') return '&lt;';
            if (m === '>') return '&gt;';
            if (m === '"') return '&quot;';
            if (m === "'") return '&#39;';
            return m;
        });
    }
    function escapeAttr(s) {
        if (!s) return '';
        return String(s).replace(/['"\\]/g, '\\$&');
    }

    function showLoading() {
        const msg = document.getElementById('loadingMessage');
        if (msg) msg.innerHTML = '<p>Por favor espera un momento...</p>';
        const ov = document.getElementById('overlay');
        if (ov) ov.style.display = 'flex';
    }
    function hideLoading() {
        const ov = document.getElementById('overlay');
        if (ov) ov.style.display = 'none';
    }

    // =========================================================================
    // INICIALIZACIÓN
    // =========================================================================
    $(document).ready(async function() {
        modalProductoBS = new bootstrap.Modal(document.getElementById('modalProducto'));
        modalCategoriaBS = new bootstrap.Modal(document.getElementById('modalCategoria'));

        document.getElementById('cfgModalBackdrop')?.addEventListener('click', cerrarConfig);
        document.getElementById('toggle-modo-admin')?.addEventListener('change', function() {
            manejarToggleAdmin(this.checked);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && document.getElementById('cfgModalWrapper')?.classList.contains('show')) {
                cerrarConfig();
            }
        });

        document.getElementById('check-all-pendientes')?.addEventListener('change', function() {
            document.querySelectorAll('.check-pend').forEach(c => { c.checked = this.checked; });
            actualizarBotonesModalSync();
        });

        configurarDragAndDropImagen();
        configurarAutocompleteRecepcion();
        configurarRegistrarMovimientoQuimicos();

        await initDBRecepciones();
        actualizarEstadoConexion();
        aplicarEstadoAdminUI();
        await actualizarBadgePendientes();

        showLoading();
        try {
            await Promise.allSettled([
                cargarCatalogoUnificado(true),
                cargarInventarioAreas(),
                cargarInventarioEPP(),
                cargarInventarioMaquinas(),
                cargarInventarioQuimicos(),
                cargarFallas()
            ]);

            const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
            const selMes = document.getElementById('filtroMesHistorial');
            if (selMes) {
                selMes.innerHTML = '<option value="todos">Mes</option>';
                meses.forEach((m, i) => {
                    const option = document.createElement('option');
                    option.value = String(i + 1).padStart(2, '0');
                    option.textContent = m;
                    selMes.appendChild(option);
                });
            }

            ['filtroTipoHistorial', 'filtroMesHistorial', 'filtroAnioHistorial', 'filtroProductoHistorial'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', aplicarFiltrosHistorial);
            });
            ['filtroMesMant', 'filtroAnioMant', 'filtroTipoMant', 'filtroTextoMant'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', aplicarFiltrosMantenimiento);
            });
            ['filtroMesEPP', 'filtroAnioEPP', 'filtroColaboradorEPP', 'filtroTextoEPP'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', aplicarFiltrosEPP);
            });
            ['filtroCategoriaFallas', 'filtroTextoFallas'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', aplicarFiltrosFallas);
            });

            // Abrir pestaña/subpestaña directa si viene por parámetro (?tab=areas|recepciones|registrar-recepcion|fallas|mantenimiento / ?seccion=...)
            try {
                const params = new URLSearchParams(window.location.search);
                const tabParam = (params.get('tab') || '').toLowerCase();
                const seccionParam = (params.get('seccion') || '').toLowerCase();
                if (['inventario', 'epp', 'maquinas', 'quimicos'].includes(seccionParam)) {
                    cambiarSeccion(seccionParam);
                }
                if (tabParam === 'areas') {
                    cambiarSeccion('inventario');
                    cambiarSubSeccionInventario('areas');
                } else if (tabParam === 'registrar-recepcion' && modoAdmin) {
                    cambiarSeccion('inventario');
                    cambiarSubSeccionInventario('registrar-recepcion');
                } else if (tabParam === 'recepciones') {
                    cambiarSeccion('inventario');
                    cambiarSubSeccionInventario('recepciones');
                } else if (tabParam === 'fallas') {
                    cambiarSeccion('maquinas');
                    cambiarSubSeccionMaquinas('fallas');
                } else if (tabParam === 'mantenimiento') {
                    cambiarSeccion('maquinas');
                    cambiarSubSeccionMaquinas('historial');
                }
            } catch (e) {}

        } catch (error) {
            console.error('Error al cargar los datos:', error);
        } finally {
            hideLoading();
        }

        await verificarBorradorPendienteAlIniciar();
    });
