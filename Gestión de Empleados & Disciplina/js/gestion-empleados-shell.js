        let datosLocales = {
            activos: [], ingresos: [], egresos: [], ausencias: [],
            disciplina: [], evaluaciones: [], incidentes: [], horasExtras: [], asistencia: []
        };
        let solicitudesPermisos = [];
        let sugerenciasBuzon = [];
        let solicitudesCarnets = [];
        let sincronizando = false;
        let isOnline = navigator.onLine;
        let modoAdmin = isAdminMode();

        // Estado para puente de subpáginas (Swal + Modales Bootstrap + Overlay + postMessage file://)
        window.__pbEsPaginaPrincipal = true;
        let activeSwalPopup = null;
        let activeRemoteReqId = null;
        const preConfirmResolvers = new Map();
        const activeMovedModals = new Set();

        function fixSwalFocus() {
            const observer = new MutationObserver(() => {
                const swalContainers = document.querySelectorAll('.swal2-container');
                swalContainers.forEach(sw => {
                    if (sw.getAttribute('aria-hidden') === 'true') sw.removeAttribute('aria-hidden');
                    if (sw.getAttribute('tabindex') === '-1') sw.removeAttribute('tabindex');
                });
                if (swalContainers.length > 0) {
                    const activeEl = document.activeElement;
                    const inputSwal = document.querySelector('.swal2-container .swal2-input, .swal2-container .swal2-textarea');
                    if (inputSwal && activeEl !== inputSwal &&
                        !swalContainers[swalContainers.length - 1].contains(activeEl)) {
                        setTimeout(() => { try { inputSwal.focus(); } catch (e) {} }, 50);
                    }
                }
            });
            observer.observe(document.body, {
                childList: true, subtree: true, attributes: true,
                attributeFilter: ['aria-hidden', 'tabindex', 'class']
            });
        }

        document.addEventListener('DOMContentLoaded', () => {
            fixSwalFocus();
            initializeApp();
        });

        // Vista previa de edición administrada directamente por personal-activo.js vía PibrisaUI

        // ==================== STICKY DE PESTAÑAS BAJO ENCABEZADO ====================
        function actualizarOffsetStickyTabs() {
            const headerEl = document.getElementById('pb-sticky-header');
            const tabsEl = document.getElementById('pb-tabs-card');
            if (!headerEl || !tabsEl) return;
            const h = headerEl.getBoundingClientRect().height;
            document.documentElement.style.setProperty('--pb-header-height', h + 'px');
            const rect = tabsEl.getBoundingClientRect();
            tabsEl.classList.toggle('is-stuck', rect.top <= h + 1);
        }

        // ==================== PUENTE GLOBAL PARA SUBPÁGINAS EN IFRAME ====================
        function limpiarPuenteSwal() {
            document.querySelectorAll('[data-pb-swal-style="1"]').forEach(el => el.remove());
            $(document).off('.pbSwalBridge');
        }

        function obtenerRutaIndiceDesdeRaiz(el, raiz) {
            const path = [];
            let curr = el;
            while (curr && curr !== raiz) {
                const parent = curr.parentNode;
                if (!parent) return null;
                path.unshift(Array.prototype.indexOf.call(parent.children, curr));
                curr = parent;
            }
            return curr === raiz ? path : null;
        }

        function resolverRutaIndiceDesdeRaiz(path, raiz) {
            if (!raiz || !Array.isArray(path)) return null;
            let curr = raiz;
            for (const idx of path) {
                if (!curr || !curr.children || !curr.children[idx]) return null;
                curr = curr.children[idx];
            }
            return curr;
        }

        function reescribirEventosInline(containerEl, iframeWin, remoteSourceWin = null) {
            if (!containerEl) return;
            const eventos = [
                { attr: 'onclick', evt: 'click' },
                { attr: 'onchange', evt: 'change' },
                { attr: 'oninput', evt: 'input' },
                { attr: 'onsubmit', evt: 'submit' }
            ];
            eventos.forEach(({ attr, evt }) => {
                containerEl.querySelectorAll('[' + attr + ']').forEach(el => {
                    const code = el.getAttribute(attr);
                    if (!code) return;
                    el.removeAttribute(attr);
                    el.setAttribute('data-pb-has-inline-' + evt, '1');
                    el.addEventListener(evt, function(event) {
                        if (iframeWin) {
                            try {
                                const fn = new iframeWin.Function('event', code);
                                return fn.call(this, event);
                            } catch (err) {
                                console.error('Error ejecutando ' + attr + ':', err);
                            }
                        } else {
                            try {
                                const fnLocal = new Function('event', code);
                                return fnLocal.call(this, event);
                            } catch (err) {
                                if (err instanceof ReferenceError && remoteSourceWin) {
                                    try {
                                        remoteSourceWin.postMessage({
                                            tipo: 'PB_SWAL_INVOKE',
                                            code,
                                            eventType: evt
                                        }, '*');
                                    } catch (e2) {}
                                } else {
                                    console.error('Error ejecutando ' + attr + ':', err);
                                }
                            }
                        }
                    });
                });
            });
        }

        function buscarEnContenedoresActivos(sel, tipo) {
            if (activeSwalPopup) {
                const res = tipo === 'id'
                    ? activeSwalPopup.querySelector('#' + CSS.escape(sel))
                    : (tipo === 'all' ? activeSwalPopup.querySelectorAll(sel) : activeSwalPopup.querySelector(sel));
                if (res && (tipo !== 'all' || res.length > 0)) return res;
            }
            for (const modalEl of activeMovedModals) {
                const res = tipo === 'id'
                    ? modalEl.querySelector('#' + CSS.escape(sel))
                    : (tipo === 'all' ? modalEl.querySelectorAll(sel) : modalEl.querySelector(sel));
                if (res && (tipo !== 'all' || res.length > 0)) return res;
            }
            if (tipo === 'id') return document.getElementById(sel);
            return null;
        }

        window.__pbRegistrarSubpagina = function(win) {
            try {
                const doc = win && win.document;
                if (!win || !doc) return;

                if (!doc.__pbDomBridged) {
                    const origGetById = doc.getElementById.bind(doc);
                    doc.getElementById = function(id) {
                        const local = origGetById(id);
                        if (local) return local;
                        if (id && (activeSwalPopup || activeMovedModals.size > 0)) {
                            try { return buscarEnContenedoresActivos(id, 'id'); } catch (e) { return document.getElementById(id); }
                        }
                        return null;
                    };

                    const origQS = doc.querySelector.bind(doc);
                    doc.querySelector = function(sel) {
                        const local = origQS(sel);
                        if (local) return local;
                        if (sel && (activeSwalPopup || activeMovedModals.size > 0)) {
                            return buscarEnContenedoresActivos(sel, 'one') || document.querySelector(sel);
                        }
                        return null;
                    };

                    const origQSA = doc.querySelectorAll.bind(doc);
                    doc.querySelectorAll = function(sel) {
                        const local = origQSA(sel);
                        if (local && local.length > 0) return local;
                        if (sel && (activeSwalPopup || activeMovedModals.size > 0)) {
                            const found = buscarEnContenedoresActivos(sel, 'all');
                            if (found && found.length > 0) return found;
                        }
                        return local;
                    };

                    if (doc.head && !doc.head.__pbStyleBridged) {
                        const origHeadAppend = doc.head.appendChild.bind(doc.head);
                        doc.head.appendChild = function(node) {
                            const res = origHeadAppend(node);
                            try {
                                if (activeSwalPopup && node && node.tagName === 'STYLE') {
                                    const clone = document.createElement('style');
                                    clone.setAttribute('data-pb-swal-style', '1');
                                    clone.textContent = node.textContent;
                                    document.head.appendChild(clone);
                                }
                            } catch (e) {}
                            return res;
                        };
                        doc.head.__pbStyleBridged = true;
                    }

                    const setupOverlayMirror = () => {
                        const subOverlay = origGetById('overlay');
                        if (!subOverlay || subOverlay.__pbOverlayBridged) return;
                        subOverlay.__pbOverlayBridged = true;
                        const obs = new MutationObserver(() => {
                            const cs = win.getComputedStyle(subOverlay);
                            const visible = cs.display !== 'none' && subOverlay.style.display !== 'none';
                            if (visible) {
                                const msgP = subOverlay.querySelector('#loadingMessage p');
                                $('#loadingMessage p').text(msgP ? msgP.textContent : '');
                                $('#overlay').css('display', 'flex');
                                subOverlay.style.visibility = 'hidden';
                            } else {
                                $('#overlay').hide();
                                $('#loadingMessage p').text('');
                                subOverlay.style.visibility = '';
                            }
                        });
                        obs.observe(subOverlay, { attributes: true, attributeFilter: ['style', 'class'] });
                    };
                    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', setupOverlayMirror);
                    else setupOverlayMirror();

                    doc.__pbDomBridged = true;
                }

                if (win.jQuery && !win.jQuery.__pbBridged) {
                    const origJQ = win.jQuery;
                    const bridgedJQ = function(selector, context) {
                        if (!context && typeof selector === 'string' && !selector.trim().startsWith('<') && (activeSwalPopup || activeMovedModals.size > 0)) {
                            const resLocal = origJQ(selector);
                            if (resLocal.length > 0) return resLocal;
                            if (activeSwalPopup) {
                                const resPopup = origJQ(selector, activeSwalPopup);
                                if (resPopup.length > 0) return resPopup;
                            }
                            for (const modalEl of activeMovedModals) {
                                const resMod = origJQ(selector, modalEl);
                                if (resMod.length > 0) return resMod;
                            }
                            return origJQ(selector, document);
                        }
                        return origJQ(selector, context);
                    };
                    Object.assign(bridgedJQ, origJQ);
                    bridgedJQ.fn = origJQ.fn;
                    bridgedJQ.prototype = origJQ.prototype;

                    const origOn = origJQ.fn.on;
                    origJQ.fn.on = function(events, selector, data, handler) {
                        const res = origOn.apply(this, arguments);
                        try {
                            if (this[0] === doc && typeof selector === 'string' && activeSwalPopup) {
                                let fn = handler;
                                let d = data;
                                if (typeof data === 'function') { fn = data; d = undefined; }
                                if (typeof fn === 'function') {
                                    const evNames = String(events).split(/\s+/).map(ev => ev.split('.')[0] + '.pbSwalBridge').join(' ');
                                    if (d !== undefined) $(document).on(evNames, selector, d, fn);
                                    else $(document).on(evNames, selector, fn);
                                }
                            }
                        } catch (e) {}
                        return res;
                    };

                    const origOff = origJQ.fn.off;
                    origJQ.fn.off = function(events, selector, handler) {
                        const res = origOff.apply(this, arguments);
                        try {
                            if (this[0] === doc && activeSwalPopup) {
                                if (typeof selector === 'string') {
                                    $(document).off('.pbSwalBridge', selector);
                                } else {
                                    $(document).off('.pbSwalBridge');
                                }
                            }
                        } catch (e) {}
                        return res;
                    };

                    bridgedJQ.__pbBridged = true;
                    win.jQuery = win.$ = bridgedJQ;
                }

                if (win.Swal && !win.Swal.__pbBridged) {
                    const wrapSwalFire = (targetSwal) => {
                        return function(...args) {
                            let opts = {};
                            if (args.length === 1 && args[0] && typeof args[0] === 'object') {
                                opts = Object.assign({}, args[0]);
                            } else {
                                opts = { title: args[0], html: args[1], icon: args[2] };
                            }

                            const userDidOpen = opts.didOpen;
                            const userWillClose = opts.willClose;

                            opts.didOpen = (popup) => {
                                activeSwalPopup = popup;
                                reescribirEventosInline(popup, win);
                                if (typeof userDidOpen === 'function') {
                                    userDidOpen(popup);
                                }
                                reescribirEventosInline(popup, win);
                            };

                            opts.willClose = (popup) => {
                                try {
                                    if (typeof userWillClose === 'function') {
                                        userWillClose(popup);
                                    }
                                } finally {
                                    if (activeSwalPopup === popup) {
                                        activeSwalPopup = null;
                                        limpiarPuenteSwal();
                                    }
                                }
                            };

                            return targetSwal.fire(opts);
                        };
                    };

                    const crearProxySwal = (targetSwal) => {
                        return new Proxy(targetSwal, {
                            get(target, prop) {
                                if (prop === '__pbBridged') return true;
                                if (prop === 'fire') return wrapSwalFire(target);
                                if (prop === 'mixin') {
                                    return (mixinOpts) => crearProxySwal(target.mixin(mixinOpts));
                                }
                                const val = target[prop];
                                return typeof val === 'function' ? val.bind(target) : val;
                            }
                        });
                    };

                    win.Swal = crearProxySwal(window.Swal);
                }

                if (win.bootstrap && win.bootstrap.Modal && !win.bootstrap.Modal.__pbBridged) {
                    const ParentModal = window.bootstrap.Modal;

                    const moverModalAParent = (modalEl) => {
                        if (!modalEl || modalEl.parentNode === document.body) return;
                        const placeholder = doc.createComment('pb-modal-placeholder');
                        modalEl.__pbPlaceholder = placeholder;
                        modalEl.parentNode.insertBefore(placeholder, modalEl);
                        reescribirEventosInline(modalEl, win);
                        document.body.appendChild(modalEl);
                        activeMovedModals.add(modalEl);

                        if (!modalEl.__pbRestoreAttached) {
                            modalEl.addEventListener('hidden.bs.modal', () => {
                                activeMovedModals.delete(modalEl);
                                if (modalEl.__pbPlaceholder && modalEl.__pbPlaceholder.parentNode) {
                                    modalEl.__pbPlaceholder.parentNode.insertBefore(modalEl, modalEl.__pbPlaceholder);
                                    modalEl.__pbPlaceholder.remove();
                                    modalEl.__pbPlaceholder = null;
                                }
                            });
                            modalEl.__pbRestoreAttached = true;
                        }
                    };

                    class BridgedModal {
                        constructor(element, config) {
                            const el = typeof element === 'string' ? doc.querySelector(element) : element;
                            this._el = el;
                            this._config = config;
                            this._inst = null;
                            if (el) el.__pbBridgedInst = this;
                        }
                        show() {
                            if (!this._el) return;
                            moverModalAParent(this._el);
                            this._inst = ParentModal.getOrCreateInstance(this._el, this._config);
                            this._inst.show();
                        }
                        hide() {
                            if (this._inst) this._inst.hide();
                            else if (this._el) ParentModal.getInstance(this._el)?.hide();
                        }
                        toggle() {
                            if (this._el && this._el.classList.contains('show')) this.hide();
                            else this.show();
                        }
                        dispose() {
                            if (this._inst) this._inst.dispose();
                        }
                        handleUpdate() {
                            if (this._inst) this._inst.handleUpdate();
                        }
                        static getInstance(element) {
                            const el = typeof element === 'string' ? doc.querySelector(element) : element;
                            return el ? (el.__pbBridgedInst || null) : null;
                        }
                        static getOrCreateInstance(element, config) {
                            const el = typeof element === 'string' ? doc.querySelector(element) : element;
                            if (!el) return null;
                            return el.__pbBridgedInst || new BridgedModal(el, config);
                        }
                    }
                    BridgedModal.__pbBridged = true;
                    win.bootstrap.Modal = BridgedModal;

                    if (!doc.__pbModalToggleDelegated) {
                        doc.addEventListener('click', function(ev) {
                            const trigger = ev.target && ev.target.closest ? ev.target.closest('[data-bs-toggle="modal"]') : null;
                            if (!trigger) return;
                            const targetSel = trigger.getAttribute('data-bs-target') || trigger.getAttribute('href');
                            if (!targetSel) return;
                            const targetEl = doc.querySelector(targetSel);
                            if (!targetEl) return;
                            ev.preventDefault();
                            ev.stopPropagation();
                            BridgedModal.getOrCreateInstance(targetEl).show();
                        }, true);
                        doc.__pbModalToggleDelegated = true;
                    }

                    if (win.jQuery && win.jQuery.fn) {
                        win.jQuery.fn.modal = function(action) {
                            return this.each(function() {
                                const inst = BridgedModal.getOrCreateInstance(this);
                                if (!inst) return;
                                if (action === 'hide') inst.hide();
                                else if (action === 'toggle') inst.toggle();
                                else inst.show();
                            });
                        };
                    }
                }
            } catch (err) {
                if (err && err.name === 'SecurityError') return;
                console.warn('Error en puente de subpágina:', err);
            }
        };

        async function recolectarCamposPopup(popup) {
            const fields = {};
            if (!popup) return fields;
            const controles = popup.querySelectorAll('input[id], select[id], textarea[id]');
            for (const el of controles) {
                if (el.type === 'file') {
                    if (el.files && el.files[0]) {
                        const f = el.files[0];
                        try {
                            const base64 = await archivoABase64(f);
                            fields[el.id] = {
                                __pbFile: true,
                                name: f.name,
                                type: f.type,
                                lastModified: f.lastModified,
                                base64
                            };
                        } catch (e) {
                            fields[el.id] = null;
                        }
                    } else {
                        fields[el.id] = null;
                    }
                } else if (el.type === 'checkbox' || el.type === 'radio') {
                    fields[el.id] = el.checked;
                } else {
                    fields[el.id] = el.value;
                }
            }
            return fields;
        }

        function notificarIframeActualizado() {
            try {
                const ifr = document.getElementById('iframeSubpagina');
                if (ifr && ifr.contentWindow && ifr.src && !ifr.src.endsWith('about:blank')) {
                    ifr.contentWindow.postMessage({ tipo: 'PB_DB_EVENT', evento: 'datos_actualizados' }, '*');
                }
            } catch (e) {}
        }

        function enlazarLoadIframe(iframeEl) {
            if (!iframeEl) return;
            iframeEl.addEventListener('load', () => {
                if (window.location.protocol === 'file:') return;
                if (iframeEl.src && !iframeEl.src.endsWith('about:blank')) {
                    try {
                        window.__pbRegistrarSubpagina(iframeEl.contentWindow);
                    } catch (e) {}
                }
            });
        }

        function abrirSubpaginaInline(url, title, icon, $clickedItem = null, hacerScroll = true) {
            activeSwalPopup = null;
            activeRemoteReqId = null;
            activeMovedModals.clear();
            limpiarPuenteSwal();
            $('#overlay').hide();

            $('#myTab .nav-link').removeClass('active');
            $('#myTab .dropdown-item').removeClass('active');

            if ($clickedItem && $clickedItem.length) {
                if ($clickedItem.hasClass('dropdown-item')) {
                    $clickedItem.addClass('active');
                    $clickedItem.closest('.nav-item.dropdown').find('.nav-link.dropdown-toggle').addClass('active');
                } else {
                    $clickedItem.addClass('active');
                }
            } else {
                const $match = $(`#myTab .open-iframe[data-url="${url}"]`);
                if ($match.length) {
                    if ($match.hasClass('dropdown-item')) {
                        $match.addClass('active');
                        $match.closest('.nav-item.dropdown').find('.nav-link.dropdown-toggle').addClass('active');
                    } else {
                        $match.addClass('active');
                    }
                }
            }

            $('#subpagina-pane').addClass('show active');
            $('#subpagina-titulo').html(`<i class="${icon} me-2"></i>${title}`);

            const iframeActual = document.getElementById('iframeSubpagina');
            // Reemplazar el nodo <iframe> (en lugar de mutar .src) evita acumular entradas
            // en el historial del navegador para que "Atrás" salga de Gestión de Empleados al instante.
            const nuevoIframe = document.createElement('iframe');
            nuevoIframe.id = 'iframeSubpagina';
            nuevoIframe.setAttribute('scrolling', 'no');
            nuevoIframe.style.height = '450px';
            enlazarLoadIframe(nuevoIframe);
            nuevoIframe.src = url;
            if (iframeActual && iframeActual.parentNode) {
                iframeActual.parentNode.replaceChild(nuevoIframe, iframeActual);
            }

            if (hacerScroll) {
                const headerH = $('#pb-sticky-header').outerHeight() || 70;
                const tabsH = $('.pb-tabs-card').outerHeight() || 48;
                const bodyTop = $('.pb-body-card').offset()?.top || 0;
                window.scrollTo({ top: Math.max(0, bodyTop - headerH - tabsH), behavior: 'smooth' });
            }
        }

        async function refrescarPermisosSilencioso() {
            if (!navigator.onLine || !modoAdmin) return;
            const pendPerm = (await PB_DB.obtenerPendientes()).filter(p => p.destino === 'permisos');
            if (pendPerm.length > 0) return;
            try {
                const resp = await fetch(PERMISOS_GESTION_URL + '?accion=listar&t=' + Date.now(), {
                    credentials: 'omit',
                    redirect: 'follow',
                    cache: 'no-store'
                });
                const data = await resp.json();
                if (data && data.success) {
                    await PB_DB.guardarCache('permisos', data.solicitudes || []);
                    solicitudesPermisos = data.solicitudes || [];
                    actualizarBadgePermisos();
                }
            } catch (e) {}
        }

        async function refrescarBuzonSilencioso() {
            if (!navigator.onLine || !modoAdmin) return;
            const pendBuzon = (await PB_DB.obtenerPendientes()).filter(p => p.destino === 'buzon');
            try {
                const resp = await fetch(BUZON_SCRIPT_URL + '?accion=listar&t=' + Date.now(), {
                    credentials: 'omit',
                    redirect: 'follow',
                    cache: 'no-store'
                });
                const data = await resp.json();
                if (data && data.success) {
                    let lista = data.sugerencias || [];
                    if (pendBuzon.length > 0) {
                        const filasPend = new Set();
                        const fechasPend = new Set();
                        pendBuzon.forEach(p => {
                            (p.payload.items || []).forEach(it => {
                                if (it.fila) filasPend.add(Number(it.fila));
                                if (it.fecha) fechasPend.add(String(it.fecha));
                            });
                        });
                        lista = lista.map(s => (filasPend.has(Number(s.fila)) || (s.fecha && fechasPend.has(String(s.fecha)))) ? { ...s, vista: true } : s);
                    }
                    await PB_DB.guardarCache('sugerencias', lista);
                    sugerenciasBuzon = lista;
                    actualizarBadgeSugerencias();
                }
            } catch (e) {}
        }

        async function refrescarCarnetsSilencioso() {
            if (!navigator.onLine || !modoAdmin) return;
            const pendCarnets = (await PB_DB.obtenerPendientes()).filter(p => p.destino === 'carnets');
            try {
                const resp = await fetch(CARNETS_SCRIPT_URL + '?accion=listar&t=' + Date.now(), {
                    credentials: 'omit',
                    redirect: 'follow',
                    cache: 'no-store'
                });
                const data = await resp.json();
                if (data && data.success) {
                    let lista = data.solicitudes || [];
                    if (pendCarnets.length > 0) {
                        const filasPend = new Set();
                        const fechasPend = new Set();
                        pendCarnets.forEach(p => {
                            (p.payload.items || []).forEach(it => {
                                if (it.fila) filasPend.add(Number(it.fila));
                                if (it.fechaSolicitud) fechasPend.add(String(it.fechaSolicitud));
                            });
                        });
                        lista = lista.map(s => (filasPend.has(Number(s.fila)) || (s.fechaSolicitud && fechasPend.has(String(s.fechaSolicitud)))) ? { ...s, vista: true } : s);
                    }
                    await PB_DB.guardarCache('carnets', lista);
                    solicitudesCarnets = lista;
                    actualizarBadgeCarnets();
                }
            } catch (e) {}
        }

        async function initializeApp() {
            configurarEventos();
            aplicarEstadoAdminUI();
            actualizarEstadoConexion();
            actualizarOffsetStickyTabs();

            // Abrir Dashboard por defecto dentro del contenedor integrado
            abrirSubpaginaInline('pages/dashboard.html', 'Resumen de Colaboradores', 'fas fa-home', $('#dashboard-tab'), false);

            await cargarVistaDesdeIndexedDB();
            await actualizarBadgePendientes();

            const cachePrincipal = await PB_DB.obtenerCache('principal');
            const pendientes = await PB_DB.contarPendientes();

            if (!cachePrincipal && navigator.onLine) {
                const ok = await PB_SYNC.descargarDesdeServidor(true);
                if (ok) {
                    await cargarVistaDesdeIndexedDB();
                    notificarIframeActualizado();
                }
            } else if (pendientes === 0 && navigator.onLine) {
                PB_SYNC.descargarDesdeServidor(false).then(async ok => {
                    if (ok) {
                        await cargarVistaDesdeIndexedDB();
                        notificarIframeActualizado();
                    }
                });
            }

            if (navigator.onLine && modoAdmin) {
                refrescarBuzonSilencioso();
                refrescarCarnetsSilencioso();
                refrescarPermisosSilencioso();
            }

            setInterval(async () => {
                await refrescarPermisosSilencioso();
                await refrescarBuzonSilencioso();
                await refrescarCarnetsSilencioso();
            }, 300000);
        }

        // ==================== MODO ADMINISTRADOR ====================
        function abrirConfig() {
            document.getElementById('toggle-modo-admin').checked = modoAdmin;
            document.getElementById('cfgModalBackdrop').classList.add('show');
            document.getElementById('cfgModalWrapper').classList.add('show');
            document.body.style.overflow = 'hidden';
        }

        function cerrarConfig() {
            document.getElementById('cfgModalBackdrop').classList.remove('show');
            document.getElementById('cfgModalWrapper').classList.remove('show');
            document.body.style.overflow = '';
        }

        document.getElementById('cfgModalBackdrop').addEventListener('click', cerrarConfig);
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && document.getElementById('cfgModalWrapper').classList.contains('show')) {
                cerrarConfig();
            }
        });

        async function manejarToggleAdmin(activar) {
            const $toggle = document.getElementById('toggle-modo-admin');
            $toggle.checked = !activar;

            cerrarConfig();
            await new Promise(resolve => setTimeout(resolve, 220));

            if (activar) {
                const result = await Swal.fire({
                    title: 'Activar Modo Administrador',
                    html: '<p>Ingresa la contraseña para habilitar las funciones de edición y administración.</p>',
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
                    setTimeout(abrirConfig, 200);
                    return;
                }

                if (result.value !== ADMIN_PASSWORD) {
                    Swal.fire('Contraseña incorrecta', 'No se pudo activar el modo administrador.', 'error');
                    setTimeout(abrirConfig, 200);
                    return;
                }

                modoAdmin = true;
                sessionStorage.setItem('pb_modoAdmin', 'true');
                aplicarEstadoAdminUI();
                PB_DB.notificarCambio('admin_cambiado', { modoAdmin: true });
                notificarIframeActualizado();

                if (navigator.onLine) {
                    refrescarBuzonSilencioso();
                    refrescarCarnetsSilencioso();
                    refrescarPermisosSilencioso();
                }

                Swal.fire({
                    icon: 'success',
                    title: 'Modo Administrador activado',
                    toast: true, position: 'top-end',
                    showConfirmButton: false, timer: 2000
                });
            } else {
                modoAdmin = false;
                sessionStorage.removeItem('pb_modoAdmin');
                aplicarEstadoAdminUI();
                PB_DB.notificarCambio('admin_cambiado', { modoAdmin: false });
                notificarIframeActualizado();

                Swal.fire({
                    icon: 'info',
                    title: 'Modo Administrador desactivado',
                    toast: true, position: 'top-end',
                    showConfirmButton: false, timer: 2000
                });
            }
        }

        function aplicarEstadoAdminUI() {
            modoAdmin = isAdminMode();
            document.getElementById('toggle-modo-admin').checked = modoAdmin;

            const $ind = document.getElementById('indicadorAdmin');
            const $btnConfig = document.getElementById('btnConfig');
            const $navMensajeria = document.getElementById('nav-mensajeria');

            if (modoAdmin) {
                $ind.classList.add('active');
                $btnConfig.classList.add('admin-active');
                $navMensajeria.style.display = 'block';
                $('.admin-only-menu').show();
                $('#btn-sync').css('display', 'flex');
            } else {
                $ind.classList.remove('active');
                $btnConfig.classList.remove('admin-active');
                $navMensajeria.style.display = 'none';
                $('.admin-only-menu').hide();
                $('#btn-sync').css('display', 'none');
                $('#btn-asistencia-header').css('display', 'none');
                $('#btn-sugerencias-header').css('display', 'none');
                $('#btn-carnets-header').css('display', 'none');
                $('#btn-permisos-header').css('display', 'none');
            }

            verificarAsistenciaHoy();
            actualizarBadgeSugerencias();
            actualizarBadgeCarnets();
            actualizarBadgePermisos();
            actualizarBadgePendientes();
            actualizarOffsetStickyTabs();
        }

        async function cargarVistaDesdeIndexedDB() {
            datosLocales = await PB_DB.obtenerDatosPrincipales();
            const permCache = await PB_DB.obtenerCache('permisos');
            solicitudesPermisos = permCache ? (permCache.datos || []) : [];

            const sugCache = await PB_DB.obtenerCache('sugerencias');
            sugerenciasBuzon = sugCache ? (sugCache.datos || []) : [];

            const carnetCache = await PB_DB.obtenerCache('carnets');
            solicitudesCarnets = carnetCache ? (carnetCache.datos || []) : [];

            verificarAsistenciaHoy();
            actualizarBadgeSugerencias();
            actualizarBadgeCarnets();
            actualizarBadgePermisos();
            actualizarEstadoConexion();
            actualizarIndicadorCumpleTab();
        }

        function actualizarIndicadorCumpleTab() {
            const giftEl = document.getElementById('cumple-tab-gift');
            const tabEl = document.getElementById('cumpleaneros-tab');
            if (!giftEl || !tabEl) return;

            const activos = Array.isArray(datosLocales && datosLocales.activos) ? datosLocales.activos : [];
            const hoy = (window.PibrisaDate && typeof window.PibrisaDate.now === 'function')
                ? window.PibrisaDate.now()
                : null;
            const diaHoy = hoy ? hoy.date() : new Date().getDate();
            const mesHoy = hoy ? hoy.month() : new Date().getMonth();

            const cumplesHoy = activos.filter(col => {
                if (!col || !col.fechaNacimiento) return false;
                if (window.PibrisaDate && typeof window.PibrisaDate.parseFechaNacimiento === 'function') {
                    const fn = window.PibrisaDate.parseFechaNacimiento(col.fechaNacimiento);
                    return fn && fn.date() === diaHoy && fn.month() === mesHoy;
                }
                const d = new Date(col.fechaNacimiento + 'T00:00:00');
                return !isNaN(d.getTime()) && d.getDate() === diaHoy && d.getMonth() === mesHoy;
            });

            if (cumplesHoy.length > 0) {
                const nombres = cumplesHoy.map(c => c.nombre).filter(Boolean).join(', ');
                const textoTitle = cumplesHoy.length === 1
                    ? `¡Hoy cumple años ${nombres}!`
                    : `¡Hoy cumplen años: ${nombres}!`;
                giftEl.style.display = 'inline-flex';
                giftEl.title = textoTitle;
                tabEl.classList.add('tiene-cumple-hoy');
                tabEl.title = textoTitle;
            } else {
                giftEl.style.display = 'none';
                tabEl.classList.remove('tiene-cumple-hoy');
                tabEl.removeAttribute('title');
            }
        }

        // ==================== CONEXIÓN Y BADGES EN ENCABEZADO ====================
        function actualizarEstadoConexion() {
            isOnline = navigator.onLine;
            const indicator = document.getElementById('conexion-indicator');
            const icon = document.getElementById('conexion-icon');
            const tooltip = document.getElementById('conexion-tooltip');
            const banner = document.getElementById('offline-banner');
            const btnSync = document.getElementById('btn-sync');

            if (isOnline) {
                indicator.className = 'conexion-indicator online';
                icon.className = 'fas fa-wifi';
                const fechaAct = datosLocales.updatedAt ? ` (${new Date(datosLocales.updatedAt).toLocaleTimeString('es-ES')})` : '';
                tooltip.textContent = 'Conectado a internet' + fechaAct;
                banner.classList.remove('active');
                btnSync.title = 'Revisar y sincronizar pendientes';
            } else {
                indicator.className = 'conexion-indicator offline';
                icon.className = 'fas fa-plug-circle-xmark';
                tooltip.textContent = 'Sin conexión - Modo offline';
                banner.classList.add('active');
                btnSync.title = 'Sin conexión - No se puede sincronizar';
            }
            actualizarBotonesSel();
            actualizarOffsetStickyTabs();
        }

        async function actualizarBadgePendientes() {
            if (!modoAdmin) {
                document.getElementById('badge-pendientes').style.display = 'none';
                return;
            }
            const count = await PB_DB.contarPendientes();
            const badge = document.getElementById('badge-pendientes');
            if (count > 0) {
                badge.textContent = count > 99 ? '99+' : count;
                badge.style.display = 'flex';
            } else {
                badge.style.display = 'none';
            }
        }

        function configurarEventos() {
            actualizarOffsetStickyTabs();
            window.addEventListener('resize', actualizarOffsetStickyTabs);
            window.addEventListener('scroll', actualizarOffsetStickyTabs, { passive: true });
            if (typeof ResizeObserver !== 'undefined') {
                const headerEl = document.getElementById('pb-sticky-header');
                if (headerEl) new ResizeObserver(actualizarOffsetStickyTabs).observe(headerEl);
            }

            window.addEventListener('online', () => {
                actualizarEstadoConexion();
                if (modoAdmin) {
                    refrescarBuzonSilencioso();
                    refrescarCarnetsSilencioso();
                    refrescarPermisosSilencioso();
                }
            });
            window.addEventListener('offline', actualizarEstadoConexion);

            document.getElementById('toggle-modo-admin').addEventListener('change', function() {
                manejarToggleAdmin(this.checked);
            });

            if (syncChannel) {
                syncChannel.onmessage = async () => {
                    await cargarVistaDesdeIndexedDB();
                    await actualizarBadgePendientes();
                };
            }

            window.addEventListener('message', async (event) => {
                if (!event.data || !event.data.tipo) return;
                const { tipo } = event.data;

                if (tipo === 'PB_DB_EVENT') {
                    await cargarVistaDesdeIndexedDB();
                    await actualizarBadgePendientes();
                    return;
                }

                if (tipo === 'PB_IFRAME_ALTURA') {
                    const iframe = document.getElementById('iframeSubpagina');
                    if (iframe && $('#subpagina-pane').hasClass('active')) {
                        const altura = Math.max(450, Number(event.data.altura) || 450);
                        iframe.style.height = altura + 'px';
                    }
                    return;
                }

                if (tipo === 'PB_SWAL_STYLE') {
                    const st = document.createElement('style');
                    st.setAttribute('data-pb-remote-style', event.data.reqId || '1');
                    st.textContent = event.data.css || '';
                    document.head.appendChild(st);
                    return;
                }

                if (tipo === 'PB_OPEN_PHOTO_VIEWER') {
                    if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
                        window.PibrisaUI.openPhotoViewer(
                            event.data.fotos || [],
                            event.data.indice || 0,
                            event.data.titulo || 'Vista Previa',
                            Object.assign({ useNativeOverlay: true }, event.data.opts || {})
                        );
                    }
                    return;
                }

                if (tipo === 'PB_SWAL_CLEAR_FILE') {
                    if (activeSwalPopup && event.data.targetId) {
                        const inp = activeSwalPopup.querySelector('#' + CSS.escape(event.data.targetId));
                        if (inp && inp.type === 'file') {
                            try { inp.value = ''; } catch (e) {}
                        }
                    }
                    return;
                }

                if (tipo === 'PB_SWAL_PATCH_ATTR') {
                    if (!activeSwalPopup || event.data.reqId !== activeRemoteReqId) return;
                    const htmlCont = activeSwalPopup.querySelector('.swal2-html-container');
                    if (!htmlCont) return;
                    const target = event.data.targetId
                        ? htmlCont.querySelector('#' + CSS.escape(event.data.targetId))
                        : resolverRutaIndiceDesdeRaiz(event.data.path, htmlCont);
                    if (target) {
                        if (typeof event.data.className === 'string') target.className = event.data.className;
                        if (typeof event.data.src === 'string' && target.tagName === 'IMG') target.src = event.data.src;
                        if (typeof event.data.previewSrc === 'string') target.setAttribute('data-preview-src', event.data.previewSrc);
                    }
                    return;
                }

                if (tipo === 'PB_SWAL_PATCH_HTML') {
                    if (!activeSwalPopup || event.data.reqId !== activeRemoteReqId) return;
                    const htmlCont = activeSwalPopup.querySelector('.swal2-html-container');
                    if (!htmlCont) return;
                    const target = event.data.targetId
                        ? htmlCont.querySelector('#' + CSS.escape(event.data.targetId))
                        : resolverRutaIndiceDesdeRaiz(event.data.path, htmlCont);
                    if (target) {
                        const preservedFiles = new Map();
                        target.querySelectorAll('input[type="file"][id]').forEach(fi => {
                            preservedFiles.set(fi.id, fi);
                        });
                        target.innerHTML = event.data.html || '';
                        preservedFiles.forEach((origInput, id) => {
                            const replacement = target.querySelector('#' + CSS.escape(id));
                            if (replacement && replacement.parentNode) {
                                replacement.parentNode.replaceChild(origInput, replacement);
                            }
                        });
                        reescribirEventosInline(target, null, event.source);
                    }
                    return;
                }

                if (tipo === 'PB_SWAL_CHART') {
                    const container = activeSwalPopup || document;
                    const canvas = container.querySelector('#' + CSS.escape(event.data.canvasId || ''));
                    if (canvas && typeof Chart === 'function') {
                        try {
                            new Chart(canvas.getContext('2d'), event.data.config);
                        } catch (e) {
                            console.error('Error renderizando gráfico remoto:', e);
                        }
                    }
                    return;
                }

                if (tipo === 'PB_SWAL_PRECONFIRM_RES') {
                    const resolver = preConfirmResolvers.get(event.data.reqId);
                    if (resolver) {
                        preConfirmResolvers.delete(event.data.reqId);
                        resolver(event.data);
                    }
                    return;
                }

                if (tipo === 'PB_SWAL_VALIDATION') {
                    Swal.showValidationMessage(event.data.msg || '');
                    return;
                }

                if (tipo === 'PB_SWAL_CLOSE') {
                    Swal.close();
                    return;
                }

                if (tipo === 'PB_SWAL_FIRE') {
                    const { reqId, opts, hasPreConfirm } = event.data;
                    const sourceWin = event.source;
                    const swalOpts = Object.assign({}, opts || {});

                    swalOpts.didOpen = (popup) => {
                        activeSwalPopup = popup;
                        activeRemoteReqId = reqId;
                        if (window.PibrisaUI && typeof window.PibrisaUI.ensureEvidenceStyles === 'function') {
                            window.PibrisaUI.ensureEvidenceStyles(document);
                        }
                        reescribirEventosInline(popup, null, sourceWin);

                        const htmlCont = popup.querySelector('.swal2-html-container');
                        if (htmlCont) {
                            const enviarCambioArchivo = async (el) => {
                                if (!el || el.type !== 'file') return;
                                const path = obtenerRutaIndiceDesdeRaiz(el, htmlCont);
                                const f = (el.files && el.files[0]) ? el.files[0] : null;
                                let filePayload = null;
                                if (f) {
                                    try {
                                        const base64 = await archivoABase64(f);
                                        filePayload = {
                                            __pbFile: true,
                                            name: f.name,
                                            type: f.type,
                                            lastModified: f.lastModified,
                                            base64
                                        };
                                    } catch (e) {}
                                }
                                try {
                                    sourceWin.postMessage({
                                        tipo: 'PB_SWAL_FILE_CHANGE',
                                        reqId,
                                        targetId: el.id || '',
                                        path,
                                        file: filePayload
                                    }, '*');
                                } catch (e) {}
                            };

                            ['input', 'change'].forEach(evtType => {
                                htmlCont.addEventListener(evtType, (ev) => {
                                    const el = ev.target;
                                    if (!el) return;
                                    if (el.type === 'file') {
                                        if (evtType === 'change') enviarCambioArchivo(el);
                                        return;
                                    }
                                    const path = obtenerRutaIndiceDesdeRaiz(el, htmlCont);
                                    try {
                                        sourceWin.postMessage({
                                            tipo: 'PB_SWAL_EVENT',
                                            reqId,
                                            eventType: evtType,
                                            targetId: el.id || '',
                                            path,
                                            value: el.value,
                                            checked: el.checked
                                        }, '*');
                                    } catch (e) {}
                                });
                            });

                            if (window.PibrisaUI && typeof window.PibrisaUI.bindEvidenceDropzone === 'function') {
                                htmlCont.querySelectorAll('.pb-evidencia-bloque').forEach(bloque => {
                                    const inp = bloque.querySelector('input[type="file"]');
                                    if (!inp) return;
                                    window.PibrisaUI.bindEvidenceDropzone(bloque, (files) => {
                                        const file = Array.from(files).find(f => f.type && f.type.startsWith('image/'));
                                        if (!file) return;
                                        try {
                                            const dt = new DataTransfer();
                                            dt.items.add(file);
                                            inp.files = dt.files;
                                        } catch (e) {}
                                        enviarCambioArchivo(inp);
                                    }, null);
                                });
                            }

                            htmlCont.addEventListener('click', (ev) => {
                                const el = ev.target;
                                if (!el) return;
                                if (el.closest('a[href], [data-bs-toggle], [data-pb-has-inline-click="1"], input, select, textarea, label')) return;
                                const clickable = el.closest('button, .resumen-disciplina-item, [role="button"], .clickable') || el;
                                const path = obtenerRutaIndiceDesdeRaiz(clickable, htmlCont);
                                if (!path && !clickable.id) return;
                                try {
                                    sourceWin.postMessage({
                                        tipo: 'PB_SWAL_CLICK',
                                        reqId,
                                        targetId: clickable.id || '',
                                        path
                                    }, '*');
                                } catch (e) {}
                            });
                        }

                        try {
                            sourceWin.postMessage({ tipo: 'PB_SWAL_DID_OPEN', reqId }, '*');
                        } catch (e) {}
                    };

                    if (hasPreConfirm) {
                        swalOpts.preConfirm = async () => {
                            const fields = await recolectarCamposPopup(activeSwalPopup);
                            const respPre = await new Promise((resolve) => {
                                preConfirmResolvers.set(reqId, resolve);
                                try {
                                    sourceWin.postMessage({ tipo: 'PB_SWAL_PRECONFIRM', reqId, fields }, '*');
                                } catch (e) {
                                    resolve({ valid: false, validationMessage: 'No se pudo validar el formulario.' });
                                }
                            });
                            if (!respPre.valid) {
                                if (respPre.validationMessage) {
                                    Swal.showValidationMessage(respPre.validationMessage);
                                }
                                return false;
                            }
                            return true;
                        };
                    }

                    swalOpts.willClose = () => {
                        document.querySelectorAll(`[data-pb-remote-style="${reqId}"]`).forEach(el => el.remove());
                        if (activeRemoteReqId === reqId) {
                            activeRemoteReqId = null;
                            activeSwalPopup = null;
                        }
                        try {
                            sourceWin.postMessage({ tipo: 'PB_SWAL_WILL_CLOSE', reqId }, '*');
                        } catch (e) {}
                    };

                    Swal.fire(swalOpts).then((result) => {
                        try {
                            sourceWin.postMessage({
                                tipo: 'PB_SWAL_RESULT',
                                reqId,
                                result: {
                                    isConfirmed: Boolean(result.isConfirmed),
                                    isDenied: Boolean(result.isDenied),
                                    isDismissed: Boolean(result.isDismissed),
                                    value: result.value,
                                    dismiss: result.dismiss
                                }
                            }, '*');
                        } catch (e) {}
                    });
                }
            });

            enlazarLoadIframe(document.getElementById('iframeSubpagina'));

            $(document).on('click', '.open-iframe', function(e) {
                e.preventDefault();
                const $item = $(this);
                const url = $item.data('url');
                const title = $item.data('title');
                const icon = $item.data('icon');

                const $toggle = $item.closest('.dropdown').find('[data-bs-toggle="dropdown"]');
                if ($toggle.length) {
                    const dd = bootstrap.Dropdown.getInstance($toggle[0]);
                    if (dd) dd.hide();
                }

                abrirSubpaginaInline(url, title, icon, $item, true);
            });

            $('#btn-descargar-servidor').on('click', async () => {
                if (!navigator.onLine) {
                    return Swal.fire('Sin conexión', 'No hay internet para actualizar los datos desde el servidor.', 'warning');
                }
                const pendCount = await PB_DB.contarPendientes();
                if (pendCount > 0 && modoAdmin) {
                    const conf = await Swal.fire({
                        title: 'Tienes cambios sin sincronizar',
                        html: `Hay <strong>${pendCount} cambio(s)</strong> pendientes por sincronizar.<br>Sincroniza primero para no sobrescribir la vista local.`,
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonText: 'Abrir Pendientes',
                        cancelButtonText: 'Cancelar'
                    });
                    if (conf.isConfirmed) abrirModalSync();
                    return;
                }

                $('#overlay').css('display', 'flex');
                $('#loadingMessage p').text('Actualizando información desde el servidor...');
                try {
                    const resp = await fetch(SCRIPT_URL_OBTENER + '?t=' + Date.now());
                    const data = await resp.json();
                    if (data.error) throw new Error(data.mensaje || data.error);

                    await PB_DB.guardarCache('principal', {
                        activos: (data.activos || []).map(corregirFecha),
                        ingresos: (data.ingresos || []).map(corregirFecha),
                        egresos: (data.egresos || []).map(corregirFecha),
                        ausencias: (data.ausencias || []).map(corregirFecha),
                        disciplina: (data.disciplina || []).map(corregirFecha),
                        evaluaciones: (data.evaluaciones || []).map(corregirFecha),
                        incidentes: (data.incidentes || []).map(corregirFecha),
                        horasExtras: (data.horasExtras || []).map(corregirFecha),
                        asistencia: (data.asistencia || []).map(corregirFecha)
                    });

                    try {
                        const rPerm = await fetch(PERMISOS_GESTION_URL + '?accion=listar&t=' + Date.now(), {
                            credentials: 'omit', redirect: 'follow', cache: 'no-store'
                        });
                        const dPerm = await rPerm.json();
                        if (dPerm && dPerm.success) await PB_DB.guardarCache('permisos', dPerm.solicitudes || []);
                    } catch (e) {}

                    try {
                        const rSug = await fetch(BUZON_SCRIPT_URL + '?accion=listar&t=' + Date.now(), {
                            credentials: 'omit', redirect: 'follow', cache: 'no-store'
                        });
                        const dSug = await rSug.json();
                        if (dSug && dSug.success) await PB_DB.guardarCache('sugerencias', dSug.sugerencias || []);
                    } catch (e) {}

                    try {
                        const rCarnet = await fetch(CARNETS_SCRIPT_URL + '?accion=listar&t=' + Date.now(), {
                            credentials: 'omit', redirect: 'follow', cache: 'no-store'
                        });
                        const dCarnet = await rCarnet.json();
                        if (dCarnet && dCarnet.success) await PB_DB.guardarCache('carnets', dCarnet.solicitudes || []);
                    } catch (e) {}

                    await cargarVistaDesdeIndexedDB();
                    await actualizarBadgePendientes();
                    notificarIframeActualizado();
                    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Datos actualizados', showConfirmButton: false, timer: 1600 });
                } catch (err) {
                    Swal.fire('Error', 'No se pudo actualizar la información: ' + err.message, 'error');
                } finally {
                    $('#overlay').hide();
                    $('#loadingMessage p').text('');
                }
            });

            $('#btn-sync').on('click', () => {
                if (!modoAdmin) return;
                abrirModalSync();
            });

            $('#check-all-pendientes').on('change', function() {
                document.querySelectorAll('.check-pend').forEach(c => c.checked = this.checked);
                actualizarBotonesSel();
            });
            $(document).on('change', '.check-pend', actualizarBotonesSel);

            $('#btn-asistencia-header').on('click', () => {
                if (!modoAdmin) return;
                Swal.fire({
                    title: '⚠️ Registro de Asistencia Pendiente',
                    html: `
                        <div style="text-align: left; padding: 5px 0;">
                            <p style="font-size: 0.95rem; color: #2c3e50; margin-bottom: 12px;">
                                <i class="fas fa-info-circle text-warning me-2"></i>
                                <strong>Importante:</strong> La asistencia de hoy <strong>no ha sido registrada</strong>.
                            </p>
                            <div style="background: #f8f9fa; border-radius: 10px; padding: 15px; border-left: 4px solid #f39c12;">
                                <p style="font-size: 0.9rem; color: #2c3e50; margin-bottom: 8px;">
                                    <i class="fas fa-clock me-2 text-primary"></i>
                                    <strong>¿Cuándo registrar?</strong>
                                </p>
                                <p style="font-size: 0.85rem; color: #7f8c8d; margin: 0;">
                                    Al <strong>final del día</strong>, desde <strong>Colaboradores → Control de Asistencia</strong>, después de haber actualizado ausencias, ingresos y egresos.
                                </p>
                            </div>
                        </div>`,
                    icon: 'warning',
                    showConfirmButton: true,
                    confirmButtonText: 'Ir a Control de Asistencia',
                    showCancelButton: true,
                    cancelButtonText: 'Cerrar',
                    width: '520px'
                }).then(res => {
                    if (res.isConfirmed) {
                        abrirSubpaginaInline('pages/control-asistencia.html', 'Control de Asistencia', 'fas fa-clipboard-list');
                    }
                });
            });

            $('#btn-sugerencias-header').on('click', () => {
                if (!modoAdmin) return;
                abrirSubpaginaInline('pages/buzon-sugerencias.html', 'Buzón de Sugerencias', 'fas fa-comment-dots');
            });

            $('#btn-carnets-header').on('click', () => {
                if (!modoAdmin) return;
                abrirSubpaginaInline('pages/solicitud-carnets.html', 'Solicitud de Carnets', 'fas fa-id-badge');
            });

            $('#btn-permisos-header').on('click', () => {
                if (!modoAdmin) return;
                abrirSubpaginaInline('pages/gestion-permisos.html', 'Gestión de Permisos', 'fas fa-file-alt');
            });
        }

        // ==================== MODAL SYNC ====================
        function escapeHtml(s) {
            if (s === null || s === undefined) return '';
            return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m]));
        }

        async function abrirModalSync() {
            const pend = await PB_DB.obtenerPendientes();
            const lista = document.getElementById('lista-pendientes');
            const contador = document.getElementById('contador-pendientes');
            document.getElementById('check-all-pendientes').checked = false;

            contador.textContent = `${pend.length} pendiente${pend.length !== 1 ? 's' : ''}`;

            if (pend.length === 0) {
                lista.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-inbox"></i>
                        <h3 style="font-size:1rem;">No hay cambios pendientes</h3>
                        <p style="font-size:0.85rem;">Los cambios que guardes aparecerán aquí para sincronizar con el servidor.</p>
                    </div>`;
                actualizarBotonesSel();
                document.getElementById('modal-sync').classList.add('active');
                return;
            }

            lista.innerHTML = '';
            pend.forEach((req, idx) => {
                const fechaStr = new Date(req.timestamp).toLocaleString('es-ES');
                const item = document.createElement('div');
                item.className = 'pend-item' + (req.estado === 'error' ? ' has-error' : '');
                item.dataset.id = req.id;

                const origenTexto = req.destino === 'permisos' ? 'Permisos'
                    : (req.destino === 'buzon' ? 'Buzón'
                    : (req.destino === 'carnets' ? 'Carnets' : 'General'));
                const origenClase = req.destino === 'permisos' ? 'permisos'
                    : (req.destino === 'buzon' ? 'buzon'
                    : (req.destino === 'carnets' ? 'carnets' : 'principal'));
                const badgeFotos = (req.fotos && req.fotos.length > 0)
                    ? `<span class="badge bg-info text-dark" style="font-size:0.7rem;"><i class="fas fa-camera me-1"></i>${req.fotos.length} foto(s)</span>`
                    : '';

                let detailHtml = `<div><strong>Operación:</strong> <code>${escapeHtml(req.accion)}</code></div>`;
                if (req.detalle) detailHtml += `<div><strong>Detalle:</strong> ${escapeHtml(req.detalle)}</div>`;
                if (req.estado === 'error' && req.errorMsg) {
                    detailHtml += `<div class="text-danger mt-1"><strong>Error previo:</strong> ${escapeHtml(req.errorMsg)}</div>`;
                }

                item.innerHTML = `
                    <div class="pend-item-header">
                        <input type="checkbox" class="check-pend" value="${req.id}" checked>
                        <div class="pend-item-info">
                            <div class="titulo">
                                <span class="badge-origen ${origenClase}">${origenTexto}</span>
                                <span>#${idx + 1} ${escapeHtml(req.titulo)}</span>
                                ${badgeFotos}
                            </div>
                            <div class="meta">
                                ${req.detalle ? `${escapeHtml(req.detalle)} &nbsp;·&nbsp; ` : ''}
                                <i class="fas fa-clock"></i> ${fechaStr}
                            </div>
                        </div>
                        <i class="fas fa-chevron-right pend-expand-icon"></i>
                    </div>
                    <div class="pend-item-detail">${detailHtml}</div>
                `;

                const header = item.querySelector('.pend-item-header');
                const checkbox = item.querySelector('.check-pend');
                header.addEventListener('click', (e) => {
                    if (e.target === checkbox) return;
                    item.classList.toggle('expanded');
                });
                lista.appendChild(item);
            });

            document.getElementById('modal-sync').classList.add('active');
            actualizarBotonesSel();
        }

        function cerrarModalSync() {
            if (sincronizando) return;
            document.getElementById('modal-sync').classList.remove('active');
        }

        function actualizarBotonesSel() {
            const seleccionados = document.querySelectorAll('.check-pend:checked').length;
            const total = document.querySelectorAll('.check-pend').length;
            const btnSinc = document.getElementById('btn-sincronizar-seleccionados');
            const btnDel = document.getElementById('btn-delete-sel');
            const checkAll = document.getElementById('check-all-pendientes');

            if (btnSinc) {
                btnSinc.disabled = seleccionados === 0 || sincronizando || !isOnline;
                btnSinc.title = !isOnline ? 'Sin conexión - No se puede sincronizar' : 'Sincronizar pendientes seleccionados';
            }
            if (btnDel) btnDel.disabled = seleccionados === 0 || sincronizando;
            if (checkAll) {
                checkAll.checked = total > 0 && seleccionados === total;
                checkAll.disabled = sincronizando || total === 0;
            }
        }

        async function sincronizarSeleccionados() {
            if (sincronizando) return;
            if (!navigator.onLine) {
                Swal.fire({ title: 'Sin conexión', text: 'No hay conexión a internet. Los cambios siguen guardados localmente.', icon: 'warning', confirmButtonColor: '#f39c12' });
                return;
            }

            const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => parseInt(c.value, 10));
            if (ids.length === 0) return;

            const pend = await PB_DB.obtenerPendientes();
            const aEnviar = pend.filter(r => ids.includes(r.id)).sort((a, b) => a.id - b.id);

            sincronizando = true;
            const btn = document.getElementById('btn-sincronizar-seleccionados');
            const btnDel = document.getElementById('btn-delete-sel');
            const closeBtn = document.getElementById('close-modal-sync');
            const originalHtml = btn.innerHTML;

            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sincronizando...';
            btn.disabled = true;
            btnDel.disabled = true;
            closeBtn.disabled = true;
            document.getElementById('check-all-pendientes').disabled = true;
            document.querySelectorAll('.check-pend').forEach(c => c.disabled = true);

            let exitosos = 0;
            let conError = 0;

            for (const item of aEnviar) {
                try {
                    await PB_SYNC._procesarItem(item);
                    await PB_DB.eliminarPendiente(item.id);
                    exitosos++;
                } catch (err) {
                    console.error('Error sincronizando item #' + item.id, err);
                    await PB_DB.actualizarEstadoPendiente(item.id, 'error', err.message || 'Error desconocido');
                    conError++;
                    break;
                }
            }

            sincronizando = false;
            btn.innerHTML = originalHtml;
            closeBtn.disabled = false;
            document.getElementById('modal-sync').classList.remove('active');

            if (exitosos > 0) {
                await PB_SYNC.descargarDesdeServidor(false);
            }
            await cargarVistaDesdeIndexedDB();
            await actualizarBadgePendientes();
            actualizarEstadoConexion();
            notificarIframeActualizado();

            if (conError === 0) {
                await Swal.fire({
                    title: 'Sincronización Exitosa',
                    html: `<p>Se sincronizaron <strong>${exitosos}</strong> cambio(s) correctamente.</p>`,
                    icon: 'success', confirmButtonColor: '#28a745'
                });
            } else {
                await Swal.fire({
                    title: exitosos > 0 ? 'Sincronización Parcial' : 'Error al Sincronizar',
                    html: `<p>Sincronizados: <strong>${exitosos}</strong> · Con error: <strong>${conError}</strong></p>
                           <p class="small text-muted">Abre el gestor de pendientes y haz clic sobre el registro en rojo para ver el detalle del error.</p>`,
                    icon: 'warning', confirmButtonColor: '#f39c12'
                });
            }
        }

        async function eliminarSeleccionados() {
            if (sincronizando) return;
            const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => parseInt(c.value, 10));
            if (ids.length === 0) return;

            const r = await Swal.fire({
                title: '¿Descartar cambios?',
                html: `Se eliminarán <strong>${ids.length}</strong> cambio(s) pendiente(s) sin enviarlos al servidor.`,
                icon: 'warning', showCancelButton: true, confirmButtonColor: '#e74c3c',
                confirmButtonText: 'Sí, descartar', cancelButtonText: 'Cancelar'
            });
            if (!r.isConfirmed) return;

            for (const id of ids) await PB_DB.eliminarPendiente(id);
            await actualizarBadgePendientes();
            abrirModalSync();
        }

        // ==================== ASISTENCIA, SUGERENCIAS, CARNETS Y PERMISOS EN ENCABEZADO (SOLO ADMIN) ====================
        function verificarAsistenciaHoy() {
            if (!modoAdmin) {
                $('#btn-asistencia-header').css('display', 'none');
                return;
            }
            const existe = datosLocales.asistencia.some(reg => reg.fecha === getHoyStr());
            $('#btn-asistencia-header').css('display', existe ? 'none' : 'flex');
        }

        function actualizarBadgeSugerencias() {
            if (!modoAdmin) {
                $('#btn-sugerencias-header').css('display', 'none');
                return;
            }
            const cantidad = sugerenciasBuzon.filter(s => !s.vista).length;
            $('#badge-sugerencias').text(cantidad > 99 ? '99+' : cantidad);
            $('#btn-sugerencias-header').css('display', cantidad > 0 ? 'flex' : 'none');
        }

        function actualizarBadgeCarnets() {
            if (!modoAdmin) {
                $('#btn-carnets-header').css('display', 'none');
                return;
            }
            const cantidad = solicitudesCarnets.filter(s => !s.vista).length;
            $('#badge-carnets').text(cantidad > 99 ? '99+' : cantidad);
            $('#btn-carnets-header').css('display', cantidad > 0 ? 'flex' : 'none');
        }

        function actualizarBadgePermisos() {
            if (!modoAdmin) {
                $('#btn-permisos-header').css('display', 'none');
                return;
            }
            const cantidad = solicitudesPermisos.filter(p => p.estado === 'Pendiente').length;
            $('#badge-permisos').text(cantidad > 99 ? '99+' : cantidad);
            $('#btn-permisos-header').css('display', cantidad > 0 ? 'flex' : 'none');
        }
