// =========================================================================
// SESIÓN DE SUPERVISORES (Pisos Brillantes — Firebase Auth + Firestore)
// Compartido entre Menú de Supervisión, Reporte, Programación, Hallazgos y Datos
// =========================================================================

window.SUPERVISION_AUTH = (function () {
    const STORAGE_KEY = 'pibrisa_sup_session_v2';
    const SUPERVISORES_CACHE_KEY = 'pibrisa_sup_roster_v3';
    const PROYECTOS_CACHE_KEY = 'pibrisa_sup_proyectos_v2';

    function getDefaultSupervisores() {
        return (window.SUPERVISION_CATALOGOS && Array.isArray(window.SUPERVISION_CATALOGOS.SUPERVISORES))
            ? [...window.SUPERVISION_CATALOGOS.SUPERVISORES]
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

    const FALLBACK_ADMIN_SUPERVISOR_NAMES = ['Jeancarlo Zelaya', 'Nahún Barahona', 'Victor Lara'];

    function obtenerNombresAdminSiModoAdmin() {
        const sesion = getSession();
        if (!sesion || sesion.role !== 'admin') return [];
        if (window.SUPERVISION_FB && typeof window.SUPERVISION_FB.obtenerNombresAdministradores === 'function') {
            const lista = window.SUPERVISION_FB.obtenerNombresAdministradores();
            if (Array.isArray(lista) && lista.length) return lista;
        }
        return FALLBACK_ADMIN_SUPERVISOR_NAMES;
    }

    function aplicarAdminsSiCorresponde(listaBase) {
        const mapa = new Map();
        (Array.isArray(listaBase) ? listaBase : []).forEach(n => {
            const limpio = String(n || '').trim();
            if (limpio && !mapa.has(limpio.toLowerCase())) mapa.set(limpio.toLowerCase(), limpio);
        });
        obtenerNombresAdminSiModoAdmin().forEach(n => {
            const limpio = String(n || '').trim();
            if (limpio && !mapa.has(limpio.toLowerCase())) mapa.set(limpio.toLowerCase(), limpio);
        });
        return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, 'es'));
    }

    function getCachedSupervisores() {
        let base = getDefaultSupervisores();
        try {
            const raw = localStorage.getItem(SUPERVISORES_CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.activos) && parsed.activos.length) {
                    base = parsed.activos;
                }
            }
        } catch (e) {}
        return aplicarAdminsSiCorresponde(base);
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
            const efectivos = aplicarAdminsSiCorresponde(limpios);
            try {
                window.dispatchEvent(new CustomEvent('pibrisa:supervisores-actualizados', {
                    detail: { activos: efectivos }
                }));
            } catch (e) {}
        } catch (e) {}
    }

    function getSupervisores() {
        return getCachedSupervisores();
    }

    function getCachedProyectos() {
        if (window.SUPERVISION_CATALOGOS && window.SUPERVISION_CATALOGOS.CONFIG_PROYECTOS && window.SUPERVISION_CATALOGOS.CONFIG_PROYECTOS.proyectos) {
            const listaLive = Object.keys(window.SUPERVISION_CATALOGOS.CONFIG_PROYECTOS.proyectos)
                .sort((a, b) => a.localeCompare(b, 'es'));
            if (listaLive.length > 0) return listaLive;
        }
        try {
            const raw = sessionStorage.getItem(PROYECTOS_CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.proyectos) && parsed.proyectos.length > 0) {
                    return parsed.proyectos;
                }
            }
        } catch (e) {}
        return [];
    }

    function setCachedProyectos(proyectos) {
        try {
            if (!Array.isArray(proyectos) || proyectos.length === 0) return;
            sessionStorage.setItem(PROYECTOS_CACHE_KEY, JSON.stringify({ ts: Date.now(), proyectos }));
        } catch (e) {}
    }

    const PAGE_SNAP_PREFIX = 'pibrisa_sup_snap_v1_';

    function getPageSnapshotCache(key, maxAgeMs = 15 * 60 * 1000) {
        try {
            const raw = sessionStorage.getItem(PAGE_SNAP_PREFIX + key);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed.ts !== 'number') return null;
            if (maxAgeMs > 0 && (Date.now() - parsed.ts) > maxAgeMs) return null;
            return parsed.data;
        } catch (e) {
            return null;
        }
    }

    function setPageSnapshotCache(key, data) {
        try {
            sessionStorage.setItem(PAGE_SNAP_PREFIX + key, JSON.stringify({
                ts: Date.now(),
                data: data
            }));
        } catch (e) {}
    }

    function clearPageSnapshotCaches() {
        try {
            const keys = [];
            for (let i = 0; i < sessionStorage.length; i++) {
                const k = sessionStorage.key(i);
                if (k && (
                    k.startsWith(PAGE_SNAP_PREFIX) ||
                    k.startsWith('pibrisa_menu_summary_') ||
                    k.startsWith('pibrisa_datos_ses_v1:')
                )) {
                    keys.push(k);
                }
            }
            keys.forEach(k => sessionStorage.removeItem(k));
        } catch (e) {}
    }

    function getSessionSignature(ses) {
        if (!ses || !ses.uid) return '';
        return `${ses.uid}|${ses.role || ''}`;
    }

    function getSession() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.uid || !parsed.role || !parsed.supervisor) return null;
            return parsed;
        } catch (e) {
            return null;
        }
    }

    let _pageSessionSig = getSessionSignature(getSession());
    let _reloadingPorCambioSesion = false;

    function syncPageSessionSignature() {
        _pageSessionSig = getSessionSignature(getSession());
    }

    function saveSession(data) {
        try {
            if (!data || !data.uid) return;
            const prev = getSession();
            const prevSig = getSessionSignature(prev);
            const hasExplicitPhoto = Object.prototype.hasOwnProperty.call(data, 'photoUrl');
            const nextObj = {
                uid: data.uid,
                token: data.token || `fb:${data.uid}`,
                role: data.role,
                supervisor: data.supervisor,
                displayName: data.displayName || data.supervisor,
                email: data.email || '',
                photoUrl: hasExplicitPhoto
                    ? String(data.photoUrl || '')
                    : ((prev && prev.uid === data.uid && prev.photoUrl) ? String(prev.photoUrl) : '')
            };
            const nextSig = getSessionSignature(nextObj);
            if (prevSig && prevSig !== nextSig) {
                clearPageSnapshotCaches();
            }
            const serialized = JSON.stringify(nextObj);
            localStorage.setItem(STORAGE_KEY, serialized);
            try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) {}
            _pageSessionSig = nextSig;
        } catch (e) {}
    }

    function updateSessionPhotoUrl(photoUrl) {
        const cur = getSession();
        if (!cur || !cur.uid) return null;
        const next = { ...cur, photoUrl: String(photoUrl || '') };
        saveSession(next);
        try {
            window.dispatchEvent(new CustomEvent('pibrisa:sesion-cambiada', { detail: { session: next } }));
        } catch (e) {}
        return next;
    }

    function clearSession() {
        try {
            localStorage.removeItem(STORAGE_KEY);
            sessionStorage.removeItem(STORAGE_KEY);
            clearPageSnapshotCaches();
            _pageSessionSig = '';
        } catch (e) {}
        if (window.SUPERVISION_FB && typeof window.SUPERVISION_FB.cerrarSesionGoogle === 'function') {
            window.SUPERVISION_FB.cerrarSesionGoogle().catch(() => {});
        }
    }

    async function cerrarSesionCompleta() {
        try {
            localStorage.removeItem(STORAGE_KEY);
            sessionStorage.removeItem(STORAGE_KEY);
            clearPageSnapshotCaches();
            _pageSessionSig = '';
        } catch (e) {}
        if (window.SUPERVISION_FB && typeof window.SUPERVISION_FB.cerrarSesionGoogle === 'function') {
            try { await window.SUPERVISION_FB.cerrarSesionGoogle(); } catch (e) {}
        }
    }

    async function ensureFirebaseSession() {
        if (!window.SUPERVISION_FB) return getSession();
        try {
            const fbSes = await window.SUPERVISION_FB.resolverSesionActualFirebase();
            if (fbSes && fbSes.uid) {
                saveSession(fbSes);
                if (typeof window.SUPERVISION_FB.sincronizarConfigCatalogos === 'function') {
                    window.SUPERVISION_FB.sincronizarConfigCatalogos().catch(() => {});
                }
                return getSession();
            }
            localStorage.removeItem(STORAGE_KEY);
            sessionStorage.removeItem(STORAGE_KEY);
            clearPageSnapshotCaches();
            _pageSessionSig = '';
            return null;
        } catch (err) {
            console.warn('Error verificando sesión Firebase:', err);
            return null;
        }
    }

    function esPaginaMenuSupervision() {
        try {
            const p = decodeURIComponent(window.location.pathname || '');
            return /Pag\s*-\s*Reporte\s*de\s*Supervisi/i.test(p);
        } catch (e) {
            return false;
        }
    }

    function manejarDesfaseSesion(actualSig) {
        if (_reloadingPorCambioSesion) return;
        clearPageSnapshotCaches();
        if (esPaginaMenuSupervision()) {
            _pageSessionSig = actualSig;
            try {
                window.dispatchEvent(new CustomEvent('pibrisa:sesion-cambiada', {
                    detail: { session: getSession() }
                }));
            } catch (e) {}
            return;
        }
        _reloadingPorCambioSesion = true;
        if (!actualSig) {
            window.location.replace('Pag - Reporte de Supervisión.html');
        } else {
            window.location.reload();
        }
    }

    function verificarIntegridadSesionPagina(desdeBfcache) {
        if (_reloadingPorCambioSesion) return;
        const actualSig = getSessionSignature(getSession());
        if (actualSig !== _pageSessionSig) {
            manejarDesfaseSesion(actualSig);
            return;
        }
        if (desdeBfcache && window.SUPERVISION_FB && typeof window.SUPERVISION_FB.resolverSesionActualFirebase === 'function') {
            window.SUPERVISION_FB.resolverSesionActualFirebase().then((fbSes) => {
                if (_reloadingPorCambioSesion) return;
                const fbSig = getSessionSignature(fbSes);
                if (fbSig !== _pageSessionSig) {
                    if (fbSes && fbSes.uid) {
                        saveSession(fbSes);
                    } else {
                        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
                    }
                    manejarDesfaseSesion(fbSig);
                }
            }).catch(() => {});
        }
    }

    window.addEventListener('pageshow', (ev) => {
        verificarIntegridadSesionPagina(Boolean(ev && ev.persisted));
    });
    window.addEventListener('storage', (ev) => {
        if (ev && ev.key === STORAGE_KEY) {
            verificarIntegridadSesionPagina(false);
        }
    });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            verificarIntegridadSesionPagina(false);
        }
    });

    async function iniciarSesionGoogle({ supervisorSeleccionado = '' } = {}) {
        if (!window.SUPERVISION_FB) {
            throw new Error('Firebase no está disponible en esta página.');
        }
        const res = await window.SUPERVISION_FB.iniciarSesionGoogle({ supervisorSeleccionado });
        saveSession(res);
        return getSession();
    }

    async function mostrarAvisoVerificacionAdmin(email) {
        await Swal.fire({
            icon: 'info',
            title: 'Verifica tu correo corporativo',
            html: `
                <div style="text-align:left; font-size:0.92rem; line-height:1.5;">
                    <p style="margin:0 0 10px;">
                        Enviamos un enlace de verificación a <strong>${escapeHtml(email || '')}</strong> para activar tus permisos de <strong>Administrador</strong>.
                    </p>
                    <p style="margin:0; color:#64748b;">
                        Abre el correo (revisa también Correo no deseado / Spam), haz clic en el enlace y luego vuelve a iniciar sesión aquí.
                    </p>
                </div>
            `,
            confirmButtonText: 'Entendido',
            confirmButtonColor: '#2563eb'
        });
    }

    async function iniciarSesionCorreo({ email = '', password = '' } = {}) {
        if (!window.SUPERVISION_FB) {
            throw new Error('Firebase no está disponible en esta página.');
        }
        const res = await window.SUPERVISION_FB.iniciarSesionCorreo({ email, password });
        if (res && res.needsEmailVerification) {
            await mostrarAvisoVerificacionAdmin(res.email);
            return null;
        }
        saveSession(res);
        if (typeof window.SUPERVISION_FB.sincronizarConfigCatalogos === 'function') {
            window.SUPERVISION_FB.sincronizarConfigCatalogos(true).catch(() => {});
        }
        return getSession();
    }

    async function activarCuentaAutorizada({ email = '', password = '' } = {}) {
        if (!window.SUPERVISION_FB) {
            throw new Error('Firebase no está disponible en esta página.');
        }
        const res = await window.SUPERVISION_FB.activarCuentaAutorizada({ email, password });
        if (res && res.needsEmailVerification) {
            await mostrarAvisoVerificacionAdmin(res.email);
            return null;
        }
        saveSession(res);
        if (typeof window.SUPERVISION_FB.sincronizarConfigCatalogos === 'function') {
            window.SUPERVISION_FB.sincronizarConfigCatalogos(true).catch(() => {});
        }
        return getSession();
    }

    async function cambiarPasswordPropia({ passwordActual = '', passwordNueva = '' } = {}) {
        if (!window.SUPERVISION_FB) {
            throw new Error('Firebase no está disponible en esta página.');
        }
        return await window.SUPERVISION_FB.cambiarPasswordPropia({ passwordActual, passwordNueva });
    }

    async function restablecerPasswordCorreo(email) {
        if (!window.SUPERVISION_FB) {
            throw new Error('Firebase no está disponible en esta página.');
        }
        return await window.SUPERVISION_FB.restablecerPasswordCorreo(email);
    }

    async function cargarSupervisoresActivosAPI() {
        if (!window.SUPERVISION_FB) return getCachedSupervisores();
        try {
            const activos = await window.SUPERVISION_FB.listarSupervisoresActivos();
            if (Array.isArray(activos) && activos.length) {
                setCachedSupervisores(activos);
            }
            return getCachedSupervisores();
        } catch (e) {
            return getCachedSupervisores();
        }
    }

    async function obtenerSupervisoresAdminAPI() {
        if (!window.SUPERVISION_FB) return [];
        const lista = await window.SUPERVISION_FB.listarSupervisoresAdmin();
        setCachedSupervisores(lista.filter(s => s.estado === 'Activo').map(s => s.nombre));
        return lista;
    }

    async function agregarSupervisorAPI({ nombre, email = '', passwordInicial = '' }) {
        const data = await window.SUPERVISION_FB.agregarSupervisor({ nombre, email, passwordInicial });
        if (Array.isArray(data.supervisoresActivos)) setCachedSupervisores(data.supervisoresActivos);
        return data;
    }

    async function actualizarEmailSupervisorAPI({ id, nombre, emailActual = '', emailNuevo = '', passwordInicial = '', estado = 'Activo' }) {
        const data = await window.SUPERVISION_FB.actualizarEmailSupervisor({
            id, nombre, emailActual, emailNuevo, passwordInicial, estado
        });
        if (Array.isArray(data.supervisoresActivos)) setCachedSupervisores(data.supervisoresActivos);
        return data;
    }

    async function cambiarEstadoSupervisorAPI({ id, nombre, email = '', estado, linkedUid = '' }) {
        const data = await window.SUPERVISION_FB.cambiarEstadoSupervisor({ id, nombre, email, estado, linkedUid });
        if (Array.isArray(data.supervisoresActivos)) setCachedSupervisores(data.supervisoresActivos);
        return data;
    }

    async function eliminarSupervisorAPI({ id, nombre, email = '', linkedUid = '' }) {
        const data = await window.SUPERVISION_FB.eliminarSupervisor({ id, nombre, email, linkedUid });
        if (Array.isArray(data.supervisoresActivos)) setCachedSupervisores(data.supervisoresActivos);
        return data;
    }

    function obtenerInicialesSup(nombre) {
        const partes = String(nombre || '').trim().split(/\s+/).filter(Boolean);
        if (!partes.length) return 'US';
        if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
        return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
    }

    async function abrirModalCambiarPassword() {
        const sesion = getSession();
        if (!sesion) return false;

        let cambiado = false;

        await Swal.fire({
            title: '',
            width: '440px',
            customClass: { popup: 'pb-swal-sheet' },
            html: `
                <div class="pb-modal-header">
                    <div class="pb-modal-head-left">
                        <span class="pb-modal-head-icon"><i class="fas fa-key"></i></span>
                        <div>
                            <h3 class="pb-modal-head-title">Cambiar mi contraseña</h3>
                            <p class="pb-modal-head-sub">${escapeHtml(sesion.email || sesion.supervisor)}</p>
                        </div>
                    </div>
                    <button type="button" class="pb-modal-close-btn" data-pb-close aria-label="Cerrar">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="pb-modal-body">
                    <div class="pb-sup-field">
                        <label for="pbPwdActual">Contraseña actual</label>
                        <div class="pb-sup-pwd-box">
                            <input id="pbPwdActual" class="pb-sup-input" type="password" autocomplete="current-password" placeholder="Ingresa tu contraseña actual">
                            <button type="button" class="pb-sup-eye-btn" data-eye="pbPwdActual" aria-label="Mostrar contraseña">
                                <i class="fas fa-eye"></i>
                            </button>
                        </div>
                    </div>

                    <div class="pb-sup-field">
                        <label for="pbPwdNueva">Nueva contraseña</label>
                        <div class="pb-sup-pwd-box">
                            <input id="pbPwdNueva" class="pb-sup-input" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres">
                            <button type="button" class="pb-sup-eye-btn" data-eye="pbPwdNueva" aria-label="Mostrar contraseña">
                                <i class="fas fa-eye"></i>
                            </button>
                        </div>
                    </div>

                    <div class="pb-sup-field">
                        <label for="pbPwdConfirm">Confirmar nueva contraseña</label>
                        <div class="pb-sup-pwd-box">
                            <input id="pbPwdConfirm" class="pb-sup-input" type="password" autocomplete="new-password" placeholder="Repite la nueva contraseña">
                            <button type="button" class="pb-sup-eye-btn" data-eye="pbPwdConfirm" aria-label="Mostrar contraseña">
                                <i class="fas fa-eye"></i>
                            </button>
                        </div>
                    </div>

                    <div id="pbPwdMsg" class="pb-sup-alert" role="alert"></div>

                    <button type="button" id="pbBtnGuardarPwd" class="pb-sup-btn-primary pb-sup-btn-full">
                        <i class="fas fa-key"></i>
                        <span>Actualizar contraseña</span>
                    </button>

                    ${sesion.email ? `
                    <div style="text-align:center; margin-top:12px;">
                        <button type="button" id="pbBtnResetPwdLink" class="pb-sup-link-btn">
                            ¿No recuerdas tu contraseña actual? Enviar enlace a mi correo
                        </button>
                    </div>` : ''}
                </div>
            `,
            showConfirmButton: false,
            showCancelButton: true,
            cancelButtonText: 'Cerrar',
            didOpen: () => {
                const msgEl = document.getElementById('pbPwdMsg');
                const btnSave = document.getElementById('pbBtnGuardarPwd');
                const btnReset = document.getElementById('pbBtnResetPwdLink');

                document.querySelector('[data-pb-close]')?.addEventListener('click', () => Swal.close());

                function showMsg(texto, tipo = 'err') {
                    if (!msgEl) return;
                    msgEl.textContent = texto;
                    msgEl.style.display = 'block';
                    msgEl.classList.remove('is-ok', 'is-err');
                    msgEl.classList.add(tipo === 'ok' ? 'is-ok' : 'is-err');
                }

                document.querySelectorAll('button[data-eye]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const target = document.getElementById(btn.getAttribute('data-eye'));
                        if (!target) return;
                        const show = target.type === 'password';
                        target.type = show ? 'text' : 'password';
                        btn.innerHTML = show ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
                    });
                });

                btnReset?.addEventListener('click', async () => {
                    btnReset.disabled = true;
                    try {
                        await restablecerPasswordCorreo(sesion.email);
                        showMsg(`Enviamos un enlace de recuperación a ${sesion.email}. Revisa tu bandeja de entrada o Spam.`, 'ok');
                    } catch (err) {
                        showMsg(err?.message || 'No se pudo enviar el enlace.', 'err');
                    } finally {
                        btnReset.disabled = false;
                    }
                });

                btnSave?.addEventListener('click', async () => {
                    const actual = document.getElementById('pbPwdActual')?.value || '';
                    const nueva = document.getElementById('pbPwdNueva')?.value || '';
                    const confirm = document.getElementById('pbPwdConfirm')?.value || '';
                    if (!actual) {
                        showMsg('Ingresa tu contraseña actual.');
                        return;
                    }
                    if (nueva.length < 6) {
                        showMsg('La nueva contraseña debe tener al menos 6 caracteres.');
                        return;
                    }
                    if (nueva !== confirm) {
                        showMsg('La confirmación de la nueva contraseña no coincide.');
                        return;
                    }
                    if (nueva === actual) {
                        showMsg('La nueva contraseña debe ser diferente a la actual.');
                        return;
                    }

                    btnSave.disabled = true;
                    btnSave.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Guardando...</span>';
                    try {
                        await cambiarPasswordPropia({ passwordActual: actual, passwordNueva: nueva });
                        cambiado = true;
                        Swal.close();
                    } catch (err) {
                        showMsg(err?.message || 'No se pudo cambiar la contraseña.', 'err');
                        btnSave.disabled = false;
                        btnSave.innerHTML = '<i class="fas fa-key"></i><span>Actualizar contraseña</span>';
                    }
                });

                setTimeout(() => document.getElementById('pbPwdActual')?.focus(), 60);
            }
        });

        if (cambiado) {
            await Swal.fire({
                icon: 'success',
                title: 'Contraseña actualizada',
                text: 'Tu nueva contraseña ya está activa.',
                confirmButtonColor: '#1d4ed8',
                timer: 2200,
                showConfirmButton: false
            });
        }
        return cambiado;
    }

    async function abrirModalLogin({ onSuccess, allowCancel = true } = {}) {
        let sesionResultado = null;
        let avisoVerificacionEmail = '';

        await Swal.fire({
            title: '',
            width: '440px',
            customClass: { popup: 'pb-swal-sheet' },
            html: `
                <div class="pb-modal-header">
                    <div class="pb-modal-head-left">
                        <span class="pb-modal-head-icon">
                            <img src="../../Imágenes/Icono.png" alt="Pisos Brillantes">
                        </span>
                        <div>
                            <h3 class="pb-modal-head-title">Iniciar sesión</h3>
                            <p class="pb-modal-head-sub">Accede con tu correo y contraseña autorizados</p>
                        </div>
                    </div>
                    ${allowCancel ? `
                    <button type="button" class="pb-modal-close-btn" data-pb-close aria-label="Cerrar">
                        <i class="fas fa-times"></i>
                    </button>` : ''}
                </div>
                <div class="pb-modal-body">
                    <div class="pb-sup-field">
                        <label for="pbModalEmail">Correo electrónico</label>
                        <input id="pbModalEmail" class="pb-sup-input" type="email" autocomplete="username" placeholder="usuario@grupomacdel.com">
                    </div>

                    <div class="pb-sup-field" style="margin-bottom:8px;">
                        <label for="pbModalPass">Contraseña</label>
                        <div class="pb-sup-pwd-box">
                            <input id="pbModalPass" class="pb-sup-input" type="password" autocomplete="current-password" placeholder="Ingresa tu contraseña">
                            <button type="button" id="pbModalTogglePass" class="pb-sup-eye-btn" aria-label="Mostrar u ocultar contraseña">
                                <i class="fas fa-eye"></i>
                            </button>
                        </div>
                    </div>

                    <div id="pbModalForgotWrap" style="text-align:right; margin-bottom:14px;">
                        <button type="button" id="pbBtnForgotPass" class="pb-sup-link-btn">
                            ¿Olvidaste tu contraseña?
                        </button>
                    </div>

                    <div id="pbModalAuthMsg" class="pb-sup-alert" role="alert"></div>

                    <button type="button" id="pbBtnEmailSubmitModal" class="pb-sup-btn-primary pb-sup-btn-full">
                        <i class="fas fa-sign-in-alt"></i>
                        <span>Ingresar</span>
                    </button>
                </div>
            `,
            showConfirmButton: false,
            showCancelButton: allowCancel,
            cancelButtonText: 'Cancelar',
            allowOutsideClick: allowCancel,
            didOpen: () => {
                const emailInput = document.getElementById('pbModalEmail');
                const passInput = document.getElementById('pbModalPass');
                const btnTogglePass = document.getElementById('pbModalTogglePass');
                const btnForgot = document.getElementById('pbBtnForgotPass');
                const btnSubmit = document.getElementById('pbBtnEmailSubmitModal');
                const msgEl = document.getElementById('pbModalAuthMsg');

                document.querySelector('[data-pb-close]')?.addEventListener('click', () => Swal.close());

                function showMsg(texto, tipo = 'err') {
                    if (!msgEl) return;
                    msgEl.textContent = texto;
                    msgEl.style.display = 'block';
                    msgEl.classList.remove('is-ok', 'is-err');
                    msgEl.classList.add(tipo === 'ok' ? 'is-ok' : 'is-err');
                }
                function hideMsg() {
                    if (msgEl) {
                        msgEl.style.display = 'none';
                        msgEl.textContent = '';
                        msgEl.classList.remove('is-ok', 'is-err');
                    }
                }

                btnTogglePass?.addEventListener('click', () => {
                    if (!passInput) return;
                    const mostrar = passInput.type === 'password';
                    passInput.type = mostrar ? 'text' : 'password';
                    btnTogglePass.innerHTML = mostrar
                        ? '<i class="fas fa-eye-slash"></i>'
                        : '<i class="fas fa-eye"></i>';
                });

                btnForgot?.addEventListener('click', async () => {
                    hideMsg();
                    const email = (emailInput?.value || '').trim();
                    if (!email || !email.includes('@')) {
                        showMsg('Escribe tu correo electrónico arriba y luego presiona "¿Olvidaste tu contraseña?".', 'err');
                        emailInput?.focus();
                        return;
                    }
                    btnForgot.disabled = true;
                    try {
                        await window.SUPERVISION_FB.restablecerPasswordCorreo(email);
                        showMsg(`Enviamos un enlace para restablecer tu contraseña a ${email}. Revisa tu bandeja de entrada o Spam.`, 'ok');
                    } catch (err) {
                        showMsg(err?.message || 'No se pudo enviar el correo de recuperación.', 'err');
                    } finally {
                        btnForgot.disabled = false;
                    }
                });

                async function ejecutarEmailAuth() {
                    hideMsg();
                    const email = (emailInput?.value || '').trim();
                    const password = passInput?.value || '';
                    if (!email || !email.includes('@')) {
                        showMsg('Ingresa tu correo electrónico.', 'err');
                        emailInput?.focus();
                        return;
                    }
                    if (password.length < 6) {
                        showMsg('La contraseña debe tener al menos 6 caracteres.', 'err');
                        passInput?.focus();
                        return;
                    }

                    btnSubmit.disabled = true;
                    btnSubmit.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Verificando...</span>';

                    try {
                        const res = await window.SUPERVISION_FB.iniciarSesionCorreo({ email, password });

                        if (res && res.needsEmailVerification) {
                            avisoVerificacionEmail = res.email || email;
                            Swal.close();
                            return;
                        }
                        saveSession(res);
                        if (typeof window.SUPERVISION_FB.sincronizarConfigCatalogos === 'function') {
                            window.SUPERVISION_FB.sincronizarConfigCatalogos(true).catch(() => {});
                        }
                        sesionResultado = getSession();
                        Swal.close();
                    } catch (err) {
                        showMsg(err?.message || 'No se pudo iniciar sesión.', 'err');
                        btnSubmit.disabled = false;
                        btnSubmit.innerHTML = '<i class="fas fa-sign-in-alt"></i><span>Ingresar</span>';
                    }
                }

                btnSubmit?.addEventListener('click', ejecutarEmailAuth);
                passInput?.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); ejecutarEmailAuth(); }
                });
                emailInput?.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); passInput?.focus(); }
                });

                setTimeout(() => emailInput?.focus(), 60);
            }
        });

        if (avisoVerificacionEmail) {
            await mostrarAvisoVerificacionAdmin(avisoVerificacionEmail);
            return null;
        }

        if (sesionResultado) {
            if (typeof onSuccess === 'function') onSuccess(sesionResultado);
            return sesionResultado;
        }
        return null;
    }

    async function abrirModalGestionSupervisores({ onChanged } = {}) {
        const sesion = getSession();
        if (!sesion || sesion.role !== 'admin') return false;

        let rosterActual = [];
        let huboCambios = false;
        let confirmarDeleteId = '';
        let confirmarDeleteTimer = null;
        let editingId = '';

        await Swal.fire({
            title: '',
            width: '720px',
            customClass: { popup: 'pb-swal-sheet' },
            html: `
                <div class="pb-modal-header">
                    <div class="pb-modal-head-left">
                        <span class="pb-modal-head-icon"><i class="fas fa-users-cog"></i></span>
                        <div>
                            <h3 class="pb-modal-head-title">Gestionar Supervisores</h3>
                            <p class="pb-modal-head-sub">Controla quién tiene acceso autorizado al módulo de supervisión</p>
                        </div>
                    </div>
                    <button type="button" class="pb-modal-close-btn" data-pb-close aria-label="Cerrar">
                        <i class="fas fa-times"></i>
                    </button>
                </div>

                <div class="pb-modal-body">
                    <div class="pb-sup-section-card">
                        <div class="pb-sup-kicker">Agregar supervisor autorizado</div>
                        <div class="pb-sup-grid-2">
                            <input id="pbNewSupNombre" class="pb-sup-input" type="text" maxlength="80" placeholder="Nombre completo">
                            <input id="pbNewSupEmail" class="pb-sup-input" type="email" maxlength="120" placeholder="Correo (ej. usuario@grupomacdel.com)">
                        </div>
                        <div class="pb-sup-grid-pass">
                            <div class="pb-sup-pwd-box">
                                <input id="pbNewSupPass" class="pb-sup-input" type="password" maxlength="64" placeholder="Contraseña inicial (opcional, mín. 6 car.)">
                                <button type="button" id="pbToggleNewSupPass" class="pb-sup-eye-btn" aria-label="Mostrar contraseña">
                                    <i class="fas fa-eye"></i>
                                </button>
                            </div>
                            <button type="button" id="pbBtnAddSup" class="pb-sup-btn-primary">
                                <i class="fas fa-user-plus"></i>
                                <span>Agregar</span>
                            </button>
                        </div>
                        <div class="pb-sup-hint">
                            Solo los correos registrados aquí pueden entrar. Si defines una contraseña inicial, el supervisor entra directo y luego puede cambiarla.
                        </div>
                    </div>

                    <div id="pbGestSupMsg" class="pb-sup-alert" role="status"></div>

                    <div class="pb-sup-list-head">
                        <span class="pb-sup-kicker" style="margin:0;">Supervisores y correos autorizados</span>
                        <span id="pbGestSupCount" class="pb-sup-list-count">Cargando...</span>
                    </div>

                    <div id="pbGestSupLista" class="pb-sup-list">
                        <div class="pb-sup-state-msg">
                            <i class="fas fa-spinner fa-spin" style="margin-right:6px;"></i>Por favor espera un momento...
                        </div>
                    </div>
                </div>
            `,
            showConfirmButton: true,
            confirmButtonText: 'Listo',
            confirmButtonColor: '#1d4ed8',
            showCancelButton: false,
            didOpen: () => {
                const msgEl = document.getElementById('pbGestSupMsg');
                const listaEl = document.getElementById('pbGestSupLista');
                const countEl = document.getElementById('pbGestSupCount');
                const inputNombre = document.getElementById('pbNewSupNombre');
                const inputEmail = document.getElementById('pbNewSupEmail');
                const inputPass = document.getElementById('pbNewSupPass');
                const btnToggleNewPass = document.getElementById('pbToggleNewSupPass');
                const btnAdd = document.getElementById('pbBtnAddSup');

                document.querySelector('[data-pb-close]')?.addEventListener('click', () => Swal.close());

                btnToggleNewPass?.addEventListener('click', () => {
                    if (!inputPass) return;
                    const show = inputPass.type === 'password';
                    inputPass.type = show ? 'text' : 'password';
                    btnToggleNewPass.innerHTML = show ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
                });

                function mostrarMsg(texto, tipo = 'ok') {
                    if (!msgEl) return;
                    msgEl.textContent = texto;
                    msgEl.style.display = 'block';
                    msgEl.classList.remove('is-ok', 'is-err');
                    msgEl.classList.add(tipo === 'err' ? 'is-err' : 'is-ok');
                }

                function ocultarMsg() {
                    if (msgEl) {
                        msgEl.style.display = 'none';
                        msgEl.classList.remove('is-ok', 'is-err');
                    }
                }

                function notificarCambio(activos) {
                    huboCambios = true;
                    if (typeof onChanged === 'function') {
                        try { onChanged(aplicarAdminsSiCorresponde(activos || getCachedSupervisores())); } catch (e) {}
                    }
                }

                function renderLista() {
                    if (!listaEl) return;
                    const activosCnt = rosterActual.filter(s => s.estado === 'Activo').length;
                    const deshabCnt = rosterActual.length - activosCnt;
                    const sinCorreoCnt = rosterActual.filter(s => !s.email).length;
                    if (countEl) {
                        countEl.textContent =
                            `${activosCnt} activo${activosCnt === 1 ? '' : 's'}` +
                            (deshabCnt > 0 ? ` · ${deshabCnt} deshabilitado${deshabCnt === 1 ? '' : 's'}` : '') +
                            (sinCorreoCnt > 0 ? ` · ${sinCorreoCnt} pendiente correo` : '');
                    }
                    if (!rosterActual.length) {
                        listaEl.innerHTML = `<div class="pb-sup-state-msg">No hay supervisores registrados.</div>`;
                        return;
                    }
                    listaEl.innerHTML = rosterActual.map((sup) => {
                        const activo = sup.estado === 'Activo';
                        const nomEsc = escapeHtml(sup.nombre);
                        const idEsc = escapeHtml(sup.id);
                        const uidEsc = escapeHtml(sup.linkedUid || '');
                        const emailEsc = escapeHtml(sup.email || '');
                        const iniciales = escapeHtml(obtenerInicialesSup(sup.nombre));
                        const isConfirmDel = confirmarDeleteId === sup.id;
                        const isEditing = editingId === sup.id;

                        const emailHtml = sup.email
                            ? `<div class="pb-sup-person-email">${emailEsc}</div>`
                            : `<div class="pb-sup-person-email is-pending"><i class="fas fa-clock" style="margin-right:4px;"></i>Correo pendiente (aún no puede iniciar sesión)</div>`;

                        const editPanel = isEditing ? `
                            <div class="pb-sup-edit-box">
                                <div class="pb-sup-grid-2" style="margin-bottom:0;">
                                    <div class="pb-sup-field" style="margin-bottom:0;">
                                        <label for="pbEditEmail_${idEsc}">Correo autorizado</label>
                                        <input type="email" id="pbEditEmail_${idEsc}" class="pb-sup-input" value="${emailEsc}" placeholder="usuario@grupomacdel.com">
                                    </div>
                                    <div class="pb-sup-field" style="margin-bottom:0;">
                                        <label for="pbEditPass_${idEsc}">Contraseña inicial (opcional)</label>
                                        <div class="pb-sup-pwd-box">
                                            <input type="password" id="pbEditPass_${idEsc}" class="pb-sup-input" placeholder="Mín. 6 caracteres">
                                            <button type="button" class="pb-sup-eye-btn" data-action="toggle-edit-eye" data-id="${idEsc}" aria-label="Mostrar">
                                                <i class="fas fa-eye"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                <div class="pb-sup-edit-footer">
                                    <div class="pb-sup-edit-footer-left">
                                        <button type="button" class="pb-sup-btn-primary" style="padding:6px 12px; font-size:0.78rem;" data-action="save-edit" data-id="${idEsc}" data-nombre="${nomEsc}" data-email="${emailEsc}" data-estado="${activo ? 'Activo' : 'Deshabilitado'}">
                                            <i class="fas fa-save"></i><span>Guardar acceso</span>
                                        </button>
                                        <button type="button" class="pb-sup-act-btn" data-action="cancel-edit">
                                            Cancelar
                                        </button>
                                    </div>
                                    ${sup.email ? `
                                    <button type="button" class="pb-sup-act-btn is-brand" data-action="reset-pwd" data-email="${emailEsc}" data-nombre="${nomEsc}">
                                        <i class="fas fa-paper-plane"></i><span>Enviar enlace de clave</span>
                                    </button>` : ''}
                                </div>
                            </div>
                        ` : '';

                        const fotoSup = normalizarUrlFotoPerfil(sup.photoUrl || obtenerFotoSupervisor(sup.nombre));
                        const avatarInner = fotoSup
                            ? `<img src="${escapeHtml(fotoSup)}" alt="${nomEsc}" referrerpolicy="no-referrer" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='inline-flex';"><span class="pb-sup-avatar-initials" style="display:none;">${iniciales}</span>`
                            : `<span class="pb-sup-avatar-initials">${iniciales}</span>`;

                        return `
                            <div class="pb-sup-row">
                                <div class="pb-sup-row-main">
                                    <div class="pb-sup-person">
                                        <span class="pb-sup-avatar ${activo ? '' : 'is-disabled'}">${avatarInner}</span>
                                        <div class="pb-sup-person-info">
                                            <div class="pb-sup-person-top">
                                                <span class="pb-sup-person-name ${activo ? '' : 'is-disabled'}">${nomEsc}</span>
                                                <span class="pb-sup-status-txt ${activo ? 'is-active' : 'is-disabled'}">· ${activo ? 'Activo' : 'Deshabilitado'}</span>
                                            </div>
                                            ${emailHtml}
                                        </div>
                                    </div>
                                    <div class="pb-sup-row-actions">
                                        <button type="button" class="pb-sup-act-btn is-brand ${isEditing ? 'is-open' : ''}" data-action="edit" data-id="${idEsc}">
                                            <i class="fas fa-key"></i><span>${sup.email ? 'Correo / Clave' : 'Asignar correo'}</span>
                                        </button>
                                        <button type="button" class="pb-sup-act-btn ${activo ? 'is-warn' : 'is-ok'}" data-action="toggle" data-id="${idEsc}" data-nombre="${nomEsc}" data-email="${emailEsc}" data-uid="${uidEsc}" data-next="${activo ? 'Deshabilitado' : 'Activo'}">
                                            <i class="fas ${activo ? 'fa-user-slash' : 'fa-user-check'}"></i><span>${activo ? 'Deshabilitar' : 'Habilitar'}</span>
                                        </button>
                                        <button type="button" class="pb-sup-act-btn is-danger ${isConfirmDel ? 'is-confirm' : ''}" data-action="delete" data-id="${idEsc}" data-nombre="${nomEsc}" data-email="${emailEsc}" data-uid="${uidEsc}">
                                            <i class="fas fa-trash-alt"></i><span>${isConfirmDel ? 'Confirmar' : 'Eliminar'}</span>
                                        </button>
                                    </div>
                                </div>
                                ${editPanel}
                            </div>
                        `;
                    }).join('');
                }

                async function cargarListaInicial() {
                    try {
                        rosterActual = await obtenerSupervisoresAdminAPI();
                        renderLista();
                    } catch (err) {
                        if (countEl) countEl.textContent = 'Error';
                        if (listaEl) listaEl.innerHTML = `<div class="pb-sup-state-msg is-err">${escapeHtml(err.message || 'No se pudo cargar.')}</div>`;
                    }
                }

                async function manejarAgregar() {
                    ocultarMsg();
                    const nombre = (inputNombre?.value || '').trim();
                    const email = (inputEmail?.value || '').trim();
                    const passwordInicial = inputPass?.value || '';
                    if (nombre.length < 2) {
                        mostrarMsg('Ingresa un nombre válido (mínimo 2 caracteres).', 'err');
                        inputNombre?.focus();
                        return;
                    }
                    if (!email || !email.includes('@')) {
                        mostrarMsg('Ingresa el correo autorizado del supervisor (ej. usuario@grupomacdel.com).', 'err');
                        inputEmail?.focus();
                        return;
                    }
                    if (passwordInicial && passwordInicial.length < 6) {
                        mostrarMsg('La contraseña inicial debe tener al menos 6 caracteres.', 'err');
                        inputPass?.focus();
                        return;
                    }
                    btnAdd.disabled = true;
                    const orig = btnAdd.innerHTML;
                    btnAdd.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                    try {
                        const data = await agregarSupervisorAPI({ nombre, email, passwordInicial });
                        rosterActual = data.supervisores || [];
                        inputNombre.value = '';
                        inputEmail.value = '';
                        if (inputPass) inputPass.value = '';
                        renderLista();
                        if (data.provision && data.provision.created) {
                            mostrarMsg(`Supervisor "${nombre}" agregado con acceso y contraseña inicial listos.`, 'ok');
                        } else if (data.provision && data.provision.alreadyExists) {
                            mostrarMsg(`Supervisor "${nombre}" autorizado. Su correo ya tenía cuenta; puede ingresar o usar "¿Olvidaste tu contraseña?".`, 'ok');
                        } else {
                            mostrarMsg(`Supervisor "${nombre}" autorizado. Ya puede ingresar con su correo y definir su contraseña.`, 'ok');
                        }
                        notificarCambio(data.supervisoresActivos);
                    } catch (err) {
                        mostrarMsg(err.message || 'No se pudo agregar el supervisor.', 'err');
                    } finally {
                        btnAdd.disabled = false;
                        btnAdd.innerHTML = orig;
                    }
                }

                btnAdd?.addEventListener('click', manejarAgregar);
                [inputNombre, inputEmail, inputPass].forEach(inp => {
                    inp?.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') { e.preventDefault(); manejarAgregar(); }
                    });
                });

                listaEl?.addEventListener('click', async (ev) => {
                    const btn = ev.target.closest('button[data-action]');
                    if (!btn) return;
                    const action = btn.getAttribute('data-action');
                    const id = btn.getAttribute('data-id') || '';
                    const nombre = btn.getAttribute('data-nombre') || '';
                    const email = btn.getAttribute('data-email') || '';
                    const linkedUid = btn.getAttribute('data-uid') || '';
                    ocultarMsg();

                    if (action === 'edit') {
                        editingId = (editingId === id) ? '' : id;
                        renderLista();
                        if (editingId) {
                            setTimeout(() => document.getElementById(`pbEditEmail_${id}`)?.focus(), 40);
                        }
                        return;
                    }

                    if (action === 'cancel-edit') {
                        editingId = '';
                        renderLista();
                        return;
                    }

                    if (action === 'toggle-edit-eye') {
                        const inp = document.getElementById(`pbEditPass_${id}`);
                        if (inp) {
                            const show = inp.type === 'password';
                            inp.type = show ? 'text' : 'password';
                            btn.innerHTML = show ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
                        }
                        return;
                    }

                    if (action === 'reset-pwd') {
                        btn.disabled = true;
                        const orig = btn.innerHTML;
                        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                        try {
                            await restablecerPasswordCorreo(email);
                            mostrarMsg(`Enlace para crear/restablecer contraseña enviado a ${email}.`, 'ok');
                        } catch (err) {
                            mostrarMsg(err?.message || 'No se pudo enviar el enlace.', 'err');
                        } finally {
                            btn.disabled = false;
                            btn.innerHTML = orig;
                        }
                        return;
                    }

                    if (action === 'save-edit') {
                        const emailNuevo = (document.getElementById(`pbEditEmail_${id}`)?.value || '').trim();
                        const passwordInicial = document.getElementById(`pbEditPass_${id}`)?.value || '';
                        const estado = btn.getAttribute('data-estado') || 'Activo';
                        if (!emailNuevo || !emailNuevo.includes('@')) {
                            mostrarMsg('Ingresa un correo electrónico válido.', 'err');
                            return;
                        }
                        if (passwordInicial && passwordInicial.length < 6) {
                            mostrarMsg('La contraseña inicial debe tener al menos 6 caracteres.', 'err');
                            return;
                        }
                        btn.disabled = true;
                        const orig = btn.innerHTML;
                        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                        try {
                            const data = await actualizarEmailSupervisorAPI({
                                id, nombre, emailActual: email, emailNuevo, passwordInicial, estado
                            });
                            rosterActual = data.supervisores || [];
                            editingId = '';
                            renderLista();
                            if (data.provision && data.provision.created) {
                                mostrarMsg(`Acceso y contraseña inicial activados para ${nombre} (${emailNuevo}).`, 'ok');
                            } else if (data.provision && data.provision.alreadyExists) {
                                mostrarMsg(`Correo guardado para ${nombre}. Esa cuenta ya existía; si necesita cambiar clave, usa "Enviar enlace de clave".`, 'ok');
                            } else {
                                mostrarMsg(`Correo autorizado actualizado para ${nombre} (${emailNuevo}).`, 'ok');
                            }
                            notificarCambio(data.supervisoresActivos);
                        } catch (err) {
                            mostrarMsg(err?.message || 'No se pudo actualizar el acceso.', 'err');
                            btn.disabled = false;
                            btn.innerHTML = orig;
                        }
                        return;
                    }

                    if (action === 'toggle') {
                        const nextEstado = btn.getAttribute('data-next');
                        btn.disabled = true;
                        try {
                            const data = await cambiarEstadoSupervisorAPI({ id, nombre, email, estado: nextEstado, linkedUid });
                            rosterActual = data.supervisores || [];
                            confirmarDeleteId = '';
                            renderLista();
                            mostrarMsg(
                                nextEstado === 'Deshabilitado'
                                    ? `${nombre} fue deshabilitado y ya no podrá ingresar.`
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
                        if (confirmarDeleteId !== id) {
                            confirmarDeleteId = id;
                            if (confirmarDeleteTimer) clearTimeout(confirmarDeleteTimer);
                            confirmarDeleteTimer = setTimeout(() => {
                                confirmarDeleteId = '';
                                if (document.body.contains(listaEl)) renderLista();
                            }, 4500);
                            renderLista();
                            mostrarMsg(`Haz clic nuevamente en "Confirmar" para eliminar a ${nombre} y revocar su acceso.`, 'err');
                            return;
                        }
                        if (confirmarDeleteTimer) clearTimeout(confirmarDeleteTimer);
                        btn.disabled = true;
                        try {
                            const data = await eliminarSupervisorAPI({ id, nombre, email, linkedUid });
                            rosterActual = data.supervisores || [];
                            confirmarDeleteId = '';
                            if (editingId === id) editingId = '';
                            renderLista();
                            mostrarMsg(`Supervisor "${nombre}" eliminado y acceso revocado.`, 'ok');
                            notificarCambio(data.supervisoresActivos);
                        } catch (err) {
                            mostrarMsg(err.message || 'No se pudo eliminar.', 'err');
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

    // ==================== FOTOS DE PERFIL DE SUPERVISORES (VISTA ADMIN) ====================
    function normalizarUrlFotoPerfil(url) {
        const u = String(url || '').trim();
        if (!u || !/^https?:\/\//i.test(u)) return '';
        const m1 = u.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i);
        const m2 = u.match(/[?&]id=([^&#]+)/i);
        const fileId = (m1 && m1[1]) || (/drive\.google\.com/i.test(u) && m2 && m2[1]) || '';
        if (fileId) return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w160`;
        return u;
    }

    function obtenerMapaFotosLocal() {
        if (window.SUPERVISION_FB && typeof window.SUPERVISION_FB.leerCacheFotosSupervisores === 'function') {
            return window.SUPERVISION_FB.leerCacheFotosSupervisores() || {};
        }
        try {
            const raw = localStorage.getItem('pibrisa_sup_photos_v1');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.map && typeof parsed.map === 'object') return parsed.map;
            }
        } catch (e) {}
        return {};
    }

    function obtenerFotoSupervisor(nombre) {
        const key = String(nombre || '').trim().toLowerCase();
        if (!key) return '';
        const map = obtenerMapaFotosLocal();
        if (map[key]) return normalizarUrlFotoPerfil(map[key]);
        const ses = getSession();
        if (ses && ses.photoUrl) {
            const sesNom = String(ses.role === 'admin' ? (ses.displayName || '') : (ses.supervisor || '')).trim().toLowerCase();
            if (sesNom && sesNom === key) return normalizarUrlFotoPerfil(ses.photoUrl);
        }
        return '';
    }

    async function sincronizarFotosSupervisoresAdmin(forzarRed = false) {
        const ses = getSession();
        if (!ses || ses.role !== 'admin') return obtenerMapaFotosLocal();
        if (window.SUPERVISION_FB && typeof window.SUPERVISION_FB.obtenerMapaFotosSupervisores === 'function') {
            try {
                return await window.SUPERVISION_FB.obtenerMapaFotosSupervisores(forzarRed);
            } catch (e) {}
        }
        return obtenerMapaFotosLocal();
    }

    function renderAvatarSupervisorHtml(nombre, opts = {}) {
        const cleanName = String(nombre || '').trim() || 'Sin asignar';
        const size = ['xs', 'sm', 'md', 'lg'].includes(opts.size) ? opts.size : 'sm';
        const extraClass = opts.extraClass ? ` ${String(opts.extraClass).trim()}` : '';
        const showName = opts.showName !== false;
        const iniciales = escapeHtml(obtenerInicialesSup(cleanName));
        const nameEsc = escapeHtml(cleanName);
        const fotoUrl = normalizarUrlFotoPerfil(opts.photoUrl || obtenerFotoSupervisor(cleanName));

        const inner = fotoUrl
            ? `<img src="${escapeHtml(fotoUrl)}" alt="${nameEsc}" referrerpolicy="no-referrer" loading="lazy" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='inline-flex';"><span class="pb-sup-avatar-initials" style="display:none;">${iniciales}</span>`
            : `<span class="pb-sup-avatar-initials">${iniciales}</span>`;

        const avatarSpan = `<span class="pb-sup-inline-avatar is-${size}${extraClass}" title="${nameEsc}">${inner}</span>`;
        if (!showName) return avatarSpan;
        const labelHtml = opts.nameHtml !== undefined && opts.nameHtml !== null && opts.nameHtml !== ''
            ? opts.nameHtml
            : `<span class="pb-sup-inline-name">${nameEsc}</span>`;
        return `<span class="pb-sup-inline-person">${avatarSpan}${labelHtml}</span>`;
    }

    // Compatibilidad con llamadas legadas
    function prefetchAgendaMesActual() { return Promise.resolve(null); }
    function getCachedAgenda() { return null; }
    function setCachedAgenda() {}
    function clearAgendaCache() {}

    return {
        getSession,
        saveSession,
        updateSessionPhotoUrl,
        syncPageSessionSignature,
        clearSession,
        cerrarSesionCompleta,
        ensureFirebaseSession,
        iniciarSesionGoogle,
        iniciarSesionCorreo,
        activarCuentaAutorizada,
        registrarCuentaCorreo: activarCuentaAutorizada,
        cambiarPasswordPropia,
        restablecerPasswordCorreo,
        getPageSnapshotCache,
        setPageSnapshotCache,
        clearPageSnapshotCaches,
        getSupervisores,
        getCachedSupervisores,
        setCachedSupervisores,
        cargarSupervisoresActivosAPI,
        obtenerSupervisoresAdminAPI,
        agregarSupervisorAPI,
        actualizarEmailSupervisorAPI,
        cambiarEstadoSupervisorAPI,
        eliminarSupervisorAPI,
        getCachedAgenda,
        setCachedAgenda,
        clearAgendaCache,
        getCachedProyectos,
        setCachedProyectos,
        prefetchAgendaMesActual,
        abrirModalLogin,
        abrirModalCambiarPassword,
        abrirModalGestionSupervisores,
        normalizarUrlFotoPerfil,
        obtenerFotoSupervisor,
        sincronizarFotosSupervisoresAdmin,
        renderAvatarSupervisorHtml
    };
})();
