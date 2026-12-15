// ==================== GESTOR DE PERFILES (PROYECTO / UBICACIÓN) ====================
// Maneja los perfiles por Proyecto o Proyecto / Ubicación, su meta diaria de empleados,
// su fecha de inicio de conteo de incidentes, y su enlace con el libro de Google Sheets
// administrado por PIBRISA-12-Gestion-Empleados-Global.gs.
(function (global) {
    'use strict';

    const STORAGE_KEY_PERFILES = 'pibrisa_sup_rrhh_perfiles_v1';
    const STORAGE_KEY_ACTIVO = 'pibrisa_sup_rrhh_perfil_activo_v1';
    const STORAGE_KEY_SCRIPT_URL = 'pibrisa_sup_rrhh_script_url_v1';
    const DB_PREFIX = 'PisosBrillantesSupRRHH_';

    function hoyISO() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function normalizarTexto(val) {
        return String(val || '').trim().replace(/\s+/g, ' ');
    }

    function normalizarFechaISO(val) {
        const s = String(val || '').trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        return '';
    }

    function normalizarClave(proyecto, ubicacion) {
        return (normalizarTexto(proyecto) + '||' + normalizarTexto(ubicacion)).toLowerCase();
    }

    function parsearMeta(val) {
        const num = parseInt(String(val || '').trim(), 10);
        if (!Number.isFinite(num) || num < 1) return null;
        return Math.min(99999, num);
    }

    function normalizarPerfil(p) {
        return {
            id: String(p.id),
            proyecto: normalizarTexto(p.proyecto),
            ubicacion: normalizarTexto(p.ubicacion || ''),
            metaEmpleadosDiarios: parsearMeta(p.metaEmpleadosDiarios) || 1,
            fechaInicioIncidentes: normalizarFechaISO(p.fechaInicioIncidentes) || hoyISO(),
            spreadsheetId: String(p.spreadsheetId || '').trim(),
            spreadsheetUrl: String(p.spreadsheetUrl || '').trim(),
            fotosFolderId: String(p.fotosFolderId || '').trim(),
            creadoEn: p.creadoEn || new Date().toISOString(),
            actualizadoEn: p.actualizadoEn || p.creadoEn || new Date().toISOString()
        };
    }

    function leerPerfilesRaw() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_PERFILES);
            const arr = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(arr)) return [];
            return arr
                .filter(p => p && typeof p === 'object' && p.id && normalizarTexto(p.proyecto))
                .map(normalizarPerfil);
        } catch (e) {
            return [];
        }
    }

    function guardarPerfilesRaw(lista) {
        localStorage.setItem(STORAGE_KEY_PERFILES, JSON.stringify(lista));
    }

    function formatearEtiqueta(perfil) {
        if (!perfil) return 'Sin perfil seleccionado';
        const p = normalizarTexto(perfil.proyecto);
        const u = normalizarTexto(perfil.ubicacion);
        return u ? `${p} / ${u}` : p;
    }

    const PB_PERFILES = {
        STORAGE_KEY_PERFILES,
        STORAGE_KEY_ACTIVO,
        STORAGE_KEY_SCRIPT_URL,
        DB_PREFIX,
        hoyISO,

        obtenerScriptUrl() {
            try {
                const manual = String(localStorage.getItem(STORAGE_KEY_SCRIPT_URL) || '').trim();
                if (manual) return manual;
            } catch (e) {}
            const desdeEndpoints = (global.PIBRISA_ENDPOINTS && global.PIBRISA_ENDPOINTS.EMPLEADOS_GLOBAL)
                ? String(global.PIBRISA_ENDPOINTS.EMPLEADOS_GLOBAL).trim()
                : '';
            if (desdeEndpoints) return desdeEndpoints;
            try {
                if (global.parent && global.parent !== global && global.parent.PIBRISA_ENDPOINTS && global.parent.PIBRISA_ENDPOINTS.EMPLEADOS_GLOBAL) {
                    return String(global.parent.PIBRISA_ENDPOINTS.EMPLEADOS_GLOBAL).trim();
                }
            } catch (e) {}
            return '';
        },

        guardarScriptUrl(url) {
            const limpia = String(url || '').trim();
            if (limpia) {
                let parsed;
                try {
                    parsed = new URL(limpia);
                } catch (e) {
                    throw new Error('La URL ingresada no tiene un formato válido.');
                }
                const esHostValido = parsed.protocol === 'https:' && parsed.hostname === 'script.google.com';
                const esRutaValida = parsed.pathname.startsWith('/macros/s/') && parsed.pathname.endsWith('/exec');
                if (!esHostValido || !esRutaValida) {
                    throw new Error('La URL debe ser una implementación válida de Google Apps Script terminada en /exec.');
                }
                localStorage.setItem(STORAGE_KEY_SCRIPT_URL, limpia);
            } else {
                localStorage.removeItem(STORAGE_KEY_SCRIPT_URL);
            }
            return limpia;
        },

        listar() {
            return leerPerfilesRaw().sort((a, b) =>
                formatearEtiqueta(a).localeCompare(formatearEtiqueta(b), 'es', { sensitivity: 'base' })
            );
        },

        obtenerPorId(id) {
            if (!id) return null;
            return leerPerfilesRaw().find(p => p.id === String(id)) || null;
        },

        obtenerActivoId() {
            const lista = leerPerfilesRaw();
            if (lista.length === 0) {
                try { localStorage.removeItem(STORAGE_KEY_ACTIVO); } catch (e) {}
                return '';
            }
            let saved = '';
            try { saved = localStorage.getItem(STORAGE_KEY_ACTIVO) || ''; } catch (e) {}
            if (saved && lista.some(p => p.id === saved)) {
                return saved;
            }
            const primero = this.listar()[0];
            if (primero) {
                try { localStorage.setItem(STORAGE_KEY_ACTIVO, primero.id); } catch (e) {}
                return primero.id;
            }
            return '';
        },

        obtenerActivo() {
            const id = this.obtenerActivoId();
            return id ? this.obtenerPorId(id) : null;
        },

        obtenerMetaActiva() {
            const activo = this.obtenerActivo();
            return (activo && activo.metaEmpleadosDiarios >= 1) ? activo.metaEmpleadosDiarios : 1;
        },

        obtenerFechaInicioIncidentesActiva() {
            const activo = this.obtenerActivo();
            return (activo && activo.fechaInicioIncidentes) ? activo.fechaInicioIncidentes : hoyISO();
        },

        obtenerNombreDB(id) {
            const targetId = id || this.obtenerActivoId();
            return DB_PREFIX + (targetId || 'default');
        },

        formatearEtiqueta,

        seleccionar(id) {
            const existe = this.obtenerPorId(id);
            if (!existe) return null;
            localStorage.setItem(STORAGE_KEY_ACTIVO, existe.id);
            return existe;
        },

        sincronizarListaDesdeServidor(perfilesRemotos) {
            if (!Array.isArray(perfilesRemotos)) return this.listar();
            const normalizados = perfilesRemotos
                .filter(p => p && p.id && normalizarTexto(p.proyecto))
                .map(normalizarPerfil);
            const locales = leerPerfilesRaw();

            // Conservar perfiles locales que aún no tienen spreadsheetId (creados offline antes de conectar el script)
            const idsRemotos = new Set(normalizados.map(p => p.id));
            const clavesRemotas = new Set(normalizados.map(p => normalizarClave(p.proyecto, p.ubicacion)));
            const soloLocales = locales.filter(p =>
                !p.spreadsheetId &&
                !idsRemotos.has(p.id) &&
                !clavesRemotas.has(normalizarClave(p.proyecto, p.ubicacion))
            );

            const combinados = [...normalizados, ...soloLocales];
            guardarPerfilesRaw(combinados);

            const activoActual = localStorage.getItem(STORAGE_KEY_ACTIVO);
            if (!activoActual || !combinados.some(p => p.id === activoActual)) {
                const ordenados = this.listar();
                if (ordenados.length > 0) {
                    localStorage.setItem(STORAGE_KEY_ACTIVO, ordenados[0].id);
                } else {
                    localStorage.removeItem(STORAGE_KEY_ACTIVO);
                }
            }
            return this.listar();
        },

        guardarPerfilDesdeServidor(perfilRemoto) {
            if (!perfilRemoto || !perfilRemoto.id) return null;
            const norm = normalizarPerfil(perfilRemoto);
            const lista = leerPerfilesRaw();
            const idx = lista.findIndex(p => p.id === norm.id);
            if (idx >= 0) {
                lista[idx] = norm;
            } else {
                lista.push(norm);
            }
            guardarPerfilesRaw(lista);
            localStorage.setItem(STORAGE_KEY_ACTIVO, norm.id);
            return norm;
        },

        crear({ id = '', proyecto, ubicacion = '', metaEmpleadosDiarios, fechaInicioIncidentes = '', spreadsheetId = '', spreadsheetUrl = '', fotosFolderId = '' }) {
            const proy = normalizarTexto(proyecto);
            const ubic = normalizarTexto(ubicacion);
            const meta = parsearMeta(metaEmpleadosDiarios);
            const fechaInc = normalizarFechaISO(fechaInicioIncidentes) || hoyISO();

            if (!proy) {
                throw new Error('Debes ingresar el nombre del proyecto.');
            }
            if (!meta) {
                throw new Error('La meta de empleados diarios debe ser un número entero mayor o igual a 1.');
            }

            const lista = leerPerfilesRaw();
            const nuevaClave = normalizarClave(proy, ubic);
            if (lista.some(p => normalizarClave(p.proyecto, p.ubicacion) === nuevaClave)) {
                throw new Error(ubic
                    ? `Ya existe un perfil para "${proy} / ${ubic}".`
                    : `Ya existe un perfil para el proyecto "${proy}".`);
            }

            const ahora = new Date().toISOString();
            const nuevo = {
                id: String(id || '').trim() || ('perf_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)),
                proyecto: proy,
                ubicacion: ubic,
                metaEmpleadosDiarios: meta,
                fechaInicioIncidentes: fechaInc,
                spreadsheetId: String(spreadsheetId || '').trim(),
                spreadsheetUrl: String(spreadsheetUrl || '').trim(),
                fotosFolderId: String(fotosFolderId || '').trim(),
                creadoEn: ahora,
                actualizadoEn: ahora
            };

            lista.push(nuevo);
            guardarPerfilesRaw(lista);
            localStorage.setItem(STORAGE_KEY_ACTIVO, nuevo.id);
            return nuevo;
        },

        actualizar(id, { proyecto, ubicacion = '', metaEmpleadosDiarios, fechaInicioIncidentes = '', spreadsheetId, spreadsheetUrl, fotosFolderId }) {
            const lista = leerPerfilesRaw();
            const idx = lista.findIndex(p => p.id === String(id));
            if (idx === -1) {
                throw new Error('No se encontró el perfil seleccionado.');
            }

            const proy = normalizarTexto(proyecto);
            const ubic = normalizarTexto(ubicacion);
            const meta = parsearMeta(metaEmpleadosDiarios);
            const fechaInc = normalizarFechaISO(fechaInicioIncidentes) || lista[idx].fechaInicioIncidentes || hoyISO();

            if (!proy) {
                throw new Error('Debes ingresar el nombre del proyecto.');
            }
            if (!meta) {
                throw new Error('La meta de empleados diarios debe ser un número entero mayor o igual a 1.');
            }

            const nuevaClave = normalizarClave(proy, ubic);
            if (lista.some((p, i) => i !== idx && normalizarClave(p.proyecto, p.ubicacion) === nuevaClave)) {
                throw new Error(ubic
                    ? `Ya existe otro perfil para "${proy} / ${ubic}".`
                    : `Ya existe otro perfil para el proyecto "${proy}".`);
            }

            lista[idx] = {
                ...lista[idx],
                proyecto: proy,
                ubicacion: ubic,
                metaEmpleadosDiarios: meta,
                fechaInicioIncidentes: fechaInc,
                spreadsheetId: spreadsheetId !== undefined ? String(spreadsheetId || '').trim() : lista[idx].spreadsheetId,
                spreadsheetUrl: spreadsheetUrl !== undefined ? String(spreadsheetUrl || '').trim() : lista[idx].spreadsheetUrl,
                fotosFolderId: fotosFolderId !== undefined ? String(fotosFolderId || '').trim() : lista[idx].fotosFolderId,
                actualizadoEn: new Date().toISOString()
            };

            guardarPerfilesRaw(lista);
            return lista[idx];
        },

        async eliminar(id) {
            const lista = leerPerfilesRaw();
            const target = lista.find(p => p.id === String(id));
            if (!target) return false;

            const nuevaLista = lista.filter(p => p.id !== String(id));
            guardarPerfilesRaw(nuevaLista);

            // Eliminar base IndexedDB exclusiva de este perfil
            try {
                if (global.PB_DB && typeof global.PB_DB.cerrar === 'function') {
                    await global.PB_DB.cerrar();
                }
                await new Promise((resolve) => {
                    const req = indexedDB.deleteDatabase(DB_PREFIX + target.id);
                    req.onsuccess = () => resolve();
                    req.onerror = () => resolve();
                    req.onblocked = () => resolve();
                });
            } catch (e) {}

            // Seleccionar siguiente perfil si el eliminado era el activo
            const activoActual = localStorage.getItem(STORAGE_KEY_ACTIVO);
            if (activoActual === target.id) {
                if (nuevaLista.length > 0) {
                    const ordenados = this.listar();
                    localStorage.setItem(STORAGE_KEY_ACTIVO, ordenados[0].id);
                } else {
                    localStorage.removeItem(STORAGE_KEY_ACTIVO);
                }
            }
            return true;
        }
    };

    global.PB_PERFILES = PB_PERFILES;
})(window);
