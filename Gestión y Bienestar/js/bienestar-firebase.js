// =========================================================================
// PIBRISA — CLIENTE FIRESTORE ULTRA-AHORRATIVO PARA GESTIÓN Y BIENESTAR
// -------------------------------------------------------------------------
// • Catálogo de proyectos: caché 6h en localStorage -> 0 lecturas repetidas
// • Directorio de colaboradores (sin PII: nombre, mes/día cumple, fotoUrl):
//   validado por versión -> 0 lecturas si no cambió en Gestión de Empleados
// • Envíos (Sugerencia, Carnet, Encuesta): 1 escritura directa a inbox (0 lecturas)
// • Permiso: 1 writeBatch atómico (2 escrituras: inbox + seguimiento por código)
// • Consulta de permiso: 1 lectura puntual por código único (sin list)
// • Fotos/Evidencias: permanecen en Google Drive; solo URLs se guardan aquí
// =========================================================================

(function (global) {
    'use strict';

    const FB_VERSION = '11.4.0';
    const STORAGE_CAT_KEY = 'pb_bienestar_catalogo_v1';
    const STORAGE_PERFIL_KEY = 'pb_bienestar_perfil_id_v1';
    const STORAGE_DIR_PREFIX = 'pb_bienestar_dir_v1_';
    const CATALOGO_TTL_MS = 6 * 60 * 60 * 1000; // 6 horas

    let _ctxPromise = null;
    let _catalogoMem = null;

    function normTxt(v) {
        return String(v === null || v === undefined ? '' : v).trim();
    }

    function trunc(v, max) {
        return normTxt(v).slice(0, max);
    }

    function generarId(prefijo) {
        const rand = Math.random().toString(36).slice(2, 8);
        return `${prefijo}_${Date.now().toString(36)}_${rand}`;
    }

    async function cargarConfigFirebase() {
        const rutas = ['../firebase-applet-config.json', '/firebase-applet-config.json', './firebase-applet-config.json'];
        for (const ruta of rutas) {
            try {
                const resp = await fetch(ruta, { cache: 'no-cache' });
                if (resp.ok) {
                    const cfg = await resp.json();
                    if (cfg && cfg.apiKey && cfg.projectId) return cfg;
                }
            } catch (e) {}
        }
        throw new Error('No se pudo cargar la configuración de Firebase.');
    }

    async function asegurarInit() {
        if (_ctxPromise) return _ctxPromise;
        _ctxPromise = (async () => {
            const cfg = await cargarConfigFirebase();
            const [appMod, fsMod] = await Promise.all([
                import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app.js`),
                import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-firestore.js`)
            ]);

            const existing = appMod.getApps().find((a) => a.name === 'pibrisa-bienestar');
            const app = existing || appMod.initializeApp(cfg, 'pibrisa-bienestar');
            const db = cfg.firestoreDatabaseId
                ? fsMod.getFirestore(app, cfg.firestoreDatabaseId)
                : fsMod.getFirestore(app);

            return { app, db, sdk: fsMod };
        })();

        try {
            return await _ctxPromise;
        } catch (err) {
            _ctxPromise = null;
            throw err;
        }
    }

    function leerCatalogoCache() {
        try {
            const raw = localStorage.getItem(STORAGE_CAT_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.proyectos) && parsed.fetchedAt) {
                return parsed;
            }
        } catch (e) {}
        return null;
    }

    function guardarCatalogoCache(cat) {
        try {
            localStorage.setItem(STORAGE_CAT_KEY, JSON.stringify(cat));
        } catch (e) {}
    }

    async function obtenerCatalogoProyectos(forzar = false) {
        if (!forzar && _catalogoMem && Array.isArray(_catalogoMem.proyectos) && _catalogoMem.proyectos.length > 0) {
            return _catalogoMem;
        }

        const cached = leerCatalogoCache();
        if (!forzar && cached && cached.proyectos.length > 0 && (Date.now() - cached.fetchedAt) < CATALOGO_TTL_MS) {
            _catalogoMem = cached;
            return cached;
        }

        try {
            const { db, sdk } = await asegurarInit();
            const snap = await sdk.getDoc(sdk.doc(db, 'ge_bienestar_catalogo', 'proyectos'));
            if (snap && snap.exists()) {
                const d = snap.data() || {};
                const proyectos = Array.isArray(d.proyectos) ? d.proyectos.filter((p) => p && p.id) : [];
                const cat = {
                    proyectos,
                    defaultPerfilId: normTxt(d.defaultPerfilId || (proyectos[0] && proyectos[0].id) || ''),
                    fetchedAt: Date.now()
                };
                _catalogoMem = cat;
                guardarCatalogoCache(cat);
                return cat;
            }
        } catch (err) {
            console.warn('Catálogo Bienestar desde Firebase no disponible:', err && err.message ? err.message : err);
        }

        if (cached && cached.proyectos.length > 0) {
            _catalogoMem = cached;
            return cached;
        }
        return { proyectos: [], defaultPerfilId: '', fetchedAt: Date.now() };
    }

    async function obtenerPerfilActivoBienestar(forzar = false) {
        const cat = await obtenerCatalogoProyectos(forzar);
        const lista = Array.isArray(cat.proyectos) ? cat.proyectos : [];
        if (lista.length === 0) return null;

        let guardado = '';
        try { guardado = normTxt(localStorage.getItem(STORAGE_PERFIL_KEY) || ''); } catch (e) {}
        const encontrado = lista.find((p) => p.id === guardado)
            || lista.find((p) => p.id === cat.defaultPerfilId)
            || lista[0];

        if (encontrado && encontrado.id) {
            try { localStorage.setItem(STORAGE_PERFIL_KEY, encontrado.id); } catch (e) {}
        }
        return encontrado || null;
    }

    function seleccionarPerfilBienestar(perfilId) {
        const id = normTxt(perfilId);
        if (!id) return;
        try { localStorage.setItem(STORAGE_PERFIL_KEY, id); } catch (e) {}
    }

    async function obtenerDirectorioActivos(forzar = false) {
        const perfil = await obtenerPerfilActivoBienestar(forzar);
        if (!perfil || !perfil.id) {
            return { ok: false, activos: [], perfil: null };
        }

        const dirKey = STORAGE_DIR_PREFIX + perfil.id;
        let cached = null;
        try {
            const raw = localStorage.getItem(dirKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.activos)) cached = parsed;
            }
        } catch (e) {}

        const versionEsperada = Number(perfil.directorioVersion || 0);
        if (!forzar && cached && cached.activos.length > 0 && Number(cached.version) === versionEsperada) {
            return { ok: true, activos: cached.activos, perfil, fromCache: true };
        }

        try {
            const { db, sdk } = await asegurarInit();
            const snap = await sdk.getDoc(sdk.doc(db, 'ge_bienestar_directorio', perfil.id));
            if (snap && snap.exists()) {
                const d = snap.data() || {};
                const activos = Array.isArray(d.activos) ? d.activos : [];
                const ver = Number(d.version || versionEsperada || 0);
                try {
                    localStorage.setItem(dirKey, JSON.stringify({
                        perfilId: perfil.id,
                        version: ver,
                        fetchedAt: Date.now(),
                        activos
                    }));
                } catch (e) {}
                return { ok: true, activos, perfil, fromCache: false };
            }
        } catch (err) {
            console.warn('Directorio Bienestar Firebase error:', err && err.message ? err.message : err);
        }

        if (cached && cached.activos.length > 0) {
            return { ok: true, activos: cached.activos, perfil, fromCache: true };
        }
        return { ok: false, activos: [], perfil };
    }

    async function asegurarPerfilDestino() {
        let perfil = await obtenerPerfilActivoBienestar(false);
        if (!perfil) {
            perfil = await obtenerPerfilActivoBienestar(true);
        }
        if (!perfil || !perfil.id) {
            throw new Error('No hay un proyecto configurado todavía en Gestión de Empleados.');
        }
        return perfil;
    }

    // ==================== ENVÍOS A FIRESTORE (0 LECTURAS, 1-2 ESCRITURAS) ====================
    async function enviarSugerenciaFirestore(datos) {
        const perfil = await asegurarPerfilDestino();
        const { db, sdk } = await asegurarInit();
        const itemId = generarId('sug');

        const payload = {
            id: itemId,
            fecha: trunc(datos.fecha || new Date().toISOString(), 40),
            nombre: trunc(datos.nombre || '', 120),
            identidad: trunc(datos.identidad || '', 40),
            mensaje: trunc(datos.mensaje || '', 2000),
            vista: false
        };

        await sdk.setDoc(sdk.doc(db, 'ge_perfiles', perfil.id, 'bienestar_inbox', itemId), {
            id: itemId,
            perfilId: perfil.id,
            tipo: 'sugerencia',
            payload,
            createdAt: sdk.serverTimestamp()
        });
        return { ok: true, id: itemId, perfilId: perfil.id };
    }

    async function enviarPermisoFirestore(datos) {
        const perfil = await asegurarPerfilDestino();
        const { db, sdk } = await asegurarInit();
        const codigo = trunc(datos.codigo || '', 16).toUpperCase();
        if (!/^[A-Z0-9-]{5,16}$/.test(codigo)) {
            throw new Error('Código de seguimiento inválido.');
        }

        const itemId = generarId('per');
        const fotosLimpias = trunc(datos.fotos || '', 2000);
        const fechaSolicitud = trunc(datos.fechaSolicitud || new Date().toISOString(), 40);
        const fechaPermiso = trunc(datos.fechaPermiso || new Date().toISOString().slice(0, 10), 20);
        const tipoPermiso = datos.tipoPermiso === 'horas' ? 'horas' : 'dias';
        const cantidadDias = trunc(datos.cantidadDias || '', 20);
        const horasPermiso = trunc(datos.horasPermiso || '', 60);
        const colaborador = trunc(datos.colaborador || datos.nombre || '', 140);
        const identidad = trunc(datos.identidad || '', 40);
        const telefono = trunc(datos.telefono || '', 30);
        const motivo = trunc(datos.motivo || '', 2000);

        const payload = {
            codigo,
            fechaSolicitud,
            fechaPermiso,
            fechaInicio: fechaPermiso,
            fechaFin: fechaPermiso,
            tipoPermiso,
            cantidadDias,
            horasPermiso,
            colaborador,
            nombre: colaborador,
            identidad,
            telefono,
            motivo,
            justificacion: motivo,
            fotos: fotosLimpias.startsWith('data:') ? '' : fotosLimpias,
            evidencias: fotosLimpias.startsWith('data:') ? '' : fotosLimpias,
            estado: 'Pendiente',
            motivoRechazo: '',
            comentarioAdmin: ''
        };

        const batch = sdk.writeBatch(db);
        batch.set(sdk.doc(db, 'ge_perfiles', perfil.id, 'bienestar_inbox', itemId), {
            id: itemId,
            perfilId: perfil.id,
            tipo: 'permiso',
            payload,
            createdAt: sdk.serverTimestamp()
        });

        batch.set(sdk.doc(db, 'ge_permisos_estado', codigo), {
            codigo,
            perfilId: perfil.id,
            fechaSolicitud,
            nombre: colaborador,
            fechaInicio: fechaPermiso,
            fechaFin: fechaPermiso,
            tipoPermiso,
            cantidadDias,
            horasPermiso,
            telefono,
            motivo: motivo || 'Permiso',
            justificacion: motivo,
            estado: 'Pendiente',
            evidencias: fotosLimpias.startsWith('data:') ? '' : fotosLimpias,
            comentarioAdmin: '',
            updatedAt: sdk.serverTimestamp()
        });

        await batch.commit();
        return { ok: true, id: itemId, codigo, perfilId: perfil.id };
    }

    async function consultarPermisoPorCodigoFirestore(codigo) {
        const codLimpio = trunc(codigo || '', 16).toUpperCase();
        if (!/^[A-Z0-9-]{5,16}$/.test(codLimpio)) {
            return { success: false, solicitud: null };
        }

        const { db, sdk } = await asegurarInit();
        const snap = await sdk.getDoc(sdk.doc(db, 'ge_permisos_estado', codLimpio));
        if (!snap || !snap.exists()) {
            return { success: false, solicitud: null };
        }

        const d = snap.data() || {};
        return {
            success: true,
            solicitud: {
                codigo: d.codigo || codLimpio,
                fechaSolicitud: d.fechaSolicitud || '',
                fechaPermiso: d.fechaInicio || '',
                tipoPermiso: d.tipoPermiso || (d.horasPermiso ? 'horas' : 'dias'),
                cantidadDias: d.cantidadDias || '',
                horasPermiso: d.horasPermiso || '',
                colaborador: d.nombre || '',
                telefono: d.telefono || '',
                motivo: d.motivo || d.justificacion || '',
                fotos: d.evidencias || '',
                estado: d.estado || 'Pendiente',
                motivoRechazo: d.comentarioAdmin || ''
            }
        };
    }

    async function enviarCarnetFirestore(datos) {
        const perfil = await asegurarPerfilDestino();
        const { db, sdk } = await asegurarInit();
        const itemId = generarId('car');
        const fotosLimpias = trunc(datos.fotos || '', 2000);
        const teniaCarnet = trunc(datos.teniaCarnet || '', 20);
        const tieneCarnetAnterior = trunc(datos.tieneCarnetAnterior || '', 20);
        const motivo = teniaCarnet === 'No'
            ? 'Primer carnet'
            : (tieneCarnetAnterior === 'Sí' ? 'Reposición (con carnet anterior)' : 'Reposición (extravío)');

        const payload = {
            id: itemId,
            fechaSolicitud: trunc(datos.fechaSolicitud || new Date().toISOString(), 40),
            fecha: trunc(datos.fechaSolicitud || new Date().toISOString(), 40),
            colaborador: trunc(datos.colaborador || datos.nombre || '', 140),
            nombre: trunc(datos.colaborador || datos.nombre || '', 140),
            identidad: trunc(datos.identidad || '', 40),
            tiempoOrganizacion: trunc(datos.tiempoOrganizacion || '', 60),
            teniaCarnet,
            tieneCarnetAnterior,
            motivo,
            observaciones: trunc(datos.observaciones || '', 500),
            fotos: fotosLimpias.startsWith('data:') ? '' : fotosLimpias,
            evidencia: fotosLimpias.startsWith('data:') ? '' : fotosLimpias,
            vista: false
        };

        await sdk.setDoc(sdk.doc(db, 'ge_perfiles', perfil.id, 'bienestar_inbox', itemId), {
            id: itemId,
            perfilId: perfil.id,
            tipo: 'carnet',
            payload,
            createdAt: sdk.serverTimestamp()
        });
        return { ok: true, id: itemId, perfilId: perfil.id };
    }

    async function enviarEncuestaFirestore(datos) {
        const perfil = await asegurarPerfilDestino();
        const { db, sdk } = await asegurarInit();
        const itemId = generarId('enc');

        const payload = {
            id: itemId,
            fecha: trunc(datos.fecha || new Date().toISOString(), 40),
            nombre: trunc(datos.nombre || '', 140),
            identidad: trunc(datos.identidad || '', 40),
            proyecto: trunc(perfil.ubicacion ? `${perfil.proyecto} - ${perfil.ubicacion}` : perfil.proyecto, 160),
            tiempo: trunc(datos.tiempo || '', 60),
            area: trunc(datos.area || '', 80),
            clima_1: trunc(datos.clima_1 || '', 5),
            clima_2: trunc(datos.clima_2 || '', 5),
            clima_3: trunc(datos.clima_3 || '', 5),
            clima_4: trunc(datos.clima_4 || '', 5),
            clima_5: trunc(datos.clima_5 || '', 5),
            clima_6: trunc(datos.clima_6 || '', 5),
            super_1: trunc(datos.super_1 || '', 5),
            super_2: trunc(datos.super_2 || '', 5),
            super_3: trunc(datos.super_3 || '', 5),
            super_4: trunc(datos.super_4 || '', 5),
            super_5: trunc(datos.super_5 || '', 5),
            super_6: trunc(datos.super_6 || '', 5),
            super_7: trunc(datos.super_7 || '', 5),
            super_8: trunc(datos.super_8 || '', 5),
            coord_1: trunc(datos.coord_1 || '', 5),
            coord_2: trunc(datos.coord_2 || '', 5),
            coord_3: trunc(datos.coord_3 || '', 5),
            coord_4: trunc(datos.coord_4 || '', 5),
            respeto_1: trunc(datos.respeto_1 || '', 5),
            respeto_2: trunc(datos.respeto_2 || '', 5),
            respeto_3: trunc(datos.respeto_3 || '', 5),
            respeto_4: trunc(datos.respeto_4 || '', 5),
            mejorar: trunc(datos.mejorar || '', 1500),
            maltrato: trunc(datos.maltrato || '', 1500),
            gusta_cambiar: trunc(datos.gusta_cambiar || '', 1500)
        };

        await sdk.setDoc(sdk.doc(db, 'ge_perfiles', perfil.id, 'bienestar_inbox', itemId), {
            id: itemId,
            perfilId: perfil.id,
            tipo: 'encuesta',
            payload,
            createdAt: sdk.serverTimestamp()
        });
        return { ok: true, id: itemId, perfilId: perfil.id };
    }

    global.PB_BIENESTAR_FB = {
        obtenerCatalogoProyectos,
        obtenerPerfilActivoBienestar,
        seleccionarPerfilBienestar,
        obtenerDirectorioActivos,
        enviarSugerenciaFirestore,
        enviarPermisoFirestore,
        consultarPermisoPorCodigoFirestore,
        enviarCarnetFirestore,
        enviarEncuestaFirestore
    };
})(window);
