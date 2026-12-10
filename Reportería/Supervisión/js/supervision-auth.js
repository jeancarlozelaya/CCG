// =========================================================================
// SESIÓN DE SUPERVISORES (Pisos Brillantes — Firebase Auth + Firestore)
// Compartido entre Menú de Supervisión, Reporte, Programación, Hallazgos y Datos
// =========================================================================

window.SUPERVISION_AUTH = (function () {
    const STORAGE_KEY = 'pibrisa_sup_session_v2';
    const SUPERVISORES_CACHE_KEY = 'pibrisa_sup_roster_v2';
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

    function getCachedSupervisores() {
        try {
            const raw = localStorage.getItem(SUPERVISORES_CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.activos) && parsed.activos.length) {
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
                if (k && k.startsWith(PAGE_SNAP_PREFIX)) keys.push(k);
            }
            keys.forEach(k => sessionStorage.removeItem(k));
        } catch (e) {}
    }

    function getSession() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.uid || !parsed.role || !parsed.supervisor) return null;
            return parsed;
        } catch (e) {
            return null;
        }
    }

    function saveSession(data) {
        try {
            if (!data || !data.uid) return;
            const serialized = JSON.stringify({
                uid: data.uid,
                token: data.token || `fb:${data.uid}`,
                role: data.role,
                supervisor: data.supervisor,
                displayName: data.displayName || data.supervisor,
                email: data.email || ''
            });
            localStorage.setItem(STORAGE_KEY, serialized);
            sessionStorage.setItem(STORAGE_KEY, serialized);
        } catch (e) {}
    }

    function clearSession() {
        try {
            localStorage.removeItem(STORAGE_KEY);
            sessionStorage.removeItem(STORAGE_KEY);
            clearPageSnapshotCaches();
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
                return getSession();
            }
            localStorage.removeItem(STORAGE_KEY);
            sessionStorage.removeItem(STORAGE_KEY);
            return null;
        } catch (err) {
            console.warn('Error verificando sesión Firebase:', err);
            return null;
        }
    }

    async function pedirNombreSupervisorPrimerIngreso(supervisoresActivos, displayName) {
        const opciones = (supervisoresActivos || [])
            .map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
            .join('');

        const res = await Swal.fire({
            title: 'Vincula tu perfil de supervisor',
            html: `
                <div style="text-align:left; font-size:0.92rem;">
                    <p style="margin:0 0 12px; color:#64748b;">
                        Es tu primer ingreso con Google. Selecciona tu nombre en la lista o escríbelo para asociar tus supervisiones y hallazgos.
                    </p>
                    <div style="margin-bottom:10px;">
                        <label for="pbFirstSupSelect" style="display:block;font-weight:600;margin-bottom:4px;">Supervisor registrado</label>
                        <select id="pbFirstSupSelect" class="swal2-select" style="width:100%;margin:0;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:0.94rem;">
                            <option value="">Seleccionar de la lista...</option>
                            ${opciones}
                        </select>
                    </div>
                    <div>
                        <label for="pbFirstSupCustom" style="display:block;font-weight:600;margin-bottom:4px;">O escribe tu nombre completo</label>
                        <input id="pbFirstSupCustom" type="text" class="swal2-input" value="${escapeHtml(displayName || '')}" placeholder="Ej. Juan Pérez" style="width:100%;margin:0;padding:8px 12px;height:auto;font-size:0.94rem;">
                    </div>
                </div>
            `,
            confirmButtonText: 'Continuar',
            confirmButtonColor: '#2563eb',
            showCancelButton: true,
            cancelButtonText: 'Cancelar',
            allowOutsideClick: false,
            preConfirm: () => {
                const sel = (document.getElementById('pbFirstSupSelect')?.value || '').trim();
                const custom = (document.getElementById('pbFirstSupCustom')?.value || '').trim();
                const elegido = sel || custom;
                if (elegido.length < 2) {
                    Swal.showValidationMessage('Selecciona o escribe tu nombre completo.');
                    return false;
                }
                return elegido;
            }
        });

        if (!res.isConfirmed || !res.value) {
            clearSession();
            return null;
        }
        const ses = await window.SUPERVISION_FB.completarRegistroSupervisor(res.value);
        saveSession(ses);
        return getSession();
    }

    async function iniciarSesionGoogle({ supervisorSeleccionado = '' } = {}) {
        if (!window.SUPERVISION_FB) {
            throw new Error('Firebase no está disponible en esta página.');
        }
        const res = await window.SUPERVISION_FB.iniciarSesionGoogle({ supervisorSeleccionado });
        if (res && res.needsSupervisorSelection) {
            return await pedirNombreSupervisorPrimerIngreso(res.supervisoresActivos, res.user?.displayName || '');
        }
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
        if (res && res.needsSupervisorSelection) {
            return await pedirNombreSupervisorPrimerIngreso(res.supervisoresActivos, res.user?.displayName || '');
        }
        saveSession(res);
        return getSession();
    }

    async function registrarCuentaCorreo({ email = '', password = '', nombreSupervisor = '' } = {}) {
        if (!window.SUPERVISION_FB) {
            throw new Error('Firebase no está disponible en esta página.');
        }
        const res = await window.SUPERVISION_FB.registrarCuentaCorreo({ email, password, nombreSupervisor });
        if (res && res.needsEmailVerification) {
            await mostrarAvisoVerificacionAdmin(res.email);
            return null;
        }
        saveSession(res);
        return getSession();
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

    async function agregarSupervisorAPI({ nombre }) {
        const data = await window.SUPERVISION_FB.agregarSupervisor(nombre);
        if (Array.isArray(data.supervisoresActivos)) setCachedSupervisores(data.supervisoresActivos);
        return data;
    }

    async function cambiarEstadoSupervisorAPI({ id, nombre, estado, linkedUid }) {
        const data = await window.SUPERVISION_FB.cambiarEstadoSupervisor({ id, nombre, estado, linkedUid });
        if (Array.isArray(data.supervisoresActivos)) setCachedSupervisores(data.supervisoresActivos);
        return data;
    }

    async function eliminarSupervisorAPI({ id, nombre }) {
        const data = await window.SUPERVISION_FB.eliminarSupervisor({ id, nombre });
        if (Array.isArray(data.supervisoresActivos)) setCachedSupervisores(data.supervisoresActivos);
        return data;
    }

    async function abrirModalLogin({ onSuccess, allowCancel = true } = {}) {
        let sesionResultado = null;
        let avisoVerificacionEmail = '';
        let pendienteSeleccion = null;

        const isDark = document.documentElement.classList.contains('modo-oscuro');
        const cText = isDark ? '#f1f5f9' : '#0f172a';
        const cMuted = isDark ? '#94a3b8' : '#64748b';
        const cBorder = isDark ? '#334155' : '#cbd5e1';
        const cInputBg = isDark ? '#0f172a' : '#ffffff';
        const cTabBg = isDark ? '#1e293b' : '#f1f5f9';
        const cTabActiveBg = isDark ? '#2563eb' : '#ffffff';
        const cTabActiveColor = isDark ? '#ffffff' : '#0f172a';

        const supervisoresLista = getCachedSupervisores();
        const opcionesSup = supervisoresLista
            .map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
            .join('');

        await Swal.fire({
            title: 'Iniciar sesión',
            width: '440px',
            html: `
                <div style="text-align:left; font-size:0.9rem; color:${cText};">
                    <p style="margin:0 0 12px; color:${cMuted}; font-size:0.86rem; text-align:center; line-height:1.45;">
                        Accede con tu correo corporativo (<strong>@grupomacdel.com</strong>) o con tu cuenta de Google.
                    </p>

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:4px; padding:4px; border-radius:10px; background:${cTabBg}; margin-bottom:14px;">
                        <button type="button" id="pbTabLogin" style="padding:8px 10px; border:none; border-radius:8px; font-weight:700; font-size:0.85rem; cursor:pointer; background:${cTabActiveBg}; color:${cTabActiveColor}; box-shadow:0 1px 3px rgba(0,0,0,0.08);">
                            Ingresar
                        </button>
                        <button type="button" id="pbTabRegister" style="padding:8px 10px; border:none; border-radius:8px; font-weight:600; font-size:0.85rem; cursor:pointer; background:transparent; color:${cMuted};">
                            Crear cuenta
                        </button>
                    </div>

                    <div id="pbModalRegisterFields" style="display:none; margin-bottom:10px;">
                        <label for="pbModalSupSelect" style="display:block; font-weight:600; font-size:0.82rem; margin-bottom:4px;">Tu nombre de supervisor</label>
                        <select id="pbModalSupSelect" style="width:100%; padding:9px 10px; border-radius:8px; border:1px solid ${cBorder}; background:${cInputBg}; color:${cText}; font-size:0.9rem; margin-bottom:6px;">
                            <option value="">Seleccionar de la lista...</option>
                            ${opcionesSup}
                        </select>
                        <input id="pbModalSupCustom" type="text" maxlength="80" placeholder="O escribe tu nombre completo (si no sales en la lista)"
                            style="width:100%; padding:9px 10px; border-radius:8px; border:1px solid ${cBorder}; background:${cInputBg}; color:${cText}; font-size:0.88rem; box-sizing:border-box;">
                    </div>

                    <div style="margin-bottom:10px;">
                        <label for="pbModalEmail" style="display:block; font-weight:600; font-size:0.82rem; margin-bottom:4px;">Correo electrónico</label>
                        <input id="pbModalEmail" type="email" autocomplete="username" placeholder="nombre@grupomacdel.com"
                            style="width:100%; padding:10px 12px; border-radius:8px; border:1px solid ${cBorder}; background:${cInputBg}; color:${cText}; font-size:0.92rem; box-sizing:border-box;">
                    </div>

                    <div style="margin-bottom:8px;">
                        <label for="pbModalPass" style="display:block; font-weight:600; font-size:0.82rem; margin-bottom:4px;">Contraseña</label>
                        <div style="position:relative; display:flex; align-items:center;">
                            <input id="pbModalPass" type="password" autocomplete="current-password" placeholder="Mínimo 6 caracteres"
                                style="width:100%; padding:10px 40px 10px 12px; border-radius:8px; border:1px solid ${cBorder}; background:${cInputBg}; color:${cText}; font-size:0.92rem; box-sizing:border-box;">
                            <button type="button" id="pbModalTogglePass" aria-label="Mostrar u ocultar contraseña"
                                style="position:absolute; right:8px; background:none; border:none; color:${cMuted}; cursor:pointer; padding:6px; font-size:0.95rem;">
                                <i class="fas fa-eye"></i>
                            </button>
                        </div>
                    </div>

                    <div id="pbModalForgotWrap" style="text-align:right; margin-bottom:12px;">
                        <button type="button" id="pbBtnForgotPass" style="background:none; border:none; color:#2563eb; font-size:0.8rem; font-weight:600; cursor:pointer; padding:2px 0;">
                            ¿Olvidaste tu contraseña?
                        </button>
                    </div>

                    <button type="button" id="pbBtnEmailSubmitModal"
                        style="width:100%; padding:11px 16px; border-radius:10px; border:none; background:#2563eb; color:#ffffff; font-weight:700; font-size:0.95rem; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:8px;">
                        <i class="fas fa-sign-in-alt"></i>
                        <span>Ingresar con correo</span>
                    </button>

                    <div id="pbModalAuthMsg" style="display:none; margin-top:10px; padding:8px 10px; border-radius:8px; font-size:0.83rem; line-height:1.4;"></div>

                    <div style="display:flex; align-items:center; gap:10px; margin:14px 0 12px; color:${cMuted}; font-size:0.78rem;">
                        <span style="flex:1; height:1px; background:${cBorder};"></span>
                        <span>o continúa con</span>
                        <span style="flex:1; height:1px; background:${cBorder};"></span>
                    </div>

                    <button type="button" id="pbBtnGoogleLoginModal"
                        style="width:100%; padding:10px 16px; border-radius:10px; border:1px solid ${cBorder}; background:${cInputBg}; color:${cText}; font-weight:600; font-size:0.92rem; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:10px;">
                        <i class="fab fa-google" style="color:#ea4335; font-size:1rem;"></i>
                        <span>Continuar con Google</span>
                    </button>
                </div>
            `,
            showConfirmButton: false,
            showCancelButton: allowCancel,
            cancelButtonText: 'Cancelar',
            allowOutsideClick: allowCancel,
            didOpen: () => {
                let modo = 'login';
                const tabLogin = document.getElementById('pbTabLogin');
                const tabReg = document.getElementById('pbTabRegister');
                const regFields = document.getElementById('pbModalRegisterFields');
                const forgotWrap = document.getElementById('pbModalForgotWrap');
                const supSelect = document.getElementById('pbModalSupSelect');
                const supCustom = document.getElementById('pbModalSupCustom');
                const emailInput = document.getElementById('pbModalEmail');
                const passInput = document.getElementById('pbModalPass');
                const btnTogglePass = document.getElementById('pbModalTogglePass');
                const btnForgot = document.getElementById('pbBtnForgotPass');
                const btnSubmit = document.getElementById('pbBtnEmailSubmitModal');
                const btnGoogle = document.getElementById('pbBtnGoogleLoginModal');
                const msgEl = document.getElementById('pbModalAuthMsg');

                function showMsg(texto, tipo = 'err') {
                    if (!msgEl) return;
                    msgEl.textContent = texto;
                    msgEl.style.display = 'block';
                    if (tipo === 'ok') {
                        msgEl.style.background = isDark ? 'rgba(16,185,129,0.18)' : '#ecfdf5';
                        msgEl.style.color = isDark ? '#6ee7b7' : '#047857';
                    } else {
                        msgEl.style.background = isDark ? 'rgba(239,68,68,0.18)' : '#fef2f2';
                        msgEl.style.color = isDark ? '#fca5a5' : '#b91c1c';
                    }
                }
                function hideMsg() {
                    if (msgEl) { msgEl.style.display = 'none'; msgEl.textContent = ''; }
                }

                function setModo(nextModo) {
                    modo = nextModo;
                    hideMsg();
                    const esReg = modo === 'register';
                    if (regFields) regFields.style.display = esReg ? 'block' : 'none';
                    if (forgotWrap) forgotWrap.style.display = esReg ? 'none' : 'block';
                    if (passInput) passInput.setAttribute('autocomplete', esReg ? 'new-password' : 'current-password');
                    if (tabLogin) {
                        tabLogin.style.background = esReg ? 'transparent' : cTabActiveBg;
                        tabLogin.style.color = esReg ? cMuted : cTabActiveColor;
                        tabLogin.style.fontWeight = esReg ? '600' : '700';
                        tabLogin.style.boxShadow = esReg ? 'none' : '0 1px 3px rgba(0,0,0,0.08)';
                    }
                    if (tabReg) {
                        tabReg.style.background = esReg ? cTabActiveBg : 'transparent';
                        tabReg.style.color = esReg ? cTabActiveColor : cMuted;
                        tabReg.style.fontWeight = esReg ? '700' : '600';
                        tabReg.style.boxShadow = esReg ? '0 1px 3px rgba(0,0,0,0.08)' : 'none';
                    }
                    if (btnSubmit) {
                        btnSubmit.innerHTML = esReg
                            ? '<i class="fas fa-user-plus"></i><span>Crear cuenta</span>'
                            : '<i class="fas fa-sign-in-alt"></i><span>Ingresar con correo</span>';
                    }
                }

                tabLogin?.addEventListener('click', () => setModo('login'));
                tabReg?.addEventListener('click', () => setModo('register'));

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
                        showMsg('Ingresa tu correo electrónico válido.', 'err');
                        emailInput?.focus();
                        return;
                    }
                    if (password.length < 6) {
                        showMsg('La contraseña debe tener al menos 6 caracteres.', 'err');
                        passInput?.focus();
                        return;
                    }
                    const nombreSup = (supSelect?.value || '').trim() || (supCustom?.value || '').trim();
                    if (modo === 'register') {
                        const esAdminCorreo = window.SUPERVISION_FB?.esEmailAdminBootstrap?.(email);
                        if (!esAdminCorreo && nombreSup.length < 2) {
                            showMsg('Selecciona tu nombre de supervisor o escríbelo arriba.', 'err');
                            supSelect?.focus();
                            return;
                        }
                    }

                    btnSubmit.disabled = true;
                    if (btnGoogle) btnGoogle.disabled = true;
                    btnSubmit.innerHTML = `<i class="fas fa-spinner fa-spin"></i><span>${modo === 'register' ? 'Creando cuenta...' : 'Verificando...'}</span>`;

                    try {
                        const res = modo === 'register'
                            ? await window.SUPERVISION_FB.registrarCuentaCorreo({ email, password, nombreSupervisor: nombreSup })
                            : await window.SUPERVISION_FB.iniciarSesionCorreo({ email, password });

                        if (res && res.needsEmailVerification) {
                            avisoVerificacionEmail = res.email || email;
                            Swal.close();
                            return;
                        }
                        if (res && res.needsSupervisorSelection) {
                            pendienteSeleccion = res;
                            Swal.close();
                            return;
                        }
                        saveSession(res);
                        sesionResultado = getSession();
                        Swal.close();
                    } catch (err) {
                        showMsg(err?.message || 'No se pudo iniciar sesión.', 'err');
                        btnSubmit.disabled = false;
                        if (btnGoogle) btnGoogle.disabled = false;
                        setModo(modo);
                    }
                }

                btnSubmit?.addEventListener('click', ejecutarEmailAuth);
                passInput?.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); ejecutarEmailAuth(); }
                });
                emailInput?.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); passInput?.focus(); }
                });

                btnGoogle?.addEventListener('click', async () => {
                    hideMsg();
                    btnGoogle.disabled = true;
                    if (btnSubmit) btnSubmit.disabled = true;
                    btnGoogle.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Conectando con Google...</span>';
                    try {
                        const res = await window.SUPERVISION_FB.iniciarSesionGoogle({});
                        if (res && res.needsSupervisorSelection) {
                            pendienteSeleccion = res;
                            Swal.close();
                            return;
                        }
                        saveSession(res);
                        sesionResultado = getSession();
                        Swal.close();
                    } catch (err) {
                        showMsg(err?.message || 'No se pudo iniciar sesión con Google.', 'err');
                        btnGoogle.disabled = false;
                        if (btnSubmit) btnSubmit.disabled = false;
                        btnGoogle.innerHTML = '<i class="fab fa-google" style="color:#ea4335; font-size:1rem;"></i><span>Continuar con Google</span>';
                    }
                });

                setTimeout(() => emailInput?.focus(), 60);
            }
        });

        if (avisoVerificacionEmail) {
            await mostrarAvisoVerificacionAdmin(avisoVerificacionEmail);
            return null;
        }
        if (pendienteSeleccion) {
            sesionResultado = await pedirNombreSupervisorPrimerIngreso(
                pendienteSeleccion.supervisoresActivos,
                pendienteSeleccion.user?.displayName || ''
            );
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

        const isDark = document.documentElement.classList.contains('modo-oscuro');
        const cBgCard = isDark ? '#1e293b' : '#f8fafc';
        const cBorder = isDark ? '#334155' : '#e2e8f0';
        const cText = isDark ? '#f1f5f9' : '#0f172a';
        const cMuted = isDark ? '#94a3b8' : '#64748b';
        const cInputBg = isDark ? '#0f172a' : '#ffffff';

        let rosterActual = [];
        let huboCambios = false;
        let confirmarDeleteId = '';
        let confirmarDeleteTimer = null;

        await Swal.fire({
            title: 'Gestionar Supervisores',
            width: '620px',
            html: `
                <div style="text-align:left; font-size:0.9rem; color:${cText};">
                    <div style="background:${cBgCard}; border:1px solid ${cBorder}; border-radius:12px; padding:12px; margin-bottom:12px;">
                        <div style="font-weight:700; font-size:0.82rem; margin-bottom:8px; color:${cMuted}; text-transform:uppercase; letter-spacing:0.03em;">
                            Agregar nuevo supervisor
                        </div>
                        <div style="display:grid; grid-template-columns:1fr auto; gap:8px; align-items:center;">
                            <input id="pbNewSupNombre" type="text" maxlength="80" placeholder="Nombre completo del supervisor"
                                style="width:100%; padding:8px 10px; border-radius:8px; border:1px solid ${cBorder}; background:${cInputBg}; color:${cText}; font-size:0.9rem;">
                            <button type="button" id="pbBtnAddSup"
                                style="padding:8px 14px; border:none; border-radius:8px; background:#2563eb; color:#ffffff; font-weight:600; font-size:0.88rem; cursor:pointer; white-space:nowrap;">
                                <i class="fas fa-user-plus" style="margin-right:5px;"></i>Agregar
                            </button>
                        </div>
                    </div>

                    <div id="pbGestSupMsg" style="display:none; padding:8px 12px; border-radius:8px; font-size:0.84rem; font-weight:600; margin-bottom:10px;"></div>

                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="font-weight:700; font-size:0.82rem; color:${cMuted}; text-transform:uppercase; letter-spacing:0.03em;">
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
                        const idEsc = escapeHtml(sup.id);
                        const uidEsc = escapeHtml(sup.linkedUid || '');
                        const badgeBg = activo ? (isDark ? 'rgba(16,185,129,0.2)' : '#dcfce7') : (isDark ? 'rgba(245,158,11,0.2)' : '#fef3c7');
                        const badgeCol = activo ? (isDark ? '#6ee7b7' : '#15803d') : (isDark ? '#fcd34d' : '#b45309');
                        const isConfirmDel = confirmarDeleteId === sup.id;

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
                                        <button type="button" data-action="toggle" data-id="${idEsc}" data-nombre="${nomEsc}" data-uid="${uidEsc}" data-next="${activo ? 'Deshabilitado' : 'Activo'}"
                                            style="padding:5px 9px; border-radius:7px; border:1px solid ${cBorder}; background:${cBgCard}; color:${activo ? '#d97706' : '#059669'}; font-size:0.78rem; font-weight:600; cursor:pointer;">
                                            <i class="fas ${activo ? 'fa-user-slash' : 'fa-user-check'}" style="margin-right:4px;"></i>${activo ? 'Deshabilitar' : 'Habilitar'}
                                        </button>
                                        <button type="button" data-action="delete" data-id="${idEsc}" data-nombre="${nomEsc}"
                                            style="padding:5px 9px; border-radius:7px; border:1px solid ${isConfirmDel ? '#dc2626' : cBorder}; background:${isConfirmDel ? '#dc2626' : cBgCard}; color:${isConfirmDel ? '#ffffff' : '#dc2626'}; font-size:0.78rem; font-weight:600; cursor:pointer;">
                                            <i class="fas fa-trash-alt" style="margin-right:4px;"></i>${isConfirmDel ? 'Confirmar' : 'Eliminar'}
                                        </button>
                                    </div>
                                </div>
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
                        if (listaEl) listaEl.innerHTML = `<div style="padding:20px; text-align:center; color:#dc2626;">${escapeHtml(err.message || 'No se pudo cargar.')}</div>`;
                    }
                }

                async function manejarAgregar() {
                    ocultarMsg();
                    const nombre = (inputNombre?.value || '').trim();
                    if (nombre.length < 2) {
                        mostrarMsg('Ingresa un nombre válido (mínimo 2 caracteres).', 'err');
                        inputNombre?.focus();
                        return;
                    }
                    btnAdd.disabled = true;
                    const orig = btnAdd.innerHTML;
                    btnAdd.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
                    try {
                        const data = await agregarSupervisorAPI({ nombre });
                        rosterActual = data.supervisores || [];
                        inputNombre.value = '';
                        renderLista();
                        mostrarMsg(`Supervisor "${nombre}" agregado en tiempo real.`, 'ok');
                        notificarCambio(data.supervisoresActivos);
                    } catch (err) {
                        mostrarMsg(err.message || 'No se pudo agregar el supervisor.', 'err');
                    } finally {
                        btnAdd.disabled = false;
                        btnAdd.innerHTML = orig;
                    }
                }

                btnAdd?.addEventListener('click', manejarAgregar);
                inputNombre?.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); manejarAgregar(); }
                });

                listaEl?.addEventListener('click', async (ev) => {
                    const btn = ev.target.closest('button[data-action]');
                    if (!btn) return;
                    const action = btn.getAttribute('data-action');
                    const id = btn.getAttribute('data-id') || '';
                    const nombre = btn.getAttribute('data-nombre') || '';
                    const linkedUid = btn.getAttribute('data-uid') || '';
                    ocultarMsg();

                    if (action === 'toggle') {
                        const nextEstado = btn.getAttribute('data-next');
                        btn.disabled = true;
                        try {
                            const data = await cambiarEstadoSupervisorAPI({ id, nombre, estado: nextEstado, linkedUid });
                            rosterActual = data.supervisores || [];
                            confirmarDeleteId = '';
                            renderLista();
                            mostrarMsg(
                                nextEstado === 'Deshabilitado'
                                    ? `${nombre} fue deshabilitado.`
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
                            mostrarMsg(`Haz clic nuevamente en "Confirmar" para eliminar a ${nombre}.`, 'err');
                            return;
                        }
                        if (confirmarDeleteTimer) clearTimeout(confirmarDeleteTimer);
                        btn.disabled = true;
                        try {
                            const data = await eliminarSupervisorAPI({ id, nombre });
                            rosterActual = data.supervisores || [];
                            confirmarDeleteId = '';
                            renderLista();
                            mostrarMsg(`Supervisor "${nombre}" eliminado.`, 'ok');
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

    // Compatibilidad con llamadas legadas
    function prefetchAgendaMesActual() { return Promise.resolve(null); }
    function getCachedAgenda() { return null; }
    function setCachedAgenda() {}
    function clearAgendaCache() {}

    return {
        getSession,
        saveSession,
        clearSession,
        cerrarSesionCompleta,
        ensureFirebaseSession,
        iniciarSesionGoogle,
        iniciarSesionCorreo,
        registrarCuentaCorreo,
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
        cambiarEstadoSupervisorAPI,
        eliminarSupervisorAPI,
        getCachedAgenda,
        setCachedAgenda,
        clearAgendaCache,
        getCachedProyectos,
        setCachedProyectos,
        prefetchAgendaMesActual,
        abrirModalLogin,
        abrirModalGestionSupervisores
    };
})();
