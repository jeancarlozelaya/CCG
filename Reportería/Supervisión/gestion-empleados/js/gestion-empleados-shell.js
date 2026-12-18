        let datosLocales = {
            activos: [], ingresos: [], egresos: [], ausencias: [],
            disciplina: [], evaluaciones: [], incidentes: [], horasExtras: [], asistencia: []
        };
        let solicitudesPermisos = [];
        let sugerenciasBuzon = [];
        let solicitudesCarnets = [];
        let sincronizando = false;
        let isOnline = navigator.onLine;
        let modoAdmin = true;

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
                                $('#loadingMessage h4').text('Por favor espera un momento...');
                                $('#loadingMessage p').text('');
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
            function _pbAutoAlturaIframe(ifr) {
                try {
                    const doc = ifr && (ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document));
                    if (!doc || !doc.body) return;
                    const h = Math.max(
                        520,
                        doc.body.scrollHeight || 0,
                        doc.documentElement ? doc.documentElement.scrollHeight : 0
                    ) + 28;
                    ifr.style.height = h + 'px';
                } catch (e) {}
            }
            iframeEl.addEventListener('load', () => {
                setTimeout(() => _pbAutoAlturaIframe(iframeEl), 120);
                setTimeout(() => _pbAutoAlturaIframe(iframeEl), 500);
                try {
                    const doc = iframeEl.contentDocument;
                    if (doc && doc.body && typeof ResizeObserver !== 'undefined') {
                        if (iframeEl._pbResizeObs) { try { iframeEl._pbResizeObs.disconnect(); } catch (e) {} }
                        const obs = new ResizeObserver(() => _pbAutoAlturaIframe(iframeEl));
                        obs.observe(doc.body);
                        iframeEl._pbResizeObs = obs;
                    }
                } catch (e) {}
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

        

        async function refrescarMensajeriaDeltaSilencioso() {
            if (!navigator.onLine || document.hidden) return;
            const perfil = (window.PB_PERFILES && window.PB_PERFILES.obtenerActivo()) || null;
            if (!perfil || !perfil.id || !window.PB_GE_FB || typeof window.PB_GE_FB.sincronizarMensajeriaDeltaSmart !== 'function') return;
            try {
                const pendTodos = await PB_DB.obtenerPendientes();
                const pendPerm = pendTodos.filter(p => p.destino === 'permisos');
                const pendBuzon = pendTodos.filter(p => p.destino === 'buzon');
                const pendCarnets = pendTodos.filter(p => p.destino === 'carnets');

                const [metaCache, permCache, buzCache, carnCache, exCache, encCache] = await Promise.all([
                    PB_DB.obtenerCache('principal_meta'),
                    PB_DB.obtenerCache('permisos'),
                    PB_DB.obtenerCache('sugerencias'),
                    PB_DB.obtenerCache('carnets'),
                    PB_DB.obtenerCache('examenes'),
                    PB_DB.obtenerCache('encuestas')
                ]);

                const meta = (metaCache && metaCache.datos) ? metaCache.datos : {};
                const localVersions = (meta.perfilId === perfil.id && meta.bucketVersions) ? meta.bucketVersions : {};
                const cacheLocal = {
                    permisos: (permCache && Array.isArray(permCache.datos)) ? permCache.datos : null,
                    sugerencias: (buzCache && Array.isArray(buzCache.datos)) ? buzCache.datos : null,
                    carnets: (carnCache && Array.isArray(carnCache.datos)) ? carnCache.datos : null,
                    examenes: (exCache && Array.isArray(exCache.datos)) ? exCache.datos : null,
                    encuestas: (encCache && Array.isArray(encCache.datos)) ? encCache.datos : null
                };

                const res = await window.PB_GE_FB.sincronizarMensajeriaDeltaSmart(perfil, {
                    localVersions,
                    cacheLocal,
                    activosLocal: datosLocales.activos || []
                });
                if (!res || !res.ok || !res.datos) return;

                if (pendPerm.length === 0 && Array.isArray(res.datos.permisos)) {
                    await PB_DB.guardarCache('permisos', res.datos.permisos);
                    solicitudesPermisos = res.datos.permisos;
                    actualizarBadgePermisos();
                }

                if (Array.isArray(res.datos.sugerencias)) {
                    let lista = res.datos.sugerencias;
                    if (pendBuzon.length > 0) {
                        const idsPend = new Set();
                        const filasPend = new Set();
                        const fechasPend = new Set();
                        pendBuzon.forEach(p => {
                            (p.payload && p.payload.items || []).forEach(it => {
                                if (it.id) idsPend.add(String(it.id));
                                if (it.fila) filasPend.add(Number(it.fila));
                                if (it.fecha) fechasPend.add(String(it.fecha));
                            });
                        });
                        lista = lista.map(s => ((s.id && idsPend.has(String(s.id))) || (s.fila && filasPend.has(Number(s.fila))) || (s.fecha && fechasPend.has(String(s.fecha)))) ? { ...s, vista: true } : s);
                    }
                    await PB_DB.guardarCache('sugerencias', lista);
                    sugerenciasBuzon = lista;
                    actualizarBadgeSugerencias();
                }

                if (Array.isArray(res.datos.carnets)) {
                    let lista = res.datos.carnets;
                    if (pendCarnets.length > 0) {
                        const idsPend = new Set();
                        const filasPend = new Set();
                        const fechasPend = new Set();
                        pendCarnets.forEach(p => {
                            (p.payload && p.payload.items || []).forEach(it => {
                                if (it.id) idsPend.add(String(it.id));
                                if (it.fila) filasPend.add(Number(it.fila));
                                if (it.fechaSolicitud) fechasPend.add(String(it.fechaSolicitud));
                            });
                        });
                        lista = lista.map(s => ((s.id && idsPend.has(String(s.id))) || (s.fila && filasPend.has(Number(s.fila))) || (s.fechaSolicitud && fechasPend.has(String(s.fechaSolicitud)))) ? { ...s, vista: true } : s);
                    }
                    await PB_DB.guardarCache('carnets', lista);
                    solicitudesCarnets = lista;
                    actualizarBadgeCarnets();
                }

                if (Array.isArray(res.datos.examenes)) {
                    await PB_DB.guardarCache('examenes', res.datos.examenes);
                }
                if (Array.isArray(res.datos.encuestas)) {
                    await PB_DB.guardarCache('encuestas', res.datos.encuestas);
                }
                if (res.bucketVersions) {
                    await PB_DB.guardarCache('principal_meta', Object.assign({}, meta, {
                        perfilId: perfil.id,
                        bucketVersions: Object.assign({}, localVersions, res.bucketVersions)
                    }));
                }
            } catch (e) {}
        }

        function escapeHtml(s) {
            return String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
        }

        function actualizarEstadoConexion() {
            isOnline = navigator.onLine;
            const ind = document.getElementById('conexion-indicator');
            const tip = document.getElementById('conexion-tooltip');
            const banner = document.getElementById('offline-banner');
            if (ind) {
                ind.classList.toggle('online', isOnline);
                ind.classList.toggle('offline', !isOnline);
                ind.title = isOnline ? 'Conectado a internet' : 'Sin conexión a internet';
            }
            if (tip) tip.textContent = isOnline ? 'Conectado a internet' : 'Sin conexión a internet';
            if (banner) banner.classList.toggle('show', !isOnline);
        }

        async function actualizarBadgePendientes() {
            const badge = document.getElementById('badge-pendientes');
            const btn = document.getElementById('btn-sync');
            if (!badge || !btn) return;
            try {
                const count = await PB_DB.contarPendientes();
                badge.textContent = count;
                badge.style.display = count > 0 ? 'inline-flex' : 'none';
                btn.classList.toggle('has-pending', count > 0);
            } catch (e) {}
        }

        function actualizarBadgeSugerencias() {
            const btn = document.getElementById('btn-sugerencias-header');
            const badge = document.getElementById('badge-sugerencias');
            if (!btn || !badge) return;
            const sinVer = (sugerenciasBuzon || []).filter(s => !s.vista).length;
            badge.textContent = sinVer;
            btn.style.display = sinVer > 0 ? 'inline-flex' : 'none';
        }

        function actualizarBadgeCarnets() {
            const btn = document.getElementById('btn-carnets-header');
            const badge = document.getElementById('badge-carnets');
            if (!btn || !badge) return;
            const sinVer = (solicitudesCarnets || []).filter(s => !s.vista).length;
            badge.textContent = sinVer;
            btn.style.display = sinVer > 0 ? 'inline-flex' : 'none';
        }

        function actualizarBadgePermisos() {
            const btn = document.getElementById('btn-permisos-header');
            const badge = document.getElementById('badge-permisos');
            if (!btn || !badge) return;
            const pend = (solicitudesPermisos || []).filter(p => String(p.estado || 'Pendiente').toLowerCase() === 'pendiente').length;
            badge.textContent = pend;
            btn.style.display = pend > 0 ? 'inline-flex' : 'none';
        }

        function actualizarIndicadorCumpleTab() {
            const gift = document.getElementById('cumple-tab-gift');
            if (!gift) return;
            const hoy = new Date();
            const mesHoy = hoy.getMonth() + 1;
            const diaHoy = hoy.getDate();
            const hayHoy = (datosLocales.activos || []).some(c => {
                if (!c.fechaNacimiento) return false;
                const d = typeof obtenerFechaNacimientoObj === 'function' ? obtenerFechaNacimientoObj(c.fechaNacimiento) : new Date(c.fechaNacimiento + 'T00:00:00');
                return d && !isNaN(d.getTime()) && (d.getMonth() + 1) === mesHoy && d.getDate() === diaHoy;
            });
            gift.style.display = hayHoy ? 'inline' : 'none';
        }

        async function cargarVistaDesdeIndexedDB() {
            try {
                const datos = await PB_DB.obtenerDatosPrincipales();
                datosLocales = datos || datosLocales;
                const perm = await PB_DB.obtenerCache('permisos');
                const buz = await PB_DB.obtenerCache('sugerencias');
                const carn = await PB_DB.obtenerCache('carnets');
                solicitudesPermisos = (perm && Array.isArray(perm.datos)) ? perm.datos : [];
                sugerenciasBuzon = (buz && Array.isArray(buz.datos)) ? buz.datos : [];
                solicitudesCarnets = (carn && Array.isArray(carn.datos)) ? carn.datos : [];
                actualizarIndicadorCumpleTab();
                actualizarBadgePermisos();
                actualizarBadgeSugerencias();
                actualizarBadgeCarnets();
            } catch (e) {}
        }

        function aplicarPermisosRolUI() {
            const esAdmin = window.PB_PERFILES && window.PB_PERFILES.esAdmin();
            const esCH = window.PB_PERFILES && typeof window.PB_PERFILES.esCapitalHumano === 'function' && window.PB_PERFILES.esCapitalHumano();
            const adminActions = document.getElementById('pb-perfil-admin-actions');
            const navAudit = document.getElementById('nav-historial-cambios');
            const navEncuestas = document.getElementById('nav-item-encuestas');
            const btnCrearPrimero = document.getElementById('btn-crear-primer-perfil');
            if (adminActions) adminActions.style.display = (esAdmin && !esCH) ? 'flex' : 'none';
            if (navAudit) navAudit.style.display = esAdmin ? '' : 'none';
            if (navEncuestas) navEncuestas.style.display = esAdmin ? '' : 'none';
            if (btnCrearPrimero) btnCrearPrimero.style.display = (esAdmin && !esCH) ? 'inline-flex' : 'none';

            document.body.classList.toggle('pb-ch-view', Boolean(esCH));
            // Para Capital Humano ocultar únicamente páginas exclusivamente de registro/carga masiva
            const urlsRegistro = [
                'registrar-colaborador.html',
                'actualizacion-fotos.html',
                'registrar-ausencia.html',
                'registrar-disciplina.html',
                'registrar-incidente.html'
            ];
            document.querySelectorAll('#myTab .open-iframe[data-url]').forEach(el => {
                const u = el.getAttribute('data-url') || '';
                const esPaginaEscritura = urlsRegistro.some(r => u.endsWith(r));
                const li = el.closest('li');
                if (li && esPaginaEscritura) {
                    li.style.display = esCH ? 'none' : '';
                }
            });
        }

        function ocultarBootLoader() {
            const ov = document.getElementById('overlay');
            if (!ov) return;
            if (window.PB_SYNC && window.PB_SYNC._sincronizando) return;
            ov.style.display = 'none';
        }

        function renderizarSelectorPerfiles() {
            const select = document.getElementById('select-perfil-activo');
            const sinPerfilView = document.getElementById('pb-sin-perfil-view');
            const workspace = document.getElementById('pb-workspace-container');
            const tituloVacio = document.getElementById('pb-sin-perfil-titulo');
            const descVacio = document.getElementById('pb-sin-perfil-desc');
            if (!select) return;

            const esAdmin = window.PB_PERFILES.esAdmin();
            const visibles = window.PB_PERFILES.listarVisibles();
            const activo = window.PB_PERFILES.obtenerActivo();

            if (visibles.length === 0) {
                select.innerHTML = '<option value="">Sin perfiles disponibles</option>';
                select.disabled = true;
                if (workspace) workspace.style.display = 'none';
                if (sinPerfilView) sinPerfilView.style.display = 'block';
                if (tituloVacio) tituloVacio.textContent = esAdmin ? 'Aún no hay perfiles creados' : 'Sin proyectos asignados';
                if (descVacio) {
                    descVacio.textContent = esAdmin
                        ? 'Crea tu primer perfil de Proyecto / Ubicación para comenzar a gestionar los colaboradores.'
                        : 'Aún no tienes proyectos ni ubicaciones asignados. Solicita acceso a un administrador.';
                }
                return;
            }

            select.disabled = false;
            select.innerHTML = visibles.map(p => {
                const et = escapeHtml(window.PB_PERFILES.formatearEtiqueta(p));
                const sel = (activo && activo.id === p.id) ? ' selected' : '';
                return `<option value="${escapeHtml(p.id)}"${sel}>${et}</option>`;
            }).join('');

            if (sinPerfilView) sinPerfilView.style.display = 'none';
            if (workspace) workspace.style.display = 'block';
        }

        async function activarPerfilYRecargar(forzarDescarga = false) {
            const activo = window.PB_PERFILES.obtenerActivo();
            renderizarSelectorPerfiles();
            if (!activo) return;

            await PB_DB.cerrar();
            await cargarVistaDesdeIndexedDB();
            await actualizarBadgePendientes();

            const iframe = document.getElementById('iframeSubpagina');
            const urlActual = (iframe && iframe.dataset && iframe.dataset.pbCurrentUrl) || 'gestion-empleados/pages/dashboard.html';
            const tituloActual = (document.getElementById('subpagina-titulo') && document.getElementById('subpagina-titulo').textContent) || 'Resumen de Colaboradores';

            abrirSubpaginaInline(urlActual, tituloActual, 'fas fa-home', null, false);

            const cachePrincipal = await PB_DB.obtenerCache('principal');
            const pendientes = await PB_DB.contarPendientes();
            if (navigator.onLine && (forzarDescarga || !cachePrincipal)) {
                const res = await PB_SYNC.descargarDesdeServidor(!cachePrincipal);
                if (res && res.ok) {
                    await cargarVistaDesdeIndexedDB();
                    notificarIframeActualizado();
                }
            } else if (navigator.onLine && pendientes === 0) {
                PB_SYNC.descargarDesdeServidor(false).then(async res => {
                    if (res && res.ok) {
                        await cargarVistaDesdeIndexedDB();
                        notificarIframeActualizado();
                    }
                });
            }
        }

        // ==================== MODALES DE PERFILES + ASIGNACIÓN DE SUPERVISORES (SOLO ADMIN) ====================
        async function abrirModalFormularioPerfil(perfilEditar = null) {
            if (!window.PB_PERFILES.esAdmin()) return;
            const esEdicion = Boolean(perfilEditar && perfilEditar.id);
            const hoy = typeof getHoyStr === 'function' ? getHoyStr() : new Date().toISOString().slice(0, 10);

            $('#loadingMessage h4').text('Por favor espera un momento...');
            $('#loadingMessage p').text('');
            $('#overlay').css('display', 'flex');
            let supervisores = [];
            try {
                supervisores = await window.PB_PERFILES.obtenerListaSupervisores();
            } catch (e) {}
            $('#overlay').hide();

            const permitidosActuales = esEdicion ? window.PB_PERFILES.normalizarUsuariosPermitidos(perfilEditar.usuariosPermitidos) : [];
            const normKey = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const permitidosSet = new Set(permitidosActuales.map(normKey));

            // Identificar correos/nombres manuales que no están en el listado de supervisores
            const clavesLista = new Set();
            supervisores.forEach(s => {
                if (s.email) clavesLista.add(normKey(s.email));
                if (s.nombre) clavesLista.add(normKey(s.nombre));
            });
            const extrasManuales = permitidosActuales.filter(entry => !clavesLista.has(normKey(entry)));

            const checklistHtml = supervisores.length > 0
                ? supervisores.map((s, idx) => {
                    const checked = (s.email && permitidosSet.has(normKey(s.email))) || permitidosSet.has(normKey(s.nombre));
                    const iniciales = s.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'S';
                    const avatar = s.foto
                        ? `<img src="${escapeHtml(s.foto)}" alt="" style="width:24px;height:24px;border-radius:50%;object-fit:cover;">`
                        : `<span style="width:24px;height:24px;border-radius:50%;background:#2563eb;color:#fff;font-size:0.68rem;font-weight:700;display:inline-flex;align-items:center;justify-content:center;">${escapeHtml(iniciales)}</span>`;
                    return `
                        <label class="d-flex align-items-center gap-2 p-2 border rounded mb-1" style="cursor:pointer;">
                            <input class="form-check-input mt-0 pb-chk-sup-permiso" type="checkbox" value="${escapeHtml(s.valor)}" id="chk-sup-${idx}" ${checked ? 'checked' : ''}>
                            ${avatar}
                            <span class="flex-grow-1" style="min-width:0;">
                                <span class="fw-semibold d-block small text-truncate">${escapeHtml(s.nombre)}</span>
                                ${s.email ? `<span class="text-muted d-block" style="font-size:0.72rem;">${escapeHtml(s.email)}</span>` : ''}
                            </span>
                        </label>`;
                }).join('')
                : '<div class="small text-muted p-2">No se encontraron supervisores registrados. Puedes agregar correos manualmente abajo.</div>';

            const permiteComodinesInit = Boolean(esEdicion && perfilEditar.permiteComodinesExternos);
            const res = await Swal.fire({
                title: esEdicion ? 'Editar Perfil' : 'Crear Nuevo Perfil',
                width: '620px',
                html: `
                    <div class="text-start">
                        <div class="row g-2 mb-2">
                            <div class="col-md-6">
                                <label class="form-label fw-bold small mb-1" id="lbl-perf-proyecto">Proyecto *</label>
                                <input type="text" id="swal-perf-proyecto" class="form-control form-control-sm" value="${escapeHtml(esEdicion ? perfilEditar.proyecto : '')}" placeholder="Ej: Edificio Corporativo">
                            </div>
                            <div class="col-md-6" id="wrap-perf-ubicacion">
                                <label class="form-label fw-bold small mb-1">Ubicación (opcional)</label>
                                <input type="text" id="swal-perf-ubicacion" class="form-control form-control-sm" value="${escapeHtml(esEdicion ? perfilEditar.ubicacion : '')}" placeholder="Ej: Torre Norte">
                            </div>
                        </div>
                        <div class="row g-2 mb-3">
                            <div class="col-md-6" id="wrap-perf-meta">
                                <label class="form-label fw-bold small mb-1">Meta de Empleados Diarios *</label>
                                <input type="number" id="swal-perf-meta" class="form-control form-control-sm" min="1" max="5000" value="${escapeHtml(esEdicion ? perfilEditar.metaEmpleadosDiarios : 15)}">
                            </div>
                            <div class="col-md-6">
                                <label class="form-label fw-bold small mb-1">Fecha Inicio Incidentes *</label>
                                <input type="date" id="swal-perf-fecha-inc" class="form-control form-control-sm" value="${escapeHtml((esEdicion && perfilEditar.fechaInicioIncidentes) ? perfilEditar.fechaInicioIncidentes : hoy)}">
                            </div>
                        </div>
                        <div class="form-check form-switch mb-3 p-2 border rounded" style="padding-left:2.8rem !important; background: rgba(25,135,84,0.05);">
                            <input class="form-check-input" type="checkbox" role="switch" id="swal-perf-permite-comodines" ${permiteComodinesInit ? 'checked' : ''}>
                            <label class="form-check-label fw-bold small" for="swal-perf-permite-comodines">
                                <i class="fas fa-user-shield text-success me-1"></i>¿Este proyecto puede ser cubierto por comodines externos?
                            </label>
                            <div class="form-text mt-0" style="font-size:0.74rem;">Si está activo, al registrar o editar una ausencia en este proyecto podrás indicar si fue cubierta por un comodín fuera del proyecto.</div>
                        </div>
                        <div class="mb-2">
                            <div class="d-flex justify-content-between align-items-center mb-1">
                                <label class="form-label fw-bold small mb-0"><i class="fas fa-user-shield me-1 text-primary"></i>Supervisores con acceso a este perfil</label>
                                <div class="d-flex gap-1">
                                    <button type="button" id="btn-sup-sel-todos" class="btn btn-link btn-sm p-0 text-decoration-none" style="font-size:0.75rem;">Todos</button>
                                    <span class="text-muted small">·</span>
                                    <button type="button" id="btn-sup-sel-ninguno" class="btn btn-link btn-sm p-0 text-decoration-none text-danger" style="font-size:0.75rem;">Ninguno</button>
                                </div>
                            </div>
                            <div style="max-height: 185px; overflow-y: auto; padding-right: 4px;">
                                ${checklistHtml}
                            </div>
                            <div class="mt-2">
                                <label class="form-label small text-muted mb-1">Accesos adicionales (correos o nombres separados por coma, opcional)</label>
                                <input type="text" id="swal-perf-extras" class="form-control form-control-sm" value="${escapeHtml(extrasManuales.join(', '))}" placeholder="supervisor@empresa.com">
                            </div>
                            <div class="form-text" style="font-size:0.74rem;">Los administradores siempre tienen acceso a todos los perfiles.</div>
                        </div>
                    </div>`,
                showCancelButton: true,
                confirmButtonText: esEdicion ? '<i class="fas fa-save me-1"></i>Guardar cambios' : '<i class="fas fa-plus me-1"></i>Crear perfil',
                cancelButtonText: 'Cancelar',
                didOpen: (popup) => {
                    const btnAll = popup.querySelector('#btn-sup-sel-todos');
                    const btnNone = popup.querySelector('#btn-sup-sel-ninguno');
                    if (btnAll) btnAll.addEventListener('click', () => popup.querySelectorAll('.pb-chk-sup-permiso').forEach(c => { c.checked = true; }));
                    if (btnNone) btnNone.addEventListener('click', () => popup.querySelectorAll('.pb-chk-sup-permiso').forEach(c => { c.checked = false; }));
                },
                preConfirm: () => {
                    const proyecto = (document.getElementById('swal-perf-proyecto').value || '').trim();
                    const ubicacion = (document.getElementById('swal-perf-ubicacion').value || '').trim();
                    const meta = parseInt(document.getElementById('swal-perf-meta').value, 10);
                    const fechaInc = (document.getElementById('swal-perf-fecha-inc').value || '').trim();
                    const permiteComodinesExternos = Boolean(document.getElementById('swal-perf-permite-comodines') && document.getElementById('swal-perf-permite-comodines').checked);
                    if (!proyecto) {
                        Swal.showValidationMessage('Escribe el nombre del proyecto.');
                        return false;
                    }
                    if (!meta || meta < 1) {
                        Swal.showValidationMessage('La meta diaria debe ser mayor o igual a 1.');
                        return false;
                    }
                    const seleccionados = Array.from(document.querySelectorAll('.pb-chk-sup-permiso:checked')).map(c => c.value);
                    const extrasRaw = (document.getElementById('swal-perf-extras').value || '').split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
                    const usuariosPermitidos = window.PB_PERFILES.normalizarUsuariosPermitidos([...seleccionados, ...extrasRaw]);
                    return {
                        id: esEdicion ? perfilEditar.id : '',
                        proyecto,
                        ubicacion,
                        metaEmpleadosDiarios: meta,
                        fechaInicioIncidentes: fechaInc || hoy,
                        usuariosPermitidos,
                        permiteComodinesExternos,
                        esComodines: false
                    };
                }
            });

            if (!res.isConfirmed || !res.value) return;

            $('#loadingMessage h4').text('Por favor espera un momento...');
            $('#loadingMessage p').text('');
            $('#overlay').css('display', 'flex');

            try {
                if (esEdicion) {
                    await window.PB_PERFILES.editarEnServidor(res.value);
                } else {
                    await window.PB_PERFILES.crearEnServidor(res.value);
                }
                $('#overlay').hide();
                await activarPerfilYRecargar(!esEdicion);
                Swal.fire({
                    icon: 'success',
                    title: esEdicion ? 'Perfil actualizado' : 'Perfil creado correctamente',
                    timer: 1800,
                    showConfirmButton: false
                });
            } catch (err) {
                $('#overlay').hide();
                Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: err.message || 'Error al comunicarse con el servidor.' });
            }
        }

        async function abrirModalGestionarPerfiles() {
            if (!window.PB_PERFILES.esAdmin()) return;
            const todos = window.PB_PERFILES.listarTodos();
            const activo = window.PB_PERFILES.obtenerActivo();

            if (todos.length === 0) {
                abrirModalFormularioPerfil(null);
                return;
            }

            const itemsHtml = todos.map(p => {
                const et = escapeHtml(window.PB_PERFILES.formatearEtiqueta(p));
                const cantSup = (p.usuariosPermitidos || []).length;
                const esAct = activo && activo.id === p.id;
                const badgeCom = p.permiteComodinesExternos ? '<span class="badge bg-success ms-1" title="Puede ser cubierto por comodines externos">Comodines externos</span>' : '';
                const metaTexto = `Meta diaria: <b>${p.metaEmpleadosDiarios}</b> · Incidentes desde: <b>${escapeHtml(p.fechaInicioIncidentes || '—')}</b> · Supervisores asignados: <b>${cantSup}</b>`;
                return `
                    <div class="pb-perfil-list-item ${esAct ? 'activo' : ''}">
                        <div style="min-width:0; flex:1;">
                            <div class="fw-bold small text-truncate">${et} ${badgeCom} ${esAct ? '<span class="badge bg-primary ms-1">Activo</span>' : ''}</div>
                            <div class="pb-perfil-list-meta">
                                ${metaTexto}
                            </div>
                        </div>
                        <div class="d-flex gap-1 flex-shrink-0">
                            <button type="button" class="btn btn-sm btn-outline-primary btn-edit-perf" data-id="${escapeHtml(p.id)}" title="Editar perfil y accesos"><i class="fas fa-edit"></i></button>
                            <button type="button" class="btn btn-sm btn-outline-danger btn-del-perf" data-id="${escapeHtml(p.id)}" title="Eliminar perfil"><i class="fas fa-trash-alt"></i></button>
                        </div>
                    </div>`;
            }).join('');

            await Swal.fire({
                title: 'Administrar Perfiles y Accesos',
                html: `<div style="max-height:55vh; overflow-y:auto;">${itemsHtml}</div>`,
                width: '660px',
                showConfirmButton: false,
                showCloseButton: true,
                didOpen: (popup) => {
                    popup.querySelectorAll('.btn-edit-perf').forEach(btn => {
                        btn.addEventListener('click', () => {
                            const id = btn.getAttribute('data-id');
                            const target = todos.find(x => x.id === id);
                            Swal.close();
                            if (target) setTimeout(() => abrirModalFormularioPerfil(target), 120);
                        });
                    });
                    popup.querySelectorAll('.btn-del-perf').forEach(btn => {
                        btn.addEventListener('click', async () => {
                            const id = btn.getAttribute('data-id');
                            const target = todos.find(x => x.id === id);
                            if (!target) return;
                            const et = window.PB_PERFILES.formatearEtiqueta(target);
                            const fb = window.SUPERVISION_FB || null;
                            const usaPassword = Boolean(fb && typeof fb.tieneMetodoPasswordActual === 'function' && fb.tieneMetodoPasswordActual());

                            const conf = await Swal.fire({
                                icon: 'warning',
                                title: `¿Eliminar "${et}"?`,
                                html: usaPassword
                                    ? `
                                        <p class="small text-muted mb-3">El perfil dejará de mostrarse en Gestión de Empleados. Por seguridad, ingresa tu <strong>contraseña de administrador</strong> para confirmar.</p>
                                        <div class="input-group">
                                            <input type="password" id="swal-del-perf-pass" class="form-control" placeholder="Contraseña del administrador" autocomplete="current-password">
                                            <button type="button" class="btn btn-outline-secondary" id="btn-toggle-del-pass" tabindex="-1" title="Mostrar u ocultar contraseña">
                                                <i class="fas fa-eye"></i>
                                            </button>
                                        </div>`
                                    : `
                                        <p class="small text-muted mb-2">El perfil dejará de mostrarse en Gestión de Empleados.</p>
                                        <p class="small text-muted mb-0">Tu cuenta de administrador inició sesión con Google. Al continuar se solicitará reconfirmar tu identidad con Google.</p>`,
                                showCancelButton: true,
                                confirmButtonColor: '#dc2626',
                                confirmButtonText: usaPassword ? '<i class="fas fa-trash-alt me-1"></i>Verificar y eliminar' : '<i class="fab fa-google me-1"></i>Verificar con Google y eliminar',
                                cancelButtonText: 'Cancelar',
                                didOpen: (delPopup) => {
                                    const inp = delPopup.querySelector('#swal-del-perf-pass');
                                    const btnEye = delPopup.querySelector('#btn-toggle-del-pass');
                                    if (inp) setTimeout(() => inp.focus(), 60);
                                    if (btnEye && inp) {
                                        btnEye.addEventListener('click', () => {
                                            const esPwd = inp.type === 'password';
                                            inp.type = esPwd ? 'text' : 'password';
                                            const ic = btnEye.querySelector('i');
                                            if (ic) ic.className = esPwd ? 'fas fa-eye-slash' : 'fas fa-eye';
                                        });
                                    }
                                },
                                preConfirm: async () => {
                                    if (!fb) {
                                        Swal.showValidationMessage('No se pudo conectar con Firebase Auth para verificar tu identidad.');
                                        return false;
                                    }
                                    try {
                                        if (usaPassword) {
                                            const pass = (document.getElementById('swal-del-perf-pass') && document.getElementById('swal-del-perf-pass').value) || '';
                                            if (!pass.trim()) {
                                                Swal.showValidationMessage('Debes ingresar tu contraseña de administrador.');
                                                return false;
                                            }
                                            await fb.verificarPasswordActual(pass);
                                        } else {
                                            await fb.reautenticarConGoogleActual();
                                        }
                                        return true;
                                    } catch (authErr) {
                                        Swal.showValidationMessage((authErr && authErr.message) || 'Contraseña incorrecta o verificación cancelada.');
                                        return false;
                                    }
                                }
                            });
                            if (!conf.isConfirmed) return;
                            $('#loadingMessage h4').text('Por favor espera un momento...');
                            $('#loadingMessage p').text('');
                            $('#overlay').css('display', 'flex');
                            try {
                                await window.PB_PERFILES.eliminarEnServidor(id);
                                $('#overlay').hide();
                                await activarPerfilYRecargar(false);
                                Swal.fire({ icon: 'success', title: 'Perfil eliminado', timer: 1600, showConfirmButton: false });
                            } catch (err) {
                                $('#overlay').hide();
                                Swal.fire({ icon: 'error', title: 'Error', text: err.message || 'No se pudo eliminar el perfil.' });
                            }
                        });
                    });
                }
            });
        }

        // ==================== MIGRADOR SOLO-LECTURA DESDE CCG (SOLO ADMIN) ====================
        async function abrirModalMigrarCCG() {
            if (!window.PB_PERFILES || !window.PB_PERFILES.esAdmin()) return;
            if (!window.PB_GE_FB || typeof window.PB_GE_FB.obtenerVistaPreviaCCG !== 'function') {
                Swal.fire({ icon: 'error', title: 'Módulo no disponible', text: 'Recarga la página para habilitar el migrador de Firebase.' });
                return;
            }
            if (!navigator.onLine) {
                Swal.fire({ icon: 'warning', title: 'Sin conexión', text: 'Necesitas conexión a internet para copiar los datos desde el CCG.' });
                return;
            }

            $('#loadingMessage h4').text('Por favor espera un momento...');
            $('#loadingMessage p').text('');
            $('#overlay').css('display', 'flex');

            let vistaPrevia = null;
            let supervisores = [];
            try {
                [vistaPrevia, supervisores] = await Promise.all([
                    window.PB_GE_FB.obtenerVistaPreviaCCG(),
                    window.PB_PERFILES.obtenerListaSupervisores().catch(() => [])
                ]);
            } catch (err) {
                $('#overlay').hide();
                Swal.fire({
                    icon: 'error',
                    title: 'No se pudo leer el CCG',
                    text: err.message || 'Verifica tu conexión e intenta nuevamente.'
                });
                return;
            }
            $('#overlay').hide();

            const conteos = vistaPrevia.conteos || {};
            const existentes = (window.PB_PERFILES.listarTodos() || []);
            const hoy = typeof getHoyStr === 'function' ? getHoyStr() : new Date().toISOString().slice(0, 10);

            const resumenItems = [
                { lbl: 'Activos', val: conteos.activos || 0, icon: 'fa-user-check', color: '#2563eb' },
                { lbl: 'Ingresos', val: conteos.ingresos || 0, icon: 'fa-user-plus', color: '#059669' },
                { lbl: 'Egresos', val: conteos.egresos || 0, icon: 'fa-user-slash', color: '#dc2626' },
                { lbl: 'Ausencias', val: conteos.ausencias || 0, icon: 'fa-calendar-times', color: '#d97706' },
                { lbl: 'Disciplina', val: conteos.disciplina || 0, icon: 'fa-gavel', color: '#7c3aed' },
                { lbl: 'Evaluaciones', val: conteos.evaluaciones || 0, icon: 'fa-chart-bar', color: '#0284c7' },
                { lbl: 'Incidentes', val: conteos.incidentes || 0, icon: 'fa-exclamation-triangle', color: '#ea580c' },
                { lbl: 'Asistencia', val: conteos.asistencia || 0, icon: 'fa-clipboard-check', color: '#0d9488' }
            ];

            const gridResumen = resumenItems.map(it => `
                <div class="col-6 col-sm-3">
                    <div class="border rounded p-2 text-center h-100" style="background:rgba(148,163,184,0.06);">
                        <div class="small text-muted"><i class="fas ${it.icon} me-1" style="color:${it.color};"></i>${it.lbl}</div>
                        <div class="fw-bold fs-6">${it.val}</div>
                    </div>
                </div>`).join('');

            const opcionesExistentes = existentes.map(p => {
                const et = escapeHtml(window.PB_PERFILES.formatearEtiqueta(p));
                const esCcg = /ccg/i.test(p.proyecto || '') ? ' selected' : '';
                return `<option value="${escapeHtml(p.id)}"${esCcg}>${et}</option>`;
            }).join('');

            const checklistSup = supervisores.length > 0
                ? supervisores.map((s, idx) => `
                    <label class="d-flex align-items-center gap-2 p-1 px-2 border rounded mb-1" style="cursor:pointer;">
                        <input class="form-check-input mt-0 pb-chk-ccg-sup" type="checkbox" value="${escapeHtml(s.valor)}" id="chk-ccg-sup-${idx}">
                        <span class="small fw-semibold text-truncate">${escapeHtml(s.nombre)}</span>
                        ${s.email ? `<span class="text-muted ms-auto" style="font-size:0.7rem;">${escapeHtml(s.email)}</span>` : ''}
                    </label>`).join('')
                : '<div class="small text-muted p-1">Puedes asignar supervisores después desde "Gestionar".</div>';

            const res = await Swal.fire({
                title: 'Copiar datos de Gestión de Empleados CCG',
                width: '680px',
                html: `
                    <div class="text-start">
                        <div class="alert alert-info py-2 px-3 small mb-3">
                            <i class="fas fa-shield-alt me-1"></i>
                            <strong>Solo lectura en CCG:</strong> El script y el Google Sheets original del CCG <strong>no se modifican</strong>. Se copiará todo su contenido (<b>${vistaPrevia.total}</b> registros en total, conservando enlaces de fotos) a Firebase.
                        </div>

                        <div class="row g-2 mb-3">${gridResumen}</div>

                        <div class="mb-3">
                            <label class="form-label fw-bold small mb-1">¿Dónde deseas copiar esta información?</label>
                            <div class="d-flex flex-wrap gap-3">
                                <div class="form-check">
                                    <input class="form-check-input" type="radio" name="ccgModoPerfil" id="ccg-modo-nuevo" value="nuevo" checked>
                                    <label class="form-check-label small fw-semibold" for="ccg-modo-nuevo">Crear nuevo perfil (recomendado)</label>
                                </div>
                                ${existentes.length > 0 ? `
                                <div class="form-check">
                                    <input class="form-check-input" type="radio" name="ccgModoPerfil" id="ccg-modo-existente" value="existente">
                                    <label class="form-check-label small fw-semibold" for="ccg-modo-existente">Copiar a un perfil existente</label>
                                </div>` : ''}
                            </div>
                        </div>

                        <div id="ccg-wrap-nuevo">
                            <div class="row g-2 mb-2">
                                <div class="col-md-6">
                                    <label class="form-label fw-bold small mb-1">Nombre del Proyecto *</label>
                                    <input type="text" id="ccg-proyecto" class="form-control form-control-sm" value="CCG" placeholder="Ej: CCG">
                                </div>
                                <div class="col-md-6">
                                    <label class="form-label fw-bold small mb-1">Ubicación (opcional)</label>
                                    <input type="text" id="ccg-ubicacion" class="form-control form-control-sm" value="" placeholder="Ej: Centro Cívico Gubernamental">
                                </div>
                            </div>
                            <div class="row g-2 mb-2">
                                <div class="col-md-6">
                                    <label class="form-label fw-bold small mb-1">Meta de Empleados Diarios *</label>
                                    <input type="number" id="ccg-meta" class="form-control form-control-sm" min="1" max="5000" value="${Math.max(1, conteos.activos || 15)}">
                                </div>
                                <div class="col-md-6">
                                    <label class="form-label fw-bold small mb-1">Fecha Inicio Incidentes</label>
                                    <input type="date" id="ccg-fecha-inc" class="form-control form-control-sm" value="${escapeHtml(hoy)}">
                                </div>
                            </div>
                            <div class="mb-1">
                                <label class="form-label fw-bold small mb-1"><i class="fas fa-user-shield text-primary me-1"></i>Supervisores con acceso (opcional)</label>
                                <div style="max-height: 130px; overflow-y: auto;">${checklistSup}</div>
                            </div>
                        </div>

                        <div id="ccg-wrap-existente" style="display:none;">
                            <div class="mb-2">
                                <label class="form-label fw-bold small mb-1">Perfil destino *</label>
                                <select id="ccg-perfil-destino" class="form-select form-select-sm">${opcionesExistentes}</select>
                            </div>
                            <div class="mb-1">
                                <label class="form-label fw-bold small mb-1">Modo de copia</label>
                                <div class="d-flex flex-column gap-1 small">
                                    <label class="d-flex align-items-center gap-2" style="cursor:pointer;">
                                        <input class="form-check-input mt-0" type="radio" name="ccgModoEscritura" value="combinar" checked>
                                        <span><strong>Combinar sin duplicados</strong> (conserva registros ya existentes y agrega los del CCG)</span>
                                    </label>
                                    <label class="d-flex align-items-center gap-2" style="cursor:pointer;">
                                        <input class="form-check-input mt-0" type="radio" name="ccgModoEscritura" value="reemplazar">
                                        <span><strong>Reemplazar contenido</strong> (sobrescribe las listas del perfil destino con los datos del CCG)</span>
                                    </label>
                                </div>
                            </div>
                        </div>

                        <div class="form-check form-switch mt-3 p-2 border rounded" style="padding-left:2.8rem !important; background: rgba(44,115,210,0.05);">
                            <input class="form-check-input" type="checkbox" role="switch" id="ccg-incluir-mensajeria" checked>
                            <label class="form-check-label fw-bold small" for="ccg-incluir-mensajeria">
                                <i class="fas fa-envelope-open-text text-primary me-1"></i>Incluir también Mensajería del CCG (Buzón, Carnets, Permisos, Participación y Encuestas)
                            </label>
                            <div class="form-text mt-0" style="font-size:0.73rem;">Copia solo lectura conservando las fotos en Google Drive.</div>
                        </div>
                    </div>`,
                showCancelButton: true,
                confirmButtonText: '<i class="fas fa-cloud-upload-alt me-1"></i>Copiar a Firebase',
                cancelButtonText: 'Cancelar',
                didOpen: (popup) => {
                    const toggleModo = () => {
                        const modo = (popup.querySelector('input[name="ccgModoPerfil"]:checked') || {}).value || 'nuevo';
                        const wn = popup.querySelector('#ccg-wrap-nuevo');
                        const we = popup.querySelector('#ccg-wrap-existente');
                        if (wn) wn.style.display = modo === 'nuevo' ? '' : 'none';
                        if (we) we.style.display = modo === 'existente' ? '' : 'none';
                    };
                    popup.querySelectorAll('input[name="ccgModoPerfil"]').forEach(r => r.addEventListener('change', toggleModo));
                },
                preConfirm: () => {
                    const modoPerfil = (document.querySelector('input[name="ccgModoPerfil"]:checked') || {}).value || 'nuevo';
                    const incluirMensajeria = Boolean(document.getElementById('ccg-incluir-mensajeria') && document.getElementById('ccg-incluir-mensajeria').checked);
                    if (modoPerfil === 'nuevo') {
                        const nuevoProyecto = (document.getElementById('ccg-proyecto').value || '').trim();
                        const nuevaUbicacion = (document.getElementById('ccg-ubicacion').value || '').trim();
                        const meta = parseInt(document.getElementById('ccg-meta').value, 10);
                        const fechaInicioIncidentes = (document.getElementById('ccg-fecha-inc').value || '').trim() || hoy;
                        if (!nuevoProyecto) {
                            Swal.showValidationMessage('Escribe el nombre del proyecto.');
                            return false;
                        }
                        if (!meta || meta < 1) {
                            Swal.showValidationMessage('La meta diaria debe ser mayor o igual a 1.');
                            return false;
                        }
                        const seleccionados = Array.from(document.querySelectorAll('.pb-chk-ccg-sup:checked')).map(c => c.value);
                        return {
                            modoPerfil: 'nuevo',
                            nuevoProyecto,
                            nuevaUbicacion,
                            metaEmpleadosDiarios: meta,
                            fechaInicioIncidentes,
                            usuariosPermitidos: window.PB_PERFILES.normalizarUsuariosPermitidos(seleccionados),
                            modoEscritura: 'reemplazar',
                            incluirMensajeria
                        };
                    }
                    const perfilDestinoId = (document.getElementById('ccg-perfil-destino') && document.getElementById('ccg-perfil-destino').value) || '';
                    const modoEscritura = (document.querySelector('input[name="ccgModoEscritura"]:checked') || {}).value || 'combinar';
                    if (!perfilDestinoId) {
                        Swal.showValidationMessage('Selecciona un perfil destino.');
                        return false;
                    }
                    return {
                        modoPerfil: 'existente',
                        perfilDestinoId,
                        modoEscritura,
                        incluirMensajeria
                    };
                }
            });

            if (!res.isConfirmed || !res.value) return;

            $('#loadingMessage h4').text('Por favor espera un momento...');
            $('#loadingMessage p').text('');
            $('#overlay').css('display', 'flex');

            try {
                const { incluirMensajeria, ...datosMigBase } = res.value;
                const migRes = await window.PB_GE_FB.migrarDatosCCG({
                    datosCCG: vistaPrevia.datos,
                    ...datosMigBase
                });
                let totalMensajeriaCopiados = 0;
                if (incluirMensajeria && migRes && migRes.perfil && migRes.perfil.id &&
                    typeof window.PB_GE_FB.obtenerVistaPreviaMensajeriaCCG === 'function' &&
                    typeof window.PB_GE_FB.migrarMensajeriaCCG === 'function') {
                    try {
                        const prevMens = await window.PB_GE_FB.obtenerVistaPreviaMensajeriaCCG();
                        if (prevMens && prevMens.datos) {
                            const migMens = await window.PB_GE_FB.migrarMensajeriaCCG({
                                perfilDestinoId: migRes.perfil.id,
                                datosMensajeria: prevMens.datos,
                                modoEscritura: datosMigBase.modoEscritura || 'combinar'
                            });
                            totalMensajeriaCopiados = Number((migMens && migMens.totalCopiados) || 0);
                        }
                    } catch (mensErr) {
                        console.warn('No se pudo migrar Mensajería del CCG:', mensErr);
                    }
                }
                await window.PB_PERFILES.sincronizarDesdeServidor();
                if (migRes && migRes.perfil && migRes.perfil.id) {
                    window.PB_PERFILES.seleccionarActivo(migRes.perfil.id);
                    await PB_DB.cerrar();
                    await PB_DB.guardarCache('principal_meta', null);
                }
                $('#overlay').hide();
                await activarPerfilYRecargar(true);
                Swal.fire({
                    icon: 'success',
                    title: 'Migración completada',
                    text: totalMensajeriaCopiados > 0
                        ? `Se copiaron ${migRes.totalCopiados} registro(s) principales y ${totalMensajeriaCopiados} registro(s) de Mensajería a Firebase sin modificar el CCG original.`
                        : `Se copiaron ${migRes.totalCopiados} registro(s) a Firebase sin modificar el CCG original.`,
                    confirmButtonText: 'Entendido'
                });
            } catch (err) {
                $('#overlay').hide();
                Swal.fire({
                    icon: 'error',
                    title: 'Error durante la copia',
                    text: err.message || 'No se pudieron copiar los datos del CCG.'
                });
            }
        }

        function configurarEventos() {
            window.addEventListener('online', actualizarEstadoConexion);
            window.addEventListener('offline', actualizarEstadoConexion);
            window.addEventListener('resize', actualizarOffsetStickyTabs);

            // Click en pestañas / menú desplegable
            $(document).on('click', '.open-iframe', function (e) {
                e.preventDefault();
                const $el = $(this);
                const url = $el.data('url');
                const title = $el.data('title') || $el.text().trim();
                const icon = $el.data('icon') || 'fas fa-file';
                if (!url) return;
                $('#myTab .nav-link').removeClass('active');
                const $parentDropdown = $el.closest('.dropdown');
                if ($parentDropdown.length) {
                    $parentDropdown.find('> .nav-link').addClass('active');
                } else {
                    $el.addClass('active');
                }
                const $toggle = $el.closest('.dropdown').find('[data-bs-toggle="dropdown"]');
                if ($toggle.length && window.bootstrap && bootstrap.Dropdown) {
                    const dd = bootstrap.Dropdown.getInstance($toggle[0]);
                    if (dd) dd.hide();
                }
                abrirSubpaginaInline(url, title, icon, $el, true);
            });

            // Selector de perfil
            const selPerfil = document.getElementById('select-perfil-activo');
            if (selPerfil) {
                selPerfil.addEventListener('change', async () => {
                    const id = selPerfil.value;
                    if (!id) return;
                    window.PB_PERFILES.seleccionarActivo(id);
                    await activarPerfilYRecargar(false);
                });
            }

            // Botones admin de perfiles
            const btnNuevo = document.getElementById('btn-nuevo-perfil');
            const btnPrimero = document.getElementById('btn-crear-primer-perfil');
            const btnGestionar = document.getElementById('btn-gestionar-perfiles');
            const btnExcel = document.getElementById('btn-importar-excel');
            const btnMigrarCcg = document.getElementById('btn-migrar-ccg');
            if (btnNuevo) btnNuevo.addEventListener('click', () => abrirModalFormularioPerfil(null));
            if (btnPrimero) btnPrimero.addEventListener('click', () => abrirModalFormularioPerfil(null));
            if (btnGestionar) btnGestionar.addEventListener('click', () => abrirModalGestionarPerfiles());
            if (btnMigrarCcg) btnMigrarCcg.addEventListener('click', () => abrirModalMigrarCCG());
            if (btnExcel) btnExcel.addEventListener('click', () => {
                if (window.PB_IMPORTAR) {
                    window.PB_IMPORTAR.abrirModalImportarExcel(async () => {
                        await cargarVistaDesdeIndexedDB();
                        await actualizarBadgePendientes();
                        notificarIframeActualizado();
                    });
                }
            });

            // Botón Actualizar / Sincronizar desde el servidor (respuesta inmediata al clic)
            const btnRefresh = document.getElementById('btn-descargar-servidor');
            if (btnRefresh) {
                btnRefresh.addEventListener('click', async () => {
                    if (sincronizando) return;
                    const icon = btnRefresh.querySelector('i');
                    sincronizando = true;
                    btnRefresh.disabled = true;
                    if (icon) icon.classList.add('fa-spin');
                    try {
                        if (navigator.onLine) {
                            await window.PB_PERFILES.sincronizarDesdeServidor().catch(() => {});
                            renderizarSelectorPerfiles();
                        }
                        const res = await PB_SYNC.descargarDesdeServidor(true);
                        if (res && res.ok) {
                            await cargarVistaDesdeIndexedDB();
                            await actualizarBadgePendientes();
                            notificarIframeActualizado();
                        }
                    } finally {
                        sincronizando = false;
                        btnRefresh.disabled = false;
                        if (icon) icon.classList.remove('fa-spin');
                    }
                });
            }

            // Botón Cambios Pendientes por Sincronizar
            const btnSync = document.getElementById('btn-sync');
            if (btnSync) {
                btnSync.addEventListener('click', async () => {
                    await PB_SYNC.abrirModalColaPendientes(async () => {
                        await cargarVistaDesdeIndexedDB();
                        await actualizarBadgePendientes();
                        notificarIframeActualizado();
                    });
                });
            }

            // Accesos rápidos del header a Mensajería
            const btnSug = document.getElementById('btn-sugerencias-header');
            const btnCarn = document.getElementById('btn-carnets-header');
            const btnPerm = document.getElementById('btn-permisos-header');
            if (btnSug) btnSug.addEventListener('click', () => abrirSubpaginaInline('gestion-empleados/pages/buzon-sugerencias.html', 'Buzón de Sugerencias', 'fas fa-comment-dots', null, true));
            if (btnCarn) btnCarn.addEventListener('click', () => abrirSubpaginaInline('gestion-empleados/pages/solicitud-carnets.html', 'Solicitud de Carnets', 'fas fa-id-badge', null, true));
            if (btnPerm) btnPerm.addEventListener('click', () => abrirSubpaginaInline('gestion-empleados/pages/gestion-permisos.html', 'Gestión de Permisos', 'fas fa-file-alt', null, true));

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
            if (typeof BroadcastChannel !== 'undefined') {
                try {
                    const ch = new BroadcastChannel('pb_sup_rrhh_sync_channel');
                    ch.onmessage = async () => {
                        await cargarVistaDesdeIndexedDB();
                        await actualizarBadgePendientes();
                    };
                } catch (e) {}
            }
        }

        async function initializeApp() {
            const safetyTimer = setTimeout(ocultarBootLoader, 4500);
            try {
                actualizarEstadoConexion();
                actualizarOffsetStickyTabs();

                // Esperar a que Firebase Auth restaure la sesión antes de consultar Firestore
                if (window.SUPERVISION_FB && typeof window.SUPERVISION_FB.waitForAuthReady === 'function') {
                    try {
                        await Promise.race([
                            window.SUPERVISION_FB.waitForAuthReady(),
                            new Promise(r => setTimeout(r, 3500))
                        ]);
                    } catch (e) {}
                }
                if (window.SUPERVISION_AUTH && typeof window.SUPERVISION_AUTH.ensureFirebaseSession === 'function') {
                    try {
                        await Promise.race([
                            window.SUPERVISION_AUTH.ensureFirebaseSession(),
                            new Promise(r => setTimeout(r, 2500))
                        ]);
                    } catch (e) {}
                }

                // Verificar sesión de Supervisión / Capital Humano
                const ses = (window.SUPERVISION_AUTH && typeof window.SUPERVISION_AUTH.getSession === 'function')
                    ? window.SUPERVISION_AUTH.getSession()
                    : null;

                const authGate = document.getElementById('ge-auth-gate');
                const appShell = document.getElementById('ge-app-shell');

                if (!ses) {
                    if (authGate) authGate.style.display = 'flex';
                    if (appShell) appShell.style.display = 'none';
                    const btnLogin = document.getElementById('btn-ge-iniciar-sesion');
                    if (btnLogin) {
                        btnLogin.addEventListener('click', async () => {
                            if (window.SUPERVISION_AUTH && typeof window.SUPERVISION_AUTH.abrirModalLogin === 'function') {
                                const ok = await window.SUPERVISION_AUTH.abrirModalLogin({
                                    onSuccess: () => window.location.reload()
                                });
                                if (ok) window.location.reload();
                            }
                        });
                    }
                    ocultarBootLoader();
                    return;
                }

                if (authGate) authGate.style.display = 'none';
                if (appShell) appShell.style.display = 'block';

                configurarEventos();
                aplicarPermisosRolUI();

                // Mostrar perfiles en caché y refrescar desde el servidor antes de quitar el loader inicial
                renderizarSelectorPerfiles();
                if (navigator.onLine) {
                    try {
                        await window.PB_PERFILES.sincronizarDesdeServidor();
                        renderizarSelectorPerfiles();
                    } catch (e) {
                        console.warn('No se pudieron actualizar perfiles desde el servidor:', e);
                    }
                }

                const activo = window.PB_PERFILES.obtenerActivo();
                if (activo) {
                    await activarPerfilYRecargar(false);
                    actualizarOffsetStickyTabs();
                    const ifr = document.getElementById('iframeSubpagina');
                    if (ifr && ifr.src && !ifr.src.endsWith('about:blank')) {
                        await new Promise(resolve => {
                            let done = false;
                            const finish = () => { if (!done) { done = true; resolve(); } };
                            ifr.addEventListener('load', () => setTimeout(finish, 180), { once: true });
                            setTimeout(finish, 900);
                        });
                    }
                }

                ocultarBootLoader();

                setInterval(async () => {
                    if (!navigator.onLine || document.hidden || !window.PB_PERFILES.obtenerActivo()) return;
                    await refrescarMensajeriaDeltaSilencioso();
                }, 600000);
            } finally {
                clearTimeout(safetyTimer);
                ocultarBootLoader();
            }
        }
