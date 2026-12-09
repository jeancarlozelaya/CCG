// =========================================================================
// SESIÓN DE SUPERVISORES (Pisos Brillantes)
// Compartido entre Menú de Supervisión, Reporte y Programación
// =========================================================================

window.SUPERVISION_AUTH = (function () {
    const STORAGE_KEY = 'pibrisa_sup_session_v1';

    function getEndpoint() {
        return (window.PIBRISA_ENDPOINTS && window.PIBRISA_ENDPOINTS.SUPERVISION_DATOS) || '';
    }

    function getSupervisores() {
        return (window.SUPERVISION_CATALOGOS && Array.isArray(window.SUPERVISION_CATALOGOS.SUPERVISORES))
            ? window.SUPERVISION_CATALOGOS.SUPERVISORES
            : [];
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

    return {
        getSession,
        saveSession,
        clearSession,
        getCachedAgenda,
        setCachedAgenda,
        clearAgendaCache,
        getCachedProyectos,
        setCachedProyectos,
        prefetchAgendaMesActual,
        iniciarSesionAPI,
        cambiarPasswordAPI,
        abrirModalLogin,
        abrirModalCambiarPassword
    };
})();
