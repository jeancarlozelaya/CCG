// =========================================================================
// SESIÓN DE SUPERVISORES (Pisos Brillantes)
// Compartido entre Menú de Supervisión, Reporte y Programación
// =========================================================================

window.SUPERVISION_AUTH = (function () {
    const STORAGE_KEY = 'pibrisa_sup_session_v1';

    function getEndpoint() {
        return (window.PIBRISA_ENDPOINTS && window.PIBRISA_ENDPOINTS.SUPERVISION_DATOS) || '';
    }

    function getDefaultSupervisores() {
        return (window.SUPERVISION_CATALOGOS && Array.isArray(window.SUPERVISION_CATALOGOS.SUPERVISORES))
            ? [...window.SUPERVISION_CATALOGOS.SUPERVISORES]
            : [];
    }

    const SUPERVISORES_CACHE_KEY = 'pibrisa_sup_roster_v1';
    let supervisoresFetchPromise = null;

    function getCachedSupervisores() {
        try {
            const raw = localStorage.getItem(SUPERVISORES_CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.activos)) {
                    return parsed.activos;
                }
            }
        } catch (e) {}
        return getDefaultSupervisores();
    }

    function setCachedSupervisores(activos) {
        try {
            if (!Array.isArray(activos)) return;
            const limpios = Array.from(new Set(activos.map(s => String(s || '').trim()).filter(Boolean)))
                .sort((a, b) => a.localeCompare(b, 'es'));
            localStorage.setItem(SUPERVISORES_CACHE_KEY, JSON.stringify({
                ts: Date.now(),
                activos: limpios
            }));
            try {
                window.dispatchEvent(new CustomEvent('pibrisa:supervisores-actualizados', {
                    detail: { activos: limpios }
                }));
            } catch (e) {}
        } catch (e) {}
    }

    function getSupervisores() {
        return getCachedSupervisores();
    }

    function escapeHtml(str) {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getSession() {
        try {
            const raw = sessionStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.token || !parsed.role || !parsed.supervisor) return null;
            if (parsed.exp && Date.now() > Number(parsed.exp)) {
                sessionStorage.removeItem(STORAGE_KEY);
                return null;
            }
            return parsed;
        } catch (e) {
            return null;
        }
    }

    const AGENDA_CACHE_PREFIX = 'pibrisa_sup_agenda_v1:';
    const PROYECTOS_CACHE_KEY = 'pibrisa_sup_proyectos_v1';
    let prefetchPromise = null;

    function getAgendaCacheKey(sesion, mes, anio) {
        if (!sesion) return '';
        const mesPad = String(Number(mes) || 1).padStart(2, '0');
        return `${AGENDA_CACHE_PREFIX}${sesion.role}:${sesion.supervisor}:${anio}-${mesPad}`;
    }

    function getCachedAgenda(mes, anio, maxAgeMs = 15 * 60 * 1000) {
        try {
            const sesion = getSession();
            const key = getAgendaCacheKey(sesion, mes, anio);
            if (!key) return null;
            const raw = sessionStorage.getItem(key);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.data || !parsed.ts) return null;
            if (Date.now() - Number(parsed.ts) > maxAgeMs) return null;
            return parsed.data;
        } catch (e) {
            return null;
        }
    }

    function setCachedAgenda(mes, anio, data) {
        try {
            const sesion = getSession();
            const key = getAgendaCacheKey(sesion, mes, anio);
            if (!key || !data) return;
            sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
        } catch (e) {}
    }

    function clearAgendaCache() {
        try {
            const toRemove = [];
            for (let i = 0; i < sessionStorage.length; i++) {
                const k = sessionStorage.key(i);
                if (k && k.startsWith(AGENDA_CACHE_PREFIX)) toRemove.push(k);
            }
            toRemove.forEach(k => sessionStorage.removeItem(k));
        } catch (e) {}
    }

    function getCachedProyectos() {
        try {
            const raw = sessionStorage.getItem(PROYECTOS_CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.proyectos) && parsed.proyectos.length > 0) {
                    return parsed.proyectos;
                }
            }
        } catch (e) {}
        if (window.SUPERVISION_CATALOGOS && window.SUPERVISION_CATALOGOS.CONFIG_PROYECTOS && window.SUPERVISION_CATALOGOS.CONFIG_PROYECTOS.proyectos) {
            return Object.keys(window.SUPERVISION_CATALOGOS.CONFIG_PROYECTOS.proyectos).sort();
        }
        return [];
    }

    function setCachedProyectos(proyectos) {
        try {
            if (!Array.isArray(proyectos) || proyectos.length === 0) return;
            sessionStorage.setItem(PROYECTOS_CACHE_KEY, JSON.stringify({ ts: Date.now(), proyectos }));
        } catch (e) {}
    }

    async function cargarSupervisoresActivosAPI(forzar = false) {
        const url = getEndpoint();
        if (!url) return getCachedSupervisores();
        if (!forzar && supervisoresFetchPromise) return supervisoresFetchPromise;

        const prom = fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'obtenerSupervisores',
                forzar: Boolean(forzar)
            })
        })
            .then(r => r.json())
            .then(resp => {
                if (resp && resp.status === 'success' && resp.data && Array.isArray(resp.data.supervisoresActivos)) {
                    setCachedSupervisores(resp.data.supervisoresActivos);
                    return getCachedSupervisores();
                }
                return getCachedSupervisores();
            })
            .catch(() => getCachedSupervisores())
            .finally(() => {
                if (supervisoresFetchPromise === prom) supervisoresFetchPromise = null;
            });

        if (!forzar) supervisoresFetchPromise = prom;
        return prom;
    }

    async function obtenerSupervisoresAdminAPI(forzar = true) {
        const sesion = getSession();
        if (!sesion || sesion.role !== 'admin' || !sesion.token) {
            throw new Error('Se requiere sesión de administrador.');
        }
        const url = getEndpoint();
        const resp = await fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'obtenerSupervisores',
                sessionToken: sesion.token,
                forzar: Boolean(forzar)
            })
        }).then(r => r.json());

        if (resp.status !== 'success' || !resp.data) {
            throw new Error(resp.message || 'No se pudo cargar la lista de supervisores.');
        }
        if (Array.isArray(resp.data.supervisoresActivos)) {
            setCachedSupervisores(resp.data.supervisoresActivos);
        }
        return Array.isArray(resp.data.supervisores) ? resp.data.supervisores : [];
    }

    async function agregarSupervisorAPI({ nombre, passwordInicial }) {
        const sesion = getSession();
        if (!sesion || sesion.role !== 'admin' || !sesion.token) {
            throw new Error('Se requiere sesión de administrador.');
        }
        const url = getEndpoint();
        const resp = await fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'guardarSupervisor',
                sessionToken: sesion.token,
                nombre: String(nombre || '').trim(),
                passwordInicial: String(passwordInicial || '').trim()
            })
        }).then(r => r.json());

        if (resp.status !== 'success' || !resp.data) {
            throw new Error(resp.message || 'No se pudo agregar el supervisor.');
        }
        if (Array.isArray(resp.data.supervisoresActivos)) {
            setCachedSupervisores(resp.data.supervisoresActivos);
        }
        clearAgendaCache();
        return resp.data;
    }

    async function cambiarEstadoSupervisorAPI({ nombre, estado }) {
        const sesion = getSession();
        if (!sesion || sesion.role !== 'admin' || !sesion.token) {
            throw new Error('Se requiere sesión de administrador.');
        }
        const url = getEndpoint();
        const resp = await fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'cambiarEstadoSupervisor',
                sessionToken: sesion.token,
                nombre: String(nombre || '').trim(),
                estado: String(estado || '').trim()
            })
        }).then(r => r.json());

        if (resp.status !== 'success' || !resp.data) {
            throw new Error(resp.message || 'No se pudo actualizar el estado del supervisor.');
        }
        if (Array.isArray(resp.data.supervisoresActivos)) {
            setCachedSupervisores(resp.data.supervisoresActivos);
        }
        clearAgendaCache();
        return resp.data;
    }

    async function eliminarSupervisorAPI({ nombre }) {
        const sesion = getSession();
        if (!sesion || sesion.role !== 'admin' || !sesion.token) {
            throw new Error('Se requiere sesión de administrador.');
        }
        const url = getEndpoint();
        const resp = await fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'eliminarSupervisor',
                sessionToken: sesion.token,
                nombre: String(nombre || '').trim()
            })
        }).then(r => r.json());

        if (resp.status !== 'success' || !resp.data) {
            throw new Error(resp.message || 'No se pudo eliminar el supervisor.');
        }
        if (Array.isArray(resp.data.supervisoresActivos)) {
            setCachedSupervisores(resp.data.supervisoresActivos);
        }
        clearAgendaCache();
        return resp.data;
    }

    function prefetchAgendaMesActual() {
        const sesion = getSession();
        const url = getEndpoint();
        if (!sesion || !sesion.token || !url) return Promise.resolve(null);
        const hoy = new Date();
        const mes = hoy.getMonth() + 1;
        const anio = hoy.getFullYear();
        if (getCachedAgenda(mes, anio, 90 * 1000)) return Promise.resolve(getCachedAgenda(mes, anio));
        if (prefetchPromise) return prefetchPromise;

        prefetchPromise = fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'obtenerAgendaSupervisor',
                sessionToken: sesion.token,
                mes,
                anio
            })
        })
            .then(r => r.json())
            .then(resp => {
                if (resp && resp.status === 'success' && resp.data) {
                    setCachedAgenda(mes, anio, resp.data);
                    return resp.data;
                }
                return null;
            })
            .catch(() => null)
            .finally(() => { prefetchPromise = null; });

        return prefetchPromise;
    }

    function saveSession(data) {
        try {
            clearAgendaCache();
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
                token: data.token,
                role: data.role,
                supervisor: data.supervisor,
                exp: data.exp || (Date.now() + 24 * 60 * 60 * 1000)
            }));
        } catch (e) {}
    }

    function clearSession() {
        try {
            sessionStorage.removeItem(STORAGE_KEY);
            clearAgendaCache();
        } catch (e) {}
    }

    async function iniciarSesionAPI({ supervisor, password, esAdmin }) {
        const url = getEndpoint();
        if (!url) throw new Error('Endpoint de supervisión no configurado.');

        const resp = await fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'validarSesionSupervisor',
                supervisor: esAdmin ? 'ADMINISTRADOR' : supervisor,
                esAdmin: Boolean(esAdmin),
                password: password
            })
        }).then(r => r.json());

        if (resp.status !== 'success' || !resp.data) {
            throw new Error(resp.message || 'No se pudo validar el acceso.');
        }
        if (!resp.data.valida || !resp.data.token) {
            throw new Error(resp.data.message || 'Credenciales incorrectas.');
        }
        saveSession(resp.data);
        prefetchAgendaMesActual();
        return getSession();
    }

    async function cambiarPasswordAPI({ passwordActual, passwordNueva, supervisorObjetivo }) {
        const sesion = getSession();
        if (!sesion || !sesion.token) {
            throw new Error('Debes iniciar sesión primero.');
        }
        const url = getEndpoint();
        const resp = await fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'cambiarPasswordSupervisor',
                sessionToken: sesion.token,
                supervisor: supervisorObjetivo || sesion.supervisor,
                passwordActual: passwordActual || '',
                passwordNueva: passwordNueva
            })
        }).then(r => r.json());

        if (resp.status !== 'success') {
            throw new Error(resp.message || 'No se pudo actualizar la contraseña.');
        }
        return resp.data;
    }

    function poblarSelectOpciones(selectEl, lista, placeholder, valorPreservar) {
        if (!selectEl) return;
        const val = valorPreservar !== undefined ? valorPreservar : selectEl.value;
        let html = placeholder ? `<option value="">${escapeHtml(placeholder)}</option>` : '';
        html += (lista || []).map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
        selectEl.innerHTML = html;
        if (val && (lista || []).includes(val)) {
            selectEl.value = val;
        }
    }

    async function abrirModalLogin({ onSuccess, allowCancel = true } = {}) {
        const supervisores = getSupervisores();
        const opcionesHtml = supervisores
            .map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
            .join('');

        const result = await Swal.fire({
            title: 'Iniciar sesión',
            html: `
                <div style="text-align:left; font-size:0.92rem;">
                    <div style="margin-bottom:12px;">
                        <label for="pbSupTipo" style="display:block;font-weight:600;margin-bottom:4px;">Tipo de acceso</label>
                        <select id="pbSupTipo" class="swal2-select" style="width:100%;margin:0;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:0.95rem;">
                            <option value="supervisor">Supervisor</option>
                            <option value="admin">Administrador</option>
                        </select>
                    </div>
                    <div id="pbSupWrapNombre" style="margin-bottom:12px;">
                        <label for="pbSupNombre" style="display:block;font-weight:600;margin-bottom:4px;">Supervisor</label>
                        <select id="pbSupNombre" class="swal2-select" style="width:100%;margin:0;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:0.95rem;">
                            <option value="">Seleccionar supervisor...</option>
                            ${opcionesHtml}
                        </select>
                    </div>
                    <div>
                        <label for="pbSupPwd" style="display:block;font-weight:600;margin-bottom:4px;">Contraseña</label>
                        <input id="pbSupPwd" type="password" class="swal2-input" placeholder="Ingresa tu contraseña" style="width:100%;margin:0;padding:9px 12px;height:auto;font-size:0.95rem;">
                    </div>
                </div>
            `,
            showCancelButton: allowCancel,
            confirmButtonText: 'Ingresar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#2563eb',
            focusConfirm: false,
            didOpen: () => {
                const tipo = document.getElementById('pbSupTipo');
                const wrap = document.getElementById('pbSupWrapNombre');
                const pwd = document.getElementById('pbSupPwd');
                const selSup = document.getElementById('pbSupNombre');
                if (tipo && wrap) {
                    tipo.addEventListener('change', () => {
                        wrap.style.display = tipo.value === 'admin' ? 'none' : 'block';
                    });
                }
                if (pwd) {
                    pwd.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') Swal.clickConfirm();
                    });
                }
                cargarSupervisoresActivosAPI(false).then(activos => {
                    if (selSup && document.body.contains(selSup)) {
                        poblarSelectOpciones(selSup, activos, 'Seleccionar supervisor...');
                    }
                });
            },
            preConfirm: async () => {
                const tipo = document.getElementById('pbSupTipo')?.value || 'supervisor';
                const esAdmin = tipo === 'admin';
                const supervisor = document.getElementById('pbSupNombre')?.value || '';
                const password = document.getElementById('pbSupPwd')?.value || '';

                if (!esAdmin && !supervisor) {
                    Swal.showValidationMessage('Selecciona tu nombre de supervisor.');
                    return false;
                }
                if (!password) {
                    Swal.showValidationMessage('Ingresa tu contraseña.');
                    return false;
                }

                try {
                    return await iniciarSesionAPI({ supervisor, password, esAdmin });
                } catch (err) {
                    Swal.showValidationMessage(err.message || 'No se pudo iniciar sesión.');
                    return false;
                }
            }
        });

        if (result.isConfirmed && result.value) {
            if (typeof onSuccess === 'function') onSuccess(result.value);
            return result.value;
        }
        return null;
    }

    async function abrirModalCambiarPassword({ supervisorObjetivo } = {}) {
        const sesion = getSession();
        if (!sesion) return false;
        const esAdmin = sesion.role === 'admin';
        const supervisores = getSupervisores();
        const supSelectHtml = esAdmin
            ? `
                <div style="margin-bottom:12px;">
                    <label for="pbChgSup" style="display:block;font-weight:600;margin-bottom:4px;">Supervisor</label>
                    <select id="pbChgSup" class="swal2-select" style="width:100%;margin:0;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:0.95rem;">
                        ${supervisores.map(s => `<option value="${escapeHtml(s)}" ${s === supervisorObjetivo ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
                    </select>
                </div>
            `
            : `
                <div style="margin-bottom:12px;">
                    <label for="pbChgActual" style="display:block;font-weight:600;margin-bottom:4px;">Contraseña actual</label>
                    <input id="pbChgActual" type="password" class="swal2-input" placeholder="Contraseña actual" style="width:100%;margin:0;padding:9px 12px;height:auto;font-size:0.95rem;">
                </div>
            `;

        const res = await Swal.fire({
            title: esAdmin ? 'Restablecer contraseña de supervisor' : 'Cambiar mi contraseña',
            html: `
                <div style="text-align:left; font-size:0.92rem;">
                    ${supSelectHtml}
                    <div style="margin-bottom:12px;">
                        <label for="pbChgNueva" style="display:block;font-weight:600;margin-bottom:4px;">Nueva contraseña</label>
                        <input id="pbChgNueva" type="password" class="swal2-input" placeholder="Mínimo 4 caracteres" style="width:100%;margin:0;padding:9px 12px;height:auto;font-size:0.95rem;">
                    </div>
                    <div>
                        <label for="pbChgConf" style="display:block;font-weight:600;margin-bottom:4px;">Confirmar nueva contraseña</label>
                        <input id="pbChgConf" type="password" class="swal2-input" placeholder="Repite la nueva contraseña" style="width:100%;margin:0;padding:9px 12px;height:auto;font-size:0.95rem;">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Guardar contraseña',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#2563eb',
            focusConfirm: false,
            didOpen: () => {
                if (esAdmin) {
                    const sel = document.getElementById('pbChgSup');
                    cargarSupervisoresActivosAPI(false).then(activos => {
                        if (sel && document.body.contains(sel)) {
                            const lista = supervisorObjetivo && !activos.includes(supervisorObjetivo)
                                ? [supervisorObjetivo, ...activos]
                                : activos;
                            poblarSelectOpciones(sel, lista, '', supervisorObjetivo || sel.value);
                        }
                    });
                }
            },
            preConfirm: async () => {
                const pwdActual = document.getElementById('pbChgActual')?.value || '';
                const pwdNueva = (document.getElementById('pbChgNueva')?.value || '').trim();
                const pwdConf = (document.getElementById('pbChgConf')?.value || '').trim();
                const targetSup = esAdmin ? (document.getElementById('pbChgSup')?.value || '') : sesion.supervisor;

                if (!esAdmin && !pwdActual) {
                    Swal.showValidationMessage('Ingresa tu contraseña actual.');
                    return false;
                }
                if (pwdNueva.length < 4) {
                    Swal.showValidationMessage('La nueva contraseña debe tener al menos 4 caracteres.');
                    return false;
                }
                if (pwdNueva !== pwdConf) {
                    Swal.showValidationMessage('Las contraseñas nuevas no coinciden.');
                    return false;
                }
                try {
                    return await cambiarPasswordAPI({
                        passwordActual: pwdActual,
                        passwordNueva: pwdNueva,
                        supervisorObjetivo: targetSup
                    });
                } catch (err) {
                    Swal.showValidationMessage(err.message || 'No se pudo cambiar la contraseña.');
                    return false;
                }
            }
        });

        if (res.isConfirmed && res.value) {
            Swal.fire({
                icon: 'success',
                title: 'Contraseña actualizada',
                text: `Se actualizó la contraseña de ${res.value.supervisor}.`,
                timer: 2200,
                showConfirmButton: false
            });
            return true;
        }
        return false;
    }

    async function abrirModalGestionSupervisores({ onChanged } = {}) {
        const sesion = getSession();
        if (!sesion || sesion.role !== 'admin') return false;

        const isDark = document.documentElement.classList.contains('modo-oscuro');
        const cBgCard = isDark ? '#1e293b' : '#f8fafc';
        const cBorder = isDark ? '#334155' : '#e2e8f0';
        const cText = isDark ? '#f1f5f9' : '#0f172a';
        const cMuted = isDark ? '#94a3b8' : '#64748b';
        const cInputBg = isDark ? '#0f172a' : '#ffffff';

        let rosterActual = [];
        let huboCambios = false;
        let confirmarDeleteNombre = '';
        let confirmarDeleteTimer = null;
        let editandoPwdNombre = '';

        await Swal.fire({
            title: 'Gestionar Supervisores',
            width: '660px',
            html: `
                <div style="text-align:left; font-size:0.9rem; color:${cText};">
                    <div style="background:${cBgCard}; border:1px solid ${cBorder}; border-radius:12px; padding:12px; margin-bottom:12px;">
                        <div style="font-weight:700; font-size:0.84rem; margin-bottom:8px; color:${cMuted}; text-transform:uppercase; letter-spacing:0.03em;">
                            Agregar nuevo supervisor
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr auto; gap:8px; align-items:center;">
                            <input id="pbNewSupNombre" type="text" maxlength="80" placeholder="Nombre completo"
                                style="width:100%; padding:8px 10px; border-radius:8px; border:1px solid ${cBorder}; background:${cInputBg}; color:${cText}; font-size:0.9rem;">
                            <input id="pbNewSupPwd" type="password" maxlength="64" placeholder="Contraseña inicial (mín. 4)"
                                style="width:100%; padding:8px 10px; border-radius:8px; border:1px solid ${cBorder}; background:${cInputBg}; color:${cText}; font-size:0.9rem;">
                            <button type="button" id="pbBtnAddSup"
                                style="padding:8px 14px; border:none; border-radius:8px; background:#2563eb; color:#ffffff; font-weight:600; font-size:0.88rem; cursor:pointer; white-space:nowrap;">
                                <i class="fas fa-user-plus" style="margin-right:5px;"></i>Agregar
                            </button>
                        </div>
                    </div>

                    <div id="pbGestSupMsg" style="display:none; padding:8px 12px; border-radius:8px; font-size:0.84rem; font-weight:600; margin-bottom:10px;"></div>

                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="font-weight:700; font-size:0.84rem; color:${cMuted}; text-transform:uppercase; letter-spacing:0.03em;">
                            Supervisores registrados
                        </span>
                        <span id="pbGestSupCount" style="font-size:0.8rem; color:${cMuted};">Cargando...</span>
                    </div>

                    <div id="pbGestSupLista" style="max-height:330px; overflow-y:auto; border:1px solid ${cBorder}; border-radius:12px; background:${cInputBg};">
                        <div style="padding:26px; text-align:center; color:${cMuted};">
                            <i class="fas fa-spinner fa-spin" style="margin-right:6px;"></i>Por favor espera un momento...
                        </div>
                    </div>
                </div>
            `,
            showConfirmButton: true,
            confirmButtonText: 'Listo',
            confirmButtonColor: '#2563eb',
            showCancelButton: false,
            didOpen: () => {
                const msgEl = document.getElementById('pbGestSupMsg');
                const listaEl = document.getElementById('pbGestSupLista');
                const countEl = document.getElementById('pbGestSupCount');
                const inputNombre = document.getElementById('pbNewSupNombre');
                const inputPwd = document.getElementById('pbNewSupPwd');
                const btnAdd = document.getElementById('pbBtnAddSup');

                function mostrarMsg(texto, tipo = 'ok') {
                    if (!msgEl) return;
                    msgEl.textContent = texto;
                    msgEl.style.display = 'block';
                    if (tipo === 'err') {
                        msgEl.style.background = isDark ? 'rgba(239,68,68,0.18)' : '#fef2f2';
                        msgEl.style.color = isDark ? '#fca5a5' : '#b91c1c';
                        msgEl.style.border = `1px solid ${isDark ? 'rgba(239,68,68,0.35)' : '#fecaca'}`;
                    } else {
                        msgEl.style.background = isDark ? 'rgba(16,185,129,0.18)' : '#ecfdf5';
                        msgEl.style.color = isDark ? '#6ee7b7' : '#047857';
                        msgEl.style.border = `1px solid ${isDark ? 'rgba(16,185,129,0.35)' : '#a7f3d0'}`;
                    }
                }

                function ocultarMsg() {
                    if (msgEl) msgEl.style.display = 'none';
                }

                function notificarCambio(activos) {
                    huboCambios = true;
                    if (typeof onChanged === 'function') {
                        try { onChanged(activos || getCachedSupervisores()); } catch (e) {}
                    }
                }

                function renderLista() {
                    if (!listaEl) return;
                    const activosCnt = rosterActual.filter(s => s.estado === 'Activo').length;
                    const deshabCnt = rosterActual.length - activosCnt;
                    if (countEl) {
                        countEl.textContent = `${activosCnt} activo${activosCnt === 1 ? '' : 's'}${deshabCnt > 0 ? ` · ${deshabCnt} deshabilitado${deshabCnt === 1 ? '' : 's'}` : ''}`;
                    }

                    if (!rosterActual.length) {
                        listaEl.innerHTML = `<div style="padding:24px; text-align:center; color:${cMuted};">No hay supervisores registrados.</div>`;
                        return;
                    }

                    listaEl.innerHTML = rosterActual.map((sup, idx) => {
                        const activo = sup.estado === 'Activo';
                        const nomEsc = escapeHtml(sup.nombre);
                        const badgeBg = activo
                            ? (isDark ? 'rgba(16,185,129,0.2)' : '#dcfce7')
                            : (isDark ? 'rgba(245,158,11,0.2)' : '#fef3c7');
                        const badgeCol = activo
                            ? (isDark ? '#6ee7b7' : '#15803d')
                            : (isDark ? '#fcd34d' : '#b45309');
                        const isConfirmDel = confirmarDeleteNombre === sup.nombre;
                        const isEditPwd = editandoPwdNombre === sup.nombre;

                        return `
                            <div style="padding:10px 12px; ${idx > 0 ? `border-top:1px solid ${cBorder};` : ''}">
                                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
                                    <div style="display:flex; align-items:center; gap:8px; min-width:160px;">
                                        <span style="font-weight:600; color:${activo ? cText : cMuted}; ${activo ? '' : 'text-decoration:line-through;'}">${nomEsc}</span>
                                        <span style="font-size:0.74rem; font-weight:700; padding:2px 8px; border-radius:6px; background:${badgeBg}; color:${badgeCol};">
                                            ${activo ? 'Activo' : 'Deshabilitado'}
                                        </span>
                                    </div>
                                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                        <button type="button" data-action="toggle" data-nombre="${nomEsc}" data-next="${activo ? 'Deshabilitado' : 'Activo'}"
                                            style="padding:5px 9px; border-radius:7px; border:1px solid ${cBorder}; background:${cBgCard}; color:${activo ? '#d97706' : '#059669'}; font-size:0.78rem; font-weight:600; cursor:pointer;">
                                            <i class="fas ${activo ? 'fa-user-slash' : 'fa-user-check'}" style="margin-right:4px;"></i>${activo ? 'Deshabilitar' : 'Habilitar'}
                                        </button>
                                        <button type="button" data-action="pwd-open" data-nombre="${nomEsc}" title="Cambiar contraseña"
                                            style="padding:5px 9px; border-radius:7px; border:1px solid ${cBorder}; background:${cBgCard}; color:#2563eb; font-size:0.78rem; font-weight:600; cursor:pointer;">
                                            <i class="fas fa-key"></i>
                                        </button>
                                        <button type="button" data-action="delete" data-nombre="${nomEsc}"
                                            style="padding:5px 9px; border-radius:7px; border:1px solid ${isConfirmDel ? '#dc2626' : cBorder}; background:${isConfirmDel ? '#dc2626' : cBgCard}; color:${isConfirmDel ? '#ffffff' : '#dc2626'}; font-size:0.78rem; font-weight:600; cursor:pointer;">
                                            <i class="fas fa-trash-alt" style="margin-right:4px;"></i>${isConfirmDel ? 'Confirmar' : 'Eliminar'}
                                        </button>
                                    </div>
                                </div>
                                ${isEditPwd ? `
                                    <div style="display:flex; gap:6px; margin-top:8px; padding-top:8px; border-top:1px dashed ${cBorder};">
                                        <input type="password" data-pwd-input="${nomEsc}" maxlength="64" placeholder="Nueva contraseña (mín. 4)"
                                            style="flex:1; padding:6px 10px; border-radius:7px; border:1px solid ${cBorder}; background:${cBgCard}; color:${cText}; font-size:0.84rem;">
                                        <button type="button" data-action="pwd-save" data-nombre="${nomEsc}"
                                            style="padding:6px 11px; border:none; border-radius:7px; background:#2563eb; color:#ffffff; font-size:0.8rem; font-weight:600; cursor:pointer;">
                                            Guardar
                                        </button>
                                        <button type="button" data-action="pwd-cancel"
                                            style="padding:6px 9px; border:1px solid ${cBorder}; border-radius:7px; background:${cBgCard}; color:${cMuted}; font-size:0.8rem; cursor:pointer;">
                                            Cancelar
                                        </button>
                                    </div>
                                ` : ''}
                            </div>
                        `;
                    }).join('');
                }

                async function cargarListaInicial() {
                    try {
                        rosterActual = await obtenerSupervisoresAdminAPI(true);
                        renderLista();
                    } catch (err) {
                        if (countEl) countEl.textContent = 'Error';
                        if (listaEl) {
                            listaEl.innerHTML = `<div style="padding:20px; text-align:center; color:#dc2626;">${escapeHtml(err.message || 'No se pudo cargar.')}</div>`;
                        }
                    }
                }

                async function manejarAgregar() {
                    ocultarMsg();
                    const nombre = (inputNombre?.value || '').trim();
                    const pwd = (inputPwd?.value || '').trim();
                    if (nombre.length < 2) {
                        mostrarMsg('Ingresa un nombre válido (mínimo 2 caracteres).', 'err');
                        inputNombre?.focus();
                        return;
                    }
                    if (pwd.length < 4) {
                        mostrarMsg('La contraseña inicial debe tener al menos 4 caracteres.', 'err');
                        inputPwd?.focus();
                        return;
                    }
                    btnAdd.disabled = true;
                    const orig = btnAdd.innerHTML;
                    btnAdd.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                    try {
                        const data = await agregarSupervisorAPI({ nombre, passwordInicial: pwd });
                        rosterActual = Array.isArray(data.supervisores) ? data.supervisores : await obtenerSupervisoresAdminAPI(true);
                        inputNombre.value = '';
                        inputPwd.value = '';
                        renderLista();
                        mostrarMsg(`Supervisor "${nombre}" agregado correctamente.`, 'ok');
                        notificarCambio(data.supervisoresActivos);
                    } catch (err) {
                        mostrarMsg(err.message || 'No se pudo agregar el supervisor.', 'err');
                    } finally {
                        btnAdd.disabled = false;
                        btnAdd.innerHTML = orig;
                    }
                }

                btnAdd?.addEventListener('click', manejarAgregar);
                inputPwd?.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); manejarAgregar(); }
                });

                listaEl?.addEventListener('click', async (ev) => {
                    const btn = ev.target.closest('button[data-action]');
                    if (!btn) return;
                    const action = btn.getAttribute('data-action');
                    const nombre = btn.getAttribute('data-nombre') || '';
                    ocultarMsg();

                    if (action === 'pwd-open') {
                        editandoPwdNombre = editandoPwdNombre === nombre ? '' : nombre;
                        renderLista();
                        const inp = listaEl.querySelector(`input[data-pwd-input="${CSS.escape(nombre)}"]`);
                        inp?.focus();
                        return;
                    }
                    if (action === 'pwd-cancel') {
                        editandoPwdNombre = '';
                        renderLista();
                        return;
                    }
                    if (action === 'pwd-save') {
                        const inp = listaEl.querySelector(`input[data-pwd-input="${CSS.escape(nombre)}"]`);
                        const nueva = (inp?.value || '').trim();
                        if (nueva.length < 4) {
                            mostrarMsg('La nueva contraseña debe tener al menos 4 caracteres.', 'err');
                            inp?.focus();
                            return;
                        }
                        btn.disabled = true;
                        btn.textContent = '...';
                        try {
                            await cambiarPasswordAPI({ passwordNueva: nueva, supervisorObjetivo: nombre });
                            editandoPwdNombre = '';
                            renderLista();
                            mostrarMsg(`Contraseña actualizada para ${nombre}.`, 'ok');
                        } catch (err) {
                            mostrarMsg(err.message || 'No se pudo actualizar la contraseña.', 'err');
                            btn.disabled = false;
                            btn.textContent = 'Guardar';
                        }
                        return;
                    }
                    if (action === 'toggle') {
                        const nextEstado = btn.getAttribute('data-next');
                        btn.disabled = true;
                        try {
                            const data = await cambiarEstadoSupervisorAPI({ nombre, estado: nextEstado });
                            rosterActual = Array.isArray(data.supervisores) ? data.supervisores : await obtenerSupervisoresAdminAPI(true);
                            confirmarDeleteNombre = '';
                            renderLista();
                            mostrarMsg(
                                nextEstado === 'Deshabilitado'
                                    ? `${nombre} fue deshabilitado y ya no podrá iniciar sesión.`
                                    : `${nombre} fue habilitado nuevamente.`,
                                'ok'
                            );
                            notificarCambio(data.supervisoresActivos);
                        } catch (err) {
                            mostrarMsg(err.message || 'No se pudo cambiar el estado.', 'err');
                            btn.disabled = false;
                        }
                        return;
                    }
                    if (action === 'delete') {
                        if (confirmarDeleteNombre !== nombre) {
                            confirmarDeleteNombre = nombre;
                            if (confirmarDeleteTimer) clearTimeout(confirmarDeleteTimer);
                            confirmarDeleteTimer = setTimeout(() => {
                                confirmarDeleteNombre = '';
                                if (document.body.contains(listaEl)) renderLista();
                            }, 4500);
                            renderLista();
                            mostrarMsg(`Haz clic nuevamente en "Confirmar" para eliminar a ${nombre} (sus reportes históricos se conservan).`, 'err');
                            return;
                        }
                        if (confirmarDeleteTimer) clearTimeout(confirmarDeleteTimer);
                        btn.disabled = true;
                        try {
                            const data = await eliminarSupervisorAPI({ nombre });
                            rosterActual = Array.isArray(data.supervisores) ? data.supervisores : await obtenerSupervisoresAdminAPI(true);
                            confirmarDeleteNombre = '';
                            if (editandoPwdNombre === nombre) editandoPwdNombre = '';
                            renderLista();
                            mostrarMsg(`Supervisor "${nombre}" eliminado.`, 'ok');
                            notificarCambio(data.supervisoresActivos);
                        } catch (err) {
                            mostrarMsg(err.message || 'No se pudo eliminar el supervisor.', 'err');
                            btn.disabled = false;
                        }
                    }
                });

                cargarListaInicial();
            },
            willClose: () => {
                if (confirmarDeleteTimer) clearTimeout(confirmarDeleteTimer);
            }
        });

        return huboCambios;
    }

    return {
        getSession,
        saveSession,
        clearSession,
        getSupervisores,
        getCachedSupervisores,
        setCachedSupervisores,
        cargarSupervisoresActivosAPI,
        obtenerSupervisoresAdminAPI,
        agregarSupervisorAPI,
        cambiarEstadoSupervisorAPI,
        eliminarSupervisorAPI,
        getCachedAgenda,
        setCachedAgenda,
        clearAgendaCache,
        getCachedProyectos,
        setCachedProyectos,
        prefetchAgendaMesActual,
        iniciarSesionAPI,
        cambiarPasswordAPI,
        abrirModalLogin,
        abrirModalCambiarPassword,
        abrirModalGestionSupervisores
    };
})();
