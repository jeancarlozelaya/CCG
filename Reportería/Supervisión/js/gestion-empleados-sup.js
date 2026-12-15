/* =========================================================================
   GESTIÓN DE EMPLEADOS GLOBAL — SUPERVISIÓN (Pisos Brillantes)
   Réplica funcional 1:1 de Gestión de Empleados & Disciplina
   + Perfil Global (Proyecto / Ubicación / Sub-ubicación)
   + Almacenamiento 100% LOCAL en IndexedDB (0 lecturas / 0 escrituras Firebase)
   + Acceso restringido temporalmente a Administradores
   ========================================================================= */

(function () {
    'use strict';

    // ==================== CONSTANTES ====================
    const DB_NAME = 'PisosBrillantesSupEmpleadosLocalDB';
    const DB_VERSION = 2;
    const STORES = [
        'activos',
        'ingresos',
        'egresos',
        'ausencias',
        'disciplina',
        'evaluaciones',
        'incidentes',
        'horasExtras',
        'asistencia',
        'metas'
    ];
    const PERFIL_STORAGE_KEY = 'pibrisa_sup_ge_perfil_v1';
    const PAGE_SIZE = 10;

    const MESES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const MESES_LARGO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

    const MOTIVOS_EGRESO = [
        'Renuncia Voluntaria',
        'Despido',
        'Abandono de Labores',
        'Fin de Contrato',
        'Traslado de Proyecto',
        'Otro'
    ];

    const MOTIVOS_AUSENCIA = [
        'Incapacidad',
        'Permiso',
        'No se presentó',
        'Nuevo Ingreso',
        'Vacaciones'
    ];

    const CATEGORIAS_SISO = [
        { code: 'FAT', label: 'FAT - Fatalidad', color: '#e74c3c' },
        { code: 'LWC', label: 'LWC - Caso con Tiempo Perdido', color: '#e67e22' },
        { code: 'MTC', label: 'MTC - Caso de Tratamiento Médico', color: '#f39c12' },
        { code: 'FAC', label: 'FAC - Caso de Primeros Auxilios', color: '#3498db' },
        { code: 'N-M', label: 'N-M - Cuasi Accidente (Near-Miss)', color: '#2ecc71' }
    ];

    const PARTES_CUERPO = [
        { id: 'cabeza', label: 'Cabeza' },
        { id: 'ojos', label: 'Ojos' },
        { id: 'torso', label: 'Torso / Espalda' },
        { id: 'brazo-izquierdo', label: 'Brazo Izquierdo' },
        { id: 'brazo-derecho', label: 'Brazo Derecho' },
        { id: 'mano-izquierda', label: 'Mano Izquierda' },
        { id: 'mano-derecha', label: 'Mano Derecha' },
        { id: 'pierna-izquierda', label: 'Pierna Izquierda' },
        { id: 'pierna-derecha', label: 'Pierna Derecha' },
        { id: 'pie-izquierdo', label: 'Pie Izquierdo' },
        { id: 'pie-derecho', label: 'Pie Derecho' },
        { id: 'otro', label: 'Otro' }
    ];

    const CRITERIOS_EVALUACION = [
        {
            grupo: 'Productividad',
            items: [
                'Calidad del trabajo realizado',
                'Cumplimiento de tareas asignadas',
                'Rapidez y eficiencia en la ejecución',
                'Uso adecuado de materiales y químicos',
                'Cuidado y manejo del equipo de trabajo',
                'Organización de su área de trabajo',
                'Cumplimiento de estándares de limpieza'
            ]
        },
        {
            grupo: 'Iniciativa y Actitud',
            items: [
                'Disposición para colaborar en equipo',
                'Actitud proactiva ante imprevistos',
                'Capacidad para seguir instrucciones',
                'Interés por mejorar su desempeño',
                'Adaptabilidad a cambios de área o turno',
                'Comunicación efectiva con supervisores',
                'Atención y trato respetuoso a clientes/usuarios',
                'Reporte oportuno de fallas o novedades'
            ]
        },
        {
            grupo: 'Conducta y Disciplina',
            items: [
                'Puntualidad en hora de entrada y salida',
                'Asistencia constante y responsable',
                'Presentación personal y uso completo de uniforme',
                'Uso obligatorio de equipo de protección (EPP)',
                'Respeto a normas y reglamentos internos',
                'Relaciones interpersonales con compañeros',
                'Honestidad e integridad en sus labores'
            ]
        }
    ];

    // ==================== ESTADO EN MEMORIA ====================
    let dbPromise = null;
    let currentSession = null;
    let activePane = 'dashboard';
    let perfil = { proyecto: '', ubicacion: '', subUbicacion: '' };
    let charts = {};
    let state = {
        activos: [],
        ingresos: [],
        egresos: [],
        ausencias: [],
        disciplina: [],
        evaluaciones: [],
        incidentes: [],
        horasExtras: [],
        asistencia: [],
        metas: []
    };
    let pagination = {
        rotacion: 1,
        ausencias: 1,
        disciplina: 1,
        evaluaciones: 1,
        incidentes: 1
    };

    // ==================== UTILIDADES ====================
    function uid(prefix) {
        return `${prefix || 'id'}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function escapeHtml(str) {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getHoyStr() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function parseFechaLocal(str) {
        if (!str) return null;
        if (str instanceof Date && !isNaN(str.getTime())) {
            return new Date(str.getFullYear(), str.getMonth(), str.getDate());
        }
        const raw = String(str).trim();
        let m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (m) return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
        m = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (m) return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
        const d = new Date(raw);
        return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }

    function formatDateDMY(str) {
        const d = parseFechaLocal(str);
        if (!d) return '-';
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    }

    function formatDateISO(d) {
        if (!d || isNaN(d.getTime())) return '';
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function calcularEdad(fechaNacStr) {
        const nac = parseFechaLocal(fechaNacStr);
        if (!nac) return null;
        const hoy = new Date();
        let edad = hoy.getFullYear() - nac.getFullYear();
        const m = hoy.getMonth() - nac.getMonth();
        if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
        return edad >= 0 && edad < 120 ? edad : null;
    }

    function calcularFechaVencimientoContrato(fechaInicioStr, tiempoContrato) {
        const inicio = parseFechaLocal(fechaInicioStr);
        if (!inicio) return null;
        const txt = String(tiempoContrato || '').toLowerCase();
        if (txt.includes('indefinido') || !txt) return null;
        const venc = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
        if (txt.includes('6')) {
            venc.setMonth(venc.getMonth() + 6);
        } else if (txt.includes('1 año') || txt.includes('1 ano') || txt.includes('12')) {
            venc.setFullYear(venc.getFullYear() + 1);
        } else if (txt.includes('3')) {
            venc.setMonth(venc.getMonth() + 3);
        } else {
            return null;
        }
        return venc;
    }

    function diasEntre(fechaA, fechaB) {
        const a = parseFechaLocal(fechaA);
        const b = parseFechaLocal(fechaB);
        if (!a || !b) return 0;
        return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
    }

    function formatIdentidadInput(val) {
        const digits = String(val || '').replace(/\D/g, '').slice(0, 13);
        if (digits.length > 8) return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
        if (digits.length > 4) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
        return digits;
    }

    function formatTelefonoInput(val) {
        const digits = String(val || '').replace(/\D/g, '').slice(0, 8);
        if (digits.length > 4) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
        return digits;
    }

    function comprimirFoto(file) {
        return new Promise((resolve, reject) => {
            if (!file) return resolve('');
            const reader = new FileReader();
            reader.onload = function (ev) {
                const img = new Image();
                img.onload = function () {
                    const maxDim = 420;
                    let w = img.width;
                    let h = img.height;
                    if (w > maxDim || h > maxDim) {
                        if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                        else { w = Math.round((w * maxDim) / h); h = maxDim; }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    resolve(canvas.toDataURL('image/jpeg', 0.78));
                };
                img.onerror = () => resolve(ev.target.result || '');
                img.src = ev.target.result;
            };
            reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
            reader.readAsDataURL(file);
        });
    }

    function toast(icon, title) {
        if (window.Swal) {
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon,
                title,
                showConfirmButton: false,
                timer: 2600,
                timerProgressBar: true
            });
        }
    }

    function isDarkMode() {
        return document.documentElement.classList.contains('modo-oscuro');
    }

    function chartTextColor() {
        return isDarkMode() ? '#cbd5e1' : '#334155';
    }

    function chartGridColor() {
        return isDarkMode() ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)';
    }

    function destroyChart(key) {
        if (charts[key]) {
            try { charts[key].destroy(); } catch (e) {}
            delete charts[key];
        }
    }

    function verFotoGrande(src, nombre) {
        if (!src) return;
        if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
            window.PibrisaUI.openPhotoViewer(src, nombre || 'Fotografía');
            return;
        }
        Swal.fire({
            title: escapeHtml(nombre || 'Fotografía'),
            imageUrl: src,
            imageAlt: nombre || 'Foto',
            confirmButtonText: 'Cerrar'
        });
    }

    // ==================== INDEXEDDB LOCAL (0 FIREBASE) ====================
    function openDB() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = function (e) {
                const db = e.target.result;
                STORES.forEach(s => {
                    if (!db.objectStoreNames.contains(s)) {
                        db.createObjectStore(s, { keyPath: 'id' });
                    }
                });
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        return dbPromise;
    }

    async function dbGetAll(store) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readonly');
            const req = tx.objectStore(store).getAll();
            req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
            req.onerror = () => reject(req.error);
        });
    }

    async function dbPut(store, item) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).put(item);
            tx.oncomplete = () => resolve(item);
            tx.onerror = () => reject(tx.error);
        });
    }

    async function dbDelete(store, id) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).delete(id);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async function dbClearStore(store) {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async function cargarTodoLocal() {
        const results = await Promise.all(STORES.map(s => dbGetAll(s)));
        STORES.forEach((s, idx) => {
            state[s] = results[idx] || [];
        });
    }

    // ==================== PERFIL GLOBAL (PROYECTO / UBICACIÓN / SUB-UBICACIÓN) ====================
    function getCatalogoJerarquia() {
        const proyectosMap = {};
        const subMap = {};

        const cat = window.SUPERVISION_CATALOGOS;
        if (cat && cat.CONFIG_PROYECTOS && cat.CONFIG_PROYECTOS.proyectos) {
            Object.entries(cat.CONFIG_PROYECTOS.proyectos).forEach(([proy, ubis]) => {
                proyectosMap[proy] = new Set(Array.isArray(ubis) ? ubis : []);
            });
        }
        if (cat && cat.CONFIG_SUB_UBICACIONES) {
            Object.entries(cat.CONFIG_SUB_UBICACIONES).forEach(([ubi, subs]) => {
                subMap[ubi] = new Set(Array.isArray(subs) ? subs : []);
            });
        }

        // También incluir cualquier proyecto/ubicación/sub-ubicación guardado en registros locales
        [...state.activos, ...state.egresos].forEach(emp => {
            const p = String(emp.proyecto || '').trim();
            const u = String(emp.ubicacion || '').trim();
            const su = String(emp.subUbicacion || '').trim();
            if (p) {
                if (!proyectosMap[p]) proyectosMap[p] = new Set();
                if (u) proyectosMap[p].add(u);
            }
            if (u && su) {
                if (!subMap[u]) subMap[u] = new Set();
                subMap[u].add(su);
            }
        });

        const proyectosOrdenados = Object.keys(proyectosMap).sort((a, b) => a.localeCompare(b, 'es'));
        return { proyectosMap, subMap, proyectosOrdenados };
    }

    function getPerfilKey(pObj) {
        const p = pObj || perfil;
        const proj = String(p.proyecto || '').trim() || '__GLOBAL__';
        const ubi = String(p.ubicacion || '').trim();
        const sub = String(p.subUbicacion || '').trim();
        return `${proj}|${ubi}|${sub}`;
    }

    function getPerfilLabel(pObj) {
        const p = pObj || perfil;
        if (!p.proyecto) return 'Todos los proyectos';
        let txt = p.proyecto;
        if (p.ubicacion) txt += ` · ${p.ubicacion}`;
        if (p.subUbicacion) txt += ` · ${p.subUbicacion}`;
        return txt;
    }

    function formatPerfilCorto(item) {
        const parts = [item.proyecto, item.ubicacion, item.subUbicacion].filter(Boolean);
        return parts.length ? parts.join(' · ') : 'Sin asignar';
    }

    function coincidePerfil(item) {
        if (!perfil.proyecto) return true;
        if (String(item.proyecto || '').trim() !== perfil.proyecto) return false;
        if (perfil.ubicacion && String(item.ubicacion || '').trim() !== perfil.ubicacion) return false;
        if (perfil.subUbicacion && String(item.subUbicacion || '').trim() !== perfil.subUbicacion) return false;
        return true;
    }

    function getFilteredData() {
        const activos = state.activos.filter(coincidePerfil);
        const ingresos = state.ingresos.filter(coincidePerfil);
        const egresos = state.egresos.filter(coincidePerfil);
        const ausencias = state.ausencias.filter(coincidePerfil);
        const disciplina = state.disciplina.filter(coincidePerfil);
        const evaluaciones = state.evaluaciones.filter(coincidePerfil);
        const incidentes = state.incidentes.filter(coincidePerfil);
        const horasExtras = state.horasExtras.filter(coincidePerfil);
        const perfilKey = getPerfilKey();
        const asistencia = perfil.proyecto
            ? state.asistencia.filter(a => a.perfilKey === perfilKey || coincidePerfil(a))
            : state.asistencia.slice();
        return { activos, ingresos, egresos, ausencias, disciplina, evaluaciones, incidentes, horasExtras, asistencia };
    }

    function getMetaPerfil(activosCount) {
        const key = getPerfilKey();
        const found = state.metas.find(m => m.id === key);
        if (found && Number(found.meta) > 0) return Number(found.meta);
        return Math.max(0, Number(activosCount || 0));
    }

    function poblarSelectoresPerfil() {
        const { proyectosMap, subMap, proyectosOrdenados } = getCatalogoJerarquia();
        const selP = document.getElementById('filtro-proyecto');
        const selU = document.getElementById('filtro-ubicacion');
        const selS = document.getElementById('filtro-sububicacion');
        const wrapU = document.getElementById('wrap-filtro-ubicacion');
        const wrapS = document.getElementById('wrap-filtro-sububicacion');

        selP.innerHTML = '<option value="">Todos los proyectos (Vista Global)</option>' +
            proyectosOrdenados.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
        if (perfil.proyecto && !proyectosOrdenados.includes(perfil.proyecto)) perfil.proyecto = '';
        selP.value = perfil.proyecto;

        const ubis = perfil.proyecto && proyectosMap[perfil.proyecto]
            ? Array.from(proyectosMap[perfil.proyecto]).sort((a, b) => a.localeCompare(b, 'es'))
            : [];
        if (perfil.proyecto && ubis.length > 0) {
            wrapU.style.display = '';
            selU.innerHTML = '<option value="">Todas las ubicaciones</option>' +
                ubis.map(u => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join('');
            if (perfil.ubicacion && !ubis.includes(perfil.ubicacion)) perfil.ubicacion = '';
            selU.value = perfil.ubicacion;
        } else {
            wrapU.style.display = 'none';
            perfil.ubicacion = '';
            selU.innerHTML = '<option value="">Todas las ubicaciones</option>';
        }

        const subs = perfil.ubicacion && subMap[perfil.ubicacion]
            ? Array.from(subMap[perfil.ubicacion]).sort((a, b) => a.localeCompare(b, 'es'))
            : [];
        if (perfil.ubicacion && subs.length > 0) {
            wrapS.style.display = '';
            selS.innerHTML = '<option value="">Todas las sub-ubicaciones</option>' +
                subs.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
            if (perfil.subUbicacion && !subs.includes(perfil.subUbicacion)) perfil.subUbicacion = '';
            selS.value = perfil.subUbicacion;
        } else {
            wrapS.style.display = 'none';
            perfil.subUbicacion = '';
            selS.innerHTML = '<option value="">Todas las sub-ubicaciones</option>';
        }

        actualizarBadgesPerfil();
    }

    function actualizarBadgesPerfil() {
        const lbl = getPerfilLabel();
        const elTxt = document.getElementById('perfil-resumen-texto');
        if (elTxt) elTxt.textContent = lbl;

        const key = getPerfilKey();
        const metaRow = state.metas.find(m => m.id === key);
        const elMeta = document.getElementById('meta-perfil-badge');
        if (elMeta) {
            elMeta.textContent = (metaRow && Number(metaRow.meta) > 0) ? String(metaRow.meta) : 'Auto';
        }
    }

    function guardarPerfilLocal() {
        try {
            localStorage.setItem(PERFIL_STORAGE_KEY, JSON.stringify(perfil));
        } catch (e) {}
    }

    function cargarPerfilGuardado() {
        try {
            const raw = localStorage.getItem(PERFIL_STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                perfil.proyecto = String(parsed.proyecto || '');
                perfil.ubicacion = String(parsed.ubicacion || '');
                perfil.subUbicacion = String(parsed.subUbicacion || '');
            }
        } catch (e) {}
    }

    // ==================== CÁLCULOS UNIFICADOS (IDÉNTICOS AL ORIGINAL) ====================
    function calcularRotacionUnificada(egresosList, activosCount, inicioDate, finDate) {
        const enRango = egresosList.filter(e => {
            const d = parseFechaLocal(e.fechaEgreso);
            if (!d) return false;
            if (inicioDate && d < inicioDate) return false;
            if (finDate && d > finDate) return false;
            return true;
        });
        const totalEgresos = enRango.length;
        const base = activosCount + totalEgresos;
        const porcentaje = base > 0 ? ((totalEgresos / base) * 100) : 0;
        return { totalEgresos, porcentaje };
    }

    function getDiasAusenciaEnRango(ausencia, inicioDate, finDate) {
        const aIni = parseFechaLocal(ausencia.fechaInicio);
        const aFin = parseFechaLocal(ausencia.fechaFin || ausencia.fechaInicio);
        if (!aIni || !aFin) return 0;
        const start = inicioDate && aIni < inicioDate ? inicioDate : aIni;
        const end = finDate && aFin > finDate ? finDate : aFin;
        if (end < start) return 0;
        return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    }

    function calcularAusentismoUnificado(ausenciasList, activosCount, inicioDate, finDate) {
        let totalDiasAus = 0;
        let registrosEnRango = 0;
        ausenciasList.forEach(a => {
            const dias = getDiasAusenciaEnRango(a, inicioDate, finDate);
            if (dias > 0) {
                totalDiasAus += dias;
                registrosEnRango++;
            }
        });
        const diasPeriodo = inicioDate && finDate
            ? Math.max(1, Math.round((finDate.getTime() - inicioDate.getTime()) / (1000 * 60 * 60 * 24)) + 1)
            : 30;
        const diasLaborablesTotales = Math.max(1, activosCount * diasPeriodo);
        const porcentaje = activosCount > 0 ? Math.min(100, (totalDiasAus / diasLaborablesTotales) * 100) : 0;
        return { totalDiasAus, registrosEnRango, porcentaje };
    }

    function getDiasSinIncidentes(incidentesList) {
        if (!incidentesList || incidentesList.length === 0) return 0;
        let ultima = null;
        incidentesList.forEach(inc => {
            const d = parseFechaLocal(inc.fecha);
            if (d && (!ultima || d > ultima)) ultima = d;
        });
        if (!ultima) return 0;
        const hoy = parseFechaLocal(getHoyStr());
        return Math.max(0, Math.round((hoy.getTime() - ultima.getTime()) / (1000 * 60 * 60 * 24)));
    }

    function calcularDatosAsistenciaDia(fechaISO, data) {
        const fechaD = parseFechaLocal(fechaISO);
        if (!fechaD) return { presentes: 0, ausentes: 0, egresos: 0, ingresos: 0, meta: 0 };

        // Activos vigentes ese día
        const activosEseDia = data.activos.filter(e => {
            const fi = parseFechaLocal(e.fechaInicio);
            return !fi || fi <= fechaD;
        }).length + data.egresos.filter(e => {
            const fi = parseFechaLocal(e.fechaInicio);
            const fe = parseFechaLocal(e.fechaEgreso);
            return (!fi || fi <= fechaD) && fe && fe > fechaD;
        }).length;

        // Ausentes únicos ese día
        const nombresAus = new Set();
        data.ausencias.forEach(a => {
            const aIni = parseFechaLocal(a.fechaInicio);
            const aFin = parseFechaLocal(a.fechaFin || a.fechaInicio);
            if (aIni && aFin && fechaD >= aIni && fechaD <= aFin) {
                nombresAus.add(String(a.nombre || '').toUpperCase());
            }
        });
        const ausentes = nombresAus.size;
        const presentes = Math.max(0, activosEseDia - ausentes);
        const egresos = data.egresos.filter(e => e.fechaEgreso === fechaISO).length;
        const ingresos = data.ingresos.filter(i => i.fechaInicio === fechaISO).length;
        const meta = getMetaPerfil(activosEseDia);
        return { presentes, ausentes, egresos, ingresos, meta };
    }

    async function rectificarAsistenciaDiaSiExiste(fechaISO) {
        const data = getFilteredData();
        const perfilKey = getPerfilKey();
        const existente = state.asistencia.find(a => a.fecha === fechaISO && a.perfilKey === perfilKey);
        if (!existente) return;
        const calc = calcularDatosAsistenciaDia(fechaISO, data);
        const updated = {
            ...existente,
            presentes: calc.presentes,
            ausentes: calc.ausentes,
            egresos: calc.egresos,
            ingresos: calc.ingresos,
            meta: calc.meta
        };
        await dbPut('asistencia', updated);
        const idx = state.asistencia.findIndex(a => a.id === updated.id);
        if (idx >= 0) state.asistencia[idx] = updated;
    }

    function verificarIndicadoresHeader() {
        const data = getFilteredData();
        const hoy = getHoyStr();
        const perfilKey = getPerfilKey();
        const hayAsistenciaHoy = state.asistencia.some(a => a.fecha === hoy && (perfil.proyecto ? a.perfilKey === perfilKey : true));
        const btnAsist = document.getElementById('btn-asistencia-header');
        if (btnAsist) {
            btnAsist.style.display = (!hayAsistenciaHoy && data.activos.length > 0) ? 'inline-flex' : 'none';
        }

        // Indicador regalo en pestaña Cumpleañeros si hoy hay cumpleaños en el perfil
        const now = new Date();
        const dHoy = now.getDate();
        const mHoy = now.getMonth();
        const hayCumpleHoy = data.activos.some(e => {
            const nac = parseFechaLocal(e.fechaNacimiento);
            return nac && nac.getDate() === dHoy && nac.getMonth() === mHoy;
        });
        const giftEl = document.getElementById('cumple-tab-gift');
        const tabBtn = document.getElementById('cumpleaneros-tab');
        if (giftEl) giftEl.style.display = hayCumpleHoy ? 'inline-flex' : 'none';
        if (tabBtn) tabBtn.classList.toggle('tiene-cumple-hoy', hayCumpleHoy);
    }

    // ==================== NAVEGACIÓN DE PESTAÑAS ====================
    function cambiarPane(paneId, titulo) {
        activePane = paneId;
        document.querySelectorAll('.subpage-pane').forEach(el => {
            el.classList.toggle('active', el.id === `pane-${paneId}`);
        });

        const titleEl = document.getElementById('subpagina-titulo');
        if (titleEl && titulo) titleEl.textContent = titulo;

        // Marcar pestaña / dropdown activo
        document.querySelectorAll('#myTab .nav-link, #myTab .dropdown-item').forEach(el => el.classList.remove('active'));
        const trigger = document.querySelector(`.nav-pane-trigger[data-pane="${paneId}"]`);
        if (trigger) {
            trigger.classList.add('active');
            const parentDropdown = trigger.closest('.nav-item.dropdown');
            if (parentDropdown) {
                const toggle = parentDropdown.querySelector('.dropdown-toggle');
                if (toggle) toggle.classList.add('active');
            }
        }

        renderActivePane();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderActivePane() {
        verificarIndicadoresHeader();
        switch (activePane) {
            case 'dashboard': renderDashboard(); break;
            case 'registrar-colaborador': initFormRegistrarColaborador(); break;
            case 'personal-activo': renderPersonalActivo(); break;
            case 'planilla-quincenal': renderPlanillaQuincenal(); break;
            case 'control-asistencia': renderControlAsistencia(); break;
            case 'vencimiento-contratos': renderVencimientoContratos(); break;
            case 'egresados': renderEgresados(); break;
            case 'rotacion': renderRotacion(); break;
            case 'registrar-ausencia': initFormRegistrarAusencia(); break;
            case 'historial-ausencias': renderHistorialAusencias(); break;
            case 'registrar-disciplina': initFormRegistrarDisciplina(); break;
            case 'disciplina': renderHistorialDisciplina(); break;
            case 'registrar-evaluacion': initFormRegistrarEvaluacion(); break;
            case 'evaluaciones': renderHistorialEvaluaciones(); break;
            case 'registrar-incidente': initFormRegistrarIncidente(); break;
            case 'historial-incidentes': renderHistorialIncidentes(); break;
            case 'cumpleaneros': renderCumpleaneros(); break;
        }
    }

    // ==================== 1. DASHBOARD ====================
    function renderDashboard() {
        const data = getFilteredData();
        const hoyStr = getHoyStr();
        const hoy = parseFechaLocal(hoyStr);
        const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);

        const totalActivos = data.activos.length;
        const ausHoySet = new Set();
        data.ausencias.forEach(a => {
            const ini = parseFechaLocal(a.fechaInicio);
            const fin = parseFechaLocal(a.fechaFin || a.fechaInicio);
            if (ini && fin && hoy >= ini && hoy <= fin) ausHoySet.add(String(a.nombre || '').toUpperCase());
        });
        const ausHoy = ausHoySet.size;
        const presentesHoy = Math.max(0, totalActivos - ausHoy);

        let hombres = 0, mujeres = 0, sumaEdades = 0, cntEdades = 0;
        data.activos.forEach(e => {
            const sx = String(e.sexo || '').toLowerCase();
            if (sx.startsWith('m')) hombres++;
            else if (sx.startsWith('f')) mujeres++;
            const ed = calcularEdad(e.fechaNacimiento);
            if (ed !== null) { sumaEdades += ed; cntEdades++; }
        });
        const edadProm = cntEdades > 0 ? Math.round(sumaEdades / cntEdades) : 0;

        const diasSinInc = getDiasSinIncidentes(data.incidentes);
        const rotMes = calcularRotacionUnificada(data.egresos, totalActivos, inicioMes, finMes);
        const ausMes = calcularAusentismoUnificado(data.ausencias, totalActivos, inicioMes, hoy);
        const asistMesPct = totalActivos > 0 ? Math.max(0, 100 - ausMes.porcentaje) : 0;

        const discMes = data.disciplina.filter(d => {
            const f = parseFechaLocal(d.fechaLlamado || d.fechaFalta);
            return f && f >= inicioMes && f <= finMes;
        });
        const discPct = totalActivos > 0 ? Math.min(100, (discMes.length / totalActivos) * 100) : 0;

        const evalMes = data.evaluaciones.filter(ev => {
            const f = parseFechaLocal(ev.fecha);
            return f && f >= inicioMes && f <= finMes;
        });
        const evalAprobadas = evalMes.filter(ev => Number(ev.nota || 0) >= 70).length;
        const evalAprobPct = evalMes.length > 0 ? (evalAprobadas / evalMes.length) * 100 : 0;

        document.getElementById('total-activos').textContent = totalActivos;
        document.getElementById('presentes-hoy').textContent = presentesHoy;
        document.getElementById('ausencias-hoy').textContent = ausHoy;
        document.getElementById('total-hombres').textContent = hombres;
        document.getElementById('total-mujeres').textContent = mujeres;
        document.getElementById('edad-promedio').textContent = edadProm;
        document.getElementById('dias-sin-incidentes-dash').textContent = diasSinInc;
        document.getElementById('tasa-rotacion-mes').textContent = `${rotMes.porcentaje.toFixed(1)}%`;
        document.getElementById('porcentaje-asistencia-mes').textContent = `${asistMesPct.toFixed(1)}%`;
        document.getElementById('porcentaje-ausentismo-mes').textContent = `${ausMes.porcentaje.toFixed(1)}%`;
        document.getElementById('porcentaje-disciplina-mes').textContent = `${discPct.toFixed(1)}%`;
        document.getElementById('porcentaje-aprobacion-evaluaciones').textContent = `${evalAprobPct.toFixed(1)}%`;

        // Últimos 5 ingresos
        const ingOrdenados = [...data.ingresos].sort((a, b) => (parseFechaLocal(b.fechaInicio)?.getTime() || 0) - (parseFechaLocal(a.fechaInicio)?.getTime() || 0));
        const tbodyIng = document.querySelector('#ultimos-ingresos tbody');
        if (ingOrdenados.length === 0) {
            tbodyIng.innerHTML = '<tr><td colspan="3" class="text-center text-muted py-3">Sin ingresos registrados</td></tr>';
        } else {
            tbodyIng.innerHTML = ingOrdenados.slice(0, 5).map(ing => `
                <tr style="cursor:pointer;" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(ing.nombre)}')">
                    <td>${formatDateDMY(ing.fechaInicio)}</td>
                    <td class="fw-semibold">${escapeHtml(ing.nombre)}</td>
                    <td><small class="text-muted">${escapeHtml(formatPerfilCorto(ing))}</small></td>
                </tr>
            `).join('');
        }

        // Últimos 5 egresos
        const egrOrdenados = [...data.egresos].sort((a, b) => (parseFechaLocal(b.fechaEgreso)?.getTime() || 0) - (parseFechaLocal(a.fechaEgreso)?.getTime() || 0));
        const tbodyEgr = document.querySelector('#ultimos-egresos tbody');
        if (egrOrdenados.length === 0) {
            tbodyEgr.innerHTML = '<tr><td colspan="3" class="text-center text-muted py-3">Sin egresos registrados</td></tr>';
        } else {
            tbodyEgr.innerHTML = egrOrdenados.slice(0, 5).map(egr => `
                <tr style="cursor:pointer;" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(egr.nombre)}')">
                    <td>${formatDateDMY(egr.fechaEgreso)}</td>
                    <td class="fw-semibold">${escapeHtml(egr.nombre)}</td>
                    <td><span class="badge bg-secondary">${escapeHtml(egr.motivoEgreso || 'Egreso')}</span></td>
                </tr>
            `).join('');
        }
    }

    window.verTodosIngresos = function () {
        const data = getFilteredData();
        const lista = [...data.ingresos].sort((a, b) => (parseFechaLocal(b.fechaInicio)?.getTime() || 0) - (parseFechaLocal(a.fechaInicio)?.getTime() || 0));
        const rows = lista.length
            ? lista.map(i => `<tr><td>${formatDateDMY(i.fechaInicio)}</td><td class="text-start fw-semibold">${escapeHtml(i.nombre)}</td><td>${escapeHtml(i.identidad || '-')}</td><td>${escapeHtml(formatPerfilCorto(i))}</td></tr>`).join('')
            : '<tr><td colspan="4" class="text-muted py-3">Sin ingresos registrados.</td></tr>';
        Swal.fire({
            title: `Historial de Ingresos (${lista.length})`,
            width: 820,
            html: `<div class="table-responsive" style="max-height:55vh;"><table class="table table-sm table-hover"><thead><tr><th>Fecha</th><th>Nombre</th><th>Identidad</th><th>Perfil</th></tr></thead><tbody>${rows}</tbody></table></div>`,
            confirmButtonText: 'Cerrar'
        });
    };

    window.verTodosEgresos = function () {
        cambiarPane('rotacion', 'Tasa de Rotación');
    };

    // ==================== MODAL DETALLE COMPLETO DEL COLABORADOR (ESTILO ORIGINAL) ====================
    function mostrarDetalleColaboradorCompleto(empObjOrName) {
        let emp = null;
        if (typeof empObjOrName === 'string') {
            const nom = empObjOrName.toUpperCase();
            emp = state.activos.find(e => String(e.nombre || '').toUpperCase() === nom) ||
                state.egresos.find(e => String(e.nombre || '').toUpperCase() === nom) ||
                state.ingresos.find(e => String(e.nombre || '').toUpperCase() === nom) ||
                { nombre: empObjOrName };
        } else {
            emp = empObjOrName;
        }
        if (!emp) return;

        const nombreUpper = String(emp.nombre || '').toUpperCase();
        const esEgresado = !state.activos.some(a => String(a.nombre || '').toUpperCase() === nombreUpper) &&
            state.egresos.some(e => String(e.nombre || '').toUpperCase() === nombreUpper);

        const ausEmp = state.ausencias.filter(a => String(a.nombre || '').toUpperCase() === nombreUpper)
            .sort((a, b) => (parseFechaLocal(b.fechaInicio)?.getTime() || 0) - (parseFechaLocal(a.fechaInicio)?.getTime() || 0));
        const discEmp = state.disciplina.filter(d => String(d.nombre || '').toUpperCase() === nombreUpper)
            .sort((a, b) => (parseFechaLocal(b.fechaLlamado || b.fechaFalta)?.getTime() || 0) - (parseFechaLocal(a.fechaLlamado || a.fechaFalta)?.getTime() || 0));
        const evalEmp = state.evaluaciones.filter(ev => String(ev.nombre || '').toUpperCase() === nombreUpper)
            .sort((a, b) => (parseFechaLocal(a.fecha)?.getTime() || 0) - (parseFechaLocal(b.fecha)?.getTime() || 0));
        const incEmp = state.incidentes.filter(i => String(i.nombre || '').toUpperCase() === nombreUpper)
            .sort((a, b) => (parseFechaLocal(b.fecha)?.getTime() || 0) - (parseFechaLocal(a.fecha)?.getTime() || 0));

        const edad = calcularEdad(emp.fechaNacimiento);
        const venc = calcularFechaVencimientoContrato(emp.fechaInicio, emp.tiempoContrato);

        const fotoHtml = emp.foto
            ? `<img src="${emp.foto}" alt="${escapeHtml(emp.nombre)}" style="width:88px;height:88px;border-radius:50%;object-fit:cover;border:3px solid #38bdf8;box-shadow:0 0 18px rgba(56,189,248,0.45);cursor:pointer;" onclick="window.GE_SUP.verFoto('${emp.foto}','${escapeHtml(emp.nombre)}')">`
            : `<div style="width:88px;height:88px;border-radius:50%;background:rgba(255,255,255,0.12);border:3px solid #38bdf8;display:flex;align-items:center;justify-content:center;font-size:2.2rem;color:#cbd5e1;"><i class="fas fa-user"></i></div>`;

        const ausRows = ausEmp.length
            ? ausEmp.map(a => `<tr><td>${formatDateDMY(a.fechaInicio)}</td><td>${formatDateDMY(a.fechaFin || a.fechaInicio)}</td><td><span class="badge bg-warning text-dark">${escapeHtml(a.motivo)}</span></td></tr>`).join('')
            : '<tr><td colspan="3" class="text-muted text-center">Sin ausencias registradas</td></tr>';

        const discRows = discEmp.length
            ? discEmp.map(d => `<tr><td>${formatDateDMY(d.fechaFalta)}</td><td>${formatDateDMY(d.fechaLlamado)}</td><td class="text-start">${escapeHtml(d.motivo)}</td></tr>`).join('')
            : '<tr><td colspan="3" class="text-muted text-center">Sin acciones disciplinarias</td></tr>';

        const evalRows = evalEmp.length
            ? [...evalEmp].reverse().map(ev => `<tr><td>${formatDateDMY(ev.fecha)}</td><td><strong>${Number(ev.nota).toFixed(1)}</strong></td><td class="text-start">${escapeHtml(ev.comentarios || '-')}</td></tr>`).join('')
            : '<tr><td colspan="3" class="text-muted text-center">Sin evaluaciones registradas</td></tr>';

        const incRows = incEmp.length
            ? incEmp.map(i => `<tr><td>${formatDateDMY(i.fecha)}</td><td><span class="badge bg-danger">${escapeHtml(i.categoria)}</span></td><td class="text-start">${escapeHtml(i.causa || i.descripcion || '-')}</td></tr>`).join('')
            : '<tr><td colspan="3" class="text-muted text-center">Sin incidentes registrados</td></tr>';

        Swal.fire({
            width: 820,
            padding: 0,
            showConfirmButton: true,
            confirmButtonText: 'Cerrar',
            html: `
                <div style="text-align:left;">
                    <div style="background:linear-gradient(135deg,#2c3e50,#1e293b);color:#fff;padding:22px;border-radius:6px 6px 0 0;display:flex;align-items:center;gap:18px;flex-wrap:wrap;">
                        ${fotoHtml}
                        <div style="flex:1;min-width:220px;">
                            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                                <h4 style="margin:0;color:#fff !important;font-weight:700;">${escapeHtml(emp.nombre)}</h4>
                                <span class="badge ${esEgresado ? 'bg-danger' : 'bg-success'}">${esEgresado ? 'Egresado' : 'Activo'}</span>
                            </div>
                            <div style="font-size:0.84rem;opacity:0.9;margin-top:6px;display:flex;flex-wrap:wrap;gap:10px;">
                                <span><i class="fas fa-id-card me-1"></i>${escapeHtml(emp.identidad || 'Sin identidad')}</span>
                                <span><i class="fas fa-venus-mars me-1"></i>${escapeHtml(emp.sexo || '-')}</span>
                                ${edad !== null ? `<span><i class="fas fa-birthday-cake me-1"></i>${edad} años</span>` : ''}
                                <span><i class="fas fa-calendar-check me-1"></i>Ingreso: ${formatDateDMY(emp.fechaInicio)}</span>
                                ${venc ? `<span><i class="fas fa-file-signature me-1"></i>Vence: ${formatDateDMY(venc)}</span>` : ''}
                            </div>
                            <div style="margin-top:8px;">
                                <span class="badge bg-info text-dark"><i class="fas fa-building me-1"></i>${escapeHtml(formatPerfilCorto(emp))}</span>
                            </div>
                        </div>
                    </div>
                    <div style="padding:18px;">
                        <ul class="nav nav-tabs mb-3" id="detalleEmpTabs" role="tablist">
                            <li class="nav-item"><button class="nav-link active" data-bs-toggle="tab" data-bs-target="#det-aus" type="button">Ausencias (${ausEmp.length})</button></li>
                            <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#det-disc" type="button">Disciplina (${discEmp.length})</button></li>
                            <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#det-eval" type="button">Evaluaciones (${evalEmp.length})</button></li>
                            <li class="nav-item"><button class="nav-link" data-bs-toggle="tab" data-bs-target="#det-inc" type="button">Incidentes (${incEmp.length})</button></li>
                        </ul>
                        <div class="tab-content p-0">
                            <div class="tab-pane fade show active" id="det-aus">
                                <div class="table-responsive" style="max-height:240px;"><table class="table table-sm"><thead><tr><th>Inicio</th><th>Fin</th><th>Motivo</th></tr></thead><tbody>${ausRows}</tbody></table></div>
                            </div>
                            <div class="tab-pane fade" id="det-disc">
                                <div class="table-responsive" style="max-height:240px;"><table class="table table-sm"><thead><tr><th>Falta</th><th>Llamado</th><th>Motivo</th></tr></thead><tbody>${discRows}</tbody></table></div>
                            </div>
                            <div class="tab-pane fade" id="det-eval">
                                ${evalEmp.length > 0 ? '<div style="height:170px;margin-bottom:10px;"><canvas id="chartDetalleEval"></canvas></div>' : ''}
                                <div class="table-responsive" style="max-height:200px;"><table class="table table-sm"><thead><tr><th>Fecha</th><th>Nota</th><th>Comentarios</th></tr></thead><tbody>${evalRows}</tbody></table></div>
                            </div>
                            <div class="tab-pane fade" id="det-inc">
                                <div class="table-responsive" style="max-height:240px;"><table class="table table-sm"><thead><tr><th>Fecha</th><th>Categoría</th><th>Causa / Descripción</th></tr></thead><tbody>${incRows}</tbody></table></div>
                            </div>
                        </div>
                    </div>
                </div>
            `,
            didOpen: () => {
                if (evalEmp.length > 0 && window.Chart) {
                    const canvas = document.getElementById('chartDetalleEval');
                    if (canvas) {
                        new Chart(canvas, {
                            type: 'line',
                            data: {
                                labels: evalEmp.map(ev => formatDateDMY(ev.fecha)),
                                datasets: [{
                                    label: 'Nota',
                                    data: evalEmp.map(ev => Number(ev.nota)),
                                    borderColor: '#3498db',
                                    backgroundColor: 'rgba(52,152,219,0.18)',
                                    fill: true,
                                    tension: 0.3
                                }]
                            },
                            options: {
                                responsive: true,
                                maintainAspectRatio: false,
                                scales: { y: { min: 0, max: 100 } }
                            }
                        });
                    }
                }
            }
        });
    }

    // ==================== 2. REGISTRAR COLABORADOR (MULTI-ITEM) ====================
    function buildProyectoOptionsHtml(selectedVal) {
        const { proyectosOrdenados } = getCatalogoJerarquia();
        return '<option value="">-- Seleccionar proyecto --</option>' +
            proyectosOrdenados.map(p => `<option value="${escapeHtml(p)}" ${p === selectedVal ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('');
    }

    function updateUbicacionSelect(selProy, selUbi, selSub, presetUbi, presetSub) {
        const { proyectosMap, subMap } = getCatalogoJerarquia();
        const proy = selProy.value;
        const ubis = proy && proyectosMap[proy] ? Array.from(proyectosMap[proy]).sort((a, b) => a.localeCompare(b, 'es')) : [];
        selUbi.innerHTML = '<option value="">-- Sin ubicación específica --</option>' +
            ubis.map(u => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join('');
        selUbi.value = (presetUbi && ubis.includes(presetUbi)) ? presetUbi : '';

        const ubi = selUbi.value;
        const subs = ubi && subMap[ubi] ? Array.from(subMap[ubi]).sort((a, b) => a.localeCompare(b, 'es')) : [];
        selSub.innerHTML = '<option value="">-- Sin sub-ubicación --</option>' +
            subs.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
        selSub.value = (presetSub && subs.includes(presetSub)) ? presetSub : '';
    }

    function agregarFormularioColaborador() {
        const cont = document.getElementById('contenedor-formularios-registro');
        const idx = cont.children.length + 1;
        const div = document.createElement('div');
        div.className = 'formulario-item reg-emp-item';
        div.innerHTML = `
            ${idx > 1 ? '<button type="button" class="btn btn-danger btn-sm btn-quitar-item" title="Quitar"><i class="fas fa-times"></i></button>' : ''}
            <h6 class="fw-bold text-primary mb-3"><i class="fas fa-user-plus me-2"></i>Colaborador #${idx}</h6>
            <div class="row g-3">
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Proyecto <span class="text-danger">*</span></label>
                    <select class="form-select emp-proyecto" required>${buildProyectoOptionsHtml(perfil.proyecto)}</select>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Ubicación</label>
                    <select class="form-select emp-ubicacion"></select>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Sub-ubicación</label>
                    <select class="form-select emp-sububicacion"></select>
                </div>

                <div class="col-md-4">
                    <label class="form-label fw-semibold">Fecha de Inicio <span class="text-danger">*</span></label>
                    <input type="date" class="form-control emp-fecha-inicio" value="${getHoyStr()}" required>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Tiempo de Contrato <span class="text-danger">*</span></label>
                    <select class="form-select emp-contrato" required>
                        <option value="6 meses">6 meses</option>
                        <option value="1 año">1 año</option>
                        <option value="Indefinido">Indefinido</option>
                    </select>
                    <small class="text-muted emp-vencimiento-preview"></small>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Sexo <span class="text-danger">*</span></label>
                    <select class="form-select emp-sexo" required>
                        <option value="">Seleccionar...</option>
                        <option value="Masculino">Masculino</option>
                        <option value="Femenino">Femenino</option>
                    </select>
                </div>

                <div class="col-md-5">
                    <label class="form-label fw-semibold">Nombre Completo <span class="text-danger">*</span></label>
                    <input type="text" class="form-control emp-nombre" placeholder="NOMBRE COMPLETO" style="text-transform:uppercase;" required>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Identidad <span class="text-danger">*</span></label>
                    <input type="text" class="form-control emp-identidad" placeholder="0000-0000-00000" maxlength="15" required>
                </div>
                <div class="col-md-3">
                    <label class="form-label fw-semibold">Fecha de Nacimiento</label>
                    <input type="date" class="form-control emp-nacimiento">
                </div>

                <div class="col-md-3">
                    <label class="form-label fw-semibold">Móvil</label>
                    <input type="text" class="form-control emp-movil" placeholder="0000-0000" maxlength="9">
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Contacto de Emergencia</label>
                    <input type="text" class="form-control emp-contacto" placeholder="NOMBRE DEL CONTACTO" style="text-transform:uppercase;">
                </div>
                <div class="col-md-3">
                    <label class="form-label fw-semibold">Móvil de Emergencia</label>
                    <input type="text" class="form-control emp-movil-emergencia" placeholder="0000-0000" maxlength="9">
                </div>
                <div class="col-md-2">
                    <label class="form-label fw-semibold">Fotografía</label>
                    <div class="d-flex align-items-center gap-2">
                        <div class="foto-preview-box emp-foto-preview"><i class="fas fa-user text-muted"></i></div>
                        <div>
                            <input type="file" class="form-control form-control-sm emp-foto-input" accept="image/*" style="max-width:110px;">
                            <input type="hidden" class="emp-foto-data">
                        </div>
                    </div>
                </div>
            </div>
        `;
        cont.appendChild(div);

        const selP = div.querySelector('.emp-proyecto');
        const selU = div.querySelector('.emp-ubicacion');
        const selS = div.querySelector('.emp-sububicacion');
        updateUbicacionSelect(selP, selU, selS, perfil.ubicacion, perfil.subUbicacion);

        selP.addEventListener('change', () => updateUbicacionSelect(selP, selU, selS, '', ''));
        selU.addEventListener('change', () => updateUbicacionSelect(selP, selU, selS, selU.value, ''));

        const fIni = div.querySelector('.emp-fecha-inicio');
        const fCon = div.querySelector('.emp-contrato');
        const fPrev = div.querySelector('.emp-vencimiento-preview');
        function refreshVenc() {
            const v = calcularFechaVencimientoContrato(fIni.value, fCon.value);
            fPrev.textContent = v ? `Vence: ${formatDateDMY(v)}` : 'Sin fecha de vencimiento';
        }
        fIni.addEventListener('change', refreshVenc);
        fCon.addEventListener('change', refreshVenc);
        refreshVenc();

        div.querySelector('.emp-identidad').addEventListener('input', e => { e.target.value = formatIdentidadInput(e.target.value); });
        div.querySelector('.emp-movil').addEventListener('input', e => { e.target.value = formatTelefonoInput(e.target.value); });
        div.querySelector('.emp-movil-emergencia').addEventListener('input', e => { e.target.value = formatTelefonoInput(e.target.value); });

        div.querySelector('.emp-foto-input').addEventListener('change', async e => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const dataUrl = await comprimirFoto(file);
            div.querySelector('.emp-foto-data').value = dataUrl;
            div.querySelector('.emp-foto-preview').innerHTML = `<img src="${dataUrl}" alt="Foto">`;
        });

        const btnQ = div.querySelector('.btn-quitar-item');
        if (btnQ) btnQ.addEventListener('click', () => div.remove());
    }

    function initFormRegistrarColaborador() {
        const cont = document.getElementById('contenedor-formularios-registro');
        if (cont.children.length === 0) agregarFormularioColaborador();
    }

    async function guardarColaboradores(e) {
        e.preventDefault();
        const items = document.querySelectorAll('#contenedor-formularios-registro .reg-emp-item');
        if (!items.length) return;

        const nuevos = [];
        for (const item of items) {
            const proyecto = item.querySelector('.emp-proyecto').value.trim();
            const ubicacion = item.querySelector('.emp-ubicacion').value.trim();
            const subUbicacion = item.querySelector('.emp-sububicacion').value.trim();
            const nombre = item.querySelector('.emp-nombre').value.trim().toUpperCase();
            const identidad = item.querySelector('.emp-identidad').value.trim();
            const fechaInicio = item.querySelector('.emp-fecha-inicio').value;
            const tiempoContrato = item.querySelector('.emp-contrato').value;
            const sexo = item.querySelector('.emp-sexo').value;
            const fechaNacimiento = item.querySelector('.emp-nacimiento').value;
            const movil = item.querySelector('.emp-movil').value.trim();
            const contactoEmergencia = item.querySelector('.emp-contacto').value.trim().toUpperCase();
            const movilEmergencia = item.querySelector('.emp-movil-emergencia').value.trim();
            const foto = item.querySelector('.emp-foto-data').value || '';

            if (!proyecto || !nombre || !identidad || !fechaInicio || !sexo) {
                Swal.fire('Campos incompletos', 'Completa Proyecto, Nombre, Identidad, Fecha de Inicio y Sexo en todos los formularios.', 'warning');
                return;
            }
            if (state.activos.some(a => a.identidad === identidad)) {
                Swal.fire('Identidad duplicada', `Ya existe un colaborador activo con identidad ${identidad}.`, 'warning');
                return;
            }

            nuevos.push({
                id: uid('emp'),
                proyecto,
                ubicacion,
                subUbicacion,
                nombre,
                identidad,
                fechaInicio,
                tiempoContrato,
                sexo,
                fechaNacimiento,
                movil,
                contactoEmergencia,
                movilEmergencia,
                foto,
                creadoEn: new Date().toISOString()
            });
        }

        for (const emp of nuevos) {
            await dbPut('activos', emp);
            state.activos.push(emp);
            const ing = {
                id: uid('ing'),
                empleadoId: emp.id,
                nombre: emp.nombre,
                identidad: emp.identidad,
                fechaInicio: emp.fechaInicio,
                proyecto: emp.proyecto,
                ubicacion: emp.ubicacion,
                subUbicacion: emp.subUbicacion
            };
            await dbPut('ingresos', ing);
            state.ingresos.push(ing);
            await rectificarAsistenciaDiaSiExiste(emp.fechaInicio);
        }

        poblarSelectoresPerfil();
        document.getElementById('contenedor-formularios-registro').innerHTML = '';
        agregarFormularioColaborador();
        verificarIndicadoresHeader();
        toast('success', `${nuevos.length} colaborador(es) registrado(s) localmente.`);
    }

    // ==================== 3. PERSONAL ACTIVO ====================
    function renderPersonalActivo() {
        const data = getFilteredData();
        const q = (document.getElementById('buscador-activos')?.value || '').trim().toLowerCase();
        const filtrados = data.activos
            .filter(e => !q || String(e.nombre || '').toLowerCase().includes(q) || String(e.identidad || '').toLowerCase().includes(q) || formatPerfilCorto(e).toLowerCase().includes(q))
            .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'));

        const grid = document.getElementById('grid-activos');
        if (filtrados.length === 0) {
            grid.innerHTML = `<div class="col-12 text-center py-5 text-muted"><i class="fas fa-users fa-3x mb-3 opacity-50"></i><p class="mb-2">No hay colaboradores activos en este perfil.</p><button type="button" class="btn btn-primary btn-sm" onclick="window.GE_SUP.irA('registrar-colaborador','Registrar Colaborador')"><i class="fas fa-user-plus me-1"></i>Registrar Colaborador</button></div>`;
            return;
        }

        grid.innerHTML = filtrados.map(emp => `
            <div class="col-lg-2 col-md-3 col-sm-4 col-6">
                <div class="empleado-card-mini">
                    <div class="img-container" onclick="${emp.foto ? `window.GE_SUP.verFoto('${emp.foto}','${escapeHtml(emp.nombre)}')` : `window.GE_SUP.verDetalle('${emp.id}')`}">
                        ${emp.foto ? `<img src="${emp.foto}" alt="${escapeHtml(emp.nombre)}">` : '<i class="fas fa-user"></i>'}
                    </div>
                    <h6>${escapeHtml(emp.nombre)}</h6>
                    <p>${escapeHtml(emp.identidad || 'Sin identidad')}</p>
                    <span class="perfil-mini-tag" title="${escapeHtml(formatPerfilCorto(emp))}">${escapeHtml(formatPerfilCorto(emp))}</span>
                    <div class="actions">
                        <button type="button" class="btn btn-info btn-action text-white" title="Ver Historial" onclick="window.GE_SUP.verDetalle('${emp.id}')"><i class="fas fa-history"></i></button>
                        <button type="button" class="btn btn-primary btn-action" title="Contactos" onclick="window.GE_SUP.verContactos('${emp.id}')"><i class="fas fa-address-card"></i></button>
                        <button type="button" class="btn btn-edit btn-action" title="Editar" onclick="window.GE_SUP.editarColaborador('${emp.id}')"><i class="fas fa-edit"></i></button>
                        <button type="button" class="btn btn-secondary btn-action" title="Registrar Egreso" onclick="window.GE_SUP.egresarColaborador('${emp.id}')"><i class="fas fa-user-minus"></i></button>
                        <button type="button" class="btn btn-delete btn-action" title="Eliminar" onclick="window.GE_SUP.eliminarColaborador('${emp.id}')"><i class="fas fa-trash"></i></button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    function verContactos(id) {
        const emp = state.activos.find(e => e.id === id) || state.egresos.find(e => e.id === id);
        if (!emp) return;
        Swal.fire({
            title: escapeHtml(emp.nombre),
            html: `
                <div class="text-start">
                    <p class="mb-2"><strong><i class="fas fa-building text-primary me-2"></i>Perfil:</strong> ${escapeHtml(formatPerfilCorto(emp))}</p>
                    <p class="mb-2"><strong><i class="fas fa-id-card text-primary me-2"></i>Identidad:</strong> ${escapeHtml(emp.identidad || '-')}</p>
                    <p class="mb-2"><strong><i class="fas fa-phone text-success me-2"></i>Móvil:</strong> ${escapeHtml(emp.movil || 'No registrado')}</p>
                    <hr>
                    <p class="mb-2"><strong><i class="fas fa-user-shield text-danger me-2"></i>Contacto Emergencia:</strong> ${escapeHtml(emp.contactoEmergencia || 'No registrado')}</p>
                    <p class="mb-0"><strong><i class="fas fa-phone-alt text-danger me-2"></i>Móvil Emergencia:</strong> ${escapeHtml(emp.movilEmergencia || 'No registrado')}</p>
                </div>
            `,
            confirmButtonText: 'Cerrar'
        });
    }

    async function editarColaborador(id) {
        const emp = state.activos.find(e => e.id === id);
        if (!emp) return;
        let fotoActual = emp.foto || '';

        const res = await Swal.fire({
            title: 'Editar Colaborador',
            width: 720,
            html: `
                <div class="text-start row g-2">
                    <div class="col-md-4"><label class="form-label small fw-bold">Proyecto</label><select id="ed-proyecto" class="form-select form-select-sm">${buildProyectoOptionsHtml(emp.proyecto)}</select></div>
                    <div class="col-md-4"><label class="form-label small fw-bold">Ubicación</label><select id="ed-ubicacion" class="form-select form-select-sm"></select></div>
                    <div class="col-md-4"><label class="form-label small fw-bold">Sub-ubicación</label><select id="ed-sububicacion" class="form-select form-select-sm"></select></div>
                    <div class="col-md-6"><label class="form-label small fw-bold">Nombre Completo</label><input id="ed-nombre" class="form-control form-control-sm" value="${escapeHtml(emp.nombre)}" style="text-transform:uppercase;"></div>
                    <div class="col-md-6"><label class="form-label small fw-bold">Identidad</label><input id="ed-identidad" class="form-control form-control-sm" value="${escapeHtml(emp.identidad || '')}"></div>
                    <div class="col-md-4"><label class="form-label small fw-bold">Fecha Inicio</label><input type="date" id="ed-inicio" class="form-control form-control-sm" value="${escapeHtml(emp.fechaInicio || '')}"></div>
                    <div class="col-md-4"><label class="form-label small fw-bold">Contrato</label>
                        <select id="ed-contrato" class="form-select form-select-sm">
                            <option value="6 meses" ${emp.tiempoContrato === '6 meses' ? 'selected' : ''}>6 meses</option>
                            <option value="1 año" ${emp.tiempoContrato === '1 año' ? 'selected' : ''}>1 año</option>
                            <option value="Indefinido" ${emp.tiempoContrato === 'Indefinido' ? 'selected' : ''}>Indefinido</option>
                        </select>
                    </div>
                    <div class="col-md-4"><label class="form-label small fw-bold">Sexo</label>
                        <select id="ed-sexo" class="form-select form-select-sm">
                            <option value="Masculino" ${emp.sexo === 'Masculino' ? 'selected' : ''}>Masculino</option>
                            <option value="Femenino" ${emp.sexo === 'Femenino' ? 'selected' : ''}>Femenino</option>
                        </select>
                    </div>
                    <div class="col-md-4"><label class="form-label small fw-bold">Fecha Nacimiento</label><input type="date" id="ed-nac" class="form-control form-control-sm" value="${escapeHtml(emp.fechaNacimiento || '')}"></div>
                    <div class="col-md-4"><label class="form-label small fw-bold">Móvil</label><input id="ed-movil" class="form-control form-control-sm" value="${escapeHtml(emp.movil || '')}"></div>
                    <div class="col-md-4"><label class="form-label small fw-bold">Móvil Emergencia</label><input id="ed-movil-em" class="form-control form-control-sm" value="${escapeHtml(emp.movilEmergencia || '')}"></div>
                    <div class="col-md-6"><label class="form-label small fw-bold">Contacto Emergencia</label><input id="ed-contacto" class="form-control form-control-sm" value="${escapeHtml(emp.contactoEmergencia || '')}" style="text-transform:uppercase;"></div>
                    <div class="col-md-6"><label class="form-label small fw-bold">Actualizar Fotografía</label><input type="file" id="ed-foto" class="form-control form-control-sm" accept="image/*"></div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Guardar Cambios',
            cancelButtonText: 'Cancelar',
            didOpen: () => {
                const sp = document.getElementById('ed-proyecto');
                const su = document.getElementById('ed-ubicacion');
                const ss = document.getElementById('ed-sububicacion');
                updateUbicacionSelect(sp, su, ss, emp.ubicacion, emp.subUbicacion);
                sp.addEventListener('change', () => updateUbicacionSelect(sp, su, ss, '', ''));
                su.addEventListener('change', () => updateUbicacionSelect(sp, su, ss, su.value, ''));
                document.getElementById('ed-identidad').addEventListener('input', e => { e.target.value = formatIdentidadInput(e.target.value); });
                document.getElementById('ed-movil').addEventListener('input', e => { e.target.value = formatTelefonoInput(e.target.value); });
                document.getElementById('ed-movil-em').addEventListener('input', e => { e.target.value = formatTelefonoInput(e.target.value); });
                document.getElementById('ed-foto').addEventListener('change', async e => {
                    const f = e.target.files && e.target.files[0];
                    if (f) fotoActual = await comprimirFoto(f);
                });
            },
            preConfirm: () => {
                const nombre = document.getElementById('ed-nombre').value.trim().toUpperCase();
                const proyecto = document.getElementById('ed-proyecto').value.trim();
                if (!nombre || !proyecto) {
                    Swal.showValidationMessage('Nombre y Proyecto son obligatorios.');
                    return false;
                }
                return {
                    ...emp,
                    proyecto,
                    ubicacion: document.getElementById('ed-ubicacion').value.trim(),
                    subUbicacion: document.getElementById('ed-sububicacion').value.trim(),
                    nombre,
                    identidad: document.getElementById('ed-identidad').value.trim(),
                    fechaInicio: document.getElementById('ed-inicio').value,
                    tiempoContrato: document.getElementById('ed-contrato').value,
                    sexo: document.getElementById('ed-sexo').value,
                    fechaNacimiento: document.getElementById('ed-nac').value,
                    movil: document.getElementById('ed-movil').value.trim(),
                    contactoEmergencia: document.getElementById('ed-contacto').value.trim().toUpperCase(),
                    movilEmergencia: document.getElementById('ed-movil-em').value.trim(),
                    foto: fotoActual
                };
            }
        });

        if (res.isConfirmed && res.value) {
            await dbPut('activos', res.value);
            const idx = state.activos.findIndex(a => a.id === id);
            if (idx >= 0) state.activos[idx] = res.value;
            poblarSelectoresPerfil();
            renderActivePane();
            toast('success', 'Colaborador actualizado.');
        }
    }

    async function egresarColaborador(id) {
        const emp = state.activos.find(e => e.id === id);
        if (!emp) return;

        const res = await Swal.fire({
            title: 'Registrar Egreso',
            html: `
                <p class="mb-3">Confirmar egreso de <strong>${escapeHtml(emp.nombre)}</strong></p>
                <div class="text-start">
                    <label class="form-label small fw-bold">Fecha de Egreso</label>
                    <input type="date" id="egr-fecha" class="form-control mb-3" value="${getHoyStr()}">
                    <label class="form-label small fw-bold">Motivo de Egreso</label>
                    <select id="egr-motivo" class="form-select mb-2">
                        ${MOTIVOS_EGRESO.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('')}
                    </select>
                    <label class="form-label small fw-bold">Observación (opcional)</label>
                    <textarea id="egr-obs" class="form-control" rows="2"></textarea>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Confirmar Egreso',
            confirmButtonColor: '#e74c3c',
            cancelButtonText: 'Cancelar',
            preConfirm: () => {
                const fechaEgreso = document.getElementById('egr-fecha').value;
                const motivoEgreso = document.getElementById('egr-motivo').value;
                if (!fechaEgreso || !motivoEgreso) {
                    Swal.showValidationMessage('Completa fecha y motivo de egreso.');
                    return false;
                }
                return { fechaEgreso, motivoEgreso, observacionEgreso: document.getElementById('egr-obs').value.trim() };
            }
        });

        if (res.isConfirmed && res.value) {
            const egresoObj = {
                ...emp,
                id: uid('egr'),
                empleadoOriginalId: emp.id,
                fechaEgreso: res.value.fechaEgreso,
                motivoEgreso: res.value.motivoEgreso,
                observacionEgreso: res.value.observacionEgreso
            };
            await dbDelete('activos', emp.id);
            state.activos = state.activos.filter(a => a.id !== emp.id);
            await dbPut('egresos', egresoObj);
            state.egresos.push(egresoObj);
            await rectificarAsistenciaDiaSiExiste(res.value.fechaEgreso);
            renderActivePane();
            toast('success', 'Egreso registrado correctamente.');
        }
    }

    async function eliminarColaborador(id) {
        const emp = state.activos.find(e => e.id === id);
        if (!emp) return;
        const ok = await Swal.fire({
            title: '¿Eliminar colaborador?',
            text: `Se eliminará a ${emp.nombre} de Personal Activo local.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            confirmButtonColor: '#e74c3c',
            cancelButtonText: 'Cancelar'
        });
        if (!ok.isConfirmed) return;
        await dbDelete('activos', id);
        state.activos = state.activos.filter(a => a.id !== id);
        renderActivePane();
        toast('success', 'Colaborador eliminado.');
    }

    // ==================== 4. PLANILLA QUINCENAL + HORAS EXTRAS ====================
    function getQuincenaBounds(dateStr) {
        const d = parseFechaLocal(dateStr || getHoyStr()) || new Date();
        const y = d.getFullYear();
        const m = d.getMonth();
        const ultimoDiaMes = new Date(y, m + 1, 0).getDate();
        if (d.getDate() <= 15) {
            return { start: new Date(y, m, 1), end: new Date(y, m, 15), label: `1ª Quincena · ${MESES_LARGO[m]} ${y}` };
        }
        return { start: new Date(y, m, 16), end: new Date(y, m, ultimoDiaMes), label: `2ª Quincena · ${MESES_LARGO[m]} ${y}` };
    }

    function renderPlanillaQuincenal() {
        const picker = document.getElementById('planilla-date-picker');
        if (!picker.value) picker.value = getHoyStr();
        const { start, end, label } = getQuincenaBounds(picker.value);
        const data = getFilteredData();
        const q = (document.getElementById('buscador-planilla')?.value || '').trim().toLowerCase();

        // Días de la quincena
        const dias = [];
        for (let cur = new Date(start.getTime()); cur <= end; cur.setDate(cur.getDate() + 1)) {
            dias.push(new Date(cur.getTime()));
        }

        // Colaboradores relevantes en esa quincena (activos + egresados dentro/después de inicio de quincena)
        const personas = [
            ...data.activos.map(e => ({ ...e, _egreso: null })),
            ...data.egresos
                .filter(e => {
                    const fe = parseFechaLocal(e.fechaEgreso);
                    return fe && fe >= start;
                })
                .map(e => ({ ...e, _egreso: parseFechaLocal(e.fechaEgreso) }))
        ].filter(p => !q || String(p.nombre || '').toLowerCase().includes(q))
            .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'));

        const thead = document.querySelector('#tabla-planilla thead');
        const tbody = document.querySelector('#tabla-planilla tbody');

        const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
        thead.innerHTML = `
            <tr>
                <th>Colaborador (${personas.length})</th>
                ${dias.map(d => `<th>${d.getDate()}</th>`).join('')}
                <th>Asist.</th>
                <th>Aus.</th>
            </tr>
            <tr>
                <th><small class="fw-normal opacity-75">${escapeHtml(label)}</small></th>
                ${dias.map(d => `<th><small>${dayNames[d.getDay()]}</small></th>`).join('')}
                <th>✔</th>
                <th>!</th>
            </tr>
        `;

        if (personas.length === 0) {
            tbody.innerHTML = `<tr><td colspan="${dias.length + 3}" class="text-center text-muted py-4">Sin colaboradores en este perfil para la quincena seleccionada.</td></tr>`;
        } else {
            const hoyD = parseFechaLocal(getHoyStr());
            tbody.innerHTML = personas.map(p => {
                const nomUpper = String(p.nombre || '').toUpperCase();
                const fIni = parseFechaLocal(p.fechaInicio);
                const ausP = data.ausencias.filter(a => String(a.nombre || '').toUpperCase() === nomUpper);
                let cntAsist = 0;
                let cntAus = 0;

                const cells = dias.map(dia => {
                    if (p._egreso && dia >= p._egreso) {
                        return '<td class="egreso-cell" title="Egresado">EGR</td>';
                    }
                    if (fIni && dia < fIni) {
                        return '<td class="nuevo-ingreso" title="Previo a ingreso">NI</td>';
                    }
                    if (dia > hoyD) {
                        return '<td class="text-muted">-</td>';
                    }
                    const aus = ausP.find(a => {
                        const aIni = parseFechaLocal(a.fechaInicio);
                        const aFin = parseFechaLocal(a.fechaFin || a.fechaInicio);
                        return aIni && aFin && dia >= aIni && dia <= aFin;
                    });
                    if (aus) {
                        cntAus++;
                        const m = String(aus.motivo || '').toLowerCase();
                        let code = 'P', cls = 'permiso';
                        if (m.includes('incap')) { code = 'I'; cls = 'incapacidad'; }
                        else if (m.includes('no se')) { code = 'NSP'; cls = 'falta'; }
                        else if (m.includes('nuevo')) { code = 'NI'; cls = 'nuevo-ingreso'; }
                        else if (m.includes('vacac')) { code = 'V'; cls = 'permiso'; }
                        return `<td class="${cls}" title="${escapeHtml(aus.motivo)}">${code}</td>`;
                    }
                    cntAsist++;
                    return '<td class="asistencia" title="Asistencia">✔</td>';
                }).join('');

                return `<tr><td><strong>${escapeHtml(p.nombre)}</strong></td>${cells}<td><strong>${cntAsist}</strong></td><td><strong>${cntAus}</strong></td></tr>`;
            }).join('');
        }

        document.getElementById('planilla-simbologia').innerHTML = `
            <div class="planilla-simbologia">
                <span class="simb-asistencia">✔ = Asistencia</span>
                <span class="simb-ausencia">I = Incapacidad</span>
                <span class="simb-ausencia">P = Permiso</span>
                <span class="simb-ausencia">NSP = No se presentó</span>
                <span class="simb-ausencia">NI = Nuevo Ingreso</span>
                <span class="simb-egreso">EGR = Egreso</span>
            </div>
        `;

        // Horas extras de la quincena
        const contHE = document.getElementById('contenedor-formularios-horas-extras');
        if (contHE.children.length === 0) agregarFormularioHoraExtra();
        renderHorasExtrasQuincena(start, end, data);
    }

    function agregarFormularioHoraExtra() {
        const cont = document.getElementById('contenedor-formularios-horas-extras');
        const idx = cont.children.length + 1;
        const div = document.createElement('div');
        div.className = 'formulario-item he-item';
        div.innerHTML = `
            ${idx > 1 ? '<button type="button" class="btn btn-danger btn-sm btn-quitar-item"><i class="fas fa-times"></i></button>' : ''}
            <div class="row g-2">
                <div class="col-md-4">
                    <label class="form-label small fw-semibold">Colaborador *</label>
                    <div class="autocomplete-container">
                        <input type="text" class="form-control form-control-sm he-nombre" placeholder="Buscar colaborador..." autocomplete="off">
                        <div class="autocomplete-list"></div>
                    </div>
                </div>
                <div class="col-md-2">
                    <label class="form-label small fw-semibold">Fecha *</label>
                    <input type="date" class="form-control form-control-sm he-fecha" value="${getHoyStr()}">
                </div>
                <div class="col-md-2">
                    <label class="form-label small fw-semibold">Horas *</label>
                    <input type="number" step="0.5" min="0.5" max="24" class="form-control form-control-sm he-horas" placeholder="Ej. 2">
                </div>
                <div class="col-md-4">
                    <label class="form-label small fw-semibold">Motivo / Detalle</label>
                    <input type="text" class="form-control form-control-sm he-motivo" placeholder="Cobertura, evento, etc.">
                </div>
            </div>
        `;
        cont.appendChild(div);
        bindAutocomplete(div.querySelector('.he-nombre'), div.querySelector('.autocomplete-list'));
        const btnQ = div.querySelector('.btn-quitar-item');
        if (btnQ) btnQ.addEventListener('click', () => div.remove());
    }

    async function guardarHorasExtras() {
        const items = document.querySelectorAll('#contenedor-formularios-horas-extras .he-item');
        const nuevos = [];
        for (const item of items) {
            const nombre = item.querySelector('.he-nombre').value.trim().toUpperCase();
            const fecha = item.querySelector('.he-fecha').value;
            const horas = parseFloat(item.querySelector('.he-horas').value);
            const motivo = item.querySelector('.he-motivo').value.trim();
            if (!nombre || !fecha || isNaN(horas) || horas <= 0) {
                Swal.fire('Datos incompletos', 'Completa Colaborador, Fecha y Horas válidas.', 'warning');
                return;
            }
            const emp = state.activos.find(a => String(a.nombre || '').toUpperCase() === nombre);
            nuevos.push({
                id: uid('he'),
                nombre,
                fecha,
                horas,
                motivo,
                proyecto: emp ? emp.proyecto : perfil.proyecto,
                ubicacion: emp ? emp.ubicacion : perfil.ubicacion,
                subUbicacion: emp ? emp.subUbicacion : perfil.subUbicacion
            });
        }
        for (const he of nuevos) {
            await dbPut('horasExtras', he);
            state.horasExtras.push(he);
        }
        document.getElementById('contenedor-formularios-horas-extras').innerHTML = '';
        agregarFormularioHoraExtra();
        renderPlanillaQuincenal();
        toast('success', 'Horas extras registradas.');
    }

    function renderHorasExtrasQuincena(start, end, data) {
        const list = data.horasExtras.filter(h => {
            const d = parseFechaLocal(h.fecha);
            return d && d >= start && d <= end;
        }).sort((a, b) => (parseFechaLocal(b.fecha)?.getTime() || 0) - (parseFechaLocal(a.fecha)?.getTime() || 0));

        const cont = document.getElementById('historial-horas-extras-quincena');
        if (list.length === 0) {
            cont.innerHTML = '<p class="text-muted text-center mb-0 py-2">No hay horas extras registradas en esta quincena.</p>';
            return;
        }
        const totalHoras = list.reduce((acc, h) => acc + Number(h.horas || 0), 0);
        cont.innerHTML = `
            <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="fw-semibold">Registros en la quincena: ${list.length}</span>
                <span class="badge bg-primary">Total: ${totalHoras.toFixed(1)} hrs</span>
            </div>
            <div class="table-responsive">
                <table class="table table-sm table-hover mb-0">
                    <thead><tr><th>Fecha</th><th>Colaborador</th><th>Horas</th><th>Motivo</th><th>Acciones</th></tr></thead>
                    <tbody>
                        ${list.map(h => `
                            <tr>
                                <td>${formatDateDMY(h.fecha)}</td>
                                <td class="fw-semibold">${escapeHtml(h.nombre)}</td>
                                <td><span class="badge bg-info text-dark">${Number(h.horas).toFixed(1)} h</span></td>
                                <td>${escapeHtml(h.motivo || '-')}</td>
                                <td><button type="button" class="btn btn-delete btn-action" onclick="window.GE_SUP.eliminarRegistro('horasExtras','${h.id}')"><i class="fas fa-trash"></i></button></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    // ==================== 5. CONTROL DE ASISTENCIA ====================
    function populateYearMonthFilters(yearSelId, monthSelId) {
        const selY = document.getElementById(yearSelId);
        const curY = new Date().getFullYear();
        const prevVal = selY.value || String(curY);
        const years = new Set([curY - 1, curY, curY + 1]);
        state.asistencia.forEach(a => { const d = parseFechaLocal(a.fecha); if (d) years.add(d.getFullYear()); });
        const sorted = Array.from(years).sort((a, b) => b - a);
        selY.innerHTML = sorted.map(y => `<option value="${y}">${y}</option>`).join('');
        selY.value = sorted.includes(Number(prevVal)) ? prevVal : String(curY);

        if (monthSelId) {
            const selM = document.getElementById(monthSelId);
            const curM = selM.value !== '' ? selM.value : String(new Date().getMonth());
            selM.innerHTML = '<option value="ALL">Todo el año</option>' +
                MESES_LARGO.map((m, i) => `<option value="${i}">${m}</option>`).join('');
            selM.value = curM;
        }
    }

    function renderControlAsistencia() {
        populateYearMonthFilters('filtro-ano-asistencia', 'filtro-mes-asistencia');
        const ano = parseInt(document.getElementById('filtro-ano-asistencia').value, 10) || new Date().getFullYear();
        const mesVal = document.getElementById('filtro-mes-asistencia').value;
        const data = getFilteredData();

        const filtrados = data.asistencia.filter(a => {
            const d = parseFechaLocal(a.fecha);
            if (!d || d.getFullYear() !== ano) return false;
            if (mesVal !== 'ALL' && d.getMonth() !== parseInt(mesVal, 10)) return false;
            return true;
        }).sort((a, b) => (parseFechaLocal(a.fecha)?.getTime() || 0) - (parseFechaLocal(b.fecha)?.getTime() || 0));

        // Agrupar por fecha (útil en vista Global si existen varios perfiles el mismo día)
        const byDate = {};
        filtrados.forEach(r => {
            if (!byDate[r.fecha]) byDate[r.fecha] = { fecha: r.fecha, presentes: 0, ausentes: 0, egresos: 0, ingresos: 0, meta: 0 };
            byDate[r.fecha].presentes += Number(r.presentes || 0);
            byDate[r.fecha].ausentes += Number(r.ausentes || 0);
            byDate[r.fecha].egresos += Number(r.egresos || 0);
            byDate[r.fecha].ingresos += Number(r.ingresos || 0);
            byDate[r.fecha].meta += Number(r.meta || 0);
        });
        const series = Object.values(byDate).sort((a, b) => a.fecha.localeCompare(b.fecha));

        // KPIs del período
        const sumPres = series.reduce((s, r) => s + r.presentes, 0);
        const sumAus = series.reduce((s, r) => s + r.ausentes, 0);
        const sumTot = sumPres + sumAus;
        const pctAsist = sumTot > 0 ? (sumPres / sumTot) * 100 : 0;
        const pctAus = sumTot > 0 ? (sumAus / sumTot) * 100 : 0;
        const inicioPer = mesVal === 'ALL' ? new Date(ano, 0, 1) : new Date(ano, parseInt(mesVal, 10), 1);
        const finPer = mesVal === 'ALL' ? new Date(ano, 11, 31) : new Date(ano, parseInt(mesVal, 10) + 1, 0);
        const rotPer = calcularRotacionUnificada(data.egresos, data.activos.length, inicioPer, finPer);

        document.getElementById('asistencia-porcentaje-asistencia').textContent = `${pctAsist.toFixed(1)}%`;
        document.getElementById('asistencia-porcentaje-ausentismo').textContent = `${pctAus.toFixed(1)}%`;
        document.getElementById('asistencia-porcentaje-rotacion').textContent = `${rotPer.porcentaje.toFixed(1)}%`;

        // Gráfico 5 series
        destroyChart('asistencia');
        const ctx = document.getElementById('graficoAsistencia');
        if (ctx && window.Chart) {
            charts.asistencia = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: series.map(r => formatDateDMY(r.fecha)),
                    datasets: [
                        { label: 'Presentes', data: series.map(r => r.presentes), borderColor: '#2ecc71', backgroundColor: 'rgba(46,204,113,0.12)', tension: 0.25, fill: true },
                        { label: 'Ausentes', data: series.map(r => r.ausentes), borderColor: '#f39c12', backgroundColor: 'rgba(243,156,18,0.12)', tension: 0.25 },
                        { label: 'Egresos', data: series.map(r => r.egresos), borderColor: '#e74c3c', tension: 0.25 },
                        { label: 'Ingresos', data: series.map(r => r.ingresos), borderColor: '#3498db', tension: 0.25 },
                        { label: 'Meta', data: series.map(r => r.meta), borderColor: '#8e44ad', borderDash: [6, 4], tension: 0 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { labels: { color: chartTextColor() } } },
                    scales: {
                        x: { ticks: { color: chartTextColor() }, grid: { color: chartGridColor() } },
                        y: { beginAtZero: true, ticks: { color: chartTextColor(), precision: 0 }, grid: { color: chartGridColor() } }
                    }
                }
            });
        }

        // Tabla historial
        const tbody = document.querySelector('#tabla-asistencia tbody');
        const desc = [...filtrados].reverse();
        if (desc.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-3">Sin registros de asistencia para el período seleccionado.</td></tr>';
        } else {
            tbody.innerHTML = desc.map(r => `
                <tr>
                    <td>${formatDateDMY(r.fecha)}</td>
                    <td><small>${escapeHtml(r.perfilLabel || 'Global')}</small></td>
                    <td><span class="badge bg-success">${r.presentes}</span></td>
                    <td><span class="badge bg-warning text-dark">${r.ausentes}</span></td>
                    <td><span class="badge bg-danger">${r.egresos}</span></td>
                    <td><span class="badge bg-info text-dark">${r.ingresos}</span></td>
                    <td><strong>${r.meta}</strong></td>
                    <td><button type="button" class="btn btn-delete btn-action" onclick="window.GE_SUP.eliminarRegistro('asistencia','${r.id}')"><i class="fas fa-trash"></i></button></td>
                </tr>
            `).join('');
        }
    }

    async function registrarAsistenciaDelMes() {
        const data = getFilteredData();
        const hoy = parseFechaLocal(getHoyStr());
        const perfilKey = getPerfilKey();
        const perfilLabel = getPerfilLabel();
        let agregados = 0;

        for (let dia = 1; dia <= hoy.getDate(); dia++) {
            const fechaISO = formatDateISO(new Date(hoy.getFullYear(), hoy.getMonth(), dia));
            const yaExiste = state.asistencia.some(a => a.fecha === fechaISO && a.perfilKey === perfilKey);
            if (yaExiste) continue;
            const calc = calcularDatosAsistenciaDia(fechaISO, data);
            const rec = {
                id: uid('asist'),
                fecha: fechaISO,
                perfilKey,
                perfilLabel,
                proyecto: perfil.proyecto,
                ubicacion: perfil.ubicacion,
                subUbicacion: perfil.subUbicacion,
                presentes: calc.presentes,
                ausentes: calc.ausentes,
                egresos: calc.egresos,
                ingresos: calc.ingresos,
                meta: calc.meta
            };
            await dbPut('asistencia', rec);
            state.asistencia.push(rec);
            agregados++;
        }

        renderActivePane();
        if (agregados > 0) toast('success', `Se registraron ${agregados} día(s) de asistencia para "${perfilLabel}".`);
        else toast('info', 'La asistencia del mes ya está al día para este perfil.');
    }

    async function rectificarMesAsistencia() {
        const ano = parseInt(document.getElementById('filtro-ano-asistencia').value, 10) || new Date().getFullYear();
        const mesVal = document.getElementById('filtro-mes-asistencia').value;
        const data = getFilteredData();
        const perfilKey = getPerfilKey();
        let count = 0;

        for (const r of state.asistencia) {
            if (r.perfilKey !== perfilKey) continue;
            const d = parseFechaLocal(r.fecha);
            if (!d || d.getFullYear() !== ano) continue;
            if (mesVal !== 'ALL' && d.getMonth() !== parseInt(mesVal, 10)) continue;
            const calc = calcularDatosAsistenciaDia(r.fecha, data);
            r.presentes = calc.presentes;
            r.ausentes = calc.ausentes;
            r.egresos = calc.egresos;
            r.ingresos = calc.ingresos;
            r.meta = calc.meta;
            await dbPut('asistencia', r);
            count++;
        }
        renderControlAsistencia();
        toast('success', `Se rectificaron ${count} registro(s) de asistencia.`);
    }

    async function descargarAsistenciaPDF() {
        if (!window.html2canvas || !window.jspdf) {
            Swal.fire('Librería no disponible', 'No se pudo cargar el generador de PDF.', 'warning');
            return;
        }
        const area = document.getElementById('asistencia-reporte-pdf-area');
        const canvas = await html2canvas(area, { scale: 2, backgroundColor: isDarkMode() ? '#0f172a' : '#ffffff' });
        const imgData = canvas.toDataURL('image/png');
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('l', 'mm', 'a4');
        const pageW = pdf.internal.pageSize.getWidth();
        const imgW = pageW - 20;
        const imgH = (canvas.height * imgW) / canvas.width;
        pdf.setFontSize(14);
        pdf.text(`Control de Asistencia — ${getPerfilLabel()}`, 10, 14);
        pdf.addImage(imgData, 'PNG', 10, 20, imgW, Math.min(imgH, 175));
        pdf.save(`Asistencia_${getHoyStr()}.pdf`);
    }

    // ==================== 6. VENCIMIENTO DE CONTRATOS ====================
    function renderVencimientoContratos() {
        const data = getFilteredData();
        const q = (document.getElementById('buscador-contratos')?.value || '').trim().toLowerCase();
        const hoy = parseFechaLocal(getHoyStr());

        const porVencer = [];
        const vencidos = [];

        data.activos.forEach(emp => {
            if (q && !String(emp.nombre || '').toLowerCase().includes(q) && !String(emp.identidad || '').toLowerCase().includes(q)) return;
            const venc = calcularFechaVencimientoContrato(emp.fechaInicio, emp.tiempoContrato);
            if (!venc) return;
            const diff = Math.round((venc.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
            if (diff < 0) vencidos.push({ emp, venc, diff });
            else if (diff <= 60) porVencer.push({ emp, venc, diff });
        });

        porVencer.sort((a, b) => a.diff - b.diff);
        vencidos.sort((a, b) => a.diff - b.diff);

        const renderList = (arr, isExpired) => {
            if (arr.length === 0) {
                return `<p class="text-muted text-center mb-0 py-3">${isExpired ? 'No hay contratos vencidos.' : 'No hay contratos próximos a vencer en los próximos 60 días.'}</p>`;
            }
            return arr.map(({ emp, venc, diff }) => `
                <div class="resumen-disciplina-item" onclick="window.GE_SUP.verDetalle('${emp.id}')">
                    ${emp.foto
                        ? `<img src="${emp.foto}" class="resumen-disciplina-img" alt="${escapeHtml(emp.nombre)}">`
                        : `<div class="resumen-disciplina-img d-flex align-items-center justify-content-center bg-light text-secondary"><i class="fas fa-user"></i></div>`}
                    <div class="resumen-disciplina-info">
                        <h6>${escapeHtml(emp.nombre)}</h6>
                        <small class="text-muted">${escapeHtml(emp.identidad || '')} · ${escapeHtml(formatPerfilCorto(emp))} · Contrato: ${escapeHtml(emp.tiempoContrato)}</small>
                    </div>
                    <div class="text-end ms-2">
                        <span class="badge ${isExpired ? 'bg-danger' : 'bg-warning text-dark'}">
                            ${isExpired ? `Vencido hace ${Math.abs(diff)} días` : `Vence en ${diff} días`}
                        </span>
                        <div class="small text-muted mt-1">${formatDateDMY(venc)}</div>
                    </div>
                </div>
            `).join('');
        };

        document.getElementById('contratos-por-vencer-list').innerHTML = renderList(porVencer, false);
        document.getElementById('contratos-vencidos-list').innerHTML = renderList(vencidos, true);
    }

    // ==================== 7. COLABORADORES EGRESADOS ====================
    function renderEgresados() {
        const data = getFilteredData();
        const q = (document.getElementById('buscador-egresados')?.value || '').trim().toLowerCase();
        const filtrados = data.egresos
            .filter(e => !q || String(e.nombre || '').toLowerCase().includes(q) || String(e.identidad || '').toLowerCase().includes(q) || String(e.motivoEgreso || '').toLowerCase().includes(q))
            .sort((a, b) => (parseFechaLocal(b.fechaEgreso)?.getTime() || 0) - (parseFechaLocal(a.fechaEgreso)?.getTime() || 0));

        const grid = document.getElementById('grid-egresados');
        if (filtrados.length === 0) {
            grid.innerHTML = '<div class="col-12 text-center py-5 text-muted"><i class="fas fa-user-slash fa-3x mb-3 opacity-50"></i><p>No hay colaboradores egresados en este perfil.</p></div>';
            return;
        }

        grid.innerHTML = filtrados.map(emp => `
            <div class="col-lg-2 col-md-3 col-sm-4 col-6">
                <div class="empleado-card-mini">
                    <div class="img-container" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(emp.nombre)}')">
                        ${emp.foto ? `<img src="${emp.foto}" alt="${escapeHtml(emp.nombre)}">` : '<i class="fas fa-user"></i>'}
                    </div>
                    <h6>${escapeHtml(emp.nombre)}</h6>
                    <p>${escapeHtml(emp.motivoEgreso || 'Egreso')} · ${formatDateDMY(emp.fechaEgreso)}</p>
                    <span class="perfil-mini-tag" title="${escapeHtml(formatPerfilCorto(emp))}">${escapeHtml(formatPerfilCorto(emp))}</span>
                    <div class="actions">
                        <button type="button" class="btn btn-info btn-action text-white" title="Ver Historial" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(emp.nombre)}')"><i class="fas fa-history"></i></button>
                        <button type="button" class="btn btn-primary btn-action" title="Contactos" onclick="window.GE_SUP.verContactos('${emp.id}')"><i class="fas fa-address-card"></i></button>
                        <button type="button" class="btn btn-success btn-action" title="Reingresar Colaborador" onclick="window.GE_SUP.reingresarColaborador('${emp.id}')"><i class="fas fa-user-plus"></i></button>
                        <button type="button" class="btn btn-delete btn-action" title="Eliminar registro" onclick="window.GE_SUP.eliminarRegistro('egresos','${emp.id}')"><i class="fas fa-trash"></i></button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    async function reingresarColaborador(id) {
        const egr = state.egresos.find(e => e.id === id);
        if (!egr) return;
        const res = await Swal.fire({
            title: 'Reingresar Colaborador',
            html: `
                <p class="mb-3">Reingresar a <strong>${escapeHtml(egr.nombre)}</strong> a Personal Activo</p>
                <div class="text-start">
                    <label class="form-label small fw-bold">Nueva Fecha de Inicio</label>
                    <input type="date" id="reing-fecha" class="form-control mb-3" value="${getHoyStr()}">
                    <label class="form-label small fw-bold">Tiempo de Contrato</label>
                    <select id="reing-contrato" class="form-select">
                        <option value="6 meses">6 meses</option>
                        <option value="1 año">1 año</option>
                        <option value="Indefinido">Indefinido</option>
                    </select>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Confirmar Reingreso',
            confirmButtonColor: '#2ecc71',
            cancelButtonText: 'Cancelar',
            preConfirm: () => ({
                fechaInicio: document.getElementById('reing-fecha').value,
                tiempoContrato: document.getElementById('reing-contrato').value
            })
        });
        if (!res.isConfirmed || !res.value) return;

        const nuevoActivo = {
            ...egr,
            id: uid('emp'),
            fechaInicio: res.value.fechaInicio,
            tiempoContrato: res.value.tiempoContrato
        };
        delete nuevoActivo.fechaEgreso;
        delete nuevoActivo.motivoEgreso;
        delete nuevoActivo.observacionEgreso;

        await dbPut('activos', nuevoActivo);
        state.activos.push(nuevoActivo);
        const ing = {
            id: uid('ing'),
            empleadoId: nuevoActivo.id,
            nombre: nuevoActivo.nombre,
            identidad: nuevoActivo.identidad,
            fechaInicio: nuevoActivo.fechaInicio,
            proyecto: nuevoActivo.proyecto,
            ubicacion: nuevoActivo.ubicacion,
            subUbicacion: nuevoActivo.subUbicacion
        };
        await dbPut('ingresos', ing);
        state.ingresos.push(ing);
        await rectificarAsistenciaDiaSiExiste(nuevoActivo.fechaInicio);
        renderActivePane();
        toast('success', `${egr.nombre} reingresado a Personal Activo.`);
    }

    // ==================== PAGINACIÓN GENÉRICA ====================
    function renderPaginacion(containerId, totalItems, currentPage, onPageChange) {
        const cont = document.getElementById(containerId);
        const totalPages = Math.ceil(totalItems / PAGE_SIZE);
        if (totalPages <= 1) { cont.innerHTML = ''; return; }
        let html = '<ul class="pagination pagination-sm mb-0">';
        for (let i = 1; i <= totalPages; i++) {
            html += `<li class="page-item ${i === currentPage ? 'active' : ''}"><button type="button" class="page-link" data-p="${i}">${i}</button></li>`;
        }
        html += '</ul>';
        cont.innerHTML = html;
        cont.querySelectorAll('button[data-p]').forEach(btn => {
            btn.addEventListener('click', () => onPageChange(parseInt(btn.dataset.p, 10)));
        });
    }

    // ==================== 8. TASA DE ROTACIÓN ====================
    function renderRotacion() {
        const data = getFilteredData();
        const hoy = parseFechaLocal(getHoyStr());
        const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
        const hace3 = new Date(hoy.getFullYear(), hoy.getMonth() - 2, 1);
        const hace6 = new Date(hoy.getFullYear(), hoy.getMonth() - 5, 1);
        const hace12 = new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1);

        const rGen = calcularRotacionUnificada(data.egresos, data.activos.length, null, null);
        const rMes = calcularRotacionUnificada(data.egresos, data.activos.length, inicioMes, finMes);
        const r3 = calcularRotacionUnificada(data.egresos, data.activos.length, hace3, finMes);
        const r6 = calcularRotacionUnificada(data.egresos, data.activos.length, hace6, finMes);
        const r12 = calcularRotacionUnificada(data.egresos, data.activos.length, hace12, finMes);

        document.getElementById('rotacion-general').textContent = `${rGen.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-general').textContent = `${rGen.totalEgresos} egresos`;
        document.getElementById('rotacion-mes').textContent = `${rMes.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-mes').textContent = `${rMes.totalEgresos} egresos`;
        document.getElementById('rotacion-3meses').textContent = `${r3.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-3meses').textContent = `${r3.totalEgresos} egresos`;
        document.getElementById('rotacion-6meses').textContent = `${r6.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-6meses').textContent = `${r6.totalEgresos} egresos`;
        document.getElementById('rotacion-12meses').textContent = `${r12.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-12meses').textContent = `${r12.totalEgresos} egresos`;

        populateYearMonthFilters('filtro-ano-rotacion', null);
        const ano = parseInt(document.getElementById('filtro-ano-rotacion').value, 10) || hoy.getFullYear();
        const porMes = new Array(12).fill(0);
        data.egresos.forEach(e => {
            const d = parseFechaLocal(e.fechaEgreso);
            if (d && d.getFullYear() === ano) porMes[d.getMonth()]++;
        });

        destroyChart('rotAnual');
        charts.rotAnual = new Chart(document.getElementById('graficoRotacionAnual'), {
            type: 'line',
            data: { labels: MESES_CORTO, datasets: [{ label: `Egresos ${ano}`, data: porMes, borderColor: '#e74c3c', backgroundColor: 'rgba(231,76,60,0.16)', fill: true, tension: 0.3 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor() } } }, scales: { x: { ticks: { color: chartTextColor() } }, y: { beginAtZero: true, ticks: { color: chartTextColor(), precision: 0 } } } }
        });

        const contarMotivos = list => {
            const map = {};
            list.forEach(e => { const m = e.motivoEgreso || 'Otro'; map[m] = (map[m] || 0) + 1; });
            return map;
        };
        const motMes = contarMotivos(data.egresos.filter(e => { const d = parseFechaLocal(e.fechaEgreso); return d && d >= inicioMes && d <= finMes; }));
        const motHist = contarMotivos(data.egresos);
        renderPieChart('motMes', 'graficoMotivosMes', motMes);
        renderPieChart('motHist', 'graficoMotivosHistorico', motHist);

        // Tabla filtrada
        const fIni = parseFechaLocal(document.getElementById('rotacion-fecha-inicio').value);
        const fFin = parseFechaLocal(document.getElementById('rotacion-fecha-fin').value);
        const q = (document.getElementById('buscador-rotacion').value || '').trim().toLowerCase();
        const filtrados = data.egresos.filter(e => {
            const d = parseFechaLocal(e.fechaEgreso);
            if (fIni && (!d || d < fIni)) return false;
            if (fFin && (!d || d > fFin)) return false;
            if (q && !String(e.nombre || '').toLowerCase().includes(q) && !String(e.identidad || '').toLowerCase().includes(q) && !String(e.motivoEgreso || '').toLowerCase().includes(q)) return false;
            return true;
        }).sort((a, b) => (parseFechaLocal(b.fechaEgreso)?.getTime() || 0) - (parseFechaLocal(a.fechaEgreso)?.getTime() || 0));

        const totalPages = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
        if (pagination.rotacion > totalPages) pagination.rotacion = 1;
        const slice = filtrados.slice((pagination.rotacion - 1) * PAGE_SIZE, pagination.rotacion * PAGE_SIZE);

        const tbody = document.querySelector('#tabla-rotacion tbody');
        tbody.innerHTML = slice.length
            ? slice.map(e => `
                <tr>
                    <td>${formatDateDMY(e.fechaEgreso)}</td>
                    <td class="fw-semibold" style="cursor:pointer;" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(e.nombre)}')">${escapeHtml(e.nombre)}</td>
                    <td>${escapeHtml(e.identidad || '-')}</td>
                    <td><small>${escapeHtml(formatPerfilCorto(e))}</small></td>
                    <td><span class="badge bg-secondary">${escapeHtml(e.motivoEgreso || '-')}</span></td>
                    <td><button type="button" class="btn btn-delete btn-action" onclick="window.GE_SUP.eliminarRegistro('egresos','${e.id}')"><i class="fas fa-trash"></i></button></td>
                </tr>`).join('')
            : '<tr><td colspan="6" class="text-center text-muted py-3">Sin registros de egresos.</td></tr>';

        renderPaginacion('paginacion-rotacion', filtrados.length, pagination.rotacion, p => { pagination.rotacion = p; renderRotacion(); });
    }

    function renderPieChart(key, canvasId, countsMap) {
        destroyChart(key);
        const canvas = document.getElementById(canvasId);
        if (!canvas || !window.Chart) return;
        const labels = Object.keys(countsMap);
        const values = Object.values(countsMap);
        const colors = ['#3498db', '#e74c3c', '#f39c12', '#2ecc71', '#9b59b6', '#1abc9c', '#e67e22'];
        charts[key] = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels: labels.length ? labels : ['Sin datos'],
                datasets: [{ data: values.length ? values : [1], backgroundColor: labels.length ? labels.map((_, i) => colors[i % colors.length]) : ['#cbd5e1'] }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: chartTextColor(), boxWidth: 12 } } } }
        });
    }

    // ==================== AUTOCOMPLETE COLABORADORES ====================
    function bindAutocomplete(inputEl, listEl) {
        inputEl.addEventListener('input', () => {
            const q = inputEl.value.trim().toLowerCase();
            const nombres = getFilteredData().activos.map(a => a.nombre).sort((a, b) => a.localeCompare(b, 'es'));
            const matches = q ? nombres.filter(n => n.toLowerCase().includes(q)) : nombres;
            if (!matches.length) {
                listEl.style.display = 'none';
                return;
            }
            listEl.innerHTML = matches.slice(0, 12).map(n => `<div class="autocomplete-item">${escapeHtml(n)}</div>`).join('');
            listEl.style.display = 'block';
            listEl.querySelectorAll('.autocomplete-item').forEach(it => {
                it.addEventListener('click', () => {
                    inputEl.value = it.textContent;
                    listEl.style.display = 'none';
                });
            });
        });
        document.addEventListener('click', ev => {
            if (!inputEl.contains(ev.target) && !listEl.contains(ev.target)) listEl.style.display = 'none';
        });
    }

    // ==================== 9 & 10. AUSENCIAS ====================
    function agregarFormularioAusencia() {
        const cont = document.getElementById('contenedor-formularios-ausencias');
        const idx = cont.children.length + 1;
        const div = document.createElement('div');
        div.className = 'formulario-item aus-item';
        div.innerHTML = `
            ${idx > 1 ? '<button type="button" class="btn btn-danger btn-sm btn-quitar-item"><i class="fas fa-times"></i></button>' : ''}
            <h6 class="fw-bold text-primary mb-3"><i class="fas fa-user-clock me-2"></i>Ausencia #${idx}</h6>
            <div class="row g-3">
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Colaborador *</label>
                    <div class="autocomplete-container">
                        <input type="text" class="form-control aus-nombre" placeholder="Buscar colaborador..." autocomplete="off" required>
                        <div class="autocomplete-list"></div>
                    </div>
                </div>
                <div class="col-md-2">
                    <label class="form-label fw-semibold">Fecha Inicio *</label>
                    <input type="date" class="form-control aus-inicio" value="${getHoyStr()}" required>
                </div>
                <div class="col-md-2">
                    <label class="form-label fw-semibold">Fecha Fin *</label>
                    <input type="date" class="form-control aus-fin" value="${getHoyStr()}" required>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Motivo *</label>
                    <select class="form-select aus-motivo" required>
                        ${MOTIVOS_AUSENCIA.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('')}
                    </select>
                </div>
                <div class="col-12">
                    <label class="form-label fw-semibold">Observaciones</label>
                    <input type="text" class="form-control aus-obs" placeholder="Detalle opcional...">
                </div>
            </div>
        `;
        cont.appendChild(div);
        bindAutocomplete(div.querySelector('.aus-nombre'), div.querySelector('.autocomplete-list'));
        const fI = div.querySelector('.aus-inicio');
        const fF = div.querySelector('.aus-fin');
        fI.addEventListener('change', () => { if (!fF.value || fF.value < fI.value) fF.value = fI.value; });
        const btnQ = div.querySelector('.btn-quitar-item');
        if (btnQ) btnQ.addEventListener('click', () => div.remove());
    }

    function initFormRegistrarAusencia() {
        const cont = document.getElementById('contenedor-formularios-ausencias');
        if (cont.children.length === 0) agregarFormularioAusencia();
    }

    async function guardarAusencias(e) {
        e.preventDefault();
        const items = document.querySelectorAll('#contenedor-formularios-ausencias .aus-item');
        const nuevos = [];
        for (const item of items) {
            const nombre = item.querySelector('.aus-nombre').value.trim().toUpperCase();
            const fechaInicio = item.querySelector('.aus-inicio').value;
            const fechaFin = item.querySelector('.aus-fin').value || fechaInicio;
            const motivo = item.querySelector('.aus-motivo').value;
            const observaciones = item.querySelector('.aus-obs').value.trim();

            if (!nombre || !fechaInicio || !motivo) {
                Swal.fire('Campos incompletos', 'Completa Colaborador, Fechas y Motivo.', 'warning');
                return;
            }
            if (fechaFin < fechaInicio) {
                Swal.fire('Fechas inválidas', 'La fecha fin no puede ser menor que la fecha inicio.', 'warning');
                return;
            }
            // Verificar solapamiento
            const iniD = parseFechaLocal(fechaInicio);
            const finD = parseFechaLocal(fechaFin);
            const solapa = state.ausencias.some(a => {
                if (String(a.nombre || '').toUpperCase() !== nombre) return false;
                const aI = parseFechaLocal(a.fechaInicio);
                const aF = parseFechaLocal(a.fechaFin || a.fechaInicio);
                return aI && aF && iniD <= aF && finD >= aI;
            });
            if (solapa) {
                Swal.fire('Ausencia duplicada', `${nombre} ya tiene una ausencia registrada que coincide con esas fechas.`, 'warning');
                return;
            }

            const emp = state.activos.find(a => String(a.nombre || '').toUpperCase() === nombre);
            nuevos.push({
                id: uid('aus'),
                nombre,
                fechaInicio,
                fechaFin,
                motivo,
                observaciones,
                proyecto: emp ? emp.proyecto : perfil.proyecto,
                ubicacion: emp ? emp.ubicacion : perfil.ubicacion,
                subUbicacion: emp ? emp.subUbicacion : perfil.subUbicacion
            });
        }

        for (const aus of nuevos) {
            await dbPut('ausencias', aus);
            state.ausencias.push(aus);
            const dI = parseFechaLocal(aus.fechaInicio);
            const dF = parseFechaLocal(aus.fechaFin);
            for (let cur = new Date(dI.getTime()); cur <= dF; cur.setDate(cur.getDate() + 1)) {
                await rectificarAsistenciaDiaSiExiste(formatDateISO(cur));
            }
        }

        document.getElementById('contenedor-formularios-ausencias').innerHTML = '';
        agregarFormularioAusencia();
        toast('success', `${nuevos.length} ausencia(s) registrada(s).`);
    }

    function renderHistorialAusencias() {
        const data = getFilteredData();
        const hoy = parseFechaLocal(getHoyStr());
        const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        const hace3 = new Date(hoy.getFullYear(), hoy.getMonth() - 2, 1);
        const hace6 = new Date(hoy.getFullYear(), hoy.getMonth() - 5, 1);
        const hace12 = new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1);

        const aGen = calcularAusentismoUnificado(data.ausencias, data.activos.length, null, null);
        const aMes = calcularAusentismoUnificado(data.ausencias, data.activos.length, inicioMes, hoy);
        const a3 = calcularAusentismoUnificado(data.ausencias, data.activos.length, hace3, hoy);
        const a6 = calcularAusentismoUnificado(data.ausencias, data.activos.length, hace6, hoy);
        const a12 = calcularAusentismoUnificado(data.ausencias, data.activos.length, hace12, hoy);

        document.getElementById('ausencia-general').textContent = `${aGen.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-ausencia-general').textContent = `${aGen.totalDiasAus} días`;
        document.getElementById('ausencia-mes').textContent = `${aMes.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-ausencia-mes').textContent = `${aMes.totalDiasAus} días`;
        document.getElementById('ausencia-3meses').textContent = `${a3.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-ausencia-3meses').textContent = `${a3.totalDiasAus} días`;
        document.getElementById('ausencia-6meses').textContent = `${a6.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-ausencia-6meses').textContent = `${a6.totalDiasAus} días`;
        document.getElementById('ausencia-12meses').textContent = `${a12.porcentaje.toFixed(1)}%`;
        document.getElementById('detalle-ausencia-12meses').textContent = `${a12.totalDiasAus} días`;

        populateYearMonthFilters('filtro-ano-ausencias', null);
        const ano = parseInt(document.getElementById('filtro-ano-ausencias').value, 10) || hoy.getFullYear();
        const porMes = new Array(12).fill(0);
        data.ausencias.forEach(a => {
            const d = parseFechaLocal(a.fechaInicio);
            if (d && d.getFullYear() === ano) porMes[d.getMonth()] += Math.max(1, diasEntre(a.fechaInicio, a.fechaFin || a.fechaInicio) + 1);
        });

        destroyChart('ausAnual');
        charts.ausAnual = new Chart(document.getElementById('graficoAusenciasAnual'), {
            type: 'bar',
            data: { labels: MESES_CORTO, datasets: [{ label: `Días de Ausencia (${ano})`, data: porMes, backgroundColor: '#3498db', borderRadius: 6 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor() } } }, scales: { x: { ticks: { color: chartTextColor() } }, y: { beginAtZero: true, ticks: { color: chartTextColor(), precision: 0 } } } }
        });

        const contar = list => { const m = {}; list.forEach(a => { m[a.motivo || 'Otro'] = (m[a.motivo || 'Otro'] || 0) + 1; }); return m; };
        renderPieChart('ausMotMes', 'graficoAusenciaMotivoMes', contar(data.ausencias.filter(a => { const d = parseFechaLocal(a.fechaInicio); return d && d >= inicioMes && d <= hoy; })));
        renderPieChart('ausMotHist', 'graficoAusenciaMotivoHistorico', contar(data.ausencias));

        const fIni = parseFechaLocal(document.getElementById('ausencias-fecha-inicio').value);
        const fFin = parseFechaLocal(document.getElementById('ausencias-fecha-fin').value);
        const q = (document.getElementById('buscador-ausencias').value || '').trim().toLowerCase();
        const filtrados = data.ausencias.filter(a => {
            const d = parseFechaLocal(a.fechaInicio);
            if (fIni && (!d || d < fIni)) return false;
            if (fFin && (!d || d > fFin)) return false;
            if (q && !String(a.nombre || '').toLowerCase().includes(q) && !String(a.motivo || '').toLowerCase().includes(q)) return false;
            return true;
        }).sort((a, b) => (parseFechaLocal(b.fechaInicio)?.getTime() || 0) - (parseFechaLocal(a.fechaInicio)?.getTime() || 0));

        const totalPages = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
        if (pagination.ausencias > totalPages) pagination.ausencias = 1;
        const slice = filtrados.slice((pagination.ausencias - 1) * PAGE_SIZE, pagination.ausencias * PAGE_SIZE);

        const tbody = document.querySelector('#tabla-ausencias tbody');
        tbody.innerHTML = slice.length
            ? slice.map(a => {
                const dias = Math.max(1, diasEntre(a.fechaInicio, a.fechaFin || a.fechaInicio) + 1);
                return `<tr>
                    <td class="fw-semibold" style="cursor:pointer;" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(a.nombre)}')">${escapeHtml(a.nombre)}</td>
                    <td>${formatDateDMY(a.fechaInicio)}</td>
                    <td>${formatDateDMY(a.fechaFin || a.fechaInicio)}</td>
                    <td><span class="badge bg-info text-dark">${dias} día(s)</span></td>
                    <td><span class="badge bg-warning text-dark">${escapeHtml(a.motivo)}</span></td>
                    <td><button type="button" class="btn btn-delete btn-action" onclick="window.GE_SUP.eliminarRegistro('ausencias','${a.id}')"><i class="fas fa-trash"></i></button></td>
                </tr>`;
            }).join('')
            : '<tr><td colspan="6" class="text-center text-muted py-3">Sin ausencias registradas.</td></tr>';

        renderPaginacion('paginacion-ausencias', filtrados.length, pagination.ausencias, p => { pagination.ausencias = p; renderHistorialAusencias(); });
    }

    window.mostrarResumenAusencias = function () {
        const data = getFilteredData();
        const map = {};
        data.ausencias.forEach(a => {
            const dias = Math.max(1, diasEntre(a.fechaInicio, a.fechaFin || a.fechaInicio) + 1);
            map[a.nombre] = (map[a.nombre] || 0) + dias;
        });
        const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
        Swal.fire({
            title: 'Resumen de Ausencias por Colaborador',
            width: 640,
            html: sorted.length
                ? `<div style="max-height:55vh;overflow-y:auto;text-align:left;">${sorted.map(([nom, dias]) => `<div class="resumen-disciplina-item" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(nom)}')"><div class="resumen-disciplina-info"><h6>${escapeHtml(nom)}</h6></div><span class="badge bg-warning text-dark">${dias} día(s)</span></div>`).join('')}</div>`
                : '<p class="text-muted">Sin registros de ausencias.</p>',
            confirmButtonText: 'Cerrar'
        });
    };

    // ==================== 11 & 12. DISCIPLINA ====================
    function agregarFormularioDisciplina() {
        const cont = document.getElementById('contenedor-formularios-disciplina');
        const idx = cont.children.length + 1;
        const div = document.createElement('div');
        div.className = 'formulario-item disc-item';
        div.innerHTML = `
            ${idx > 1 ? '<button type="button" class="btn btn-danger btn-sm btn-quitar-item"><i class="fas fa-times"></i></button>' : ''}
            <h6 class="fw-bold text-primary mb-3"><i class="fas fa-gavel me-2"></i>Acción Disciplinaria #${idx}</h6>
            <div class="row g-3">
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Colaborador *</label>
                    <div class="autocomplete-container">
                        <input type="text" class="form-control disc-nombre" placeholder="Buscar colaborador..." autocomplete="off" required>
                        <div class="autocomplete-list"></div>
                    </div>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Fecha de Falta *</label>
                    <input type="date" class="form-control disc-fecha-falta" value="${getHoyStr()}" required>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Fecha de Llamado *</label>
                    <input type="date" class="form-control disc-fecha-llamado" value="${getHoyStr()}" required>
                </div>
                <div class="col-12">
                    <label class="form-label fw-semibold">Motivo / Descripción de la Falta *</label>
                    <textarea class="form-control disc-motivo" rows="2" placeholder="Describe la falta cometida..." required></textarea>
                </div>
            </div>
        `;
        cont.appendChild(div);
        bindAutocomplete(div.querySelector('.disc-nombre'), div.querySelector('.autocomplete-list'));
        const btnQ = div.querySelector('.btn-quitar-item');
        if (btnQ) btnQ.addEventListener('click', () => div.remove());
    }

    function initFormRegistrarDisciplina() {
        const cont = document.getElementById('contenedor-formularios-disciplina');
        if (cont.children.length === 0) agregarFormularioDisciplina();
    }

    async function guardarDisciplina(e) {
        e.preventDefault();
        const items = document.querySelectorAll('#contenedor-formularios-disciplina .disc-item');
        const nuevos = [];
        for (const item of items) {
            const nombre = item.querySelector('.disc-nombre').value.trim().toUpperCase();
            const fechaFalta = item.querySelector('.disc-fecha-falta').value;
            const fechaLlamado = item.querySelector('.disc-fecha-llamado').value;
            const motivo = item.querySelector('.disc-motivo').value.trim();
            if (!nombre || !fechaFalta || !fechaLlamado || !motivo) {
                Swal.fire('Campos incompletos', 'Completa todos los campos requeridos.', 'warning');
                return;
            }
            const emp = state.activos.find(a => String(a.nombre || '').toUpperCase() === nombre);
            nuevos.push({
                id: uid('disc'),
                nombre,
                fechaFalta,
                fechaLlamado,
                motivo,
                proyecto: emp ? emp.proyecto : perfil.proyecto,
                ubicacion: emp ? emp.ubicacion : perfil.ubicacion,
                subUbicacion: emp ? emp.subUbicacion : perfil.subUbicacion
            });
        }
        for (const d of nuevos) {
            await dbPut('disciplina', d);
            state.disciplina.push(d);
        }
        document.getElementById('contenedor-formularios-disciplina').innerHTML = '';
        agregarFormularioDisciplina();
        toast('success', `${nuevos.length} acción(es) disciplinaria(s) registrada(s).`);
    }

    function renderHistorialDisciplina() {
        const data = getFilteredData();
        const hoy = parseFechaLocal(getHoyStr());
        const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
        const countSince = dt => data.disciplina.filter(d => { const f = parseFechaLocal(d.fechaLlamado || d.fechaFalta); return f && f >= dt && f <= finMes; }).length;

        const cntMes = countSince(inicioMes);
        const pctMes = data.activos.length > 0 ? Math.min(100, (cntMes / data.activos.length) * 100) : 0;

        document.getElementById('disc-general').textContent = data.disciplina.length;
        document.getElementById('disc-mes').textContent = cntMes;
        document.getElementById('detalle-disc-mes').textContent = `${pctMes.toFixed(1)}% del personal`;
        document.getElementById('disc-3meses').textContent = countSince(new Date(hoy.getFullYear(), hoy.getMonth() - 2, 1));
        document.getElementById('disc-6meses').textContent = countSince(new Date(hoy.getFullYear(), hoy.getMonth() - 5, 1));
        document.getElementById('disc-12meses').textContent = countSince(new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1));

        populateYearMonthFilters('filtro-ano-disciplina', null);
        const ano = parseInt(document.getElementById('filtro-ano-disciplina').value, 10) || hoy.getFullYear();
        const porMes = new Array(12).fill(0);
        data.disciplina.forEach(d => {
            const f = parseFechaLocal(d.fechaLlamado || d.fechaFalta);
            if (f && f.getFullYear() === ano) porMes[f.getMonth()]++;
        });

        destroyChart('discAnual');
        charts.discAnual = new Chart(document.getElementById('graficoDisciplinaAnual'), {
            type: 'bar',
            data: { labels: MESES_CORTO, datasets: [{ label: `Llamados ${ano}`, data: porMes, backgroundColor: '#e74c3c', borderRadius: 6 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor() } } }, scales: { x: { ticks: { color: chartTextColor() } }, y: { beginAtZero: true, ticks: { color: chartTextColor(), precision: 0 } } } }
        });

        const fIni = parseFechaLocal(document.getElementById('disc-fecha-inicio').value);
        const fFin = parseFechaLocal(document.getElementById('disc-fecha-fin').value);
        const q = (document.getElementById('buscador-disciplina').value || '').trim().toLowerCase();
        const filtrados = data.disciplina.filter(d => {
            const f = parseFechaLocal(d.fechaLlamado || d.fechaFalta);
            if (fIni && (!f || f < fIni)) return false;
            if (fFin && (!f || f > fFin)) return false;
            if (q && !String(d.nombre || '').toLowerCase().includes(q) && !String(d.motivo || '').toLowerCase().includes(q)) return false;
            return true;
        }).sort((a, b) => (parseFechaLocal(b.fechaLlamado || b.fechaFalta)?.getTime() || 0) - (parseFechaLocal(a.fechaLlamado || a.fechaFalta)?.getTime() || 0));

        const totalPages = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
        if (pagination.disciplina > totalPages) pagination.disciplina = 1;
        const slice = filtrados.slice((pagination.disciplina - 1) * PAGE_SIZE, pagination.disciplina * PAGE_SIZE);

        const tbody = document.querySelector('#tabla-disciplina tbody');
        tbody.innerHTML = slice.length
            ? slice.map(d => `
                <tr>
                    <td class="fw-semibold" style="cursor:pointer;" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(d.nombre)}')">${escapeHtml(d.nombre)}</td>
                    <td>${formatDateDMY(d.fechaFalta)}</td>
                    <td>${formatDateDMY(d.fechaLlamado)}</td>
                    <td>${escapeHtml(d.motivo)}</td>
                    <td><button type="button" class="btn btn-delete btn-action" onclick="window.GE_SUP.eliminarRegistro('disciplina','${d.id}')"><i class="fas fa-trash"></i></button></td>
                </tr>`).join('')
            : '<tr><td colspan="5" class="text-center text-muted py-3">Sin acciones disciplinarias registradas.</td></tr>';

        renderPaginacion('paginacion-disciplina', filtrados.length, pagination.disciplina, p => { pagination.disciplina = p; renderHistorialDisciplina(); });
    }

    window.mostrarResumenDisciplina = function () {
        const data = getFilteredData();
        const map = {};
        data.disciplina.forEach(d => { map[d.nombre] = (map[d.nombre] || 0) + 1; });
        const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
        Swal.fire({
            title: 'Resumen Disciplinario por Colaborador',
            width: 640,
            html: sorted.length
                ? `<div style="max-height:55vh;overflow-y:auto;text-align:left;">${sorted.map(([nom, cnt]) => `<div class="resumen-disciplina-item" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(nom)}')"><div class="resumen-disciplina-info"><h6>${escapeHtml(nom)}</h6></div><span class="badge bg-danger">${cnt} llamado(s)</span></div>`).join('')}</div>`
                : '<p class="text-muted">Sin registros disciplinarios.</p>',
            confirmButtonText: 'Cerrar'
        });
    };

    // ==================== 13 & 14. EVALUACIONES (22 CRITERIOS) ====================
    let evalScores = {};

    function initFormRegistrarEvaluacion() {
        const fechaEl = document.getElementById('eval-fecha');
        if (!fechaEl.value) fechaEl.value = getHoyStr();
        const cont = document.getElementById('contenedor-criterios-evaluacion');
        if (cont.children.length > 0) return;

        let idxGlobal = 0;
        let html = '';
        CRITERIOS_EVALUACION.forEach(g => {
            html += `<div class="eval-section-title">${escapeHtml(g.grupo)}</div><div class="border rounded mb-3">`;
            g.items.forEach(criterio => {
                const key = `c_${idxGlobal++}`;
                evalScores[key] = 5;
                html += `
                    <div class="eval-criterio-row">
                        <div class="eval-criterio-label">${idxGlobal}. ${escapeHtml(criterio)}</div>
                        <div class="eval-score-group" data-key="${key}">
                            ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="eval-score-pill ${n === 5 ? 'selected' : ''}" data-val="${n}">${n}</button>`).join('')}
                        </div>
                    </div>
                `;
            });
            html += '</div>';
        });
        cont.innerHTML = html;

        cont.querySelectorAll('.eval-score-group').forEach(grp => {
            const key = grp.dataset.key;
            grp.querySelectorAll('.eval-score-pill').forEach(btn => {
                btn.addEventListener('click', () => {
                    grp.querySelectorAll('.eval-score-pill').forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    evalScores[key] = parseInt(btn.dataset.val, 10);
                    actualizarPreviewNotaEval();
                });
            });
        });

        bindAutocomplete(document.getElementById('eval-colaborador'), document.getElementById('eval-colaborador-list'));
        actualizarPreviewNotaEval();
    }

    function actualizarPreviewNotaEval() {
        const vals = Object.values(evalScores);
        const totalMax = vals.length * 5;
        const suma = vals.reduce((a, b) => a + b, 0);
        const nota = totalMax > 0 ? Math.round((suma / totalMax) * 100) : 0;
        document.getElementById('eval-nota-preview').textContent = nota;
        return nota;
    }

    async function guardarEvaluacion(e) {
        e.preventDefault();
        const nombre = document.getElementById('eval-colaborador').value.trim().toUpperCase();
        const fecha = document.getElementById('eval-fecha').value;
        if (!nombre || !fecha) {
            Swal.fire('Campos requeridos', 'Selecciona un colaborador y una fecha.', 'warning');
            return;
        }
        const nota = actualizarPreviewNotaEval();
        const emp = state.activos.find(a => String(a.nombre || '').toUpperCase() === nombre);
        const rec = {
            id: uid('eval'),
            nombre,
            fecha,
            nota,
            criterios: { ...evalScores },
            comentarios: document.getElementById('eval-comentarios').value.trim(),
            mejora: document.getElementById('eval-mejora').value.trim(),
            proyecto: emp ? emp.proyecto : perfil.proyecto,
            ubicacion: emp ? emp.ubicacion : perfil.ubicacion,
            subUbicacion: emp ? emp.subUbicacion : perfil.subUbicacion
        };
        await dbPut('evaluaciones', rec);
        state.evaluaciones.push(rec);

        document.getElementById('eval-colaborador').value = '';
        document.getElementById('eval-comentarios').value = '';
        document.getElementById('eval-mejora').value = '';
        toast('success', `Evaluación guardada (Nota: ${nota}/100).`);
    }

    function nivelDesempeno(nota) {
        const n = Number(nota || 0);
        if (n >= 90) return { label: 'Excelente', cls: 'bg-success' };
        if (n >= 80) return { label: 'Bueno', cls: 'bg-primary' };
        if (n >= 70) return { label: 'Regular', cls: 'bg-warning text-dark' };
        return { label: 'Bajo Rendimiento', cls: 'bg-danger' };
    }

    function renderHistorialEvaluaciones() {
        const data = getFilteredData();
        const hoy = parseFechaLocal(getHoyStr());
        const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);

        const statsRange = (ini, fin) => {
            const list = data.evaluaciones.filter(ev => {
                const d = parseFechaLocal(ev.fecha);
                if (!d) return false;
                if (ini && d < ini) return false;
                if (fin && d > fin) return false;
                return true;
            });
            const prom = list.length ? list.reduce((s, e) => s + Number(e.nota || 0), 0) / list.length : 0;
            return { prom, cnt: list.length };
        };

        const sGen = statsRange(null, null);
        const sMes = statsRange(inicioMes, finMes);
        const s3 = statsRange(new Date(hoy.getFullYear(), hoy.getMonth() - 2, 1), finMes);
        const s6 = statsRange(new Date(hoy.getFullYear(), hoy.getMonth() - 5, 1), finMes);
        const s12 = statsRange(new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1), finMes);

        document.getElementById('eval-prom-general').textContent = sGen.prom.toFixed(1);
        document.getElementById('eval-det-general').textContent = `${sGen.cnt} evaluaciones`;
        document.getElementById('eval-prom-mes').textContent = sMes.prom.toFixed(1);
        document.getElementById('eval-det-mes').textContent = `${sMes.cnt} evaluaciones`;
        document.getElementById('eval-prom-3m').textContent = s3.prom.toFixed(1);
        document.getElementById('eval-det-3m').textContent = `${s3.cnt} evaluaciones`;
        document.getElementById('eval-prom-6m').textContent = s6.prom.toFixed(1);
        document.getElementById('eval-det-6m').textContent = `${s6.cnt} evaluaciones`;
        document.getElementById('eval-prom-12m').textContent = s12.prom.toFixed(1);
        document.getElementById('eval-det-12m').textContent = `${s12.cnt} evaluaciones`;

        populateYearMonthFilters('filtro-ano-evaluaciones', null);
        const ano = parseInt(document.getElementById('filtro-ano-evaluaciones').value, 10) || hoy.getFullYear();
        const sumMes = new Array(12).fill(0);
        const cntMes = new Array(12).fill(0);
        data.evaluaciones.forEach(ev => {
            const d = parseFechaLocal(ev.fecha);
            if (d && d.getFullYear() === ano) { sumMes[d.getMonth()] += Number(ev.nota || 0); cntMes[d.getMonth()]++; }
        });
        const promMesArr = sumMes.map((s, i) => cntMes[i] ? Number((s / cntMes[i]).toFixed(1)) : 0);

        destroyChart('evalAnual');
        charts.evalAnual = new Chart(document.getElementById('graficoEvaluacionesAnual'), {
            type: 'line',
            data: { labels: MESES_CORTO, datasets: [{ label: `Nota Promedio ${ano}`, data: promMesArr, borderColor: '#2ecc71', backgroundColor: 'rgba(46,204,113,0.16)', fill: true, tension: 0.3 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor() } } }, scales: { x: { ticks: { color: chartTextColor() } }, y: { min: 0, max: 100, ticks: { color: chartTextColor() } } } }
        });

        const dist = list => {
            const m = {};
            list.forEach(ev => { const lv = nivelDesempeno(ev.nota).label; m[lv] = (m[lv] || 0) + 1; });
            return m;
        };
        renderPieChart('evalDistMes', 'graficoEvalDistMes', dist(data.evaluaciones.filter(ev => { const d = parseFechaLocal(ev.fecha); return d && d >= inicioMes && d <= finMes; })));
        renderPieChart('evalDistHist', 'graficoEvalDistHist', dist(data.evaluaciones));

        // Alerta bajo rendimiento (<70)
        const bajos = data.evaluaciones.filter(ev => Number(ev.nota || 0) < 70);
        const cardBajos = document.getElementById('card-alerta-bajo-rendimiento');
        if (bajos.length > 0) {
            cardBajos.style.display = '';
            document.getElementById('lista-bajo-rendimiento').innerHTML = bajos.slice(0, 10).map(ev => `
                <div class="resumen-disciplina-item" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(ev.nombre)}')">
                    <div class="resumen-disciplina-info">
                        <h6>${escapeHtml(ev.nombre)}</h6>
                        <small class="text-muted">${formatDateDMY(ev.fecha)} · ${escapeHtml(ev.comentarios || 'Sin comentarios')}</small>
                    </div>
                    <span class="badge bg-danger">${Number(ev.nota).toFixed(1)} / 100</span>
                </div>
            `).join('');
        } else {
            cardBajos.style.display = 'none';
        }

        const fIni = parseFechaLocal(document.getElementById('eval-fecha-inicio').value);
        const fFin = parseFechaLocal(document.getElementById('eval-fecha-fin').value);
        const q = (document.getElementById('buscador-evaluaciones').value || '').trim().toLowerCase();
        const filtrados = data.evaluaciones.filter(ev => {
            const d = parseFechaLocal(ev.fecha);
            if (fIni && (!d || d < fIni)) return false;
            if (fFin && (!d || d > fFin)) return false;
            if (q && !String(ev.nombre || '').toLowerCase().includes(q) && !String(ev.comentarios || '').toLowerCase().includes(q)) return false;
            return true;
        }).sort((a, b) => (parseFechaLocal(b.fecha)?.getTime() || 0) - (parseFechaLocal(a.fecha)?.getTime() || 0));

        const totalPages = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
        if (pagination.evaluaciones > totalPages) pagination.evaluaciones = 1;
        const slice = filtrados.slice((pagination.evaluaciones - 1) * PAGE_SIZE, pagination.evaluaciones * PAGE_SIZE);

        const tbody = document.querySelector('#tabla-evaluaciones tbody');
        tbody.innerHTML = slice.length
            ? slice.map(ev => {
                const nv = nivelDesempeno(ev.nota);
                return `<tr>
                    <td>${formatDateDMY(ev.fecha)}</td>
                    <td class="fw-semibold" style="cursor:pointer;" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(ev.nombre)}')">${escapeHtml(ev.nombre)}</td>
                    <td><strong>${Number(ev.nota).toFixed(1)}</strong></td>
                    <td><span class="badge ${nv.cls}">${nv.label}</span></td>
                    <td>
                        <button type="button" class="btn btn-info btn-action text-white" onclick="window.GE_SUP.verEvaluacion('${ev.id}')"><i class="fas fa-eye"></i></button>
                        <button type="button" class="btn btn-delete btn-action" onclick="window.GE_SUP.eliminarRegistro('evaluaciones','${ev.id}')"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>`;
            }).join('')
            : '<tr><td colspan="5" class="text-center text-muted py-3">Sin evaluaciones registradas.</td></tr>';

        renderPaginacion('paginacion-evaluaciones', filtrados.length, pagination.evaluaciones, p => { pagination.evaluaciones = p; renderHistorialEvaluaciones(); });
    }

    function verEvaluacion(id) {
        const ev = state.evaluaciones.find(e => e.id === id);
        if (!ev) return;
        const nv = nivelDesempeno(ev.nota);
        Swal.fire({
            title: `Evaluación — ${escapeHtml(ev.nombre)}`,
            width: 640,
            html: `
                <div class="text-start">
                    <div class="evaluacion-detalle-item">
                        <p class="mb-1"><strong>Fecha:</strong> ${formatDateDMY(ev.fecha)}</p>
                        <p class="mb-1"><strong>Nota Final:</strong> <span class="badge ${nv.cls}">${Number(ev.nota).toFixed(1)} / 100 (${nv.label})</span></p>
                        <p class="mb-1"><strong>Comentarios:</strong> ${escapeHtml(ev.comentarios || 'Sin comentarios')}</p>
                        <p class="mb-0"><strong>Plan de Mejora:</strong> ${escapeHtml(ev.mejora || 'Sin recomendaciones')}</p>
                    </div>
                </div>
            `,
            confirmButtonText: 'Cerrar'
        });
    }

    window.mostrarResumenEvaluaciones = function () {
        const data = getFilteredData();
        const map = {};
        data.evaluaciones.forEach(ev => {
            if (!map[ev.nombre]) map[ev.nombre] = { sum: 0, cnt: 0 };
            map[ev.nombre].sum += Number(ev.nota || 0);
            map[ev.nombre].cnt++;
        });
        const sorted = Object.entries(map).map(([nom, o]) => [nom, o.sum / o.cnt, o.cnt]).sort((a, b) => b[1] - a[1]);
        Swal.fire({
            title: 'Resumen de Evaluaciones por Colaborador',
            width: 640,
            html: sorted.length
                ? `<div style="max-height:55vh;overflow-y:auto;text-align:left;">${sorted.map(([nom, avg, cnt]) => `<div class="resumen-disciplina-item" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(nom)}')"><div class="resumen-disciplina-info"><h6>${escapeHtml(nom)}</h6><small class="text-muted">${cnt} evaluación(es)</small></div><span class="badge ${nivelDesempeno(avg).cls}">${avg.toFixed(1)}</span></div>`).join('')}</div>`
                : '<p class="text-muted">Sin evaluaciones registradas.</p>',
            confirmButtonText: 'Cerrar'
        });
    };

    // ==================== 15 & 16. INCIDENTES & BODY MAP ====================
    function agregarFormularioIncidente() {
        const cont = document.getElementById('contenedor-formularios-incidentes');
        const idx = cont.children.length + 1;
        const div = document.createElement('div');
        div.className = 'formulario-item inc-item';
        div.innerHTML = `
            ${idx > 1 ? '<button type="button" class="btn btn-danger btn-sm btn-quitar-item"><i class="fas fa-times"></i></button>' : ''}
            <h6 class="fw-bold text-primary mb-3"><i class="fas fa-exclamation-triangle me-2"></i>Incidente #${idx}</h6>
            <div class="row g-3">
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Colaborador *</label>
                    <div class="autocomplete-container">
                        <input type="text" class="form-control inc-nombre" placeholder="Buscar colaborador..." autocomplete="off" required>
                        <div class="autocomplete-list"></div>
                    </div>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Fecha del Incidente *</label>
                    <input type="date" class="form-control inc-fecha" value="${getHoyStr()}" required>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Categoría SISO *</label>
                    <select class="form-select inc-categoria" required>
                        ${CATEGORIAS_SISO.map(c => `<option value="${c.code}">${escapeHtml(c.label)}</option>`).join('')}
                    </select>
                </div>
                <div class="col-12">
                    <label class="form-label fw-semibold">Partes del Cuerpo Afectadas</label>
                    <div class="d-flex flex-wrap gap-3">
                        ${PARTES_CUERPO.map(p => `
                            <div class="form-check">
                                <input class="form-check-input inc-parte" type="checkbox" value="${p.id}" id="parte_${idx}_${p.id}">
                                <label class="form-check-label small" for="parte_${idx}_${p.id}">${escapeHtml(p.label)}</label>
                            </div>
                        `).join('')}
                    </div>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Causa Principal *</label>
                    <input type="text" class="form-control inc-causa" placeholder="Caída, corte, golpe, etc." required>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Descripción</label>
                    <textarea class="form-control inc-descripcion" rows="2"></textarea>
                </div>
                <div class="col-md-4">
                    <label class="form-label fw-semibold">Medidas Correctivas</label>
                    <textarea class="form-control inc-medidas" rows="2"></textarea>
                </div>
            </div>
        `;
        cont.appendChild(div);
        bindAutocomplete(div.querySelector('.inc-nombre'), div.querySelector('.autocomplete-list'));
        const btnQ = div.querySelector('.btn-quitar-item');
        if (btnQ) btnQ.addEventListener('click', () => div.remove());
    }

    function initFormRegistrarIncidente() {
        const cont = document.getElementById('contenedor-formularios-incidentes');
        if (cont.children.length === 0) agregarFormularioIncidente();
    }

    async function guardarIncidentes(e) {
        e.preventDefault();
        const items = document.querySelectorAll('#contenedor-formularios-incidentes .inc-item');
        const nuevos = [];
        for (const item of items) {
            const nombre = item.querySelector('.inc-nombre').value.trim().toUpperCase();
            const fecha = item.querySelector('.inc-fecha').value;
            const categoria = item.querySelector('.inc-categoria').value;
            const causa = item.querySelector('.inc-causa').value.trim();
            const descripcion = item.querySelector('.inc-descripcion').value.trim();
            const medidas = item.querySelector('.inc-medidas').value.trim();
            const partes = Array.from(item.querySelectorAll('.inc-parte:checked')).map(cb => cb.value);

            if (!nombre || !fecha || !categoria || !causa) {
                Swal.fire('Campos incompletos', 'Completa Colaborador, Fecha, Categoría y Causa.', 'warning');
                return;
            }
            const emp = state.activos.find(a => String(a.nombre || '').toUpperCase() === nombre);
            nuevos.push({
                id: uid('inc'),
                nombre,
                fecha,
                categoria,
                partes: partes.length ? partes : ['otro'],
                causa,
                descripcion,
                medidas,
                proyecto: emp ? emp.proyecto : perfil.proyecto,
                ubicacion: emp ? emp.ubicacion : perfil.ubicacion,
                subUbicacion: emp ? emp.subUbicacion : perfil.subUbicacion
            });
        }
        for (const inc of nuevos) {
            await dbPut('incidentes', inc);
            state.incidentes.push(inc);
        }
        document.getElementById('contenedor-formularios-incidentes').innerHTML = '';
        agregarFormularioIncidente();
        toast('success', `${nuevos.length} incidente(s) registrado(s).`);
    }

    function renderHistorialIncidentes() {
        const data = getFilteredData();
        const hoy = parseFechaLocal(getHoyStr());
        const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
        const countSince = dt => data.incidentes.filter(i => { const f = parseFechaLocal(i.fecha); return f && f >= dt && f <= finMes; }).length;

        document.getElementById('dias-sin-incidentes').textContent = getDiasSinIncidentes(data.incidentes);
        document.getElementById('incidentes-historico').textContent = data.incidentes.length;
        document.getElementById('incidentes-mes').textContent = countSince(inicioMes);
        document.getElementById('incidentes-3meses').textContent = countSince(new Date(hoy.getFullYear(), hoy.getMonth() - 2, 1));
        document.getElementById('incidentes-6meses').textContent = countSince(new Date(hoy.getFullYear(), hoy.getMonth() - 5, 1));
        document.getElementById('incidentes-12meses').textContent = countSince(new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1));

        populateYearMonthFilters('filtro-ano-incidentes', null);
        const ano = parseInt(document.getElementById('filtro-ano-incidentes').value, 10) || hoy.getFullYear();
        const porMes = new Array(12).fill(0);
        data.incidentes.forEach(i => {
            const d = parseFechaLocal(i.fecha);
            if (d && d.getFullYear() === ano) porMes[d.getMonth()]++;
        });

        destroyChart('incAnual');
        charts.incAnual = new Chart(document.getElementById('graficoIncidentesAnual'), {
            type: 'bar',
            data: { labels: MESES_CORTO, datasets: [{ label: `Incidentes ${ano}`, data: porMes, backgroundColor: '#e67e22', borderRadius: 6 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor() } } }, scales: { x: { ticks: { color: chartTextColor() } }, y: { beginAtZero: true, ticks: { color: chartTextColor(), precision: 0 } } } }
        });

        // Body Map Hotspots
        const partesCounts = {};
        PARTES_CUERPO.forEach(p => { partesCounts[p.id] = 0; });
        data.incidentes.forEach(i => {
            (Array.isArray(i.partes) ? i.partes : []).forEach(pid => {
                if (partesCounts[pid] !== undefined) partesCounts[pid]++;
                else partesCounts.otro++;
            });
        });

        PARTES_CUERPO.forEach(p => {
            const el = document.getElementById(`hotspot-${p.id}`);
            if (!el) return;
            const c = partesCounts[p.id] || 0;
            el.textContent = c;
            el.classList.toggle('active', c > 0);
        });

        destroyChart('partesCuerpo');
        charts.partesCuerpo = new Chart(document.getElementById('graficoPartesCuerpo'), {
            type: 'bar',
            data: {
                labels: PARTES_CUERPO.map(p => p.label),
                datasets: [{ label: 'Incidentes', data: PARTES_CUERPO.map(p => partesCounts[p.id] || 0), backgroundColor: '#e74c3c', borderRadius: 4 }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { x: { beginAtZero: true, ticks: { color: chartTextColor(), precision: 0 } }, y: { ticks: { color: chartTextColor() } } }
            }
        });

        // Categorías SISO
        const sisoCounts = CATEGORIAS_SISO.map(c => data.incidentes.filter(i => i.categoria === c.code).length);
        destroyChart('siso');
        charts.siso = new Chart(document.getElementById('graficoCategoriasSISO'), {
            type: 'bar',
            data: {
                labels: CATEGORIAS_SISO.map(c => c.code),
                datasets: [{ label: 'Incidentes', data: sisoCounts, backgroundColor: CATEGORIAS_SISO.map(c => c.color), borderRadius: 6 }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: chartTextColor() } }, y: { beginAtZero: true, ticks: { color: chartTextColor(), precision: 0 } } } }
        });

        // Tabla historial
        const fIni = parseFechaLocal(document.getElementById('inc-fecha-inicio').value);
        const fFin = parseFechaLocal(document.getElementById('inc-fecha-fin').value);
        const q = (document.getElementById('buscador-incidentes').value || '').trim().toLowerCase();
        const filtrados = data.incidentes.filter(i => {
            const d = parseFechaLocal(i.fecha);
            if (fIni && (!d || d < fIni)) return false;
            if (fFin && (!d || d > fFin)) return false;
            if (q && !String(i.nombre || '').toLowerCase().includes(q) && !String(i.causa || '').toLowerCase().includes(q) && !String(i.categoria || '').toLowerCase().includes(q)) return false;
            return true;
        }).sort((a, b) => (parseFechaLocal(b.fecha)?.getTime() || 0) - (parseFechaLocal(a.fecha)?.getTime() || 0));

        const totalPages = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
        if (pagination.incidentes > totalPages) pagination.incidentes = 1;
        const slice = filtrados.slice((pagination.incidentes - 1) * PAGE_SIZE, pagination.incidentes * PAGE_SIZE);

        const tbody = document.querySelector('#tabla-incidentes tbody');
        tbody.innerHTML = slice.length
            ? slice.map(i => {
                const partesTxt = (Array.isArray(i.partes) ? i.partes : []).map(pid => (PARTES_CUERPO.find(p => p.id === pid)?.label || pid)).join(', ');
                return `<tr>
                    <td>${formatDateDMY(i.fecha)}</td>
                    <td class="fw-semibold" style="cursor:pointer;" onclick="window.GE_SUP.verDetallePorNombre('${escapeHtml(i.nombre)}')">${escapeHtml(i.nombre)}</td>
                    <td><span class="badge bg-danger">${escapeHtml(i.categoria)}</span></td>
                    <td><small>${escapeHtml(partesTxt || '-')}</small></td>
                    <td><strong>${escapeHtml(i.causa)}</strong>${i.descripcion ? `<div class="small text-muted">${escapeHtml(i.descripcion)}</div>` : ''}</td>
                    <td><button type="button" class="btn btn-delete btn-action" onclick="window.GE_SUP.eliminarRegistro('incidentes','${i.id}')"><i class="fas fa-trash"></i></button></td>
                </tr>`;
            }).join('')
            : '<tr><td colspan="6" class="text-center text-muted py-3">Sin incidentes registrados.</td></tr>';

        renderPaginacion('paginacion-incidentes', filtrados.length, pagination.incidentes, p => { pagination.incidentes = p; renderHistorialIncidentes(); });
    }

    // ==================== 17. CUMPLEAÑEROS DEL MES ====================
    function renderCumpleaneros() {
        const data = getFilteredData();
        const hoy = new Date();
        const mesActual = hoy.getMonth();
        const diaHoy = hoy.getDate();

        const cumpleaneros = data.activos
            .map(e => ({ emp: e, nac: parseFechaLocal(e.fechaNacimiento) }))
            .filter(x => x.nac && x.nac.getMonth() === mesActual)
            .sort((a, b) => a.nac.getDate() - b.nac.getDate());

        const grid = document.getElementById('grid-cumpleaneros');
        if (cumpleaneros.length === 0) {
            grid.innerHTML = `<div class="col-12 text-center py-5 text-muted"><i class="fas fa-birthday-cake fa-3x mb-3 opacity-50"></i><p>No hay cumpleañeros en ${MESES_LARGO[mesActual]} para este perfil.</p></div>`;
            return;
        }

        grid.innerHTML = cumpleaneros.map(({ emp, nac }) => {
            const esHoy = nac.getDate() === diaHoy;
            const fechaLabel = `${nac.getDate()} de ${MESES_LARGO[mesActual]}`;
            return `
                <div class="col-lg-3 col-md-4 col-sm-6">
                    <div class="cumpleanero-card ${esHoy ? 'cumpleanero-hoy' : ''}" ${esHoy ? 'onclick="window.GE_SUP.lanzarConfetti(this)"' : ''}>
                        ${esHoy ? '<div class="cumple-confetti-layer"><span class="c-dot d1"></span><span class="c-dot d2"></span><span class="c-dot d3"></span><span class="c-dot d4"></span><span class="c-dot d5"></span><span class="c-dot d6"></span><span class="c-dot d7"></span><span class="c-dot d8"></span></div>' : ''}
                        ${esHoy ? '<div class="cumple-hoy-badge"><span class="cumple-hoy-gift">🎁</span> ¡Feliz Cumpleaños Hoy!</div>' : ''}
                        <div class="${esHoy ? 'cumple-avatar-wrap' : ''}">
                            <div class="cumpleanero-img-container">
                                ${emp.foto ? `<img src="${emp.foto}" class="cumpleanero-img" alt="${escapeHtml(emp.nombre)}">` : '<i class="fas fa-user cumpleanero-img-icon"></i>'}
                            </div>
                            ${esHoy ? '<span class="cumple-avatar-cake">🎂</span>' : ''}
                        </div>
                        <div class="cumpleanero-info">
                            <h5>${escapeHtml(emp.nombre)}</h5>
                            <p class="${esHoy ? 'cumple-hoy-fecha' : ''}"><i class="fas fa-birthday-cake"></i>${fechaLabel}</p>
                            <small class="text-muted d-block mt-1">${escapeHtml(formatPerfilCorto(emp))}</small>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function lanzarConfetti(cardEl) {
        const burst = document.createElement('div');
        burst.className = 'cumple-burst-layer';
        const colors = ['#f59e0b', '#ec4899', '#3b82f6', '#10b981', '#a855f7', '#f43f5e'];
        for (let i = 0; i < 18; i++) {
            const p = document.createElement('span');
            p.className = 'cumple-burst-piece';
            const angle = (Math.PI * 2 * i) / 18;
            const dist = 60 + Math.random() * 55;
            p.style.background = colors[i % colors.length];
            p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
            p.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
            p.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
            burst.appendChild(p);
        }
        cardEl.appendChild(burst);
        setTimeout(() => burst.remove(), 950);
    }

    // ==================== ELIMINACIÓN GENÉRICA ====================
    async function eliminarRegistro(store, id) {
        const ok = await Swal.fire({
            title: '¿Eliminar registro?',
            text: 'Esta acción eliminará el registro local seleccionado.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            confirmButtonColor: '#e74c3c',
            cancelButtonText: 'Cancelar'
        });
        if (!ok.isConfirmed) return;
        await dbDelete(store, id);
        state[store] = state[store].filter(x => x.id !== id);
        renderActivePane();
        toast('success', 'Registro eliminado.');
    }

    // ==================== CONFIGURACIÓN & RESPALDO LOCAL JSON ====================
    window.abrirConfig = function () {
        const key = getPerfilKey();
        const found = state.metas.find(m => m.id === key);
        document.getElementById('cfg-perfil-label').textContent = getPerfilLabel();
        document.getElementById('cfg-meta-input').value = (found && Number(found.meta) > 0) ? found.meta : '';
        document.getElementById('cfgModalBackdrop').classList.add('show');
        document.getElementById('cfgModalWrapper').classList.add('show');
    };

    window.cerrarConfig = function () {
        document.getElementById('cfgModalBackdrop').classList.remove('show');
        document.getElementById('cfgModalWrapper').classList.remove('show');
    };

    window.guardarMetaPerfilConfig = async function () {
        const raw = document.getElementById('cfg-meta-input').value;
        const val = parseInt(raw, 10);
        const key = getPerfilKey();
        const item = { id: key, meta: (!isNaN(val) && val > 0) ? val : 0, label: getPerfilLabel() };
        await dbPut('metas', item);
        const idx = state.metas.findIndex(m => m.id === key);
        if (idx >= 0) state.metas[idx] = item;
        else state.metas.push(item);
        actualizarBadgesPerfil();
        renderActivePane();
        window.cerrarConfig();
        toast('success', item.meta > 0 ? `Meta guardada: ${item.meta}` : 'Meta establecida en modo Automático.');
    };

    window.exportarRespaldoLocal = function () {
        const payload = {
            version: 2,
            exportedAt: new Date().toISOString(),
            source: 'PisosBrillantes_GestionEmpleadosGlobal_Local',
            data: state
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Respaldo_Gestion_Empleados_${getHoyStr()}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast('success', 'Respaldo JSON descargado.');
    };

    async function importarRespaldoLocal(file) {
        if (!file) return;
        try {
            const txt = await file.text();
            const parsed = JSON.parse(txt);
            const incoming = parsed && parsed.data ? parsed.data : parsed;
            if (!incoming || typeof incoming !== 'object') throw new Error('Formato JSON inválido.');

            for (const s of STORES) {
                if (Array.isArray(incoming[s])) {
                    await dbClearStore(s);
                    for (const row of incoming[s]) {
                        if (!row.id) row.id = uid(s.slice(0, 3));
                        await dbPut(s, row);
                    }
                }
            }
            await cargarTodoLocal();
            poblarSelectoresPerfil();
            renderActivePane();
            window.cerrarConfig();
            toast('success', 'Respaldo JSON importado correctamente.');
        } catch (err) {
            Swal.fire('Error al importar', err.message || 'El archivo JSON no es válido.', 'error');
        }
    }

    window.limpiarDatosLocales = async function () {
        const ok = await Swal.fire({
            title: '¿Borrar todos los datos locales?',
            text: 'Se limpiará toda la base de datos local de pruebas en este navegador.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, limpiar todo',
            confirmButtonColor: '#e74c3c',
            cancelButtonText: 'Cancelar'
        });
        if (!ok.isConfirmed) return;
        for (const s of STORES) await dbClearStore(s);
        await cargarTodoLocal();
        poblarSelectoresPerfil();
        renderActivePane();
        window.cerrarConfig();
        toast('success', 'Datos locales eliminados.');
    };

    // ==================== TEMA & CONEXIÓN ====================
    function syncThemeIcon() {
        const icon = document.getElementById('iconTema');
        if (!icon) return;
        icon.className = isDarkMode() ? 'fas fa-sun' : 'fas fa-moon';
    }

    window.toggleTemaSupEmp = function () {
        const nextDark = !isDarkMode();
        document.documentElement.classList.toggle('modo-oscuro', nextDark);
        document.documentElement.style.backgroundColor = nextDark ? '#0f172a' : '';
        document.documentElement.style.colorScheme = nextDark ? 'dark' : 'light';
        try { localStorage.setItem('pibrisa_theme', nextDark ? 'oscuro' : 'claro'); } catch (e) {}
        syncThemeIcon();
        renderActivePane();
    };

    function syncConexionUI() {
        const online = navigator.onLine;
        const ind = document.getElementById('conexion-indicator');
        const tip = document.getElementById('conexion-tooltip');
        const ban = document.getElementById('offline-banner');
        if (ind) {
            ind.classList.toggle('online', online);
            ind.classList.toggle('offline', !online);
        }
        if (tip) tip.textContent = online ? 'Conectado a internet' : 'Sin conexión (modo local activo)';
        if (ban) ban.classList.toggle('active', !online);
    }

    function syncStickyMetrics() {
        const hdr = document.getElementById('pb-sticky-header');
        const tabs = document.getElementById('pb-tabs-card');
        if (hdr) {
            document.documentElement.style.setProperty('--pb-header-height', `${hdr.offsetHeight}px`);
        }
        if (tabs) {
            const rect = tabs.getBoundingClientRect();
            const hdrH = hdr ? hdr.offsetHeight : 70;
            tabs.classList.toggle('is-stuck', rect.top <= hdrH + 2);
        }
    }

    // ==================== API PÚBLICA PARA HANDLERS INLINE ====================
    window.GE_SUP = {
        irA: cambiarPane,
        verFoto: verFotoGrande,
        verDetalle: id => {
            const emp = state.activos.find(e => e.id === id) || state.egresos.find(e => e.id === id);
            if (emp) mostrarDetalleColaboradorCompleto(emp);
        },
        verDetallePorNombre: nom => mostrarDetalleColaboradorCompleto(nom),
        verContactos,
        editarColaborador,
        egresarColaborador,
        eliminarColaborador,
        reingresarColaborador,
        verEvaluacion,
        eliminarRegistro,
        lanzarConfetti
    };

    // ==================== INICIALIZACIÓN ====================
    async function init() {
        syncThemeIcon();
        syncConexionUI();
        window.addEventListener('online', syncConexionUI);
        window.addEventListener('offline', syncConexionUI);
        window.addEventListener('scroll', syncStickyMetrics, { passive: true });
        window.addEventListener('resize', syncStickyMetrics);

        // Validar acceso exclusivo de Administradores (lectura local, 0 Firebase)
        currentSession = (window.SUPERVISION_AUTH && typeof window.SUPERVISION_AUTH.getSession === 'function')
            ? window.SUPERVISION_AUTH.getSession()
            : null;

        if (!currentSession || currentSession.role !== 'admin') {
            document.getElementById('geGateRestringido').style.display = 'block';
            document.getElementById('main-workspace').style.display = 'none';
            return;
        }

        document.getElementById('geGateRestringido').style.display = 'none';
        document.getElementById('main-workspace').style.display = 'block';
        document.getElementById('adminNombreTexto').textContent = `Administrador: ${currentSession.nombre || currentSession.email || 'Admin'}`;

        cargarPerfilGuardado();
        await cargarTodoLocal();
        poblarSelectoresPerfil();

        // Eventos del Selector de Perfil
        document.getElementById('filtro-proyecto').addEventListener('change', e => {
            perfil.proyecto = e.target.value;
            perfil.ubicacion = '';
            perfil.subUbicacion = '';
            guardarPerfilLocal();
            poblarSelectoresPerfil();
            renderActivePane();
        });
        document.getElementById('filtro-ubicacion').addEventListener('change', e => {
            perfil.ubicacion = e.target.value;
            perfil.subUbicacion = '';
            guardarPerfilLocal();
            poblarSelectoresPerfil();
            renderActivePane();
        });
        document.getElementById('filtro-sububicacion').addEventListener('change', e => {
            perfil.subUbicacion = e.target.value;
            guardarPerfilLocal();
            actualizarBadgesPerfil();
            renderActivePane();
        });

        // Navegación pestañas
        document.querySelectorAll('.nav-pane-trigger').forEach(el => {
            el.addEventListener('click', ev => {
                ev.preventDefault();
                cambiarPane(el.dataset.pane, el.dataset.title);
            });
        });

        // Botón header asistencia pendiente
        document.getElementById('btn-asistencia-header').addEventListener('click', () => {
            cambiarPane('control-asistencia', 'Control de Asistencia');
        });

        // Formularios y acciones
        document.getElementById('btn-agregar-registro').addEventListener('click', agregarFormularioColaborador);
        document.getElementById('form-registrar-empleado').addEventListener('submit', guardarColaboradores);

        document.getElementById('buscador-activos').addEventListener('input', renderPersonalActivo);
        document.getElementById('buscador-egresados').addEventListener('input', renderEgresados);
        document.getElementById('buscador-contratos').addEventListener('input', renderVencimientoContratos);

        document.getElementById('planilla-date-picker').addEventListener('change', renderPlanillaQuincenal);
        document.getElementById('buscador-planilla').addEventListener('input', renderPlanillaQuincenal);
        document.getElementById('btn-agregar-hora-extra').addEventListener('click', agregarFormularioHoraExtra);
        document.getElementById('btn-registrar-horas-extras').addEventListener('click', guardarHorasExtras);

        document.getElementById('btn-registrar-asistencia').addEventListener('click', registrarAsistenciaDelMes);
        document.getElementById('btn-rectificar-mes-asistencia').addEventListener('click', rectificarMesAsistencia);
        document.getElementById('btn-descargar-asistencia-pdf').addEventListener('click', descargarAsistenciaPDF);
        document.getElementById('btn-filtrar-asistencia-grafico').addEventListener('click', renderControlAsistencia);

        document.getElementById('btn-filtrar-rotacion-grafico').addEventListener('click', renderRotacion);
        ['rotacion-fecha-inicio', 'rotacion-fecha-fin', 'buscador-rotacion'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => { pagination.rotacion = 1; renderRotacion(); });
        });

        document.getElementById('btn-agregar-ausencia').addEventListener('click', agregarFormularioAusencia);
        document.getElementById('form-registrar-ausencia').addEventListener('submit', guardarAusencias);
        document.getElementById('btn-filtrar-ausencias-grafico').addEventListener('click', renderHistorialAusencias);
        ['ausencias-fecha-inicio', 'ausencias-fecha-fin', 'buscador-ausencias'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => { pagination.ausencias = 1; renderHistorialAusencias(); });
        });

        document.getElementById('btn-agregar-disciplina').addEventListener('click', agregarFormularioDisciplina);
        document.getElementById('form-registrar-disciplina').addEventListener('submit', guardarDisciplina);
        document.getElementById('btn-filtrar-disciplina-grafico').addEventListener('click', renderHistorialDisciplina);
        ['disc-fecha-inicio', 'disc-fecha-fin', 'buscador-disciplina'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => { pagination.disciplina = 1; renderHistorialDisciplina(); });
        });

        document.getElementById('form-registrar-evaluacion').addEventListener('submit', guardarEvaluacion);
        document.getElementById('btn-filtrar-evaluaciones-grafico').addEventListener('click', renderHistorialEvaluaciones);
        ['eval-fecha-inicio', 'eval-fecha-fin', 'buscador-evaluaciones'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => { pagination.evaluaciones = 1; renderHistorialEvaluaciones(); });
        });

        document.getElementById('btn-agregar-incidente').addEventListener('click', agregarFormularioIncidente);
        document.getElementById('form-registrar-incidente').addEventListener('submit', guardarIncidentes);
        document.getElementById('btn-filtrar-incidentes-grafico').addEventListener('click', renderHistorialIncidentes);
        ['inc-fecha-inicio', 'inc-fecha-fin', 'buscador-incidentes'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => { pagination.incidentes = 1; renderHistorialIncidentes(); });
        });

        document.getElementById('inputImportarJson').addEventListener('change', e => {
            const f = e.target.files && e.target.files[0];
            if (f) importarRespaldoLocal(f);
            e.target.value = '';
        });

        syncStickyMetrics();
        renderActivePane();
    }

    document.addEventListener('DOMContentLoaded', init);
})();
