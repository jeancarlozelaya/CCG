// =========================================================================
// PIBRISA — CLIENTE FIREBASE FIRESTORE EN TIEMPO REAL (MÓDULO SUPERVISIÓN)
// -------------------------------------------------------------------------
// Zero-build CDN ESM (Firebase v11.4.0) cargado dinámicamente para máxima
// compatibilidad con HTML estático, GitHub Pages y validación de scripts.
// =========================================================================

window.SUPERVISION_FB = (function () {
    const BOOTSTRAP_ADMIN_EMAILS = [
        'pibrisadmin@gmail.com',
        'jromero@grupomacdel.com',
        'jeancarlozelaya@gmail.com',
        'nbarahona@grupomacdel.com',
        'vglara@grupomacdel.com'
    ];
    const ADMIN_NAMES_BY_EMAIL = {
        'jromero@grupomacdel.com': 'Jeancarlo Zelaya',
        'jeancarlozelaya@gmail.com': 'Jeancarlo Zelaya',
        'nbarahona@grupomacdel.com': 'Nahún Barahona',
        'vglara@grupomacdel.com': 'Victor Lara',
        'pibrisadmin@gmail.com': 'Administrador'
    };
    const ADMIN_SUPERVISOR_NAMES = Array.from(new Set(
        Object.values(ADMIN_NAMES_BY_EMAIL).filter(n => n && n.toLowerCase() !== 'administrador')
    )).sort((a, b) => a.localeCompare(b, 'es'));
    const SDK_VERSION = '11.4.0';

    const OperationType = Object.freeze({
        CREATE: 'create',
        UPDATE: 'update',
        DELETE: 'delete',
        LIST: 'list',
        GET: 'get',
        WRITE: 'write'
    });

    let initPromise = null;
    let sdk = null;
    let app = null;
    let auth = null;
    let db = null;
    let googleProvider = null;
    let fbConfig = null;
    let authReadyResolved = false;
    let authReadyResolveFn = null;
    const authReadyPromise = new Promise((resolve) => { authReadyResolveFn = resolve; });
    const authListeners = new Set();

    function resolverConfigUrl() {
        try {
            return new URL('../../firebase-applet-config.json', window.location.href).href;
        } catch (e) {
            return '/firebase-applet-config.json';
        }
    }

    function slugId(str, prefix = 'id') {
        const clean = String(str || '')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .toLowerCase()
            .slice(0, 80);
        return `${prefix}_${clean || 'item'}`.slice(0, 120);
    }

    function generarIdSeguro(prefix = 'doc') {
        const rand = Math.random().toString(36).slice(2, 8);
        return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
    }

    function truncar(val, max) {
        return String(val === null || val === undefined ? '' : val).trim().slice(0, max);
    }

    function handleFirestoreError(error, operationType, path) {
        const currentUser = auth ? auth.currentUser : null;
        const errInfo = {
            error: error instanceof Error ? error.message : String(error),
            authInfo: {
                userId: currentUser ? currentUser.uid : null,
                email: currentUser ? currentUser.email : null,
                emailVerified: currentUser ? currentUser.emailVerified : null,
                isAnonymous: currentUser ? currentUser.isAnonymous : null,
                tenantId: currentUser ? currentUser.tenantId : null,
                providerInfo: currentUser && Array.isArray(currentUser.providerData)
                    ? currentUser.providerData.map(p => ({
                        providerId: p.providerId,
                        email: p.email
                    }))
                    : []
            },
            operationType: operationType,
            path: path || null
        };
        const msg = JSON.stringify(errInfo);
        console.error('Firestore Error: ', msg);
        throw new Error(msg);
    }

    async function testConnection() {
        if (!db || !sdk) return;
        try {
            await sdk.getDocFromServer(sdk.doc(db, 'test', 'connection'));
        } catch (error) {
            if (error instanceof Error && error.message.includes('the client is offline')) {
                console.error('Please check your Firebase configuration.');
            }
        }
    }

    async function ensureInit() {
        if (initPromise) return initPromise;
        initPromise = (async () => {
            const [cfgResp, appMod, authMod, fsMod] = await Promise.all([
                fetch(resolverConfigUrl(), { cache: 'no-cache' }),
                import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-app.js`),
                import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-auth.js`),
                import(`https://www.gstatic.com/firebasejs/${SDK_VERSION}/firebase-firestore.js`)
            ]);
            if (!cfgResp.ok) {
                throw new Error('No se pudo cargar firebase-applet-config.json.');
            }
            fbConfig = await cfgResp.json();
            sdk = {
                initializeApp: appMod.initializeApp,
                deleteApp: appMod.deleteApp,
                getApps: appMod.getApps,
                getApp: appMod.getApp,
                getAuth: authMod.getAuth,
                GoogleAuthProvider: authMod.GoogleAuthProvider,
                EmailAuthProvider: authMod.EmailAuthProvider,
                signInWithPopup: authMod.signInWithPopup,
                signInWithEmailAndPassword: authMod.signInWithEmailAndPassword,
                createUserWithEmailAndPassword: authMod.createUserWithEmailAndPassword,
                sendPasswordResetEmail: authMod.sendPasswordResetEmail,
                sendEmailVerification: authMod.sendEmailVerification,
                reauthenticateWithCredential: authMod.reauthenticateWithCredential,
                updatePassword: authMod.updatePassword,
                updateProfile: authMod.updateProfile,
                signOut: authMod.signOut,
                onAuthStateChanged: authMod.onAuthStateChanged,
                getFirestore: fsMod.getFirestore,
                initializeFirestore: fsMod.initializeFirestore,
                collection: fsMod.collection,
                doc: fsMod.doc,
                getDoc: fsMod.getDoc,
                getDocFromServer: fsMod.getDocFromServer,
                getDocs: fsMod.getDocs,
                setDoc: fsMod.setDoc,
                updateDoc: fsMod.updateDoc,
                deleteDoc: fsMod.deleteDoc,
                writeBatch: fsMod.writeBatch,
                query: fsMod.query,
                where: fsMod.where,
                limit: fsMod.limit,
                onSnapshot: fsMod.onSnapshot,
                serverTimestamp: fsMod.serverTimestamp
            };

            app = sdk.getApps().length ? sdk.getApp() : sdk.initializeApp(fbConfig);
            const fsSettings = {
                experimentalAutoDetectLongPolling: true,
                useFetchStreams: false
            };
            if (typeof fsMod.persistentLocalCache === 'function') {
                try {
                    fsSettings.localCache = typeof fsMod.persistentMultipleTabManager === 'function'
                        ? fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() })
                        : fsMod.persistentLocalCache();
                } catch (cacheErr) {}
            }
            try {
                db = sdk.initializeFirestore(app, fsSettings, fbConfig.firestoreDatabaseId);
            } catch (fsInitErr) {
                try {
                    db = sdk.initializeFirestore(
                        app,
                        { experimentalAutoDetectLongPolling: true, useFetchStreams: false },
                        fbConfig.firestoreDatabaseId
                    );
                } catch (fsInitErr2) {
                    db = sdk.getFirestore(app, fbConfig.firestoreDatabaseId);
                }
            }
            auth = sdk.getAuth(app);
            googleProvider = new sdk.GoogleAuthProvider();
            googleProvider.setCustomParameters({ prompt: 'select_account' });

            sdk.onAuthStateChanged(auth, (user) => {
                if (!authReadyResolved) {
                    authReadyResolved = true;
                    authReadyResolveFn(user || null);
                }
                authListeners.forEach(fn => {
                    try { fn(user || null); } catch (e) {}
                });
            });

            return { app, auth, db, sdk, fbConfig };
        })().catch((err) => {
            initPromise = null;
            throw err;
        });
        return initPromise;
    }

    async function waitForAuthReady() {
        await ensureInit();
        await authReadyPromise;
        return auth ? (auth.currentUser || null) : null;
    }

    function onAuthChange(cb) {
        if (typeof cb !== 'function') return () => {};
        authListeners.add(cb);
        ensureInit().then(() => {
            if (authReadyResolved && auth) cb(auth.currentUser || null);
        }).catch(() => {});
        return () => authListeners.delete(cb);
    }

    function esEmailAdminBootstrap(email) {
        return BOOTSTRAP_ADMIN_EMAILS.includes(String(email || '').trim().toLowerCase());
    }

    async function verificarEsAdmin(user) {
        if (!user || !user.emailVerified) return false;
        if (esEmailAdminBootstrap(user.email)) return true;
        try {
            const snap = await sdk.getDoc(sdk.doc(db, 'sup_admins', user.uid));
            return snap.exists();
        } catch (e) {
            return false;
        }
    }

    async function obtenerPerfilUsuario(uid) {
        await ensureInit();
        const path = `sup_usuarios/${uid}`;
        try {
            const snap = await sdk.getDoc(sdk.doc(db, 'sup_usuarios', uid));
            return snap.exists() ? { id: snap.id, ...snap.data() } : null;
        } catch (err) {
            handleFirestoreError(err, OperationType.GET, path);
        }
    }

    async function guardarPerfilPrivado(uid, email) {
        if (!uid || !email) return;
        const emailLimpio = truncar(email, 160);
        const privCacheKey = `pibrisa_sup_priv_ok_${uid}`;
        try {
            if (sessionStorage.getItem(privCacheKey) === emailLimpio) return;
        } catch (e) {}
        const path = `sup_usuarios/${uid}/private/info`;
        try {
            const ref = sdk.doc(db, 'sup_usuarios', uid, 'private', 'info');
            const snap = await sdk.getDoc(ref);
            if (snap.exists()) {
                // Evitar escrituras redundantes en cada recarga si el correo no ha cambiado
                if (String(snap.data()?.email || '').trim() === emailLimpio) {
                    try { sessionStorage.setItem(privCacheKey, emailLimpio); } catch (e) {}
                    return;
                }
                await sdk.updateDoc(ref, { email: emailLimpio, updatedAt: sdk.serverTimestamp() });
            } else {
                await sdk.setDoc(ref, {
                    uid: uid,
                    email: emailLimpio,
                    updatedAt: sdk.serverTimestamp()
                });
            }
            try { sessionStorage.setItem(privCacheKey, emailLimpio); } catch (e) {}
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
        }
    }

    async function asegurarPerfilAdmin(user) {
        const path = `sup_usuarios/${user.uid}`;
        try {
            const ref = sdk.doc(db, 'sup_usuarios', user.uid);
            const snap = await sdk.getDoc(ref);
            const emailKey = normalizarEmail(user.email);
            const nombre = truncar(
                ADMIN_NAMES_BY_EMAIL[emailKey] || (snap.exists() && snap.data().nombre) || user.displayName || 'ADMINISTRADOR',
                100
            ) || 'ADMINISTRADOR';
            if (!snap.exists()) {
                await sdk.setDoc(ref, {
                    uid: user.uid,
                    nombre: nombre,
                    role: 'admin',
                    estado: 'Activo',
                    createdAt: sdk.serverTimestamp(),
                    updatedAt: sdk.serverTimestamp()
                });
            } else if (snap.data().role !== 'admin' || snap.data().estado !== 'Activo') {
                await sdk.updateDoc(ref, {
                    role: 'admin',
                    estado: 'Activo',
                    updatedAt: sdk.serverTimestamp()
                });
            }
            const existingData = snap.exists() ? (snap.data() || {}) : {};
            const photoUrlFinal = truncar(existingData.photoUrl || user.photoURL || '', 500);
            await guardarPerfilPrivado(user.uid, user.email || BOOTSTRAP_ADMIN_EMAILS[0]);
            await sembrarSupervisoresBaseSiVacio();
            return {
                uid: user.uid,
                role: 'admin',
                supervisor: 'ADMINISTRADOR',
                displayName: nombre,
                email: user.email || '',
                photoUrl: photoUrlFinal,
                token: `fb:${user.uid}`
            };
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
        }
    }

    async function registrarPerfilSupervisor(user, nombreSupervisor) {
        const nombreLimpio = truncar(nombreSupervisor || user.displayName || 'Supervisor', 100);
        if (nombreLimpio.length < 2) throw new Error('Selecciona o escribe un nombre de supervisor válido.');
        const path = `sup_usuarios/${user.uid}`;
        try {
            const ref = sdk.doc(db, 'sup_usuarios', user.uid);
            const snap = await sdk.getDoc(ref);
            if (!snap.exists()) {
                await sdk.setDoc(ref, {
                    uid: user.uid,
                    nombre: nombreLimpio,
                    role: 'supervisor',
                    estado: 'Activo',
                    createdAt: sdk.serverTimestamp(),
                    updatedAt: sdk.serverTimestamp()
                });
            } else {
                const d = snap.data();
                if (d.estado === 'Deshabilitado') {
                    throw new Error('Tu cuenta de supervisor está deshabilitada. Contacta al administrador.');
                }
                if (d.nombre !== nombreLimpio) {
                    await sdk.updateDoc(ref, {
                        nombre: nombreLimpio,
                        updatedAt: sdk.serverTimestamp()
                    });
                }
            }
            const existingData = snap.exists() ? (snap.data() || {}) : {};
            const photoUrlFinal = truncar(existingData.photoUrl || user.photoURL || '', 500);
            await guardarPerfilPrivado(user.uid, user.email || '');
            return {
                uid: user.uid,
                role: 'supervisor',
                supervisor: nombreLimpio,
                displayName: nombreLimpio,
                email: user.email || '',
                photoUrl: photoUrlFinal,
                token: `fb:${user.uid}`
            };
        } catch (err) {
            if (err && /deshabilitada/i.test(String(err.message || ''))) throw err;
            handleFirestoreError(err, OperationType.WRITE, path);
        }
    }

    function normalizarEmail(email) {
        return truncar(email, 160).toLowerCase();
    }

    function esEmailValido(email) {
        return /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(normalizarEmail(email));
    }

    async function obtenerAccesoPorEmail(email) {
        await ensureInit();
        const emailLimpio = normalizarEmail(email);
        if (!esEmailValido(emailLimpio)) return null;
        try {
            const snap = await sdk.getDoc(sdk.doc(db, 'sup_accesos', emailLimpio));
            return snap.exists() ? { id: snap.id, ...snap.data() } : null;
        } catch (err) {
            // Si las reglas niegan lectura, tratar como no autorizado
            return null;
        }
    }

    async function vincularUidEnAcceso(email, uid) {
        const emailLimpio = normalizarEmail(email);
        if (!esEmailValido(emailLimpio) || !uid) return;
        try {
            await sdk.updateDoc(sdk.doc(db, 'sup_accesos', emailLimpio), {
                linkedUid: uid,
                updatedAt: sdk.serverTimestamp()
            });
        } catch (e) {}
    }

    async function validarYResolverSupervisorAutorizado(user) {
        const emailLimpio = normalizarEmail(user && user.email);
        const acceso = await obtenerAccesoPorEmail(emailLimpio);
        if (!acceso) {
            await sdk.signOut(auth);
            throw new Error('Acceso restringido: este correo no está autorizado en el sistema. Solicita acceso al administrador.');
        }
        if (acceso.estado === 'Deshabilitado') {
            await sdk.signOut(auth);
            throw new Error('Tu cuenta de supervisor está deshabilitada. Contacta al administrador.');
        }
        const ses = await registrarPerfilSupervisor(user, acceso.nombre);
        if (String(acceso.linkedUid || '') !== String(user.uid || '')) {
            await vincularUidEnAcceso(emailLimpio, user.uid);
        }
        return ses;
    }

    async function sembrarSupervisoresBaseSiVacio() {
        const SEED_FLAG_KEY = 'pibrisa_sup_allowlist_seeded_v1';
        try {
            if (localStorage.getItem(SEED_FLAG_KEY) === '1') return;
        } catch (e) {}
        try {
            const markerRef = sdk.doc(db, 'sup_config', 'allowlist_v1');
            const markerSnap = await sdk.getDoc(markerRef);
            if (markerSnap.exists()) {
                try { localStorage.setItem(SEED_FLAG_KEY, '1'); } catch (e) {}
                return;
            }

            const baseCatalog = (window.SUPERVISION_CATALOGOS && Array.isArray(window.SUPERVISION_CATALOGOS.SUPERVISORES_AUTORIZADOS_BASE))
                ? window.SUPERVISION_CATALOGOS.SUPERVISORES_AUTORIZADOS_BASE
                : [
                    { nombre: 'Ana Moreno', email: '' },
                    { nombre: 'Ana Ponce', email: 'aponce@grupomacdel.com' },
                    { nombre: 'Angela Flores', email: 'aflores@grupomacdel.com' },
                    { nombre: 'Eva García', email: 'egarcia@grupomacdel.com' },
                    { nombre: 'Henry Ávila', email: 'havila@grupomacdel.com' },
                    { nombre: 'Mario Hernandez', email: 'mfhernandez@grupomacdel.com' },
                    { nombre: 'Marvin Motiño', email: 'mmotino@grupomacdel.com' },
                    { nombre: 'Noe Izaguirre', email: 'nizaguirre@grupomacdel.com' }
                ];

            const batch = sdk.writeBatch(db);
            for (const item of baseCatalog) {
                const limpio = truncar(item.nombre, 100);
                if (limpio.length < 2) continue;
                const docId = slugId(limpio, 'sup');
                const supRef = sdk.doc(db, 'sup_supervisores', docId);
                const supSnap = await sdk.getDoc(supRef);
                if (!supSnap.exists()) {
                    batch.set(supRef, {
                        nombre: limpio,
                        estado: 'Activo',
                        linkedUid: '',
                        createdAt: sdk.serverTimestamp(),
                        updatedAt: sdk.serverTimestamp()
                    });
                }

                const emailNorm = normalizarEmail(item.email);
                if (esEmailValido(emailNorm)) {
                    const accRef = sdk.doc(db, 'sup_accesos', emailNorm);
                    const accSnap = await sdk.getDoc(accRef);
                    if (!accSnap.exists()) {
                        batch.set(accRef, {
                            email: emailNorm,
                            nombre: limpio,
                            supervisorId: docId,
                            estado: 'Activo',
                            linkedUid: '',
                            createdAt: sdk.serverTimestamp(),
                            updatedAt: sdk.serverTimestamp()
                        });
                    }
                }
            }

            // Remover al Administrador (Jeancarlo Zelaya) de la lista de supervisores si existía de siembra previa
            const adminSupRef = sdk.doc(db, 'sup_supervisores', 'sup_jeancarlo_zelaya');
            const adminSupSnap = await sdk.getDoc(adminSupRef);
            if (adminSupSnap.exists()) {
                batch.delete(adminSupRef);
            }

            batch.set(markerRef, {
                version: 1,
                updatedAt: sdk.serverTimestamp()
            });
            await batch.commit();
            try { localStorage.setItem(SEED_FLAG_KEY, '1'); } catch (e) {}
        } catch (err) {
            console.warn('No se pudo inicializar la lista de correos autorizados:', err);
        }
    }

    function traducirErrorAuth(err) {
        const code = String((err && err.code) || '').toLowerCase();
        switch (code) {
            case 'auth/invalid-credential':
            case 'auth/wrong-password':
            case 'auth/user-not-found':
                return 'Correo o contraseña incorrectos. Si es tu primer ingreso, usa "Activar mi cuenta" o solicita al administrador tu contraseña inicial.';
            case 'auth/invalid-email':
                return 'Ingresa un correo electrónico válido (ejemplo: usuario@grupomacdel.com).';
            case 'auth/email-already-in-use':
                return 'Este correo ya está activado. Ingresa directamente con tu contraseña o usa "¿Olvidaste tu contraseña?".';
            case 'auth/weak-password':
                return 'La contraseña debe tener al menos 6 caracteres.';
            case 'auth/requires-recent-login':
                return 'Por seguridad, cierra sesión e inicia nuevamente antes de cambiar tu contraseña.';
            case 'auth/too-many-requests':
                return 'Demasiados intentos seguidos. Espera unos minutos e intenta nuevamente.';
            case 'auth/operation-not-allowed':
                return 'El acceso con correo y contraseña aún no está activado en Firebase. El administrador debe habilitar "Correo electrónico/contraseña" en Firebase Console.';
            case 'auth/popup-closed-by-user':
                return 'Se cerró la ventana de Google antes de completar el inicio de sesión.';
            case 'auth/popup-blocked':
                return 'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes o ingresa con tu correo y contraseña.';
            case 'auth/unauthorized-domain':
                return 'Este dominio aún no está autorizado en Firebase Authentication.';
            case 'auth/network-request-failed':
                return 'No se pudo conectar a internet para verificar tu cuenta.';
            default:
                return (err && err.message) ? err.message : 'No se pudo completar el acceso.';
        }
    }

    async function iniciarSesionGoogle() {
        await ensureInit();
        let cred;
        try {
            cred = await sdk.signInWithPopup(auth, googleProvider);
        } catch (err) {
            throw new Error(traducirErrorAuth(err));
        }
        const user = cred && cred.user;
        if (!user) throw new Error('No se pudo completar el inicio de sesión con Google.');
        if (!user.emailVerified) {
            await sdk.signOut(auth);
            throw new Error('Tu cuenta de Google debe tener el correo verificado.');
        }

        const esAdmin = await verificarEsAdmin(user);
        if (esAdmin) {
            return await asegurarPerfilAdmin(user);
        }

        return await validarYResolverSupervisorAutorizado(user);
    }

    async function iniciarSesionCorreo({ email = '', password = '' } = {}) {
        await ensureInit();
        const emailLimpio = normalizarEmail(email);
        const pass = String(password || '');
        if (!esEmailValido(emailLimpio)) {
            throw new Error('Ingresa un correo electrónico válido.');
        }
        if (pass.length < 6) {
            throw new Error('Ingresa tu contraseña (mínimo 6 caracteres).');
        }

        let cred;
        try {
            cred = await sdk.signInWithEmailAndPassword(auth, emailLimpio, pass);
        } catch (err) {
            if (err && (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found')) {
                // Si el correo autorizado aún no ha sido creado en Auth (ej. primer ingreso de admin o supervisor sin clave precargada),
                // intentar activarlo de forma transparente; si ya existía, devolver error limpio de contraseña incorrecta.
                try {
                    return await activarCuentaAutorizada({ email: emailLimpio, password: pass, _desdeLogin: true });
                } catch (actErr) {
                    if (actErr && actErr._yaExistia) {
                        throw new Error('Correo o contraseña incorrectos.');
                    }
                    throw actErr;
                }
            }
            throw new Error(traducirErrorAuth(err));
        }
        const user = cred && cred.user;
        if (!user) throw new Error('No se pudo iniciar sesión.');

        if (esEmailAdminBootstrap(user.email)) {
            if (!user.emailVerified) {
                try { await user.reload(); } catch (e) {}
            }
            if (!user.emailVerified) {
                try { await sdk.sendEmailVerification(user); } catch (e) {}
                await sdk.signOut(auth);
                return {
                    needsEmailVerification: true,
                    email: user.email || emailLimpio
                };
            }
            try { await user.getIdToken(true); } catch (e) {}
        }

        const esAdmin = await verificarEsAdmin(user);
        if (esAdmin) {
            return await asegurarPerfilAdmin(user);
        }

        return await validarYResolverSupervisorAutorizado(user);
    }

    async function activarCuentaAutorizada({ email = '', password = '', _desdeLogin = false } = {}) {
        await ensureInit();
        const emailLimpio = normalizarEmail(email);
        const pass = String(password || '');
        if (!esEmailValido(emailLimpio)) {
            throw new Error('Ingresa tu correo corporativo (ej. nizaguirre@grupomacdel.com).');
        }
        if (pass.length < 6) {
            throw new Error('La contraseña debe tener al menos 6 caracteres.');
        }

        let cred;
        try {
            cred = await sdk.createUserWithEmailAndPassword(auth, emailLimpio, pass);
        } catch (err) {
            if (err && err.code === 'auth/email-already-in-use') {
                if (_desdeLogin) {
                    const e = new Error('Correo o contraseña incorrectos.');
                    e._yaExistia = true;
                    throw e;
                }
                return await iniciarSesionCorreo({ email: emailLimpio, password: pass });
            }
            throw new Error(traducirErrorAuth(err));
        }
        const user = cred && cred.user;
        if (!user) throw new Error('No se pudo activar la cuenta.');

        const esAdminEmail = esEmailAdminBootstrap(emailLimpio);
        if (esAdminEmail) {
            const nombreAdmin = ADMIN_NAMES_BY_EMAIL[emailLimpio] || 'ADMINISTRADOR';
            try { await sdk.updateProfile(user, { displayName: nombreAdmin }); } catch (e) {}
            if (!user.emailVerified) {
                try { await sdk.sendEmailVerification(user); } catch (e) {}
                await sdk.signOut(auth);
                return {
                    needsEmailVerification: true,
                    created: true,
                    email: user.email || emailLimpio
                };
            }
            return await asegurarPerfilAdmin(user);
        }

        // Verificar contra la lista estricta /sup_accesos/{email}; si NO está autorizado, eliminar cuenta Auth al instante
        const acceso = await obtenerAccesoPorEmail(emailLimpio);
        if (!acceso || acceso.estado === 'Deshabilitado') {
            try { await user.delete(); } catch (e) {
                try { await sdk.signOut(auth); } catch (e2) {}
            }
            throw new Error(
                acceso && acceso.estado === 'Deshabilitado'
                    ? 'Tu cuenta está deshabilitada. Contacta al administrador.'
                    : 'Acceso restringido: este correo no está autorizado en el sistema. Solicita al administrador que lo agregue primero.'
            );
        }

        try { await sdk.updateProfile(user, { displayName: acceso.nombre }); } catch (e) {}
        const ses = await registrarPerfilSupervisor(user, acceso.nombre);
        await vincularUidEnAcceso(emailLimpio, user.uid);
        return ses;
    }

    async function provisionarCuentaSupervisorAdmin({ email = '', password = '', nombre = '' } = {}) {
        await ensureInit();
        const emailLimpio = normalizarEmail(email);
        const pass = String(password || '');
        if (!esEmailValido(emailLimpio)) {
            throw new Error('Ingresa un correo electrónico válido.');
        }
        if (pass.length < 6) {
            throw new Error('La contraseña inicial debe tener al menos 6 caracteres.');
        }
        const tempName = 'pb-admin-provision-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
        let tempApp = null;
        try {
            tempApp = sdk.initializeApp(fbConfig, tempName);
            const tempAuth = sdk.getAuth(tempApp);
            const cred = await sdk.createUserWithEmailAndPassword(tempAuth, emailLimpio, pass);
            const newUser = cred && cred.user;
            if (newUser && nombre) {
                try { await sdk.updateProfile(newUser, { displayName: truncar(nombre, 100) }); } catch (e) {}
            }
            const createdUid = newUser ? newUser.uid : '';
            await sdk.signOut(tempAuth);
            return { created: true, alreadyExists: false, uid: createdUid, email: emailLimpio };
        } catch (err) {
            if (err && err.code === 'auth/email-already-in-use') {
                return { created: false, alreadyExists: true, uid: '', email: emailLimpio };
            }
            throw new Error(traducirErrorAuth(err));
        } finally {
            if (tempApp && typeof sdk.deleteApp === 'function') {
                try { await sdk.deleteApp(tempApp); } catch (e) {}
            }
        }
    }

    async function cambiarPasswordPropia({ passwordActual = '', passwordNueva = '' } = {}) {
        const user = await waitForAuthReady();
        if (!user) throw new Error('Debes tener sesión iniciada.');
        const tienePassword = Array.isArray(user.providerData) &&
            user.providerData.some(p => p && p.providerId === 'password');
        if (!tienePassword) {
            throw new Error('Esta sesión inició con Google. Cambia tu contraseña desde tu cuenta de Google o solicita un enlace de recuperación.');
        }
        if (String(passwordNueva || '').length < 6) {
            throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
        }
        try {
            const cred = sdk.EmailAuthProvider.credential(user.email, String(passwordActual || ''));
            await sdk.reauthenticateWithCredential(user, cred);
            await sdk.updatePassword(user, String(passwordNueva));
            return { ok: true };
        } catch (err) {
            if (err && (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password')) {
                throw new Error('La contraseña actual es incorrecta.');
            }
            throw new Error(traducirErrorAuth(err));
        }
    }

    async function restablecerPasswordCorreo(email) {
        await ensureInit();
        const emailLimpio = normalizarEmail(email);
        if (!esEmailValido(emailLimpio)) {
            throw new Error('Escribe primero tu correo electrónico para enviarte el enlace de recuperación.');
        }
        try {
            await sdk.sendPasswordResetEmail(auth, emailLimpio);
            return { ok: true, email: emailLimpio };
        } catch (err) {
            throw new Error(traducirErrorAuth(err));
        }
    }

    async function completarRegistroSupervisor(nombreSupervisor) {
        await ensureInit();
        const user = auth && auth.currentUser;
        if (!user) throw new Error('No hay una cuenta activa.');
        return await registrarPerfilSupervisor(user, nombreSupervisor);
    }

    async function resolverSesionActualFirebase() {
        const user = await waitForAuthReady();
        if (!user) return null;
        if (esEmailAdminBootstrap(user.email)) {
            if (!user.emailVerified) {
                try { await user.reload(); } catch (e) {}
            }
            if (!user.emailVerified) {
                return null;
            }
            try { await user.getIdToken(true); } catch (e) {}
        }
        const esAdmin = await verificarEsAdmin(user);
        if (esAdmin) {
            return await asegurarPerfilAdmin(user);
        }
        const acceso = await obtenerAccesoPorEmail(user.email);
        if (!acceso || acceso.estado === 'Deshabilitado') {
            try { await sdk.signOut(auth); } catch (e) {}
            return null;
        }
        const perfil = await obtenerPerfilUsuario(user.uid);
        if (perfil && perfil.estado === 'Deshabilitado') {
            try { await sdk.signOut(auth); } catch (e) {}
            return null;
        }
        const nombreFinal = acceso.nombre || (perfil && perfil.nombre) || 'Supervisor';
        if (!perfil || perfil.nombre !== nombreFinal) {
            try { await registrarPerfilSupervisor(user, nombreFinal); } catch (e) {}
        }
        return {
            uid: user.uid,
            role: 'supervisor',
            supervisor: nombreFinal,
            displayName: nombreFinal,
            email: user.email || '',
            photoUrl: truncar((perfil && perfil.photoUrl) || user.photoURL || '', 500),
            token: `fb:${user.uid}`
        };
    }

    const SUP_ACTIVOS_CACHE_KEY = 'pibrisa_sup_activos_cache_v1';
    const SUP_ACTIVOS_TTL_MS = 5 * 60 * 1000;
    const QCACHE_PREFIX = 'pibrisa_sup_qcache_v1_';
    const QCACHE_TTL_MES_MS = 5 * 60 * 1000;
    const QCACHE_TTL_LARGO_MS = 10 * 60 * 1000;
    const _qCacheMem = new Map();
    let _adminRosterCache = null;
    let _adminRosterCacheAt = 0;

    function leerQCache(key, ttlMs = QCACHE_TTL_MES_MS) {
        const now = Date.now();
        const mem = _qCacheMem.get(key);
        if (mem && (now - mem.ts) < ttlMs) {
            return Array.isArray(mem.data) ? mem.data.map(x => ({ ...x })) : mem.data;
        }
        try {
            const raw = sessionStorage.getItem(QCACHE_PREFIX + key);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (parsed && (now - (parsed.ts || 0)) < ttlMs && parsed.data !== undefined) {
                _qCacheMem.set(key, { ts: parsed.ts, data: parsed.data });
                return Array.isArray(parsed.data) ? parsed.data.map(x => ({ ...x })) : parsed.data;
            }
        } catch (e) {}
        return null;
    }

    function guardarQCache(key, data) {
        const entry = { ts: Date.now(), data };
        _qCacheMem.set(key, entry);
        try {
            sessionStorage.setItem(QCACHE_PREFIX + key, JSON.stringify(entry));
        } catch (e) {}
    }

    function invalidarCacheConsultas() {
        _qCacheMem.clear();
        try {
            const keysToRemove = [];
            for (let i = 0; i < sessionStorage.length; i++) {
                const k = sessionStorage.key(i);
                if (k && (k.startsWith(QCACHE_PREFIX) || k.startsWith('pibrisa_menu_summary_ts_') || k.startsWith('pibrisa_menu_summary_data_'))) {
                    keysToRemove.push(k);
                }
            }
            keysToRemove.forEach(k => sessionStorage.removeItem(k));
        } catch (e) {}
    }

    function invalidarCacheSupervisores() {
        _adminRosterCache = null;
        _adminRosterCacheAt = 0;
        try { sessionStorage.removeItem(SUP_ACTIVOS_CACHE_KEY); } catch (e) {}
    }

    async function cerrarSesionGoogle() {
        await ensureInit();
        invalidarCacheSupervisores();
        invalidarCacheConsultas();
        if (auth) await sdk.signOut(auth);
    }

    // =========================================================================
    // SUPERVISORES (ADMIN + LISTA ACTIVA + ALLOWLIST /sup_accesos)
    // =========================================================================

    async function listarSupervisoresActivos(forzarRed = false) {
        await ensureInit();
        const path = 'sup_supervisores';
        if (!auth || !auth.currentUser) {
            return (window.SUPERVISION_CATALOGOS && Array.isArray(window.SUPERVISION_CATALOGOS.SUPERVISORES))
                ? [...window.SUPERVISION_CATALOGOS.SUPERVISORES]
                : [];
        }
        if (!forzarRed) {
            try {
                const raw = sessionStorage.getItem(SUP_ACTIVOS_CACHE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && Array.isArray(parsed.nombres) && (Date.now() - (parsed.ts || 0)) < SUP_ACTIVOS_TTL_MS) {
                        return [...parsed.nombres];
                    }
                }
            } catch (e) {}
        }
        try {
            const q = sdk.query(sdk.collection(db, path), sdk.where('estado', '==', 'Activo'), sdk.limit(100));
            const snap = await sdk.getDocs(q);
            const nombres = snap.docs.map(d => String(d.data().nombre || '').trim()).filter(Boolean);
            const fallback = (window.SUPERVISION_CATALOGOS && Array.isArray(window.SUPERVISION_CATALOGOS.SUPERVISORES))
                ? window.SUPERVISION_CATALOGOS.SUPERVISORES
                : [];
            const resultado = Array.from(new Set(nombres.length ? nombres : fallback))
                .sort((a, b) => a.localeCompare(b, 'es'));
            try {
                sessionStorage.setItem(SUP_ACTIVOS_CACHE_KEY, JSON.stringify({ ts: Date.now(), nombres: resultado }));
            } catch (e) {}
            return resultado;
        } catch (err) {
            handleFirestoreError(err, OperationType.LIST, path);
        }
    }

    async function listarSupervisoresAdmin(forzarRed = true) {
        await ensureInit();
        if (!forzarRed && Array.isArray(_adminRosterCache) && (Date.now() - _adminRosterCacheAt) < 60000) {
            return [..._adminRosterCache];
        }
        const path = 'sup_supervisores';
        try {
            const [supSnap, accSnap, usrSnap] = await Promise.all([
                sdk.getDocs(sdk.query(sdk.collection(db, path), sdk.limit(150))),
                sdk.getDocs(sdk.query(sdk.collection(db, 'sup_accesos'), sdk.limit(150))),
                sdk.getDocs(sdk.query(sdk.collection(db, 'sup_usuarios'), sdk.limit(150)))
            ]);

            const accesoPorSupId = {};
            const accesoPorNombre = {};
            accSnap.docs.forEach(d => {
                const a = d.data();
                const info = {
                    email: a.email || d.id,
                    estado: a.estado || 'Activo',
                    linkedUid: a.linkedUid || '',
                    supervisorId: a.supervisorId || ''
                };
                if (info.supervisorId) accesoPorSupId[info.supervisorId] = info;
                if (a.nombre) accesoPorNombre[String(a.nombre).trim().toLowerCase()] = info;
            });

            const uidPorNombre = {};
            usrSnap.docs.forEach(d => {
                const u = d.data();
                if (u.role === 'supervisor' && u.nombre) {
                    uidPorNombre[String(u.nombre).trim().toLowerCase()] = { uid: d.id, estado: u.estado };
                }
            });

            const lista = supSnap.docs.map(d => {
                const data = d.data();
                const nomKey = String(data.nombre || '').trim().toLowerCase();
                const acc = accesoPorSupId[d.id] || accesoPorNombre[nomKey] || null;
                const matchUsr = uidPorNombre[nomKey];
                return {
                    id: d.id,
                    nombre: data.nombre || '',
                    email: acc ? acc.email : '',
                    estado: data.estado || 'Activo',
                    linkedUid: (acc && acc.linkedUid) || data.linkedUid || (matchUsr ? matchUsr.uid : '')
                };
            }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
            _adminRosterCache = lista;
            _adminRosterCacheAt = Date.now();
            try {
                const activos = lista.filter(s => s.estado === 'Activo').map(s => s.nombre).filter(Boolean);
                if (activos.length) {
                    sessionStorage.setItem(SUP_ACTIVOS_CACHE_KEY, JSON.stringify({ ts: Date.now(), nombres: activos }));
                }
            } catch (e) {}
            return lista;
        } catch (err) {
            handleFirestoreError(err, OperationType.LIST, path);
        }
    }

    async function agregarSupervisor({ nombre, email = '', passwordInicial = '' }) {
        await ensureInit();
        const nombreStr = typeof nombre === 'string' ? nombre : '';
        const limpio = truncar(nombreStr, 100);
        if (limpio.length < 2) throw new Error('Ingresa un nombre válido.');
        const emailNorm = normalizarEmail(email);
        if (email && !esEmailValido(emailNorm)) {
            throw new Error('Ingresa un correo electrónico válido (ejemplo: usuario@grupomacdel.com).');
        }
        if (passwordInicial && String(passwordInicial).length < 6) {
            throw new Error('La contraseña inicial debe tener al menos 6 caracteres.');
        }

        const docId = slugId(limpio, 'sup');
        const path = `sup_supervisores/${docId}`;
        try {
            const ref = sdk.doc(db, 'sup_supervisores', docId);
            const snap = await sdk.getDoc(ref);
            if (snap.exists()) throw new Error('Ya existe un supervisor con ese nombre.');

            if (emailNorm) {
                const accSnap = await sdk.getDoc(sdk.doc(db, 'sup_accesos', emailNorm));
                if (accSnap.exists()) {
                    throw new Error('Ese correo ya está asignado a otro supervisor.');
                }
            }

            let provisionRes = null;
            if (emailNorm && passwordInicial) {
                provisionRes = await provisionarCuentaSupervisorAdmin({
                    email: emailNorm,
                    password: passwordInicial,
                    nombre: limpio
                });
            }

            const batch = sdk.writeBatch(db);
            batch.set(ref, {
                nombre: limpio,
                estado: 'Activo',
                linkedUid: (provisionRes && provisionRes.uid) || '',
                createdAt: sdk.serverTimestamp(),
                updatedAt: sdk.serverTimestamp()
            });
            if (emailNorm) {
                batch.set(sdk.doc(db, 'sup_accesos', emailNorm), {
                    email: emailNorm,
                    nombre: limpio,
                    supervisorId: docId,
                    estado: 'Activo',
                    linkedUid: (provisionRes && provisionRes.uid) || '',
                    createdAt: sdk.serverTimestamp(),
                    updatedAt: sdk.serverTimestamp()
                });
            }
            await batch.commit();

            const lista = await listarSupervisoresAdmin();
            return {
                supervisores: lista,
                supervisoresActivos: lista.filter(s => s.estado === 'Activo').map(s => s.nombre),
                provision: provisionRes
            };
        } catch (err) {
            if (/Ya existe|correo|contraseña|nombre/i.test(String(err.message || ''))) throw err;
            handleFirestoreError(err, OperationType.CREATE, path);
        }
    }

    async function actualizarEmailSupervisor({ id, nombre, emailActual = '', emailNuevo = '', passwordInicial = '', estado = 'Activo' }) {
        await ensureInit();
        const docId = id || slugId(nombre, 'sup');
        const viejoNorm = normalizarEmail(emailActual);
        const nuevoNorm = normalizarEmail(emailNuevo);
        if (!esEmailValido(nuevoNorm)) {
            throw new Error('Ingresa un correo electrónico válido (ejemplo: usuario@grupomacdel.com).');
        }
        if (passwordInicial && String(passwordInicial).length < 6) {
            throw new Error('La contraseña inicial debe tener al menos 6 caracteres.');
        }

        const path = `sup_accesos/${nuevoNorm}`;
        try {
            if (nuevoNorm !== viejoNorm) {
                const existsNew = await sdk.getDoc(sdk.doc(db, 'sup_accesos', nuevoNorm));
                if (existsNew.exists() && existsNew.data().supervisorId !== docId) {
                    throw new Error('Ese correo ya está asignado a otro supervisor.');
                }
            }

            let provisionRes = null;
            if (passwordInicial) {
                provisionRes = await provisionarCuentaSupervisorAdmin({
                    email: nuevoNorm,
                    password: passwordInicial,
                    nombre: nombre
                });
            }

            const batch = sdk.writeBatch(db);
            if (viejoNorm && viejoNorm !== nuevoNorm) {
                batch.delete(sdk.doc(db, 'sup_accesos', viejoNorm));
            }
            const accRef = sdk.doc(db, 'sup_accesos', nuevoNorm);
            const accSnap = await sdk.getDoc(accRef);
            if (accSnap.exists()) {
                batch.update(accRef, {
                    nombre: truncar(nombre, 100),
                    supervisorId: docId,
                    estado: estado === 'Deshabilitado' ? 'Deshabilitado' : 'Activo',
                    linkedUid: (provisionRes && provisionRes.uid) || accSnap.data().linkedUid || '',
                    updatedAt: sdk.serverTimestamp()
                });
            } else {
                batch.set(accRef, {
                    email: nuevoNorm,
                    nombre: truncar(nombre, 100),
                    supervisorId: docId,
                    estado: estado === 'Deshabilitado' ? 'Deshabilitado' : 'Activo',
                    linkedUid: (provisionRes && provisionRes.uid) || '',
                    createdAt: sdk.serverTimestamp(),
                    updatedAt: sdk.serverTimestamp()
                });
            }
            await batch.commit();

            const lista = await listarSupervisoresAdmin();
            return {
                supervisores: lista,
                supervisoresActivos: lista.filter(s => s.estado === 'Activo').map(s => s.nombre),
                provision: provisionRes
            };
        } catch (err) {
            if (/correo|contraseña|asignado/i.test(String(err.message || ''))) throw err;
            handleFirestoreError(err, OperationType.WRITE, path);
        }
    }

    async function cambiarEstadoSupervisor({ id, nombre, email = '', estado, linkedUid }) {
        await ensureInit();
        const docId = id || slugId(nombre, 'sup');
        const estadoNorm = estado === 'Deshabilitado' ? 'Deshabilitado' : 'Activo';
        const emailNorm = normalizarEmail(email);
        const path = `sup_supervisores/${docId}`;
        try {
            const batch = sdk.writeBatch(db);
            batch.update(sdk.doc(db, 'sup_supervisores', docId), {
                estado: estadoNorm,
                updatedAt: sdk.serverTimestamp()
            });
            if (esEmailValido(emailNorm)) {
                const accRef = sdk.doc(db, 'sup_accesos', emailNorm);
                const accSnap = await sdk.getDoc(accRef);
                if (accSnap.exists()) {
                    batch.update(accRef, {
                        estado: estadoNorm,
                        updatedAt: sdk.serverTimestamp()
                    });
                }
            }
            if (linkedUid) {
                const usrRef = sdk.doc(db, 'sup_usuarios', linkedUid);
                const usrSnap = await sdk.getDoc(usrRef);
                if (usrSnap.exists() && usrSnap.data().role !== 'admin') {
                    batch.update(usrRef, {
                        estado: estadoNorm,
                        updatedAt: sdk.serverTimestamp()
                    });
                }
            }
            await batch.commit();
            const lista = await listarSupervisoresAdmin();
            return {
                supervisores: lista,
                supervisoresActivos: lista.filter(s => s.estado === 'Activo').map(s => s.nombre)
            };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function eliminarSupervisor({ id, nombre, email = '', linkedUid = '' }) {
        await ensureInit();
        const docId = id || slugId(nombre, 'sup');
        const emailNorm = normalizarEmail(email);
        const path = `sup_supervisores/${docId}`;
        try {
            const batch = sdk.writeBatch(db);
            batch.delete(sdk.doc(db, 'sup_supervisores', docId));
            if (esEmailValido(emailNorm)) {
                batch.delete(sdk.doc(db, 'sup_accesos', emailNorm));
            }
            if (linkedUid) {
                const usrRef = sdk.doc(db, 'sup_usuarios', linkedUid);
                const usrSnap = await sdk.getDoc(usrRef);
                if (usrSnap.exists() && usrSnap.data().role !== 'admin') {
                    batch.update(usrRef, {
                        estado: 'Deshabilitado',
                        updatedAt: sdk.serverTimestamp()
                    });
                }
            }
            await batch.commit();
            const lista = await listarSupervisoresAdmin();
            return {
                supervisores: lista,
                supervisoresActivos: lista.filter(s => s.estado === 'Activo').map(s => s.nombre)
            };
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
        }
    }

    // =========================================================================
    // PROGRAMACIONES (TIEMPO REAL + LOTE + CANCELACIÓN)
    // =========================================================================

    function construirDocProgramacion(item, sesion) {
        const fecha = truncar(item.fechaProgramada, 10);
        const horaIni = truncar(item.horaInicio || item.horaProgramada || '08:00', 5);
        const horaFin = truncar(item.horaFin || '', 5);
        const parts = fecha.split('-');
        const anio = parseInt(parts[0], 10) || new Date().getFullYear();
        const mes = parseInt(parts[1], 10) || (new Date().getMonth() + 1);
        const supNombre = truncar(item.supervisor || item.colaborador || sesion.supervisor, 100);
        const supUid = truncar(
            item.supervisorUid || (sesion.role === 'admin' && supNombre !== sesion.supervisor ? slugId(supNombre, 'sup') : sesion.uid),
            128
        );
        const docData = {
            supervisorUid: supUid,
            supervisor: supNombre,
            proyecto: truncar(item.proyecto, 120),
            ubicacion: truncar(item.ubicacion || '', 160),
            subUbicacion: truncar(item.subUbicacion || '', 160),
            fechaProgramada: fecha,
            horaProgramada: horaIni,
            mes: mes,
            anio: anio,
            notas: truncar(item.notas || '', 500),
            estado: item.estado || 'Programada',
            fechaRealizada: truncar(item.fechaRealizada || '', 30),
            motivoCancelacion: truncar(item.motivoCancelacion || '', 500),
            canceladoPor: truncar(item.canceladoPor || '', 100),
            fechaCancelacion: truncar(item.fechaCancelacion || '', 30),
            createdAt: sdk.serverTimestamp(),
            updatedAt: sdk.serverTimestamp()
        };
        if (/^[0-9]{2}:[0-9]{2}$/.test(horaFin)) {
            docData.horaFin = horaFin;
        }
        return docData;
    }

    function suscribirConUnionSupervisor({ path, adminQuery, uidQuery, nameQuery, sesion, mapSnap, onData, onError }) {
        const manejarError = (err) => {
            try { handleFirestoreError(err, OperationType.LIST, path); } catch (wrapped) {
                if (typeof onError === 'function') onError(wrapped);
            }
        };

        if (sesion.role === 'admin') {
            return sdk.onSnapshot(adminQuery, (snap) => {
                onData(mapSnap(snap.docs));
            }, manejarError);
        }

        const docsPorUid = new Map();
        const docsPorNombre = new Map();
        let uidListo = false;
        let nombreListo = !nameQuery;
        let activo = true;

        function emitirUnion() {
            if (!activo) return;
            if (!uidListo && !nombreListo) return;
            const combinados = new Map();
            docsPorNombre.forEach((docSnap, id) => combinados.set(id, docSnap));
            docsPorUid.forEach((docSnap, id) => combinados.set(id, docSnap));
            onData(mapSnap(Array.from(combinados.values())));
        }

        const unsubUid = sdk.onSnapshot(uidQuery, (snap) => {
            docsPorUid.clear();
            snap.docs.forEach(d => docsPorUid.set(d.id, d));
            uidListo = true;
            emitirUnion();
        }, (err) => {
            uidListo = true;
            if (nombreListo && docsPorNombre.size > 0) {
                console.warn(`Suscripción primaria por UID en ${path}:`, err?.message || err);
                emitirUnion();
                return;
            }
            manejarError(err);
        });

        let unsubNombre = () => {};
        if (nameQuery) {
            unsubNombre = sdk.onSnapshot(nameQuery, (snap) => {
                docsPorNombre.clear();
                snap.docs.forEach(d => docsPorNombre.set(d.id, d));
                nombreListo = true;
                emitirUnion();
            }, (err) => {
                // Si el nombre aún no coincide con el allowlist, no bloquear los docs por UID
                console.warn(`Suscripción secundaria por nombre en ${path}:`, err?.message || err);
                nombreListo = true;
                emitirUnion();
            });
        }

        return () => {
            activo = false;
            try { unsubUid(); } catch (e) {}
            try { unsubNombre(); } catch (e) {}
        };
    }

    async function resolverUidSupervisorPorNombreAdmin(nombreSupervisor) {
        const limpio = truncar(nombreSupervisor || '', 100);
        if (!limpio) return slugId('supervisor', 'sup');
        try {
            const roster = await listarSupervisoresAdmin(false);
            const match = roster.find(r => String(r.nombre || '').trim().toLowerCase() === limpio.toLowerCase());
            if (match && match.linkedUid) return match.linkedUid;
        } catch (e) {}
        return slugId(limpio, 'sup');
    }

    function mapDocProgramacion(d, anioFallback) {
        const x = d.data();
        const horaIni = x.horaProgramada || '08:00';
        let horaFin = x.horaFin || '';
        if (!horaFin && /^[0-9]{2}:[0-9]{2}$/.test(horaIni)) {
            const [hh, mm] = horaIni.split(':').map(Number);
            const tot = Math.min(23 * 60 + 59, hh * 60 + mm + 60);
            horaFin = `${String(Math.floor(tot / 60)).padStart(2, '0')}:${String(tot % 60).padStart(2, '0')}`;
        }
        const est = x.estado || 'Programada';
        return {
            id: d.id,
            supervisorUid: x.supervisorUid || '',
            supervisor: x.supervisor || '',
            colaborador: x.supervisor || '',
            proyecto: x.proyecto || '',
            ubicacion: x.ubicacion || '',
            subUbicacion: x.subUbicacion || '',
            fechaProgramada: x.fechaProgramada || '',
            horaProgramada: horaIni,
            horaInicio: horaIni,
            horaFin: horaFin || '09:00',
            mes: Number(x.mes) || parseInt(String(x.fechaProgramada || '').slice(5, 7), 10) || 1,
            anio: Number(x.anio) || parseInt(String(x.fechaProgramada || '').slice(0, 4), 10) || Number(anioFallback) || new Date().getFullYear(),
            notas: x.notas || '',
            estado: est,
            realizada: est === 'Realizada',
            cancelada: est === 'Cancelada',
            fechaRealizada: x.fechaRealizada || '',
            fechaRealizacion: x.fechaRealizada || '',
            motivoCancelacion: x.motivoCancelacion || '',
            canceladoPor: x.canceladoPor || '',
            fechaCancelacion: x.fechaCancelacion || ''
        };
    }

    function rangoMesIso(anio, mes) {
        const y = Number(anio) || new Date().getFullYear();
        const m = Math.min(12, Math.max(1, Number(mes) || (new Date().getMonth() + 1)));
        const mm = String(m).padStart(2, '0');
        return { y, m, inicio: `${y}-${mm}-01`, fin: `${y}-${mm}-31` };
    }

    async function consultarConUnionSupervisor({ path, adminQuery, uidQuery, nameQuery, sesion, mapDocs }) {
        if (sesion.role === 'admin') {
            try {
                const snap = await sdk.getDocs(adminQuery);
                return mapDocs(snap.docs);
            } catch (err) {
                handleFirestoreError(err, OperationType.LIST, path);
            }
        }

        const safeQuery = async (q, etiqueta) => {
            if (!q) return { ok: true, docs: [] };
            try {
                const snap = await sdk.getDocs(q);
                return { ok: true, docs: snap.docs };
            } catch (err) {
                return { ok: false, docs: [], err, etiqueta };
            }
        };

        const [resUid, resNom] = await Promise.all([
            safeQuery(uidQuery, 'uid'),
            safeQuery(nameQuery, 'nombre')
        ]);

        if (!resUid.ok && (!nameQuery || !resNom.ok)) {
            handleFirestoreError(resUid.err || resNom.err, OperationType.LIST, path);
        }
        if (!resUid.ok && resNom.ok) {
            console.warn(`Consulta primaria por UID en ${path}:`, resUid.err?.message || resUid.err);
        }
        if (nameQuery && !resNom.ok && resUid.ok) {
            console.warn(`Consulta secundaria por nombre en ${path}:`, resNom.err?.message || resNom.err);
        }

        const combinados = new Map();
        resNom.docs.forEach(d => combinados.set(d.id, d));
        resUid.docs.forEach(d => combinados.set(d.id, d));
        return mapDocs(Array.from(combinados.values()));
    }

    async function consultarProgramacionesMes(anio, mes, sesion, { forzarRed = false } = {}) {
        const user = await waitForAuthReady();
        if (!user || !sesion) return [];
        const path = 'sup_programaciones';
        const { y, m, inicio, fin } = rangoMesIso(anio, mes);
        const supNombre = truncar(sesion.supervisor || '', 100);

        if (sesion.role === 'admin') {
            const cacheKey = `prog_admin_${y}_${m}`;
            if (!forzarRed) {
                const cached = leerQCache(cacheKey, QCACHE_TTL_MES_MS);
                if (cached) return cached;
            }
            const lista = await consultarConUnionSupervisor({
                path,
                sesion,
                adminQuery: sdk.query(
                    sdk.collection(db, path),
                    sdk.where('fechaProgramada', '>=', inicio),
                    sdk.where('fechaProgramada', '<=', fin),
                    sdk.limit(1000)
                ),
                mapDocs: (docs) => docs.map(d => mapDocProgramacion(d, y))
            });
            guardarQCache(cacheKey, lista);
            return lista;
        }

        const supCacheKey = `prog_sup_all_${user.uid}`;
        let todas = !forzarRed ? leerQCache(supCacheKey, QCACHE_TTL_MES_MS) : null;
        if (!todas) {
            todas = await consultarConUnionSupervisor({
                path,
                sesion,
                uidQuery: sdk.query(sdk.collection(db, path), sdk.where('supervisorUid', '==', user.uid), sdk.limit(1000)),
                nameQuery: supNombre ? sdk.query(sdk.collection(db, path), sdk.where('supervisor', '==', supNombre), sdk.limit(1000)) : null,
                mapDocs: (docs) => docs.map(d => mapDocProgramacion(d, y))
            });
            guardarQCache(supCacheKey, todas);
        }
        return todas.filter(p => Number(p.anio) === y && Number(p.mes) === m);
    }

    async function suscribirProgramaciones(anio, sesion, onData, onError) {
        const user = await waitForAuthReady();
        if (!user || !sesion) return () => {};
        const path = 'sup_programaciones';
        const supNombre = truncar(sesion.supervisor || '', 100);

        return suscribirConUnionSupervisor({
            path,
            sesion,
            adminQuery: sdk.query(sdk.collection(db, path), sdk.where('anio', '==', Number(anio)), sdk.limit(5000)),
            uidQuery: sdk.query(sdk.collection(db, path), sdk.where('supervisorUid', '==', user.uid), sdk.limit(2000)),
            nameQuery: supNombre ? sdk.query(sdk.collection(db, path), sdk.where('supervisor', '==', supNombre), sdk.limit(2000)) : null,
            mapSnap: (docs) => docs.map(d => mapDocProgramacion(d, anio)).filter(p => !anio || Number(p.anio) === Number(anio)),
            onData,
            onError
        });
    }

    async function guardarProgramacionesLote(items, sesion) {
        await ensureInit();
        if (!Array.isArray(items) || !items.length) throw new Error('No hay programaciones para enviar.');
        const path = 'sup_programaciones';
        try {
            // Si es Admin, intentar resolver linkedUid de cada supervisor
            const mapaUids = {};
            if (sesion.role === 'admin') {
                const roster = await listarSupervisoresAdmin(false);
                roster.forEach(r => {
                    if (r.nombre && r.linkedUid) mapaUids[r.nombre.toLowerCase()] = r.linkedUid;
                });
            }
            const batch = sdk.writeBatch(db);
            const ids = [];
            items.forEach((it) => {
                const progId = generarIdSeguro('prg');
                const supKey = String(it.supervisor || '').trim().toLowerCase();
                const enriched = {
                    ...it,
                    supervisorUid: sesion.role === 'admin'
                        ? (mapaUids[supKey] || slugId(it.supervisor || 'supervisor', 'sup'))
                        : sesion.uid
                };
                batch.set(sdk.doc(db, path, progId), construirDocProgramacion(enriched, sesion));
                ids.push(progId);
            });
            await batch.commit();
            invalidarCacheConsultas();
            return { cantidad: ids.length, ids };
        } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, path);
        }
    }

    async function editarProgramacionAdmin(progId, cambios) {
        await ensureInit();
        const path = `sup_programaciones/${progId}`;
        try {
            const fecha = truncar(cambios.fechaProgramada, 10);
            const horaIni = truncar(cambios.horaInicio || cambios.horaProgramada || '08:00', 5);
            const horaFin = truncar(cambios.horaFin || '', 5);
            const parts = fecha.split('-');
            const anio = parseInt(parts[0], 10) || new Date().getFullYear();
            const mes = parseInt(parts[1], 10) || (new Date().getMonth() + 1);
            const supNombre = truncar(cambios.supervisor || cambios.colaborador, 100);
            const supUid = await resolverUidSupervisorPorNombreAdmin(supNombre);
            const updatePayload = {
                supervisorUid: truncar(supUid, 128),
                supervisor: supNombre,
                proyecto: truncar(cambios.proyecto, 120),
                ubicacion: truncar(cambios.ubicacion || '', 160),
                subUbicacion: truncar(cambios.subUbicacion || '', 160),
                fechaProgramada: fecha,
                horaProgramada: horaIni,
                mes: mes,
                anio: anio,
                notas: truncar(cambios.notas || '', 500),
                updatedAt: sdk.serverTimestamp()
            };
            if (/^[0-9]{2}:[0-9]{2}$/.test(horaFin)) {
                updatePayload.horaFin = horaFin;
            }
            await sdk.updateDoc(sdk.doc(db, 'sup_programaciones', progId), updatePayload);
            invalidarCacheConsultas();
            return { id: progId };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function cancelarProgramacion(progId, motivo, sesion) {
        await ensureInit();
        const motivoLimpio = truncar(motivo, 500);
        if (motivoLimpio.length < 3) throw new Error('Indica el motivo de la cancelación.');
        const path = `sup_programaciones/${progId}`;
        const ahora = new Date();
        const fechaCanc = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')} ${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
        try {
            await sdk.updateDoc(sdk.doc(db, 'sup_programaciones', progId), {
                estado: 'Cancelada',
                motivoCancelacion: motivoLimpio,
                canceladoPor: truncar(sesion.role === 'admin' ? 'ADMINISTRADOR' : sesion.supervisor, 100),
                fechaCancelacion: fechaCanc,
                updatedAt: sdk.serverTimestamp()
            });
            invalidarCacheConsultas();
            return { id: progId };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function marcarProgramacionRealizada(progId) {
        if (!progId) return;
        await ensureInit();
        const path = `sup_programaciones/${progId}`;
        const hoy = new Date();
        const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
        try {
            await sdk.updateDoc(sdk.doc(db, 'sup_programaciones', progId), {
                estado: 'Realizada',
                fechaRealizada: fechaHoy,
                updatedAt: sdk.serverTimestamp()
            });
            invalidarCacheConsultas();
        } catch (err) {
            console.warn('No se pudo actualizar estado de programación en Firestore:', err);
        }
    }

    async function eliminarProgramacionAdmin(progId) {
        await ensureInit();
        const path = `sup_programaciones/${progId}`;
        try {
            await sdk.deleteDoc(sdk.doc(db, 'sup_programaciones', progId));
            invalidarCacheConsultas();
            return { id: progId };
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
        }
    }

    // =========================================================================
    // REPORTES Y HALLAZGOS (TIEMPO REAL + PAPELERA GENERAL)
    // =========================================================================

    function calcularFechaVencida(fechaLimite, estado) {
        if (estado === 'Cerrado' || !fechaLimite) return false;
        const s = String(fechaLimite).trim();
        let iso = '';
        const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (dm) iso = `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
        else if (/^\d{4}-\d{2}-\d{2}/.test(s)) iso = s.slice(0, 10);
        if (!iso) return false;
        const hoy = new Date();
        const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
        return iso < hoyIso;
    }

    function mapDocHallazgo(d) {
        const h = d.data();
        return {
            id: d.id,
            idHallazgo: h.idHallazgo || d.id,
            reporteId: h.reporteId || '',
            supervisorUid: h.supervisorUid || '',
            supervisor: h.supervisor || '',
            proyecto: h.proyecto || '',
            ubicacion: h.ubicacion || '',
            subUbicacion: h.subUbicacion || '',
            area: h.area || '',
            hallazgo: h.hallazgo || '',
            observacion: h.observacion || '',
            prioridad: h.prioridad || 'Media',
            estado: h.estado || 'Abierto',
            responsable: h.responsable || '',
            fechaCreacion: h.fechaCreacion || '',
            fechaCreacionIso: h.fechaCreacionIso || '',
            hora: h.hora || '',
            fechaLimite: h.fechaLimite || '',
            fechaCierre: h.fechaCierre || '',
            horasResolucion: h.horasResolucion !== undefined ? h.horasResolucion : null,
            accionCorrectiva: h.accionCorrectiva || '',
            cerradoPor: h.cerradoPor || '',
            fotoAntesUrl: h.fotoAntesUrl || '',
            fotoDespuesUrl: h.fotoDespuesUrl || '',
            vencido: calcularFechaVencida(h.fechaLimite, h.estado)
        };
    }

    function ordenarHallazgosDesc(lista) {
        lista.sort((a, b) => String(b.fechaCreacionIso || '').localeCompare(String(a.fechaCreacionIso || '')) || String(b.idHallazgo).localeCompare(String(a.idHallazgo)));
        return lista;
    }

    function perteneceAMesReporte(r, y, m) {
        const rAnio = Number(r.anio) || parseInt(String(r.fechaIso || '').slice(0, 4), 10);
        const rMes = Number(r.mes) || parseInt(String(r.fechaIso || '').slice(5, 7), 10);
        return rAnio === y && rMes === m;
    }

    async function consultarReportesMes(anio, mes, sesion, { forzarRed = false } = {}) {
        const user = await waitForAuthReady();
        if (!user || !sesion) return [];
        const path = 'sup_reportes';
        const { y, m, inicio, fin } = rangoMesIso(anio, mes);
        const supNombre = truncar(sesion.supervisor || '', 100);

        if (sesion.role === 'admin') {
            const cacheKey = `rep_admin_${y}_${m}`;
            if (!forzarRed) {
                const cached = leerQCache(cacheKey, QCACHE_TTL_MES_MS);
                if (cached) return cached;
            }
            const lista = await consultarConUnionSupervisor({
                path,
                sesion,
                adminQuery: sdk.query(
                    sdk.collection(db, path),
                    sdk.where('fechaIso', '>=', inicio),
                    sdk.where('fechaIso', '<=', fin),
                    sdk.limit(1000)
                ),
                mapDocs: (docs) => docs
                    .map(d => ({ id: d.id, ...d.data() }))
                    .filter(r => r.eliminado !== true)
            });
            guardarQCache(cacheKey, lista);
            return lista;
        }

        const supCacheKey = `rep_sup_all_${user.uid}`;
        let todos = !forzarRed ? leerQCache(supCacheKey, QCACHE_TTL_MES_MS) : null;
        if (!todos) {
            todos = await consultarConUnionSupervisor({
                path,
                sesion,
                uidQuery: sdk.query(sdk.collection(db, path), sdk.where('supervisorUid', '==', user.uid), sdk.limit(1500)),
                nameQuery: supNombre ? sdk.query(sdk.collection(db, path), sdk.where('supervisor', '==', supNombre), sdk.limit(1500)) : null,
                mapDocs: (docs) => docs
                    .map(d => ({ id: d.id, ...d.data() }))
                    .filter(r => r.eliminado !== true)
            });
            guardarQCache(supCacheKey, todos);
        }
        return todos.filter(r => perteneceAMesReporte(r, y, m));
    }

    async function consultarReportesAnio(anio, sesion, { forzarRed = false } = {}) {
        const user = await waitForAuthReady();
        if (!user || !sesion) return [];
        const path = 'sup_reportes';
        const y = Number(anio) || new Date().getFullYear();
        const supNombre = truncar(sesion.supervisor || '', 100);

        if (sesion.role === 'admin') {
            const cacheKey = `rep_admin_anio_${y}`;
            if (!forzarRed) {
                const cached = leerQCache(cacheKey, QCACHE_TTL_LARGO_MS);
                if (cached) return cached;
            }
            const lista = await consultarConUnionSupervisor({
                path,
                sesion,
                adminQuery: sdk.query(sdk.collection(db, path), sdk.where('anio', '==', y), sdk.limit(3000)),
                mapDocs: (docs) => docs
                    .map(d => ({ id: d.id, ...d.data() }))
                    .filter(r => r.eliminado !== true)
            });
            guardarQCache(cacheKey, lista);
            return lista;
        }

        const supCacheKey = `rep_sup_all_${user.uid}`;
        let todos = !forzarRed ? leerQCache(supCacheKey, QCACHE_TTL_MES_MS) : null;
        if (!todos) {
            todos = await consultarConUnionSupervisor({
                path,
                sesion,
                uidQuery: sdk.query(sdk.collection(db, path), sdk.where('supervisorUid', '==', user.uid), sdk.limit(1500)),
                nameQuery: supNombre ? sdk.query(sdk.collection(db, path), sdk.where('supervisor', '==', supNombre), sdk.limit(1500)) : null,
                mapDocs: (docs) => docs
                    .map(d => ({ id: d.id, ...d.data() }))
                    .filter(r => r.eliminado !== true)
            });
            guardarQCache(supCacheKey, todos);
        }
        return todos.filter(r => (Number(r.anio) || parseInt(String(r.fechaIso || '').slice(0, 4), 10)) === y);
    }

    async function consultarHallazgos(sesion, { incluirCerrados = false, forzarRed = false } = {}) {
        const user = await waitForAuthReady();
        if (!user || !sesion) return [];
        const path = 'sup_hallazgos';
        const supNombre = truncar(sesion.supervisor || '', 100);

        if (sesion.role === 'admin') {
            const keyActivos = 'hal_admin_activos';
            const keyTodos = 'hal_admin_todos';
            if (!incluirCerrados) {
                if (!forzarRed) {
                    const cachedTodos = leerQCache(keyTodos, QCACHE_TTL_MES_MS);
                    if (cachedTodos) return cachedTodos.filter(h => h.estado !== 'Cerrado');
                    const cachedAct = leerQCache(keyActivos, QCACHE_TTL_MES_MS);
                    if (cachedAct) return cachedAct;
                }
                const activos = await consultarConUnionSupervisor({
                    path,
                    sesion,
                    adminQuery: sdk.query(sdk.collection(db, path), sdk.where('estado', 'in', ['Abierto', 'En Proceso']), sdk.limit(1000)),
                    mapDocs: (docs) => ordenarHallazgosDesc(docs.map(mapDocHallazgo))
                });
                guardarQCache(keyActivos, activos);
                return activos;
            }

            if (!forzarRed) {
                const cachedTodos = leerQCache(keyTodos, QCACHE_TTL_LARGO_MS);
                if (cachedTodos) return cachedTodos;
            }
            let activos = !forzarRed ? leerQCache(keyActivos, QCACHE_TTL_MES_MS) : null;
            const tareas = [];
            if (!activos) {
                tareas.push(
                    consultarConUnionSupervisor({
                        path,
                        sesion,
                        adminQuery: sdk.query(sdk.collection(db, path), sdk.where('estado', 'in', ['Abierto', 'En Proceso']), sdk.limit(1000)),
                        mapDocs: (docs) => ordenarHallazgosDesc(docs.map(mapDocHallazgo))
                    }).then(res => {
                        activos = res;
                        guardarQCache(keyActivos, res);
                    })
                );
            }
            let cerrados = [];
            tareas.push(
                consultarConUnionSupervisor({
                    path,
                    sesion,
                    adminQuery: sdk.query(sdk.collection(db, path), sdk.where('estado', '==', 'Cerrado'), sdk.limit(1500)),
                    mapDocs: (docs) => ordenarHallazgosDesc(docs.map(mapDocHallazgo))
                }).then(res => { cerrados = res; })
            );
            await Promise.all(tareas);
            const map = new Map();
            (cerrados || []).forEach(h => map.set(h.id, h));
            (activos || []).forEach(h => map.set(h.id, h));
            const todos = ordenarHallazgosDesc(Array.from(map.values()));
            guardarQCache(keyTodos, todos);
            return todos;
        }

        const supCacheKey = `hal_sup_all_${user.uid}`;
        let todosSup = !forzarRed ? leerQCache(supCacheKey, QCACHE_TTL_MES_MS) : null;
        if (!todosSup) {
            todosSup = await consultarConUnionSupervisor({
                path,
                sesion,
                uidQuery: sdk.query(sdk.collection(db, path), sdk.where('supervisorUid', '==', user.uid), sdk.limit(1500)),
                nameQuery: supNombre ? sdk.query(sdk.collection(db, path), sdk.where('supervisor', '==', supNombre), sdk.limit(1500)) : null,
                mapDocs: (docs) => ordenarHallazgosDesc(docs.map(mapDocHallazgo))
            });
            guardarQCache(supCacheKey, todosSup);
        }
        return todosSup;
    }

    async function suscribirReportes(anio, sesion, onData, onError) {
        const user = await waitForAuthReady();
        if (!user || !sesion) return () => {};
        const path = 'sup_reportes';
        const supNombre = truncar(sesion.supervisor || '', 100);

        return suscribirConUnionSupervisor({
            path,
            sesion,
            adminQuery: sdk.query(sdk.collection(db, path), sdk.where('anio', '==', Number(anio)), sdk.limit(5000)),
            uidQuery: sdk.query(sdk.collection(db, path), sdk.where('supervisorUid', '==', user.uid), sdk.limit(2500)),
            nameQuery: supNombre ? sdk.query(sdk.collection(db, path), sdk.where('supervisor', '==', supNombre), sdk.limit(2500)) : null,
            mapSnap: (docs) => docs
                .map(d => ({ id: d.id, ...d.data() }))
                .filter(r => {
                    if (r.eliminado === true) return false;
                    if (!anio) return true;
                    const rAnio = Number(r.anio) || parseInt(String(r.fechaIso || '').slice(0, 4), 10);
                    return rAnio === Number(anio);
                }),
            onData,
            onError
        });
    }

    async function suscribirHallazgos(sesion, onData, onError) {
        const user = await waitForAuthReady();
        if (!user || !sesion) return () => {};
        const path = 'sup_hallazgos';
        const supNombre = truncar(sesion.supervisor || '', 100);

        return suscribirConUnionSupervisor({
            path,
            sesion,
            adminQuery: sdk.query(sdk.collection(db, path), sdk.limit(3000)),
            uidQuery: sdk.query(sdk.collection(db, path), sdk.where('supervisorUid', '==', user.uid), sdk.limit(1500)),
            nameQuery: supNombre ? sdk.query(sdk.collection(db, path), sdk.where('supervisor', '==', supNombre), sdk.limit(1500)) : null,
            mapSnap: (docs) => ordenarHallazgosDesc(docs.map(mapDocHallazgo)),
            onData,
            onError
        });
    }

    async function guardarReporteYHallazgos({ reporte, hallazgos = [], programacionId = '' }) {
        const user = await waitForAuthReady();
        if (!user) throw new Error('Debes iniciar sesión para guardar el reporte.');

        const reporteId = truncar(reporte.reporteId || generarIdSeguro('SUP'), 128).replace(/[^a-zA-Z0-9_-]/g, '_');

        // Normalizar fechaIso (YYYY-MM-DD) y fechaDisplay (DD/MM/YYYY) de forma estricta
        const rawIso = truncar(reporte.fechaIso || '', 20);
        const rawFecha = truncar(reporte.fecha || '', 20);
        let fechaIso = '';
        if (/^\d{4}-\d{2}-\d{2}/.test(rawIso)) {
            fechaIso = rawIso.slice(0, 10);
        } else if (/^\d{4}-\d{2}-\d{2}/.test(rawFecha)) {
            fechaIso = rawFecha.slice(0, 10);
        } else {
            const mSlash = rawFecha.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
            if (mSlash) {
                fechaIso = `${mSlash[3]}-${mSlash[2].padStart(2, '0')}-${mSlash[1].padStart(2, '0')}`;
            } else {
                const hoyNow = new Date();
                fechaIso = `${hoyNow.getFullYear()}-${String(hoyNow.getMonth() + 1).padStart(2, '0')}-${String(hoyNow.getDate()).padStart(2, '0')}`;
            }
        }
        const parts = fechaIso.split('-');
        const anio = parseInt(parts[0], 10) || new Date().getFullYear();
        const mes = parseInt(parts[1], 10) || (new Date().getMonth() + 1);
        const dia = parseInt(parts[2], 10) || new Date().getDate();
        const fechaDisplay = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${anio}`;

        let supNombre = truncar(reporte.supervisor || user.displayName || '', 100);
        let targetSupervisorUid = user.uid;
        let esAdmin = false;
        try {
            esAdmin = await verificarEsAdmin(user);
            if (esAdmin && supNombre) {
                targetSupervisorUid = truncar(await resolverUidSupervisorPorNombreAdmin(supNombre), 128);
            } else if (!esAdmin) {
                // Garantizar perfil activo en /sup_usuarios/{uid} antes de crear el reporte
                const acceso = await obtenerAccesoPorEmail(user.email);
                if (acceso && acceso.nombre && supNombre.length < 2) {
                    supNombre = truncar(acceso.nombre, 100);
                }
                const perfilActual = await obtenerPerfilUsuario(user.uid).catch(() => null);
                if (!perfilActual && acceso && acceso.estado === 'Activo') {
                    await registrarPerfilSupervisor(user, acceso.nombre || supNombre || 'Supervisor');
                }
            }
        } catch (e) {
            targetSupervisorUid = user.uid;
        }
        if (supNombre.length < 2) supNombre = 'Supervisor';

        const numEnRango = (val, min, max, decimales = null) => {
            if (val === null || val === undefined || val === '') return null;
            const n = Number(val);
            if (!Number.isFinite(n) || n < min || n > max) return null;
            return decimales !== null ? Number(n.toFixed(decimales)) : n;
        };

        const proyectoLimpio = truncar(reporte.proyecto || '', 120);
        const proyectoFinal = proyectoLimpio.length >= 2 ? proyectoLimpio : 'Sin Proyecto';

        const reporteDocData = {
            reporteId: reporteId,
            supervisorUid: esAdmin ? targetSupervisorUid : user.uid,
            supervisor: supNombre,
            proyecto: proyectoFinal,
            ubicacion: truncar(reporte.ubicacion || '', 160),
            subUbicacion: truncar(reporte.subUbicacion || '', 160),
            fecha: truncar(fechaDisplay, 20),
            fechaIso: fechaIso,
            hora: truncar(reporte.hora || '', 20),
            dia: Math.trunc(dia),
            mes: Math.trunc(mes),
            anio: Math.trunc(anio),
            puntaje: reporte.puntaje !== null && reporte.puntaje !== undefined && reporte.puntaje !== '' && Number.isFinite(Number(reporte.puntaje)) ? Number(reporte.puntaje) : null,
            hallazgos: Array.isArray(hallazgos) ? Math.trunc(Math.min(500, hallazgos.length)) : 0,
            url: truncar(reporte.url || '', 500),
            seleccionMultiple: truncar(reporte.seleccionMultiple || '', 300),
            programacionId: truncar(programacionId || '', 128),
            eliminado: false,
            fechaEliminacion: '',
            horaEliminacion: '',
            eliminadoPor: '',
            createdAt: sdk.serverTimestamp(),
            updatedAt: sdk.serverTimestamp()
        };

        if (reporte.horaInicio) reporteDocData.horaInicio = truncar(reporte.horaInicio, 20);
        const durMin = numEnRango(reporte.duracionMinutos, 0, 1440, 1);
        if (durMin !== null) reporteDocData.duracionMinutos = durMin;
        const gLat = numEnRango(reporte.gpsLat, -90, 90, 6);
        const gLng = numEnRango(reporte.gpsLng, -180, 180, 6);
        if (gLat !== null && gLng !== null) {
            reporteDocData.gpsLat = gLat;
            reporteDocData.gpsLng = gLng;
            const gPrec = numEnRango(reporte.gpsPrecisionM, 0, 100000, 0);
            if (gPrec !== null) reporteDocData.gpsPrecisionM = gPrec;
            if (reporte.gpsCapturadoEn) reporteDocData.gpsCapturadoEn = truncar(reporte.gpsCapturadoEn, 30);
        }
        const gIniLat = numEnRango(reporte.gpsInicioLat, -90, 90, 6);
        const gIniLng = numEnRango(reporte.gpsInicioLng, -180, 180, 6);
        if (gIniLat !== null && gIniLng !== null) {
            reporteDocData.gpsInicioLat = gIniLat;
            reporteDocData.gpsInicioLng = gIniLng;
            const gIniPrec = numEnRango(reporte.gpsInicioPrecisionM, 0, 100000, 0);
            if (gIniPrec !== null) reporteDocData.gpsInicioPrecisionM = gIniPrec;
        }
        if (typeof reporte.gpsObligatorioActivo === 'boolean') {
            reporteDocData.gpsObligatorioActivo = reporte.gpsObligatorioActivo;
        }

        const path = `sup_reportes/${reporteId}`;
        const reporteRef = sdk.doc(db, 'sup_reportes', reporteId);
        let alreadyExisted = false;
        try {
            const prevSnap = await sdk.getDoc(reporteRef);
            if (prevSnap && prevSnap.exists()) {
                alreadyExisted = true;
                const prevUrl = String((prevSnap.data() && prevSnap.data().url) || '').trim();
                if (!prevUrl && reporteDocData.url) {
                    await actualizarUrlReporte(reporteId, reporteDocData.url);
                }
            }
        } catch (eCheck) {
            // Si el documento no existe aún o getDoc devuelve permiso restringido, intentar crearlo directamente
        }

        if (!alreadyExisted) {
            try {
                await sdk.setDoc(reporteRef, reporteDocData);
            } catch (errRep) {
                console.warn('Diagnóstico escritura sup_reportes:', {
                    reporteId,
                    esAdmin,
                    uidMatch: reporteDocData.supervisorUid === user.uid,
                    keysCount: Object.keys(reporteDocData).length
                });
                handleFirestoreError(errRep, OperationType.CREATE, path);
            }
        }

        // Escribir hallazgos en lotes pequeños (máx. 3 docs por batch) para no exceder límite de lecturas en reglas
        const hallazgoIds = [];
        const hallazgosDocs = (hallazgos || []).map((h, idx) => {
            const hidRaw = truncar(h.idHallazgo || `HAL-${anio}${String(mes).padStart(2, '0')}${String(dia).padStart(2, '0')}-${reporteId.slice(-6)}-${idx + 1}`, 64).replace(/[^a-zA-Z0-9_-]/g, '-');
            const hid = hidRaw.length >= 1 ? hidRaw : `HAL-${Date.now()}-${idx + 1}`;
            hallazgoIds.push(hid);
            const areaTxt = truncar(h.area || 'General', 120) || 'General';
            const hallTxtRaw = truncar(h.hallazgo || h.pregunta || 'No Cumple', 500);
            const hallTxt = hallTxtRaw.length >= 2 ? hallTxtRaw : 'Hallazgo registrado';
            return {
                hid,
                data: {
                    idHallazgo: hid,
                    reporteId: reporteId,
                    supervisorUid: esAdmin ? targetSupervisorUid : user.uid,
                    supervisor: supNombre,
                    proyecto: proyectoFinal,
                    ubicacion: truncar(reporte.ubicacion || '', 160),
                    subUbicacion: truncar(reporte.subUbicacion || '', 160),
                    area: areaTxt,
                    hallazgo: hallTxt,
                    observacion: truncar(h.observacion || '', 1000),
                    prioridad: ['Crítica', 'Media', 'Baja'].includes(h.prioridad) ? h.prioridad : 'Media',
                    estado: 'Abierto',
                    responsable: truncar(h.responsable || '', 120),
                    fechaCreacion: truncar(fechaDisplay, 20),
                    fechaCreacionIso: fechaIso,
                    hora: truncar(reporte.hora || '', 20),
                    fechaLimite: truncar(h.fechaLimite || '', 20),
                    fechaCierre: '',
                    horasResolucion: null,
                    accionCorrectiva: '',
                    cerradoPor: '',
                    fotoAntesUrl: truncar(h.fotoAntesUrl || '', 500),
                    fotoDespuesUrl: '',
                    createdAt: sdk.serverTimestamp(),
                    updatedAt: sdk.serverTimestamp()
                }
            };
        });

        const CHUNK_SIZE = 3;
        for (let i = 0; i < hallazgosDocs.length; i += CHUNK_SIZE) {
            const slice = hallazgosDocs.slice(i, i + CHUNK_SIZE);
            const toCreate = [];
            for (const item of slice) {
                if (alreadyExisted) {
                    const hSnap = await sdk.getDoc(sdk.doc(db, 'sup_hallazgos', item.hid)).catch(() => null);
                    if (hSnap && hSnap.exists()) continue;
                }
                toCreate.push(item);
            }
            if (toCreate.length > 0) {
                const hPath = `sup_hallazgos/${toCreate[0].hid}`;
                try {
                    const hBatch = sdk.writeBatch(db);
                    toCreate.forEach(item => {
                        hBatch.set(sdk.doc(db, 'sup_hallazgos', item.hid), item.data);
                    });
                    await hBatch.commit();
                } catch (errHal) {
                    handleFirestoreError(errHal, OperationType.CREATE, hPath);
                }
            }
        }

        if (programacionId) {
            try {
                await marcarProgramacionRealizada(programacionId);
            } catch (eProg) {
                console.warn('No se pudo actualizar estado de programación:', eProg);
            }
        }
        invalidarCacheConsultas();
        return { reporteId, hallazgoIds, alreadyExisted };
    }

    async function actualizarUrlReporte(reporteId, url) {
        if (!reporteId || !url) return;
        await ensureInit();
        const path = `sup_reportes/${reporteId}`;
        try {
            await sdk.updateDoc(sdk.doc(db, 'sup_reportes', reporteId), {
                url: truncar(url, 500),
                updatedAt: sdk.serverTimestamp()
            });
            invalidarCacheConsultas();
        } catch (err) {
            console.warn('No se pudo sincronizar URL del PDF en Firestore:', err);
        }
    }

    async function actualizarFotosHallazgosDesdeDrive(hallazgosCreadosDrive, hallazgoIdsLocal) {
        if (!Array.isArray(hallazgosCreadosDrive) || !hallazgosCreadosDrive.length) return;
        await ensureInit();
        try {
            const batch = sdk.writeBatch(db);
            let cambios = 0;
            hallazgosCreadosDrive.forEach((hd, idx) => {
                const targetId = hallazgoIdsLocal[idx];
                if (targetId && hd && hd.fotoAntesUrl) {
                    batch.update(sdk.doc(db, 'sup_hallazgos', targetId), {
                        fotoAntesUrl: truncar(hd.fotoAntesUrl, 500),
                        updatedAt: sdk.serverTimestamp()
                    });
                    cambios++;
                }
            });
            if (cambios > 0) {
                await batch.commit();
                invalidarCacheConsultas();
            }
        } catch (err) {
            console.warn('No se pudieron sincronizar URLs de fotos Antes en Firestore:', err);
        }
    }

    async function actualizarHallazgo(hallazgoId, cambios) {
        await ensureInit();
        const path = `sup_hallazgos/${hallazgoId}`;
        try {
            const payload = {
                estado: ['Abierto', 'En Proceso', 'Cerrado'].includes(cambios.estado) ? cambios.estado : 'Abierto',
                responsable: truncar(cambios.responsable || '', 120),
                accionCorrectiva: truncar(cambios.accionCorrectiva || '', 1000),
                cerradoPor: truncar(cambios.cerradoPor || '', 120),
                fotoDespuesUrl: truncar(cambios.fotoDespuesUrl || '', 500),
                fechaCierre: truncar(cambios.fechaCierre || '', 20),
                horasResolucion: cambios.horasResolucion !== undefined && cambios.horasResolucion !== null && !isNaN(Number(cambios.horasResolucion))
                    ? Number(cambios.horasResolucion)
                    : null,
                updatedAt: sdk.serverTimestamp()
            };
            await sdk.updateDoc(sdk.doc(db, 'sup_hallazgos', hallazgoId), payload);
            invalidarCacheConsultas();
            return payload;
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function eliminarHallazgoAdmin(hallazgoId) {
        await ensureInit();
        const path = `sup_hallazgos/${hallazgoId}`;
        try {
            await sdk.deleteDoc(sdk.doc(db, 'sup_hallazgos', hallazgoId));
            invalidarCacheConsultas();
            return { id: hallazgoId };
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
        }
    }

    async function moverReporteAPapelera(reporteId, eliminadoPor = 'ADMINISTRADOR') {
        await ensureInit();
        const path = `sup_reportes/${reporteId}`;
        const now = new Date();
        const fechaElim = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
        const horaElim = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        try {
            await sdk.updateDoc(sdk.doc(db, 'sup_reportes', reporteId), {
                eliminado: true,
                fechaEliminacion: fechaElim,
                horaEliminacion: horaElim,
                eliminadoPor: truncar(eliminadoPor, 100),
                updatedAt: sdk.serverTimestamp()
            });
            invalidarCacheConsultas();
            return { id: reporteId };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function obtenerPapeleraGeneral() {
        await ensureInit();
        const path = 'sup_reportes';
        try {
            const q = sdk.query(sdk.collection(db, path), sdk.where('eliminado', '==', true), sdk.limit(500));
            const snap = await sdk.getDocs(q);
            const items = snap.docs.map(d => {
                const r = d.data();
                return {
                    id: d.id,
                    reporteId: r.reporteId || d.id,
                    proyecto: r.proyecto || '',
                    fechaReporte: r.fecha || '',
                    supervisor: r.supervisor || '',
                    ubicacion: r.ubicacion || '',
                    subUbicacion: r.subUbicacion || '',
                    url: r.url || '',
                    fechaEliminacion: r.fechaEliminacion || '',
                    horaEliminacion: r.horaEliminacion || '',
                    eliminadoPor: r.eliminadoPor || ''
                };
            });
            items.sort((a, b) => String(b.fechaEliminacion || '').localeCompare(String(a.fechaEliminacion || '')));
            return items;
        } catch (err) {
            handleFirestoreError(err, OperationType.LIST, path);
        }
    }

    async function restaurarReporteDePapelera(reporteId) {
        await ensureInit();
        const path = `sup_reportes/${reporteId}`;
        try {
            await sdk.updateDoc(sdk.doc(db, 'sup_reportes', reporteId), {
                eliminado: false,
                fechaEliminacion: '',
                horaEliminacion: '',
                eliminadoPor: '',
                updatedAt: sdk.serverTimestamp()
            });
            invalidarCacheConsultas();
            return { id: reporteId };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function eliminarReporteDefinitivo(reporteId) {
        await ensureInit();
        const path = `sup_reportes/${reporteId}`;
        try {
            await sdk.deleteDoc(sdk.doc(db, 'sup_reportes', reporteId));
            invalidarCacheConsultas();
            return { id: reporteId };
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
        }
    }

    async function moverReportesAPapeleraLote(reporteIds, eliminadoPor = 'ADMINISTRADOR') {
        await ensureInit();
        const ids = Array.from(new Set((reporteIds || []).map(x => String(x || '').trim()).filter(Boolean)));
        if (!ids.length) return { count: 0 };
        const path = 'sup_reportes';
        const now = new Date();
        const fechaElim = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
        const horaElim = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const actor = truncar(eliminadoPor, 100);
        try {
            const CHUNK = 400;
            for (let i = 0; i < ids.length; i += CHUNK) {
                const batch = sdk.writeBatch(db);
                ids.slice(i, i + CHUNK).forEach(rid => {
                    batch.update(sdk.doc(db, 'sup_reportes', rid), {
                        eliminado: true,
                        fechaEliminacion: fechaElim,
                        horaEliminacion: horaElim,
                        eliminadoPor: actor,
                        updatedAt: sdk.serverTimestamp()
                    });
                });
                await batch.commit();
            }
            invalidarCacheConsultas();
            return { count: ids.length };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function restaurarReportesDePapeleraLote(reporteIds) {
        await ensureInit();
        const ids = Array.from(new Set((reporteIds || []).map(x => String(x || '').trim()).filter(Boolean)));
        if (!ids.length) return { count: 0 };
        const path = 'sup_reportes';
        try {
            const CHUNK = 400;
            for (let i = 0; i < ids.length; i += CHUNK) {
                const batch = sdk.writeBatch(db);
                ids.slice(i, i + CHUNK).forEach(rid => {
                    batch.update(sdk.doc(db, 'sup_reportes', rid), {
                        eliminado: false,
                        fechaEliminacion: '',
                        horaEliminacion: '',
                        eliminadoPor: '',
                        updatedAt: sdk.serverTimestamp()
                    });
                });
                await batch.commit();
            }
            invalidarCacheConsultas();
            return { count: ids.length };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function eliminarReportesDefinitivoLote(reporteIds) {
        await ensureInit();
        const ids = Array.from(new Set((reporteIds || []).map(x => String(x || '').trim()).filter(Boolean)));
        if (!ids.length) return { count: 0 };
        const path = 'sup_reportes';
        try {
            const CHUNK = 400;
            for (let i = 0; i < ids.length; i += CHUNK) {
                const batch = sdk.writeBatch(db);
                ids.slice(i, i + CHUNK).forEach(rid => {
                    batch.delete(sdk.doc(db, 'sup_reportes', rid));
                });
                await batch.commit();
            }
            invalidarCacheConsultas();
            return { count: ids.length };
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
        }
    }

    function obtenerFechaHoyIsoLocal() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    async function obtenerResumenMenuRapido({ role, uid, supervisor } = {}) {
        const user = await waitForAuthReady();
        if (!user) {
            return { programaciones: [], hallazgos: [] };
        }
        const effectiveUid = uid || user.uid;
        const supNombre = truncar(supervisor || user.displayName || '', 100);
        const hoyIso = obtenerFechaHoyIsoLocal();

        try {
            if (role === 'admin') {
                // Solo cargar visitas de hoy y hallazgos activos (ahorra miles de lecturas diarias)
                const qProg = sdk.query(sdk.collection(db, 'sup_programaciones'), sdk.where('fechaProgramada', '==', hoyIso), sdk.limit(500));
                const qHal = sdk.query(sdk.collection(db, 'sup_hallazgos'), sdk.where('estado', 'in', ['Abierto', 'En Proceso']), sdk.limit(1000));
                const [snapProg, snapHal] = await Promise.all([sdk.getDocs(qProg), sdk.getDocs(qHal)]);
                return {
                    programaciones: snapProg.docs.map(d => ({ id: d.id, ...d.data() })),
                    hallazgos: snapHal.docs.map(d => ({ id: d.id, ...d.data() }))
                };
            }

            // Para supervisores: unir registros por UID y por nombre autorizado (igual que Agenda y Hallazgos)
            const qProgUid = sdk.query(sdk.collection(db, 'sup_programaciones'), sdk.where('supervisorUid', '==', effectiveUid), sdk.limit(500));
            const qHalUid = sdk.query(sdk.collection(db, 'sup_hallazgos'), sdk.where('supervisorUid', '==', effectiveUid), sdk.limit(500));
            const qProgNom = supNombre ? sdk.query(sdk.collection(db, 'sup_programaciones'), sdk.where('supervisor', '==', supNombre), sdk.limit(500)) : null;
            const qHalNom = supNombre ? sdk.query(sdk.collection(db, 'sup_hallazgos'), sdk.where('supervisor', '==', supNombre), sdk.limit(500)) : null;

            const safeDocs = async (q) => {
                if (!q) return [];
                try {
                    const snap = await sdk.getDocs(q);
                    return snap.docs;
                } catch (e) {
                    return [];
                }
            };

            const [pUidDocs, pNomDocs, hUidDocs, hNomDocs] = await Promise.all([
                safeDocs(qProgUid),
                safeDocs(qProgNom),
                safeDocs(qHalUid),
                safeDocs(qHalNom)
            ]);

            const progMap = new Map();
            pNomDocs.forEach(d => progMap.set(d.id, { id: d.id, ...d.data() }));
            pUidDocs.forEach(d => progMap.set(d.id, { id: d.id, ...d.data() }));

            const halMap = new Map();
            hNomDocs.forEach(d => halMap.set(d.id, { id: d.id, ...d.data() }));
            hUidDocs.forEach(d => halMap.set(d.id, { id: d.id, ...d.data() }));

            return {
                programaciones: Array.from(progMap.values()),
                hallazgos: Array.from(halMap.values())
            };
        } catch (err) {
            console.warn('No se pudo cargar resumen rápido del menú:', err);
            return { programaciones: [], hallazgos: [] };
        }
    }

    async function suscribirResumenMenuRapido(sesion, onUpdate, onError) {
        const user = await waitForAuthReady();
        if (!user || !sesion) return () => {};
        const anioActual = new Date().getFullYear();
        const hoyIso = obtenerFechaHoyIsoLocal();
        let progsActuales = [];
        let halsActuales = [];
        let progListo = false;
        let halListo = false;
        let activo = true;

        const emitir = () => {
            if (!activo) return;
            if (!progListo && !halListo) return;
            if (typeof onUpdate === 'function') {
                onUpdate({
                    programaciones: progsActuales,
                    hallazgos: halsActuales,
                    completo: progListo && halListo
                });
            }
        };

        if (sesion.role === 'admin') {
            // Para Administrador, suscribir únicamente visitas de hoy y hallazgos activos (reduce drásticamente cuota de lecturas)
            const qProgHoy = sdk.query(sdk.collection(db, 'sup_programaciones'), sdk.where('fechaProgramada', '==', hoyIso), sdk.limit(500));
            const qHalActivos = sdk.query(sdk.collection(db, 'sup_hallazgos'), sdk.where('estado', 'in', ['Abierto', 'En Proceso']), sdk.limit(1000));

            const unsubProg = sdk.onSnapshot(qProgHoy, (snap) => {
                progsActuales = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                progListo = true;
                emitir();
            }, (err) => {
                progListo = true;
                if (typeof onError === 'function') onError(err);
            });

            const unsubHal = sdk.onSnapshot(qHalActivos, (snap) => {
                halsActuales = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                halListo = true;
                emitir();
            }, (err) => {
                halListo = true;
                if (typeof onError === 'function') onError(err);
            });

            return () => {
                activo = false;
                try { unsubProg(); } catch (e) {}
                try { unsubHal(); } catch (e) {}
            };
        }

        const unsubProg = await suscribirProgramaciones(
            anioActual,
            sesion,
            (lista) => {
                progsActuales = Array.isArray(lista) ? lista : [];
                progListo = true;
                emitir();
            },
            (err) => {
                progListo = true;
                if (typeof onError === 'function') onError(err);
            }
        );

        const unsubHal = await suscribirHallazgos(
            sesion,
            (lista) => {
                halsActuales = Array.isArray(lista) ? lista : [];
                halListo = true;
                emitir();
            },
            (err) => {
                halListo = true;
                if (typeof onError === 'function') onError(err);
            }
        );

        return () => {
            activo = false;
            try { unsubProg(); } catch (e) {}
            try { unsubHal(); } catch (e) {}
        };
    }

    function obtenerNombresAdministradores() {
        return [...ADMIN_SUPERVISOR_NAMES];
    }

    // =========================================================================
    // IMPORTACIÓN HISTÓRICA DESDE GOOGLE SHEETS (SOLO ADMINISTRADOR)
    // =========================================================================

    async function importarHistoricoDesdeSheets({ adminPassword, mes, anio, onProgress }) {
        await ensureInit();
        const url = window.PIBRISA_ENDPOINTS && window.PIBRISA_ENDPOINTS.SUPERVISION_DATOS;
        if (!url) throw new Error('Endpoint de Apps Script no configurado.');

        const notify = (msg) => { if (typeof onProgress === 'function') onProgress(msg); };
        notify('Validando acceso en Google Sheets...');

        // 1. Obtener token temporal de admin en Apps Script
        const authResp = await fetch(url, {
            method: 'POST',
            body: JSON.stringify({
                action: 'validarSesionSupervisor',
                supervisor: 'ADMINISTRADOR',
                esAdmin: true,
                password: adminPassword
            })
        }).then(r => r.json());
        if (authResp.status !== 'success' || !authResp.data?.valida || !authResp.data?.token) {
            throw new Error(authResp.data?.message || authResp.message || 'Contraseña de administrador de Sheets incorrecta.');
        }
        const sheetsToken = authResp.data.token;

        const anioNum = parseInt(anio, 10) || new Date().getFullYear();
        const mesesAImportar = (String(mes).toUpperCase() === 'TODOS')
            ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
            : [parseInt(mes, 10) || (new Date().getMonth() + 1)];

        // Resolver mapa de UIDs de supervisores ya registrados en Firestore
        const roster = await listarSupervisoresAdmin();
        const uidPorSup = {};
        roster.forEach(r => { if (r.nombre && r.linkedUid) uidPorSup[r.nombre.toLowerCase()] = r.linkedUid; });
        const resolveUid = (nombre) => uidPorSup[String(nombre || '').trim().toLowerCase()] || slugId(nombre || 'supervisor', 'sup');
        const ensureMin2 = (val, fallback, maxLen) => {
            const s = truncar(val || '', maxLen);
            return s.length >= 2 ? s : fallback;
        };

        const opsMap = new Map();
        const hallazgosVistosPorId = new Map();
        let totalReportes = 0;
        let totalHallazgos = 0;
        let totalProgramaciones = 0;
        let hallazgosYaRecolectados = false;

        for (let mIdx = 0; mIdx < mesesAImportar.length; mIdx++) {
            const mNum = mesesAImportar[mIdx];
            notify(`Leyendo Google Sheets (${mIdx + 1}/${mesesAImportar.length}) — Mes ${String(mNum).padStart(2, '0')}/${anioNum}...`);

            const [datosResp, agendaResp] = await Promise.all([
                fetch(url, {
                    method: 'POST',
                    body: JSON.stringify({
                        action: 'obtenerDatosPorSesion',
                        mes: String(mNum).padStart(2, '0'),
                        anio: String(anioNum),
                        sessionToken: sheetsToken
                    })
                }).then(r => r.json()),
                fetch(url, {
                    method: 'POST',
                    body: JSON.stringify({
                        action: 'obtenerAgendaSupervisor',
                        mes: mNum,
                        anio: anioNum,
                        sessionToken: sheetsToken
                    })
                }).then(r => r.json())
            ]);

            const reportes = (datosResp.status === 'success' && Array.isArray(datosResp.data?.listaReportes)) ? datosResp.data.listaReportes : [];
            const hallazgos = (!hallazgosYaRecolectados && datosResp.status === 'success' && Array.isArray(datosResp.data?.hallazgosLista))
                ? datosResp.data.hallazgosLista
                : [];
            if (hallazgos.length > 0) hallazgosYaRecolectados = true;
            const agenda = (agendaResp.status === 'success' && Array.isArray(agendaResp.data?.programacion)) ? agendaResp.data.programacion : [];
            const sups = (datosResp.status === 'success' && Array.isArray(datosResp.data?.supervisores)) ? datosResp.data.supervisores : [];

            totalReportes += reportes.length;
            totalHallazgos += hallazgos.length;
            totalProgramaciones += agenda.length;

            // Nota: no re-crear supervisores históricos desde Sheets para no reactivar ex-supervisores dados de baja.

            // Reportes
            const extraerDriveIdCorto = (urlStr) => {
                const s = String(urlStr || '');
                const m = s.match(/\/d\/([a-zA-Z0-9_-]{8,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{8,})/);
                return m ? m[1].slice(0, 18) : '';
            };

            reportes.forEach((r, idx) => {
                let fechaIso = '';
                const rawIso = String(r.fechaIso || '').trim();
                if (/^\d{4}-\d{2}-\d{2}$/.test(rawIso)) {
                    fechaIso = rawIso;
                } else {
                    const dm = String(r.fecha || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
                    if (dm) {
                        const y = Math.min(2100, Math.max(2020, parseInt(dm[3], 10) || anioNum));
                        const mo = Math.min(12, Math.max(1, parseInt(dm[2], 10) || mNum));
                        const d = Math.min(31, Math.max(1, parseInt(dm[1], 10) || 1));
                        fechaIso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    } else {
                        const d = Math.min(28, Math.max(1, parseInt(r.dia, 10) || 1));
                        fechaIso = `${anioNum}-${String(mNum).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    }
                }
                const p = fechaIso.split('-');
                const anioSafe = Math.min(2100, Math.max(2020, parseInt(p[0], 10) || anioNum));
                const mesSafe = Math.min(12, Math.max(1, parseInt(p[1], 10) || mNum));
                const diaSafe = Math.min(31, Math.max(1, parseInt(p[2], 10) || 1));
                fechaIso = `${anioSafe}-${String(mesSafe).padStart(2, '0')}-${String(diaSafe).padStart(2, '0')}`;

                const supNombre = ensureMin2(r.supervisor, 'Sin asignar', 100);
                const proyNombre = ensureMin2(r.proyecto, 'Proyecto', 120);
                let repId = truncar(
                    r.reporteId || slugId(`${proyNombre}_${fechaIso}_${supNombre}_${mNum}_${idx}`, 'imp'),
                    120
                ).replace(/[^a-zA-Z0-9_-]/g, '_');
                if (!repId) repId = `imp_${anioSafe}_${mNum}_${idx}`;

                // Evitar colisiones de ID si dos reportes largos se truncan igual en slugId
                if (opsMap.has(`sup_reportes/${repId}`)) {
                    const driveTag = extraerDriveIdCorto(r.url);
                    const sufijo = driveTag ? `_${driveTag}` : `_m${mNum}_i${idx}`;
                    repId = `${repId.slice(0, Math.max(10, 120 - sufijo.length))}${sufijo}`.replace(/[^a-zA-Z0-9_-]/g, '_');
                    let extra = 2;
                    while (opsMap.has(`sup_reportes/${repId}`)) {
                        const tag = `_${extra++}`;
                        repId = `${repId.slice(0, 120 - tag.length)}${tag}`;
                    }
                }

                const fechaDisplayRaw = truncar(r.fecha || `${String(diaSafe).padStart(2, '0')}/${String(mesSafe).padStart(2, '0')}/${anioSafe}`, 20);
                const fechaDisplay = fechaDisplayRaw.length >= 8
                    ? fechaDisplayRaw
                    : `${String(diaSafe).padStart(2, '0')}/${String(mesSafe).padStart(2, '0')}/${anioSafe}`;

                opsMap.set(`sup_reportes/${repId}`, {
                    col: 'sup_reportes',
                    id: repId,
                    data: {
                        reporteId: repId,
                        supervisorUid: resolveUid(supNombre),
                        supervisor: supNombre,
                        proyecto: proyNombre,
                        ubicacion: truncar(r.ubicacion || '', 160),
                        subUbicacion: truncar(r.subUbicacion || '', 160),
                        fecha: fechaDisplay,
                        fechaIso: fechaIso,
                        hora: truncar(r.hora || '', 20),
                        dia: diaSafe,
                        mes: mesSafe,
                        anio: anioSafe,
                        puntaje: r.puntaje !== null && r.puntaje !== undefined && r.puntaje !== '' && !isNaN(Number(r.puntaje)) ? Number(r.puntaje) : null,
                        hallazgos: Math.min(500, Math.max(0, parseInt(r.hallazgos, 10) || 0)),
                        url: truncar(r.url || '', 500),
                        seleccionMultiple: truncar(r.seleccionMultiple || '', 300),
                        programacionId: '',
                        eliminado: false,
                        fechaEliminacion: '',
                        horaEliminacion: '',
                        eliminadoPor: '',
                        createdAt: sdk.serverTimestamp(),
                        updatedAt: sdk.serverTimestamp()
                    }
                });
            });

            // Hallazgos (todos los proyectos, evitando colisión si dos proyectos comparten HAL-2026-0001)
            hallazgos.forEach((h, idx) => {
                const proyNombre = ensureMin2(h.proyecto, 'Proyecto', 120);
                const supNombre = ensureMin2(h.supervisor, 'Sin asignar', 100);
                const rawHid = truncar(h.idHallazgo || `HAL-IMP-${idx + 1}`, 48).replace(/[^a-zA-Z0-9_-]/g, '-');
                let hid = rawHid;
                if (hallazgosVistosPorId.has(hid) && hallazgosVistosPorId.get(hid) !== proyNombre) {
                    const pSlug = proyNombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 10) || 'p';
                    hid = truncar(`${rawHid}-${pSlug}`, 64);
                }
                hallazgosVistosPorId.set(hid, proyNombre);
                const dm = String(h.fechaCreacion || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
                const fIso = dm ? `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}` : String(h.fechaCreacion || '').slice(0, 10);
                opsMap.set(`sup_hallazgos/${hid}`, {
                    col: 'sup_hallazgos',
                    id: hid,
                    data: {
                        idHallazgo: hid,
                        reporteId: truncar(h.reporteId || '', 128),
                        supervisorUid: resolveUid(supNombre),
                        supervisor: supNombre,
                        proyecto: proyNombre,
                        ubicacion: truncar(h.ubicacion || '', 160),
                        subUbicacion: truncar(h.subUbicacion || '', 160),
                        area: truncar(h.area || 'General', 120) || 'General',
                        hallazgo: ensureMin2(h.hallazgo, 'Hallazgo registrado', 500),
                        observacion: truncar(h.observacion || '', 1000),
                        prioridad: ['Crítica', 'Media', 'Baja'].includes(h.prioridad) ? h.prioridad : 'Media',
                        estado: ['Abierto', 'En Proceso', 'Cerrado'].includes(h.estado) ? h.estado : 'Abierto',
                        responsable: truncar(h.responsable || '', 120),
                        fechaCreacion: truncar(h.fechaCreacion || '', 20),
                        fechaCreacionIso: truncar(fIso, 20),
                        hora: truncar(h.hora || '', 20),
                        fechaLimite: truncar(h.fechaLimite || '', 20),
                        fechaCierre: truncar(h.fechaCierre || '', 20),
                        horasResolucion: h.horasResolucion !== null && h.horasResolucion !== undefined && h.horasResolucion !== '' && !isNaN(Number(h.horasResolucion))
                            ? Math.max(0, Number(h.horasResolucion))
                            : null,
                        accionCorrectiva: truncar(h.accionCorrectiva || '', 1000),
                        cerradoPor: truncar(h.cerradoPor || '', 120),
                        fotoAntesUrl: truncar(h.fotoAntesUrl || '', 500),
                        fotoDespuesUrl: truncar(h.fotoDespuesUrl || '', 500),
                        createdAt: sdk.serverTimestamp(),
                        updatedAt: sdk.serverTimestamp()
                    }
                });
            });

            // Agenda / Programación
            agenda.forEach((a, idx) => {
                const fecha = truncar(a.fechaProgramada || `${anioNum}-${String(mNum).padStart(2, '0')}-01`, 10);
                if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return;
                const p = fecha.split('-');
                const supNombre = ensureMin2(a.colaborador || a.supervisor, 'Sin asignar', 100);
                const proyNombre = ensureMin2(a.proyecto, 'Proyecto', 120);
                const pid = truncar(a.id || `prg_imp_${anioNum}_${mNum}_${idx + 1}`, 128).replace(/[^a-zA-Z0-9_-]/g, '_');
                const estRaw = a.cancelada ? 'Cancelada' : (a.realizada ? 'Realizada' : (a.estado || 'Programada'));
                const est = ['Programada', 'Realizada', 'Cancelada'].includes(estRaw) ? estRaw : 'Programada';
                const horaIni = /^\d{2}:\d{2}$/.test(String(a.horaInicio || a.horaProgramada || ''))
                    ? String(a.horaInicio || a.horaProgramada)
                    : '08:00';
                const horaFin = /^\d{2}:\d{2}$/.test(String(a.horaFin || '')) ? String(a.horaFin) : '';
                const docData = {
                    supervisorUid: resolveUid(supNombre),
                    supervisor: supNombre,
                    proyecto: proyNombre,
                    ubicacion: truncar(a.ubicacion || '', 160),
                    subUbicacion: truncar(a.subUbicacion || '', 160),
                    fechaProgramada: fecha,
                    horaProgramada: horaIni,
                    mes: Math.min(12, Math.max(1, parseInt(p[1], 10) || mNum)),
                    anio: Math.min(2100, Math.max(2020, parseInt(p[0], 10) || anioNum)),
                    notas: truncar(a.notas || '', 500),
                    estado: est,
                    fechaRealizada: truncar(a.fechaRealizacion || a.fechaRealizada || '', 30),
                    motivoCancelacion: est === 'Cancelada' ? ensureMin2(a.motivoCancelacion, 'Cancelada (histórico)', 500) : '',
                    canceladoPor: truncar(a.canceladoPor || '', 100),
                    fechaCancelacion: truncar(a.fechaCancelacion || '', 30),
                    createdAt: sdk.serverTimestamp(),
                    updatedAt: sdk.serverTimestamp()
                };
                if (horaFin) docData.horaFin = horaFin;
                opsMap.set(`sup_programaciones/${pid}`, {
                    col: 'sup_programaciones',
                    id: pid,
                    data: docData
                });
            });
        }

        // Verificación paralela de existentes y guardado en lotes con respaldo por documento
        const ops = Array.from(opsMap.values());
        notify(`Verificando ${ops.length} registros en Firebase...`);
        const pendientesCrear = [];
        let existentes = 0;
        let enPapelera = 0;

        for (let i = 0; i < ops.length; i += 25) {
            const grupo = ops.slice(i, i + 25);
            const snaps = await Promise.all(grupo.map(op => sdk.getDoc(sdk.doc(db, op.col, op.id))));
            snaps.forEach((snap, idx) => {
                const op = grupo[idx];
                if (!snap.exists()) {
                    pendientesCrear.push(op);
                } else {
                    existentes++;
                    if (op.col === 'sup_reportes' && snap.data()?.eliminado === true) {
                        enPapelera++;
                    }
                }
            });
        }

        let importados = 0;
        let errores = 0;
        if (pendientesCrear.length > 0) {
            notify(`Guardando ${pendientesCrear.length} registros nuevos en Firebase...`);
            for (let i = 0; i < pendientesCrear.length; i += 350) {
                const chunk = pendientesCrear.slice(i, i + 350);
                try {
                    const batch = sdk.writeBatch(db);
                    chunk.forEach(op => {
                        batch.set(sdk.doc(db, op.col, op.id), op.data);
                    });
                    await batch.commit();
                    importados += chunk.length;
                } catch (batchErr) {
                    console.warn('Lote de importación con error, reintentando registro por registro:', batchErr);
                    for (const op of chunk) {
                        try {
                            await sdk.setDoc(sdk.doc(db, op.col, op.id), op.data);
                            importados++;
                        } catch (itemErr) {
                            errores++;
                            console.warn(`No se pudo importar ${op.col}/${op.id}:`, itemErr?.message || itemErr);
                        }
                    }
                }
            }
        }

        invalidarCacheConsultas();
        return {
            reportes: totalReportes,
            hallazgos: totalHallazgos,
            programaciones: totalProgramaciones,
            agenda: totalProgramaciones,
            importados,
            existentes,
            enPapelera,
            errores
        };
    }

    // =========================================================================
    // CONFIGURACIÓN DINÁMICA DEL EDITOR (sup_editor/catalogos)
    // =========================================================================
    let _configSyncDone = false;
    let _configSyncPromise = null;

    function _parsearTimestampMs(ts) {
        if (!ts) return 0;
        if (typeof ts.toMillis === 'function') return ts.toMillis();
        if (typeof ts.seconds === 'number') return ts.seconds * 1000;
        if (typeof ts === 'number') return ts;
        return 0;
    }

    async function obtenerConfigEditor() {
        await ensureInit();
        const path = 'sup_editor/catalogos';
        try {
            const ref = sdk.doc(db, 'sup_editor', 'catalogos');
            const snap = await sdk.getDoc(ref);
            if (!snap.exists()) {
                return {
                    exists: false,
                    config: window.SUPERVISION_CATALOGOS ? window.SUPERVISION_CATALOGOS.getDefaults() : null,
                    version: 0,
                    updatedBy: '',
                    updatedAtMs: 0
                };
            }
            const data = snap.data() || {};
            let parsed = null;
            if (typeof data.payloadJson === 'string' && data.payloadJson.trim()) {
                parsed = JSON.parse(data.payloadJson);
            }
            const meta = {
                version: Number(data.version) || 1,
                updatedBy: String(data.updatedBy || ''),
                updatedAtMs: _parsearTimestampMs(data.updatedAt) || Date.now()
            };
            const aplicada = window.SUPERVISION_CATALOGOS
                ? window.SUPERVISION_CATALOGOS.aplicarConfigRemota(parsed, meta)
                : parsed;
            return {
                exists: true,
                config: aplicada,
                version: meta.version,
                updatedBy: meta.updatedBy,
                updatedAtMs: meta.updatedAtMs
            };
        } catch (err) {
            handleFirestoreError(err, OperationType.GET, path);
        }
    }

    function _calcularStatsEditorConfig(cfg) {
        const safe = cfg || {};
        const proyectos = Object.keys(safe.proyectos || {}).length;
        const paginas = Array.isArray(safe.pages)
            ? safe.pages.filter(p => p && p.id !== 'pagina-1' && p.id !== 'pagina-final').length
            : 0;
        let preguntas = 0;
        Object.values(safe.questions || {}).forEach(arr => {
            if (Array.isArray(arr)) preguntas += arr.length;
        });
        let filtros = 0;
        Object.keys(safe.filtros || {}).forEach(p => {
            const val = safe.filtros[p];
            if (Array.isArray(val)) filtros += val.length;
            else if (val && typeof val === 'object' && Array.isArray(val.paginas)) filtros += 1;
        });
        return {
            statsProyectos: Math.min(5000, Math.max(0, proyectos)),
            statsPaginas: Math.min(500, Math.max(0, paginas)),
            statsPreguntas: Math.min(20000, Math.max(0, preguntas)),
            statsFiltros: Math.min(5000, Math.max(0, filtros))
        };
    }

    async function guardarConfigEditor(configObj, updatedByNombre = '', resumenCambios = '') {
        await ensureInit();
        if (!auth.currentUser) {
            throw new Error('Debes iniciar sesión como Administrador para publicar cambios.');
        }
        const path = 'sup_editor/catalogos';
        const normalizada = window.SUPERVISION_CATALOGOS
            ? window.SUPERVISION_CATALOGOS.normalizarConfig(configObj)
            : configObj;
        const payloadJson = JSON.stringify(normalizada);
        if (payloadJson.length < 2) {
            throw new Error('La configuración generada está vacía.');
        }
        if (payloadJson.length > 345000) {
            throw new Error(`La configuración excede el límite permitido (${Math.round(payloadJson.length / 1024)} KB / 340 KB máx.).`);
        }

        const ref = sdk.doc(db, 'sup_editor', 'catalogos');
        let nextVersion = 1;
        try {
            const prevSnap = await sdk.getDoc(ref);
            if (prevSnap.exists()) {
                const prevVer = parseInt(prevSnap.data()?.version, 10);
                if (!isNaN(prevVer) && prevVer >= 1) nextVersion = prevVer + 1;
            }
        } catch (e) {
            nextVersion = 1;
        }

        const rawActor = String(updatedByNombre || auth.currentUser.displayName || auth.currentUser.email || 'Administrador').trim();
        const updatedBy = (rawActor.length >= 2 ? rawActor : 'Administrador').slice(0, 100);
        const resumen = String(resumenCambios || '').trim().slice(0, 500);
        const stats = _calcularStatsEditorConfig(normalizada);
        const versionDocId = `v${nextVersion}_${Date.now()}`;

        const docData = {
            version: nextVersion,
            payloadJson: payloadJson,
            updatedBy: updatedBy,
            updatedByUid: auth.currentUser.uid,
            updatedAt: sdk.serverTimestamp()
        };

        const histData = {
            version: nextVersion,
            resumen: resumen,
            payloadJson: payloadJson,
            statsProyectos: stats.statsProyectos,
            statsPaginas: stats.statsPaginas,
            statsPreguntas: stats.statsPreguntas,
            statsFiltros: stats.statsFiltros,
            updatedBy: updatedBy,
            updatedByUid: auth.currentUser.uid,
            createdAt: sdk.serverTimestamp()
        };

        try {
            const batch = sdk.writeBatch(db);
            batch.set(ref, docData);
            batch.set(sdk.doc(db, 'sup_editor_historial', versionDocId), histData);
            await batch.commit();
            const meta = {
                version: nextVersion,
                updatedBy: updatedBy,
                updatedAtMs: Date.now()
            };
            if (window.SUPERVISION_CATALOGOS) {
                window.SUPERVISION_CATALOGOS.aplicarConfigRemota(normalizada, meta);
            }
            _configSyncDone = true;
            return {
                version: nextVersion,
                versionDocId: versionDocId,
                updatedBy: updatedBy,
                updatedAtMs: meta.updatedAtMs,
                sizeBytes: payloadJson.length
            };
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
        }
    }

    async function listarHistorialEditor(limite = 25) {
        await ensureInit();
        const path = 'sup_editor_historial';
        try {
            const q = sdk.query(sdk.collection(db, path), sdk.limit(Math.min(50, Math.max(1, Number(limite) || 25))));
            const snap = await sdk.getDocs(q);
            const items = [];
            snap.forEach((docSnap) => {
                const d = docSnap.data() || {};
                let parsed = null;
                try {
                    if (typeof d.payloadJson === 'string') parsed = JSON.parse(d.payloadJson);
                } catch (e) {}
                items.push({
                    id: docSnap.id,
                    version: Number(d.version) || 1,
                    resumen: String(d.resumen || ''),
                    updatedBy: String(d.updatedBy || 'Administrador'),
                    createdAtMs: _parsearTimestampMs(d.createdAt),
                    statsProyectos: Number(d.statsProyectos) || 0,
                    statsPaginas: Number(d.statsPaginas) || 0,
                    statsPreguntas: Number(d.statsPreguntas) || 0,
                    statsFiltros: Number(d.statsFiltros) || 0,
                    config: parsed
                });
            });
            items.sort((a, b) => (b.version - a.version) || (b.createdAtMs - a.createdAtMs));
            return items;
        } catch (err) {
            handleFirestoreError(err, OperationType.LIST, path);
        }
    }

    async function eliminarVersionHistorialEditor(versionId) {
        await ensureInit();
        const safeId = truncar(versionId, 128);
        if (!safeId) throw new Error('ID de versión inválido.');
        const path = `sup_editor_historial/${safeId}`;
        try {
            await sdk.deleteDoc(sdk.doc(db, 'sup_editor_historial', safeId));
            return { id: safeId };
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
        }
    }

    function suscribirConfigEditor(onData, onError) {
        let unsub = null;
        let cancelled = false;
        ensureInit().then(() => {
            if (cancelled) return;
            const ref = sdk.doc(db, 'sup_editor', 'catalogos');
            unsub = sdk.onSnapshot(ref, (snap) => {
                if (!snap.exists()) {
                    if (typeof onData === 'function') {
                        onData({
                            exists: false,
                            config: window.SUPERVISION_CATALOGOS ? window.SUPERVISION_CATALOGOS.getDefaults() : null,
                            version: 0,
                            updatedBy: '',
                            updatedAtMs: 0
                        });
                    }
                    return;
                }
                try {
                    const data = snap.data() || {};
                    const parsed = typeof data.payloadJson === 'string' ? JSON.parse(data.payloadJson) : null;
                    const meta = {
                        version: Number(data.version) || 1,
                        updatedBy: String(data.updatedBy || ''),
                        updatedAtMs: _parsearTimestampMs(data.updatedAt) || Date.now()
                    };
                    const aplicada = window.SUPERVISION_CATALOGOS
                        ? window.SUPERVISION_CATALOGOS.aplicarConfigRemota(parsed, meta)
                        : parsed;
                    if (typeof onData === 'function') {
                        onData({
                            exists: true,
                            config: aplicada,
                            version: meta.version,
                            updatedBy: meta.updatedBy,
                            updatedAtMs: meta.updatedAtMs
                        });
                    }
                } catch (parseErr) {
                    console.warn('Error interpretando configuración remota:', parseErr);
                }
            }, (err) => {
                if (typeof onError === 'function') onError(err);
                else console.warn('Error en suscripción de configuración:', err);
            });
        }).catch((err) => {
            if (typeof onError === 'function') onError(err);
        });

        return () => {
            cancelled = true;
            if (typeof unsub === 'function') unsub();
        };
    }

    const EDITOR_SYNC_TS_KEY = 'pibrisa_sup_editor_sync_ts_v1';
    const EDITOR_SYNC_TTL_MS = 10 * 60 * 1000;

    async function sincronizarConfigCatalogos(forzar = false) {
        if (_configSyncDone && !forzar) return true;
        if (!forzar) {
            try {
                const lastSync = Number(localStorage.getItem(EDITOR_SYNC_TS_KEY) || 0);
                if (lastSync > 0 && (Date.now() - lastSync) < EDITOR_SYNC_TTL_MS) {
                    _configSyncDone = true;
                    return true;
                }
            } catch (e) {}
        }
        if (_configSyncPromise && !forzar) return _configSyncPromise;
        _configSyncPromise = (async () => {
            try {
                await ensureInit();
                if (!auth || !auth.currentUser) return false;
                const res = await obtenerConfigEditor();
                _configSyncDone = true;
                try { localStorage.setItem(EDITOR_SYNC_TS_KEY, String(Date.now())); } catch (e) {}
                return !!(res && res.exists);
            } catch (e) {
                return false;
            } finally {
                _configSyncPromise = null;
            }
        })();
        return _configSyncPromise;
    }

    // ==================== POLÍTICA DE GPS OBLIGATORIO (ADMIN) ====================
    const GPS_POLICY_CACHE_KEY = 'pibrisa_sup_gps_policy_v1';
    const GPS_POLICY_TTL_MS = 5 * 60 * 1000;

    function leerCachePoliticaGps() {
        try {
            const raw = localStorage.getItem(GPS_POLICY_CACHE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.gpsObligatorio === 'boolean') return parsed;
        } catch (e) {}
        return null;
    }

    function guardarCachePoliticaGps(policy) {
        try {
            localStorage.setItem(GPS_POLICY_CACHE_KEY, JSON.stringify({
                gpsObligatorio: Boolean(policy && policy.gpsObligatorio),
                updatedBy: String((policy && policy.updatedBy) || ''),
                updatedAtMs: Number((policy && policy.updatedAtMs) || 0),
                cachedAt: Date.now()
            }));
        } catch (e) {}
    }

    async function obtenerPoliticaGps(forzarRed = false) {
        const cached = leerCachePoliticaGps();
        if (!forzarRed && cached && (Date.now() - (cached.cachedAt || 0)) < GPS_POLICY_TTL_MS) {
            return cached;
        }
        try {
            const user = await waitForAuthReady();
            if (!user) {
                return cached || { gpsObligatorio: false, updatedBy: '', updatedAtMs: 0 };
            }
            const ref = sdk.doc(db, 'sup_config', 'gps_policy');
            const snap = await sdk.getDoc(ref);
            if (!snap.exists()) {
                const def = { gpsObligatorio: false, updatedBy: '', updatedAtMs: 0 };
                guardarCachePoliticaGps(def);
                return def;
            }
            const d = snap.data() || {};
            const res = {
                gpsObligatorio: d.gpsObligatorio === true,
                updatedBy: String(d.updatedBy || ''),
                updatedAtMs: _parsearTimestampMs(d.updatedAt) || 0
            };
            guardarCachePoliticaGps(res);
            return res;
        } catch (err) {
            console.warn('No se pudo leer política GPS (usando caché/predeterminado):', err);
            return cached || { gpsObligatorio: false, updatedBy: '', updatedAtMs: 0 };
        }
    }

    async function guardarPoliticaGps(gpsObligatorio, updatedByNombre = '') {
        await ensureInit();
        const user = auth && auth.currentUser ? auth.currentUser : await waitForAuthReady();
        if (!user) {
            throw new Error('Debes iniciar sesión como Administrador para cambiar esta configuración.');
        }
        const path = 'sup_config/gps_policy';
        const rawActor = String(updatedByNombre || user.displayName || user.email || 'Administrador').trim();
        const updatedBy = (rawActor.length >= 2 ? rawActor : 'Administrador').slice(0, 100);
        const flag = Boolean(gpsObligatorio);
        try {
            await sdk.setDoc(sdk.doc(db, 'sup_config', 'gps_policy'), {
                gpsObligatorio: flag,
                updatedBy: updatedBy,
                updatedByUid: user.uid,
                updatedAt: sdk.serverTimestamp()
            });
            const res = {
                gpsObligatorio: flag,
                updatedBy: updatedBy,
                updatedAtMs: Date.now()
            };
            guardarCachePoliticaGps(res);
            try {
                window.dispatchEvent(new CustomEvent('pibrisa:gps-policy-actualizada', { detail: res }));
            } catch (e) {}
            return res;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
        }
    }

    // ==================== FOTO DE PERFIL (SUPERVISORES Y ADMINS) ====================
    function procesarAvatarCuadradoDataUrl(file, size = 256, quality = 0.84) {
        return new Promise((resolve, reject) => {
            if (!file || !file.type || !file.type.startsWith('image/')) {
                reject(new Error('Selecciona un archivo de imagen válido (JPG, PNG o WEBP).'));
                return;
            }
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('La imagen no se pudo procesar.'));
                img.onload = () => {
                    try {
                        const canvas = document.createElement('canvas');
                        canvas.width = size;
                        canvas.height = size;
                        const ctx = canvas.getContext('2d');
                        if (!ctx) {
                            reject(new Error('Tu navegador no soporta recorte de imagen.'));
                            return;
                        }
                        const minSide = Math.min(img.width || size, img.height || size);
                        const sx = Math.max(0, Math.floor(((img.width || minSide) - minSide) / 2));
                        const sy = Math.max(0, Math.floor(((img.height || minSide) - minSide) / 2));
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, size, size);
                        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                        resolve(canvas.toDataURL('image/jpeg', quality));
                    } catch (e) {
                        reject(new Error('No se pudo redimensionar la fotografía.'));
                    }
                };
                img.src = String(reader.result || '');
            };
            reader.readAsDataURL(file);
        });
    }

    async function actualizarFotoPerfil(photoUrl = '') {
        const user = await waitForAuthReady();
        if (!user) throw new Error('Debes iniciar sesión para actualizar tu foto de perfil.');
        const urlLimpia = truncar(photoUrl || '', 500);
        const path = `sup_usuarios/${user.uid}`;
        try {
            const ref = sdk.doc(db, 'sup_usuarios', user.uid);
            await sdk.updateDoc(ref, {
                photoUrl: urlLimpia,
                updatedAt: sdk.serverTimestamp()
            });
            try {
                await sdk.updateProfile(user, { photoURL: urlLimpia });
            } catch (eAuth) {}
            return { photoUrl: urlLimpia };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
        }
    }

    async function subirYGuardarFotoPerfil(file) {
        const user = await waitForAuthReady();
        if (!user) throw new Error('Debes iniciar sesión para actualizar tu foto de perfil.');
        const endpoint = window.PIBRISA_ENDPOINTS && window.PIBRISA_ENDPOINTS.SUPERVISION_ENVIAR;
        if (!endpoint) throw new Error('No se encontró el servicio de carga de imágenes.');

        const dataUrl = await procesarAvatarCuadradoDataUrl(file, 256, 0.84);
        const nombreArchivo = `AVATAR_${String(user.uid || 'usr').replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now()}.jpg`;

        const resp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'subirFotoEvidencia',
                proyecto: '_Perfiles',
                nombreArchivo: nombreArchivo,
                fotoBase64: dataUrl
            })
        });
        const json = await resp.json().catch(() => null);
        const uploadedUrl = json && json.status === 'success' && json.data && json.data.url
            ? String(json.data.url).trim()
            : '';
        if (!uploadedUrl) {
            throw new Error((json && json.message) || 'No se pudo subir la foto de perfil. Intenta de nuevo.');
        }

        await actualizarFotoPerfil(uploadedUrl);
        return { photoUrl: uploadedUrl };
    }

    return {
        OperationType,
        ensureInit,
        waitForAuthReady,
        onAuthChange,
        handleFirestoreError,
        traducirErrorAuth,
        esEmailValido,
        esEmailAdminBootstrap,
        iniciarSesionGoogle,
        iniciarSesionCorreo,
        activarCuentaAutorizada,
        registrarCuentaCorreo: activarCuentaAutorizada,
        provisionarCuentaSupervisorAdmin,
        cambiarPasswordPropia,
        restablecerPasswordCorreo,
        completarRegistroSupervisor,
        resolverSesionActualFirebase,
        cerrarSesionGoogle,
        cerrarSesion: cerrarSesionGoogle,
        listarSupervisoresActivos,
        listarSupervisoresAdmin,
        agregarSupervisor,
        actualizarEmailSupervisor,
        cambiarEstadoSupervisor,
        eliminarSupervisor,
        suscribirProgramaciones,
        consultarProgramacionesMes,
        guardarProgramacionesLote,
        editarProgramacionAdmin,
        cancelarProgramacion,
        marcarProgramacionRealizada,
        eliminarProgramacionAdmin,
        suscribirReportes,
        consultarReportesMes,
        consultarReportesAnio,
        suscribirHallazgos,
        consultarHallazgos,
        invalidarCacheConsultas,
        guardarReporteYHallazgos,
        actualizarUrlReporte,
        actualizarFotosHallazgosDesdeDrive,
        actualizarHallazgo,
        eliminarHallazgoAdmin,
        moverReporteAPapelera,
        moverReportesAPapeleraLote,
        obtenerPapeleraGeneral,
        restaurarReporteDePapelera,
        restaurarReportesDePapeleraLote,
        eliminarReporteDefinitivo,
        eliminarReportesDefinitivoLote,
        obtenerResumenMenuRapido,
        suscribirResumenMenuRapido,
        obtenerNombresAdministradores,
        ADMIN_SUPERVISOR_NAMES,
        importarHistoricoDesdeSheets,
        obtenerConfigEditor,
        guardarConfigEditor,
        listarHistorialEditor,
        eliminarVersionHistorialEditor,
        suscribirConfigEditor,
        sincronizarConfigCatalogos,
        obtenerPoliticaGps,
        guardarPoliticaGps,
        leerCachePoliticaGps,
        actualizarFotoPerfil,
        subirYGuardarFotoPerfil
    };
})();
