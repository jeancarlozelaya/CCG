        // ============================================
        // VERIFICACIÓN DE SESIÓN Y ROLES (js/pibrisa-core.js)
        // ============================================
        const abrirDBAuth = () => window.PibrisaAuth.abrirDB();
        const obtenerSesionAuth = () => window.PibrisaAuth.obtenerSesion();
        const sesionActual = {
            identidad: null,
            nombre: null,
            sessionToken: null,
            esAdmin: false
        };
        let ultimaValidacionServidor = 0;
        let validacionEnCurso = false;

        async function expulsarALogin(mensaje) {
            await window.PibrisaAuth.cerrarSesion();
            if (mensaje) {
                try {
                    sessionStorage.setItem(window.PibrisaAuth.AUTH_ERROR_KEY, mensaje);
                } catch (e) {}
            }
            window.location.replace("login.html");
        }

        async function validarSesionEnSegundoPlano(forzar = false) {
            if (sesionActual.esAdmin || !sesionActual.identidad || !sesionActual.sessionToken) return;
            if (!window.PibrisaAuth.isCollaboratorLoginEnabled()) {
                await expulsarALogin("El acceso para colaboradores está temporalmente desactivado.");
                return;
            }
            if (typeof navigator !== "undefined" && navigator.onLine === false) return;
            if (validacionEnCurso) return;

            const cfg = window.PIBRISA_AUTH_CONFIG || {};
            const cooldown = cfg.SESSION_VISIBILITY_COOLDOWN_MS || 15000;
            const ahora = Date.now();
            if (!forzar && (ahora - ultimaValidacionServidor) < cooldown) return;

            validacionEnCurso = true;
            try {
                await window.PibrisaAuth.validarSesionServidor(sesionActual);
                ultimaValidacionServidor = Date.now();
            } catch (err) {
                if (err && err.esRechazoServidor) {
                    await expulsarALogin(err.message || "Tu sesión expiró o tu acceso fue desactivado.");
                }
            } finally {
                validacionEnCurso = false;
            }
        }

        document.addEventListener("DOMContentLoaded", async () => {
            await abrirDBAuth();
            const sesion = await obtenerSesionAuth();

            if (!sesion || !sesion.identidad || !sesion.sessionToken) {
                window.location.replace("login.html");
                return;
            }

            const esAdmin = window.PibrisaAuth.isMasterSession(sesion);
            if (!esAdmin && !window.PibrisaAuth.isCollaboratorLoginEnabled()) {
                await expulsarALogin("El acceso para colaboradores está temporalmente desactivado.");
                return;
            }

            sesionActual.identidad = sesion.identidad;
            sesionActual.nombre = sesion.nombre || (esAdmin ? "ADMINISTRADOR" : "");
            sesionActual.sessionToken = sesion.sessionToken;
            sesionActual.esAdmin = esAdmin;

            if (!esAdmin) {
                window.PibrisaAuth.filterMenuByRole(sesion);
                const cfg = window.PIBRISA_AUTH_CONFIG || {};
                const intervalo = cfg.SESSION_VALIDATE_INTERVAL_MS || (10 * 60 * 1000);
                validarSesionEnSegundoPlano(true);
                setInterval(() => validarSesionEnSegundoPlano(true), intervalo);
                document.addEventListener("visibilitychange", () => {
                    if (document.visibilityState === "visible") {
                        validarSesionEnSegundoPlano(false);
                    }
                });
            }

            document.getElementById("appMain").classList.remove("d-none-auth");
            verificarCumpleañosIndexSilencioso();

            try {
                const notice = sessionStorage.getItem(window.PibrisaAuth.ACCESS_NOTICE_KEY);
                if (notice) {
                    sessionStorage.removeItem(window.PibrisaAuth.ACCESS_NOTICE_KEY);
                    const mostrarAviso = () => {
                        if (typeof Swal !== "undefined") {
                            Swal.fire({
                                toast: true,
                                position: "top",
                                icon: "info",
                                title: notice,
                                showConfirmButton: false,
                                timer: 2800
                            });
                        }
                    };
                    if (typeof Swal !== "undefined") mostrarAviso();
                    else window.addEventListener("load", mostrarAviso, { once: true });
                }
            } catch (e) {}
        });

        // ============================================
        // AÑO EN FOOTER
        // ============================================
        document.getElementById('current-year').textContent = new Date().getFullYear();

        // ============================================
        // 🎁 CUMPLEAÑOS Y LISTA DE COLABORADORES (CACHEADA)
        // ============================================
        const BIRTHDAY_SCRIPT_URL = window.PIBRISA_ENDPOINTS.EMPLEADOS_OBTENER;
        const ACTIVOS_CACHE_KEY = "pibrisa_activos_cache";

        function getCurrentDateInHonduras() {
            return window.PibrisaDate.now();
        }

        function parseFechaNacimientoHonduras(fechaStr) {
            return window.PibrisaDate.parseFechaNacimiento(fechaStr);
        }

        function mostrarIconoRegaloSiHayCumple(activos) {
            if (!Array.isArray(activos)) return;
            const hoy = getCurrentDateInHonduras();
            const diaHoy = hoy.date();
            const mesHoy = hoy.month();

            const hayCumple = activos.some(persona => {
                const fn = parseFechaNacimientoHonduras(persona.fechaNacimiento);
                return fn && fn.date() === diaHoy && fn.month() === mesHoy;
            });

            const giftBtn = document.getElementById('gift-header-button');
            if (giftBtn) {
                giftBtn.style.display = hayCumple ? 'flex' : 'none';
            }
        }

        async function verificarCumpleañosIndexSilencioso() {
            const guardarActivos = (activos, disciplina) => {
                if (!Array.isArray(activos)) return;
                try {
                    if (window.PibrisaEmployees && typeof window.PibrisaEmployees.saveLocalActivos === 'function') {
                        window.PibrisaEmployees.saveLocalActivos(activos, disciplina);
                    } else {
                        localStorage.setItem(ACTIVOS_CACHE_KEY, JSON.stringify({
                            fecha: getCurrentDateInHonduras().format('YYYY-MM-DD'),
                            timestamp: Date.now(),
                            activos
                        }));
                    }
                } catch (e) {}
                mostrarIconoRegaloSiHayCumple(activos);
                actualizarMetaCacheColaboradores();
            };

            // Sincronizar primero con la copia local más reciente (IndexedDB de Gestión de Empleados o localStorage)
            try {
                if (window.PibrisaEmployees && typeof window.PibrisaEmployees.getLocalActivos === 'function') {
                    const local = await window.PibrisaEmployees.getLocalActivos();
                    if (local && Array.isArray(local.activos) && local.activos.length > 0) {
                        if (local.source === 'idb') {
                            try {
                                localStorage.setItem(ACTIVOS_CACHE_KEY, JSON.stringify({
                                    fecha: getCurrentDateInHonduras().format('YYYY-MM-DD'),
                                    timestamp: local.timestamp || Date.now(),
                                    activos: local.activos,
                                    disciplina: Array.isArray(local.disciplina) ? local.disciplina : []
                                }));
                            } catch (e) {}
                        }
                        mostrarIconoRegaloSiHayCumple(local.activos);
                        actualizarMetaCacheColaboradores();
                        if (local.timestamp && (Date.now() - local.timestamp) < 12 * 60 * 60 * 1000) {
                            return;
                        }
                    }
                }
            } catch (e) {}

            // Mostrar inmediatamente desde caché si existe y evitar red si tiene menos de 12 h
            try {
                const rawCache = localStorage.getItem(ACTIVOS_CACHE_KEY);
                if (rawCache) {
                    const cache = JSON.parse(rawCache);
                    if (cache && Array.isArray(cache.activos)) {
                        mostrarIconoRegaloSiHayCumple(cache.activos);
                        if (cache.timestamp && (Date.now() - cache.timestamp) < 12 * 60 * 60 * 1000) {
                            return;
                        }
                    }
                }
            } catch (e) {}

            // Primera vez o caché vencida: revalidar en segundo plano (stale-while-revalidate)
            try {
                const data = await window.PibrisaCache.fetchJSON(BIRTHDAY_SCRIPT_URL + "?secciones=activos,disciplina&t=" + Date.now(), {
                    cacheKey: 'activos_birthday',
                    ttlMs: 12 * 60 * 60 * 1000,
                    onUpdate: (fresh) => {
                        if (fresh && Array.isArray(fresh.activos)) guardarActivos(fresh.activos, fresh.disciplina);
                    }
                });
                if (data && Array.isArray(data.activos)) {
                    guardarActivos(data.activos, data.disciplina);
                }
            } catch (e) {}
        }

        async function actualizarListaColaboradores() {
            const btn = document.getElementById('btn-sync-collab');
            const statusEl = document.getElementById('sync-collab-status');
            if (!btn || !statusEl) return;

            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-sync-alt fa-spin"></i> Actualizando lista...';
            statusEl.className = 'sync-collab-status';
            statusEl.textContent = 'Consultando lista actualizada en el servidor...';

            try {
                const resp = await fetch(BIRTHDAY_SCRIPT_URL + "?t=" + Date.now(), { cache: 'no-store' });
                if (!resp.ok) throw new Error('Error HTTP ' + resp.status);

                const data = await resp.json();
                if (data.error) throw new Error(data.error);

                const activos = Array.isArray(data.activos) ? data.activos : [];

                if (window.PibrisaEmployees && typeof window.PibrisaEmployees.saveLocalActivos === 'function') {
                    window.PibrisaEmployees.saveLocalActivos(activos, data.disciplina, { raw: data });
                } else {
                    localStorage.setItem(ACTIVOS_CACHE_KEY, JSON.stringify({
                        fecha: getCurrentDateInHonduras().format('YYYY-MM-DD'),
                        timestamp: Date.now(),
                        activos: activos,
                        disciplina: Array.isArray(data.disciplina) ? data.disciplina : []
                    }));
                    try {
                        const keysToClear = [];
                        for (let i = 0; i < localStorage.length; i++) {
                            const k = localStorage.key(i);
                            if (k && k.startsWith('pibrisa_mi_perfil_')) keysToClear.push(k);
                        }
                        keysToClear.forEach((k) => localStorage.removeItem(k));
                    } catch (e) {}
                }

                mostrarIconoRegaloSiHayCumple(activos);
                actualizarMetaCacheColaboradores();

                statusEl.className = 'sync-collab-status success';
                statusEl.innerHTML = `<i class="fas fa-check-circle"></i> Lista actualizada (${activos.length} colaboradores).`;
            } catch (err) {
                console.error('Error al actualizar lista de colaboradores:', err);
                statusEl.className = 'sync-collab-status error';
                statusEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> No se pudo actualizar. Verifica tu conexión.';
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-users"></i> Actualizar lista de colaboradores';
            }
        }

        function renderMetaColaboradores(total, timestamp, fecha) {
            const metaEl = document.getElementById('collab-cache-meta');
            if (!metaEl) return;
            const fechaTexto = timestamp
                ? new Date(timestamp).toLocaleString('es-HN', { dateStyle: 'short', timeStyle: 'short' })
                : (fecha || '');
            metaEl.innerHTML = `<i class="fas fa-database"></i><span><strong>${total}</strong> colaboradores guardados${fechaTexto ? ' · Última actualización: ' + fechaTexto : ''}</span>`;
        }

        function actualizarMetaCacheColaboradores() {
            const metaEl = document.getElementById('collab-cache-meta');
            if (!metaEl) return;
            let lsCache = null;
            try {
                const raw = localStorage.getItem(ACTIVOS_CACHE_KEY);
                if (raw) {
                    lsCache = JSON.parse(raw);
                    const total = Array.isArray(lsCache.activos) ? lsCache.activos.length : 0;
                    renderMetaColaboradores(total, lsCache.timestamp, lsCache.fecha);
                } else {
                    metaEl.innerHTML = '<i class="fas fa-info-circle"></i><span>Aún no hay una copia local guardada.</span>';
                }
            } catch (e) {
                metaEl.innerHTML = '<i class="fas fa-info-circle"></i><span>Sin información de caché disponible.</span>';
            }

            // Verificar si Gestión de Empleados tiene una actualización más reciente en IndexedDB
            if (window.PibrisaEmployees && typeof window.PibrisaEmployees.getLocalActivos === 'function') {
                window.PibrisaEmployees.getLocalActivos().then((local) => {
                    if (!local || !Array.isArray(local.activos) || local.activos.length === 0) return;
                    const lsTs = lsCache && lsCache.timestamp ? Number(lsCache.timestamp) : 0;
                    if (local.source === 'idb' && (!lsCache || (local.timestamp && local.timestamp > lsTs))) {
                        try {
                            localStorage.setItem(ACTIVOS_CACHE_KEY, JSON.stringify({
                                fecha: getCurrentDateInHonduras().format('YYYY-MM-DD'),
                                timestamp: local.timestamp || Date.now(),
                                activos: local.activos,
                                disciplina: Array.isArray(local.disciplina) ? local.disciplina : []
                            }));
                        } catch (e) {}
                        renderMetaColaboradores(local.activos.length, local.timestamp || Date.now(), '');
                        mostrarIconoRegaloSiHayCumple(local.activos);
                    }
                }).catch(() => {});
            }
        }

        window.addEventListener('storage', (e) => {
            if (e && e.key === ACTIVOS_CACHE_KEY) {
                try {
                    const cache = e.newValue ? JSON.parse(e.newValue) : null;
                    if (cache && Array.isArray(cache.activos)) {
                        mostrarIconoRegaloSiHayCumple(cache.activos);
                    }
                } catch (err) {}
                actualizarMetaCacheColaboradores();
            }
        });

        window.addEventListener('pageshow', () => {
            actualizarMetaCacheColaboradores();
        });

        // ============================================
        // ⚙️ CONFIGURACIÓN DE NOTIFICACIONES
        // ============================================
        const SCRIPT_URL = "";
        const NOTIFICACIONES_ACTIVAS = SCRIPT_URL.trim() !== "";

        // ============================================
        // VARIABLES GLOBALES PARA ACTUALIZACIÓN
        // ============================================
        let swRegistration = null;
        let nuevaVersionDisponible = false;
        let versionActual = 'Desconocida';
        let versionDisponible = 'Desconocida';

        async function obtenerVersionActual() {
            if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
                try {
                    const versionDesdeSW = await new Promise((resolve) => {
                        const messageChannel = new MessageChannel();
                        let respondido = false;
                        
                        messageChannel.port1.onmessage = (event) => {
                            respondido = true;
                            if (event.data && event.data.type === 'VERSION_INFO') {
                                resolve(event.data.version);
                            } else {
                                resolve(null);
                            }
                        };
                        
                        try {
                            navigator.serviceWorker.controller.postMessage(
                                { type: 'GET_VERSION' },
                                [messageChannel.port2]
                            );
                        } catch (e) {
                            resolve(null);
                            return;
                        }
                        
                        setTimeout(() => {
                            if (!respondido) resolve(null);
                        }, 1200);
                    });

                    if (versionDesdeSW) {
                        localStorage.setItem('pibrisa_version_actual', versionDesdeSW);
                        return versionDesdeSW;
                    }
                } catch (e) {}
            }

            const versionGuardada = localStorage.getItem('pibrisa_version_actual');
            if (versionGuardada) return versionGuardada;

            try {
                const swResponse = await fetch('sw-index.js?t=' + Date.now(), { cache: 'no-store' });
                if (swResponse.ok) {
                    const swText = await swResponse.text();
                    const versionMatch = swText.match(/CACHE_NAME_INDEX\s*=\s*['"]pibrisa-index-([^'"]+)['"]/);
                    if (versionMatch) {
                        const version = versionMatch[1];
                        localStorage.setItem('pibrisa_version_actual', version);
                        return version;
                    }
                }
            } catch (e) {}

            return 'Desconocida';
        }

        async function obtenerVersionDisponible() {
            try {
                const swResponse = await fetch('sw-index.js?t=' + Date.now(), {
                    cache: 'no-store',
                    headers: { 'Cache-Control': 'no-cache' }
                });
                
                if (swResponse.ok) {
                    const swText = await swResponse.text();
                    const versionMatch = swText.match(/CACHE_NAME_INDEX\s*=\s*['"]pibrisa-index-([^'"]+)['"]/);
                    if (versionMatch) {
                        return versionMatch[1];
                    }
                }
            } catch (e) {}
            
            return versionActual;
        }

        function marcarIndicadorActualizacion(disponible) {
            const settingsBtn = document.getElementById('settings-button');
            const tabDot = document.getElementById('tab-update-dot');
            if (settingsBtn) {
                settingsBtn.classList.toggle('has-update', Boolean(disponible));
                settingsBtn.title = disponible ? 'Configuraciones (¡Nueva versión disponible!)' : 'Configuraciones';
            }
            if (tabDot) {
                tabDot.style.display = disponible ? 'inline-block' : 'none';
            }
        }

        let verificacionUpdateEnCurso = false;

        async function verificarActualizacionesEnConfig() {
            if (verificacionUpdateEnCurso) return;
            const updateIcon = document.getElementById('update-icon');
            const updateTitle = document.getElementById('update-title');
            const currentVersionEl = document.getElementById('current-version');
            const availableVersionEl = document.getElementById('available-version');
            const statusEl = document.getElementById('update-status');
            const btnConfirm = document.getElementById('btn-confirm-update');
            const btnRecheck = document.getElementById('btn-recheck-update');
            if (!updateIcon || !updateTitle || !currentVersionEl || !availableVersionEl || !statusEl || !btnConfirm) return;

            verificacionUpdateEnCurso = true;
            if (btnRecheck) btnRecheck.disabled = true;

            updateIcon.className = 'update-icon';
            updateIcon.innerHTML = '<i class="fas fa-sync-alt"></i>';
            updateTitle.textContent = 'Verificando Actualizaciones';
            currentVersionEl.textContent = 'Detectando...';
            currentVersionEl.classList.remove('new-version');
            availableVersionEl.textContent = 'Verificando...';
            availableVersionEl.classList.remove('new-version');
            statusEl.textContent = 'Buscando nueva versión...';
            btnConfirm.disabled = true;
            nuevaVersionDisponible = false;

            try {
                versionDisponible = await obtenerVersionDisponible();
                versionActual = await obtenerVersionActual();
                
                currentVersionEl.textContent = versionActual || 'Desconocida';
                availableVersionEl.textContent = versionDisponible || 'Desconocida';

                if (swRegistration && swRegistration.active) {
                    try {
                        await swRegistration.update();
                    } catch (e) {}
                }

                await new Promise(resolve => setTimeout(resolve, 900));

                const hayNuevaVersionSW = await verificarNuevaVersionSW();

                const vActual = (versionActual || '').replace(/^v/, '').trim();
                const vDisponible = (versionDisponible || '').replace(/^v/, '').trim();

                const hayNuevaVersion = hayNuevaVersionSW || 
                                        (vDisponible !== vActual && 
                                         vDisponible !== '' && 
                                         vActual !== '' &&
                                         vDisponible !== 'Desconocida' &&
                                         vActual !== 'Desconocida');

                if (hayNuevaVersion) {
                    nuevaVersionDisponible = true;
                    marcarIndicadorActualizacion(true);
                    updateIcon.className = 'update-icon update-available';
                    updateIcon.innerHTML = '<i class="fas fa-cloud-download-alt"></i>';
                    updateTitle.textContent = '¡Actualización Disponible!';
                    availableVersionEl.classList.add('new-version');
                    statusEl.textContent = 'Hay una nueva versión disponible. Presiona "Actualizar" para instalarla.';
                    btnConfirm.disabled = false;
                } else {
                    marcarIndicadorActualizacion(false);
                    updateIcon.className = 'update-icon up-to-date';
                    updateIcon.innerHTML = '<i class="fas fa-check-circle"></i>';
                    updateTitle.textContent = 'Aplicación Actualizada';
                    availableVersionEl.textContent = versionActual;
                    statusEl.textContent = 'Ya tienes la última versión instalada.';
                    btnConfirm.disabled = true;
                }
            } finally {
                verificacionUpdateEnCurso = false;
                if (btnRecheck) btnRecheck.disabled = false;
            }
        }

        async function verificarNuevaVersionSW() {
            if (!swRegistration) return false;
            if (swRegistration.waiting) return true;
            
            if (swRegistration.installing) {
                return new Promise((resolve) => {
                    const worker = swRegistration.installing;
                    const checkState = () => {
                        if (worker.state === 'installed' || worker.state === 'activated') {
                            resolve(true);
                        }
                    };
                    
                    worker.addEventListener('statechange', checkState);
                    setTimeout(() => {
                        worker.removeEventListener('statechange', checkState);
                        resolve(worker.state === 'installed' || worker.state === 'activated');
                    }, 3000);
                });
            }
            return false;
        }

        async function forzarActualizacion() {
            const btnConfirm = document.getElementById('btn-confirm-update');
            const statusEl = document.getElementById('update-status');

            btnConfirm.disabled = true;
            btnConfirm.innerHTML = '<div class="loading-spinner"></div> Actualizando...';
            statusEl.textContent = 'Limpiando caché y descargando nueva versión...';

            try {
                if ('caches' in window) {
                    const cacheNames = await caches.keys();
                    await Promise.all(cacheNames.map(cacheName => caches.delete(cacheName)));
                    statusEl.textContent = 'Caché limpiada. Aplicando actualización...';
                }

                if (swRegistration && swRegistration.waiting) {
                    try {
                        swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
                        statusEl.textContent = 'Service Worker actualizado. Recargando...';
                        await new Promise(resolve => setTimeout(resolve, 1000));
                    } catch (e) {}
                }

                if ('serviceWorker' in navigator) {
                    statusEl.textContent = 'Reinstalando Service Worker...';
                    const registrations = await navigator.serviceWorker.getRegistrations();
                    for (let reg of registrations) {
                        await reg.unregister();
                    }
                    await new Promise(resolve => setTimeout(resolve, 500));
                }

                statusEl.textContent = 'Recargando aplicación...';
                await new Promise(resolve => setTimeout(resolve, 500));
                
                const url = new URL(window.location.href);
                url.searchParams.set('_t', Date.now());
                window.location.replace(url.toString());

            } catch (error) {
                statusEl.textContent = 'Recargando aplicación...';
                setTimeout(() => {
                    window.location.reload();
                }, 1500);
            }
        }

        // ============================================
        // FUNCIONES GENERALES
        // ============================================
        function openInIframe(url) {
            document.getElementById('iframe').src = url;
            document.getElementById('iframe-container').style.display = 'block';
            document.querySelector('.app-container').style.display = 'none';
            document.querySelector('footer').style.display = 'none';
        }

        function goBack() {
            document.getElementById('iframe-container').style.display = 'none';
            document.querySelector('.app-container').style.display = 'block';
            document.querySelector('footer').style.display = 'block';
        }

        function mostrarInfo() {
            document.getElementById('info-modal').classList.add('active');
        }

        function cerrarInfo() {
            document.getElementById('info-modal').classList.remove('active');
        }

        // ============================================
        // INSTALACIÓN PWA
        // ============================================
        let deferredPrompt;
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredPrompt = e;
            const installButton = document.getElementById('install-button');
            installButton.style.display = 'block';
            installButton.addEventListener('click', () => {
                deferredPrompt.prompt();
                deferredPrompt.userChoice.then(() => {
                    deferredPrompt = null;
                    installButton.style.display = 'none';
                });
            });
        });

        // ============================================
        // NOTIFICACIONES
        // ============================================
        const NOTIFICACIONES_VISTAS_KEY = `notificacionesVistas_${window.location.pathname}`;
        let notificacionesCache = null;
        let ultimaActualizacion = null;

        async function obtenerNotificaciones() {
            if (!NOTIFICACIONES_ACTIVAS) return [];

            const ahora = Date.now();
            if (notificacionesCache && ultimaActualizacion && (ahora - ultimaActualizacion < 30000)) {
                return notificacionesCache;
            }

            try {
                const response = await fetch(SCRIPT_URL);
                if (!response.ok) return [];
                const contentType = response.headers.get('content-type') || '';
                if (!contentType.includes('application/json')) return [];
                const notificaciones = await response.json();
                notificacionesCache = notificaciones;
                ultimaActualizacion = ahora;
                return notificaciones;
            } catch (error) {
                return [];
            }
        }

        function formatearHora(hora24) {
            const [hora, minutos] = hora24.split(":");
            const horaNum = parseInt(hora, 10);
            const ampm = horaNum >= 12 ? "PM" : "AM";
            const hora12 = horaNum % 12 || 12;
            return `${hora12}:${minutos} ${ampm}`;
        }

        async function mostrarNotificaciones() {
            if (!NOTIFICACIONES_ACTIVAS) {
                Swal.fire({
                    icon: 'info',
                    title: 'Notificaciones desactivadas',
                    text: 'El sistema de notificaciones no está configurado actualmente.',
                    confirmButtonText: 'OK'
                });
                return;
            }

            const notificationIcon = document.getElementById("notification-icon");
            notificationIcon.style.pointerEvents = "none";

            const notificaciones = await obtenerNotificaciones();
            const notificationList = document.getElementById("notification-list");
            notificationList.innerHTML = "";

            const badge = document.getElementById("notification-badge");
            badge.style.display = "none";

            if (notificaciones.length === 0) {
                const li = document.createElement("li");
                li.className = "notification-item";
                li.textContent = "Sin notificaciones";
                notificationList.appendChild(li);
            } else {
                notificaciones.forEach((notificacion) => {
                    const [fecha, hora, mensaje] = notificacion;
                    if (fecha && hora && mensaje) {
                        const horaFormateada = formatearHora(hora);
                        const esc = window.PibrisaSec.escapeHtml;
                        const mensajeFormateado = esc(mensaje).replace(/\n/g, "<br>");
                        const li = document.createElement("li");
                        li.className = "notification-item";
                        li.innerHTML = `<strong>${esc(fecha)} ${esc(horaFormateada)}</strong><p>${mensajeFormateado}</p>`;
                        notificationList.appendChild(li);
                    }
                });
            }

            const nuevasNotificacionesVistas = notificaciones.map(notificacion => 
                JSON.stringify({
                    fecha: notificacion[0]?.trim(),
                    hora: notificacion[1]?.trim(),
                    mensaje: notificacion[2]?.trim()
                })
            );
            localStorage.setItem(NOTIFICACIONES_VISTAS_KEY, JSON.stringify(nuevasNotificacionesVistas));

            document.getElementById("notification-modal").classList.add("active");
            notificationIcon.style.pointerEvents = "auto";
        }

        async function actualizarNotificaciones() {
            if (!NOTIFICACIONES_ACTIVAS) return;
            notificacionesCache = null;
            ultimaActualizacion = null;
            await obtenerNotificaciones();
            verificarNotificaciones();
            mostrarNotificaciones();
        }

        function cerrarNotificaciones() {
            document.getElementById("notification-modal").classList.remove('active');
        }

        async function verificarNotificaciones() {
            if (!NOTIFICACIONES_ACTIVAS) return;
            const notificaciones = await obtenerNotificaciones();
            const notificacionesVistas = JSON.parse(localStorage.getItem(NOTIFICACIONES_VISTAS_KEY)) || [];
            let contadorNoVistas = 0;

            notificaciones.forEach(notificacion => {
                const notifNormalizada = JSON.stringify({
                    fecha: notificacion[0]?.trim(),
                    hora: notificacion[1]?.trim(),
                    mensaje: notificacion[2]?.trim()
                });
                if (!notificacionesVistas.includes(notifNormalizada)) contadorNoVistas++;
            });

            const badge = document.getElementById("notification-badge");
            badge.textContent = contadorNoVistas;
            badge.style.display = contadorNoVistas > 0 ? "block" : "none";
        }

        if (NOTIFICACIONES_ACTIVAS) {
            setInterval(verificarNotificaciones, 10000);
            window.addEventListener("load", verificarNotificaciones);
        } else {
            const bell = document.getElementById('notification-icon');
            if (bell) bell.style.display = 'none';
        }

        document.addEventListener('contextmenu', function(e) {
            e.preventDefault();
        });

        // ============================================
        // REGISTRO DEL SERVICE WORKER
        // ============================================
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', (event) => {
                if (event.data && event.data.type === 'SW_ACTIVATED') {
                    localStorage.setItem('pibrisa_version_actual', event.data.version);
                    versionActual = event.data.version;
                }
                if (event.data && event.data.type === 'NEW_VERSION_AVAILABLE') {
                    nuevaVersionDisponible = true;
                    versionDisponible = event.data.version;
                    marcarIndicadorActualizacion(true);
                }
            });

            navigator.serviceWorker.addEventListener('controllerchange', async () => {
                nuevaVersionDisponible = true;
                marcarIndicadorActualizacion(true);
                const nuevaV = await obtenerVersionActual();
                localStorage.setItem('pibrisa_version_actual', nuevaV);
            });

            window.addEventListener('load', function() {
                navigator.serviceWorker.register('sw-index.js')
                    .then(function(registration) {
                        swRegistration = registration;
                        obtenerVersionActual().then(v => { versionActual = v; });
                        registration.update().catch(() => {});
                        setInterval(() => { registration.update().catch(() => {}); }, 60 * 60 * 1000);

                        registration.addEventListener('updatefound', () => {
                            const newWorker = registration.installing;
                            newWorker.addEventListener('statechange', () => {
                                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                    nuevaVersionDisponible = true;
                                    marcarIndicadorActualizacion(true);
                                }
                            });
                        });
                    }, function() {});
            });
            
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') {
                    navigator.serviceWorker.ready.then(registration => {
                        swRegistration = registration;
                        registration.update().catch(() => {});
                    });
                }
            });
        }

        // ============================================
        // CONFIGURACIONES GLOBALES (PESTAÑAS)
        // ============================================
        let tabConfigActiva = 'apariencia';

        function sincronizarSelectorTema() {
            const actual = (window.PibrisaTheme && typeof window.PibrisaTheme.get === 'function')
                ? window.PibrisaTheme.get()
                : 'auto';
            document.querySelectorAll('#tema-selector .tema-btn').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-tema') === actual);
            });
        }

        function cambiarTabConfiguracion(tabKey) {
            tabConfigActiva = tabKey || 'apariencia';
            document.querySelectorAll('.settings-tab-btn').forEach(btn => {
                const isActive = btn.getAttribute('data-tab') === tabConfigActiva;
                btn.classList.toggle('active', isActive);
                btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });
            document.querySelectorAll('.settings-tab-panel').forEach(panel => {
                panel.classList.toggle('active', panel.id === 'settings-tab-' + tabConfigActiva);
            });
            if (tabConfigActiva === 'colaboradores') {
                actualizarMetaCacheColaboradores();
            } else if (tabConfigActiva === 'aplicacion') {
                verificarActualizacionesEnConfig();
            }
        }

        function abrirModalConfiguracion(tabInicial) {
            sincronizarSelectorTema();
            actualizarMetaCacheColaboradores();
            const syncStatusEl = document.getElementById('sync-collab-status');
            if (syncStatusEl) {
                syncStatusEl.className = 'sync-collab-status';
                syncStatusEl.textContent = '';
            }
            const modal = document.getElementById('settings-modal');
            if (modal) modal.classList.add('active');
            const destino = tabInicial || (nuevaVersionDisponible ? 'aplicacion' : 'apariencia');
            cambiarTabConfiguracion(destino);
        }

        function cerrarModalConfiguracion() {
            const modal = document.getElementById('settings-modal');
            if (modal) modal.classList.remove('active');
        }

        function seleccionarTemaApp(nuevoTema) {
            if (window.PibrisaTheme && typeof window.PibrisaTheme.set === 'function') {
                window.PibrisaTheme.set(nuevoTema);
            }
            sincronizarSelectorTema();
            if (typeof Swal !== 'undefined' && typeof Swal.fire === 'function') {
                Swal.fire({
                    icon: 'success',
                    title: 'Tema aplicado',
                    text: nuevoTema === 'auto'
                        ? 'Se usará el tema del dispositivo.'
                        : (nuevoTema === 'oscuro' ? 'Modo oscuro (experimental) activado en toda la aplicación.' : 'Modo claro activado en toda la aplicación.'),
                    toast: true,
                    position: 'top-end',
                    showConfirmButton: false,
                    timer: 2200
                });
            }
        }

        sincronizarSelectorTema();

        // ============================================
        // CERRAR MODALES AL HACER CLIC FUERA
        // ============================================
        document.getElementById('settings-modal').addEventListener('click', function(e) {
            if (e.target === this) cerrarModalConfiguracion();
        });
        document.getElementById('notification-modal').addEventListener('click', function(e) {
            if (e.target === this) cerrarNotificaciones();
        });
        document.getElementById('info-modal').addEventListener('click', function(e) {
            if (e.target === this) cerrarInfo();
        });
