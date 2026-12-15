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

        let subpaginaActual = {
            url: 'gestion-empleados/pages/dashboard.html',
            title: 'Resumen de Colaboradores',
            icon: 'fas fa-home'
        };

        function abrirSubpaginaInline(url, title, icon, $clickedItem = null, hacerScroll = true) {
            if (!window.PB_PERFILES || !window.PB_PERFILES.obtenerActivo()) {
                return;
            }
            subpaginaActual = { url, title, icon };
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
            if (!modoAdmin || !window.PB_PERFILES || !window.PB_PERFILES.obtenerActivo()) return;
            const permCache = await PB_DB.obtenerCache('permisos');
            solicitudesPermisos = permCache ? (permCache.datos || []) : [];
            actualizarBadgePermisos();
        }

        async function refrescarBuzonSilencioso() {
            if (!modoAdmin || !window.PB_PERFILES || !window.PB_PERFILES.obtenerActivo()) return;
            const sugCache = await PB_DB.obtenerCache('sugerencias');
            sugerenciasBuzon = sugCache ? (sugCache.datos || []) : [];
            actualizarBadgeSugerencias();
        }

        async function refrescarCarnetsSilencioso() {
            if (!modoAdmin || !window.PB_PERFILES || !window.PB_PERFILES.obtenerActivo()) return;
            const carnetCache = await PB_DB.obtenerCache('carnets');
            solicitudesCarnets = carnetCache ? (carnetCache.datos || []) : [];
            actualizarBadgeCarnets();
        }

        // ==================== PERFILES (PROYECTO / UBICACIÓN + META DIARIA + INCIDENTES) ====================
        function actualizarEstadoScriptConfigUI() {
            const inputUrl = document.getElementById('cfg-script-url');
            const estadoEl = document.getElementById('cfg-script-estado');
            const urlActual = (window.PB_PERFILES && typeof window.PB_PERFILES.obtenerScriptUrl === 'function')
                ? window.PB_PERFILES.obtenerScriptUrl()
                : '';

            if (inputUrl && document.activeElement !== inputUrl) {
                inputUrl.value = urlActual;
            }
            if (estadoEl) {
                if (urlActual) {
                    estadoEl.innerHTML = '<span class="text-success fw-semibold"><i class="fas fa-check-circle me-1"></i>Google Apps Script configurado. Cada perfil crea su propio libro de Google Sheets y carpeta de fotos en Drive.</span>';
                } else {
                    estadoEl.innerHTML = '<span class="text-warning-emphasis"><i class="fas fa-info-circle me-1"></i>Sin URL configurada todavía. Mientras tanto los perfiles se guardan en este navegador.</span>';
                }
            }
        }

        function renderSelectorPerfiles() {
            const lista = window.PB_PERFILES ? window.PB_PERFILES.listar() : [];
            const activo = window.PB_PERFILES ? window.PB_PERFILES.obtenerActivo() : null;
            const selectEl = document.getElementById('select-perfil-activo');
            const badgeMeta = document.getElementById('badge-meta-perfil');
            const textoMeta = document.getElementById('texto-meta-perfil');
            const badgeFechaInc = document.getElementById('badge-fecha-incidentes');
            const textoFechaInc = document.getElementById('texto-fecha-incidentes');
            const btnImportarExcel = document.getElementById('btn-importar-excel');
            const btnEditar = document.getElementById('btn-editar-perfil');
            const cardVacia = document.getElementById('pb-sin-perfil-card');
            const tabsCard = document.getElementById('pb-tabs-card');
            const bodyCard = document.getElementById('pb-body-card');
            const cfgResumen = document.getElementById('cfg-resumen-perfil');

            actualizarEstadoScriptConfigUI();
            if (!selectEl) return;

            if (lista.length === 0 || !activo) {
                selectEl.innerHTML = '<option value="">— Sin perfiles creados —</option>';
                selectEl.disabled = true;
                if (badgeMeta) badgeMeta.style.display = 'none';
                if (badgeFechaInc) badgeFechaInc.style.display = 'none';
                if (btnImportarExcel) btnImportarExcel.style.display = 'none';
                if (btnEditar) btnEditar.style.display = 'none';
                if (cardVacia) cardVacia.style.display = 'block';
                if (tabsCard) tabsCard.style.display = 'none';
                if (bodyCard) bodyCard.style.display = 'none';
                if (cfgResumen) {
                    cfgResumen.textContent = 'Aún no hay perfiles creados. Crea tu primer Proyecto o Proyecto / Ubicación con su meta diaria y fecha de incidentes.';
                }
                const iframeEl = document.getElementById('iframeSubpagina');
                if (iframeEl) iframeEl.src = 'about:blank';
                return;
            }

            selectEl.disabled = false;
            selectEl.innerHTML = lista.map(p => {
                const label = window.PB_PERFILES.formatearEtiqueta(p);
                return `<option value="${escapeHtml(p.id)}" ${p.id === activo.id ? 'selected' : ''}>${escapeHtml(label)}</option>`;
            }).join('');

            if (badgeMeta && textoMeta) {
                textoMeta.textContent = `${activo.metaEmpleadosDiarios} emp.`;
                badgeMeta.style.display = 'inline-flex';
            }
            if (badgeFechaInc && textoFechaInc) {
                const fechaFormateada = typeof formatearFecha === 'function'
                    ? formatearFecha(activo.fechaInicioIncidentes)
                    : (activo.fechaInicioIncidentes || '—');
                textoFechaInc.textContent = fechaFormateada || '—';
                badgeFechaInc.style.display = 'inline-flex';
            }
            if (btnImportarExcel) btnImportarExcel.style.display = 'inline-flex';
            if (btnEditar) btnEditar.style.display = 'inline-flex';
            if (cardVacia) cardVacia.style.display = 'none';
            if (tabsCard) tabsCard.style.display = 'block';
            if (bodyCard) bodyCard.style.display = 'block';
            if (cfgResumen) {
                const fechaIncFmt = typeof formatearFecha === 'function'
                    ? formatearFecha(activo.fechaInicioIncidentes)
                    : (activo.fechaInicioIncidentes || '—');
                const enlaceSheet = activo.spreadsheetUrl
                    ? ` · <a href="${escapeHtml(activo.spreadsheetUrl)}" target="_blank" rel="noopener" class="fw-semibold text-success text-decoration-none"><i class="fas fa-table me-1"></i>Abrir Google Sheets</a>`
                    : '';
                cfgResumen.innerHTML = `Perfil activo: <strong>${escapeHtml(window.PB_PERFILES.formatearEtiqueta(activo))}</strong> · Meta diaria: <strong>${activo.metaEmpleadosDiarios} emp.</strong> · Incidentes desde: <strong>${escapeHtml(fechaIncFmt)}</strong>${enlaceSheet}`;
            }
            actualizarOffsetStickyTabs();
        }

        async function cambiarPerfilActivo(id, recargarSubpagina = true) {
            if (!window.PB_PERFILES) return;
            const perfil = window.PB_PERFILES.seleccionar(id);
            if (!perfil) return;

            await PB_DB.cerrar();
            renderSelectorPerfiles();
            await cargarVistaDesdeIndexedDB();
            await actualizarBadgePendientes();

            const urlScript = (window.PB_SYNC && typeof window.PB_SYNC.obtenerUrlScript === 'function')
                ? window.PB_SYNC.obtenerUrlScript()
                : '';
            if (urlScript && perfil.spreadsheetId && navigator.onLine) {
                const pendientes = (await PB_DB.obtenerPendientes()).filter(p => p.destino === 'principal');
                if (pendientes.length === 0) {
                    const descargado = await PB_SYNC.descargarDesdeServidor(!datosLocales.updatedAt);
                    if (descargado) {
                        await cargarVistaDesdeIndexedDB();
                        await actualizarBadgePendientes();
                    }
                }
            }

            if (recargarSubpagina) {
                const destino = subpaginaActual && subpaginaActual.url
                    ? subpaginaActual
                    : { url: 'gestion-empleados/pages/dashboard.html', title: 'Resumen de Colaboradores', icon: 'fas fa-home' };
                abrirSubpaginaInline(destino.url, destino.title, destino.icon, null, false);
            }
        }

        async function abrirModalFormularioPerfil(perfilExistente = null) {
            const esEdicion = Boolean(perfilExistente && perfilExistente.id);
            const titulo = esEdicion ? 'Editar Perfil' : 'Nuevo Perfil (Proyecto / Ubicación)';
            const proyVal = esEdicion ? (perfilExistente.proyecto || '') : '';
            const ubicVal = esEdicion ? (perfilExistente.ubicacion || '') : '';
            const metaVal = esEdicion ? (perfilExistente.metaEmpleadosDiarios || '') : '';
            const fechaIncVal = esEdicion
                ? (perfilExistente.fechaInicioIncidentes || window.PB_PERFILES.hoyISO())
                : window.PB_PERFILES.hoyISO();
            const urlScript = (window.PB_SYNC && typeof window.PB_SYNC.obtenerUrlScript === 'function')
                ? window.PB_SYNC.obtenerUrlScript()
                : '';
            const notaSheet = (!esEdicion && urlScript)
                ? '<div class="alert alert-success py-2 px-3 small mb-0 mt-3"><i class="fas fa-table me-1"></i>Al guardar, se creará automáticamente su libro de <strong>Google Sheets</strong> y su carpeta de fotos en Google Drive.</div>'
                : ((esEdicion && !perfilExistente.spreadsheetId && urlScript)
                    ? '<div class="alert alert-info py-2 px-3 small mb-0 mt-3"><i class="fas fa-link me-1"></i>Este perfil aún no tenía libro en Google Sheets. Al guardar se creará y vinculará automáticamente en Drive.</div>'
                    : '');

            const res = await Swal.fire({
                title: `<i class="fas fa-building text-primary me-2"></i>${titulo}`,
                html: `
                    <div class="text-start">
                        <div class="mb-3">
                            <label for="swal-perfil-proyecto" class="form-label fw-semibold small mb-1">
                                Proyecto <span class="text-danger">*</span>
                            </label>
                            <input id="swal-perfil-proyecto" type="text" class="form-control" maxlength="100"
                                placeholder="Ej: CCG, Hospital Escuela, BAC..." value="${escapeHtml(proyVal)}">
                        </div>
                        <div class="mb-3">
                            <label for="swal-perfil-ubicacion" class="form-label fw-semibold small mb-1">
                                Ubicación <span class="text-muted fw-normal">(opcional)</span>
                            </label>
                            <input id="swal-perfil-ubicacion" type="text" class="form-control" maxlength="100"
                                placeholder="Ej: Torre 1, Sucursal Centro (vacío si aplica a todo el proyecto)" value="${escapeHtml(ubicVal)}">
                        </div>
                        <div class="row g-2">
                            <div class="col-12 col-sm-6">
                                <label for="swal-perfil-meta" class="form-label fw-semibold small mb-1">
                                    Meta de empleados diarios <span class="text-danger">*</span>
                                </label>
                                <input id="swal-perfil-meta" type="number" min="1" max="99999" step="1" class="form-control"
                                    placeholder="Ej: 25" value="${escapeHtml(metaVal)}">
                                <div class="form-text">
                                    Para % de asistencia y meta diaria.
                                </div>
                            </div>
                            <div class="col-12 col-sm-6">
                                <label for="swal-perfil-fecha-incidentes" class="form-label fw-semibold small mb-1">
                                    Fecha inicio incidentes <span class="text-danger">*</span>
                                </label>
                                <input id="swal-perfil-fecha-incidentes" type="date" class="form-control"
                                    value="${escapeHtml(fechaIncVal)}">
                                <div class="form-text">
                                    Inicio para contar días sin incidentes.
                                </div>
                            </div>
                        </div>
                        ${notaSheet}
                    </div>
                `,
                showCancelButton: true,
                confirmButtonText: esEdicion ? '<i class="fas fa-save me-1"></i>Guardar Cambios' : '<i class="fas fa-plus me-1"></i>Crear Perfil',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: '#2C73D2',
                focusConfirm: false,
                didOpen: () => {
                    const inp = document.getElementById('swal-perfil-proyecto');
                    if (inp) setTimeout(() => inp.focus(), 60);
                },
                preConfirm: () => {
                    const proyecto = (document.getElementById('swal-perfil-proyecto').value || '').trim();
                    const ubicacion = (document.getElementById('swal-perfil-ubicacion').value || '').trim();
                    const metaRaw = (document.getElementById('swal-perfil-meta').value || '').trim();
                    const fechaInicioIncidentes = (document.getElementById('swal-perfil-fecha-incidentes').value || '').trim();
                    const meta = parseInt(metaRaw, 10);

                    if (!proyecto) {
                        Swal.showValidationMessage('Ingresa el nombre del proyecto.');
                        return false;
                    }
                    if (!Number.isFinite(meta) || meta < 1) {
                        Swal.showValidationMessage('Ingresa una meta de empleados diarios válida (mínimo 1).');
                        return false;
                    }
                    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaInicioIncidentes)) {
                        Swal.showValidationMessage('Selecciona una fecha válida de inicio para el conteo de incidentes.');
                        return false;
                    }
                    return { proyecto, ubicacion, metaEmpleadosDiarios: meta, fechaInicioIncidentes };
                }
            });

            if (!res.isConfirmed || !res.value) return false;

            try {
                let guardado;
                let sincronizadoConSheets = false;

                if (urlScript && navigator.onLine) {
                    $('#overlay').css('display', 'flex');
                    $('#loadingMessage p').text(
                        (!esEdicion || !perfilExistente.spreadsheetId)
                            ? 'Creando libro de Google Sheets y carpeta de fotos en Drive...'
                            : 'Actualizando perfil en Google Sheets...'
                    );
                    try {
                        let perfilRemoto;
                        if (esEdicion && perfilExistente.spreadsheetId) {
                            perfilRemoto = await PB_SYNC.editarPerfilEnServidor(perfilExistente.id, res.value);
                        } else {
                            perfilRemoto = await PB_SYNC.crearPerfilEnServidor({
                                id: esEdicion ? perfilExistente.id : '',
                                ...res.value
                            });
                        }
                        guardado = window.PB_PERFILES.guardarPerfilDesdeServidor(perfilRemoto);
                        sincronizadoConSheets = true;
                    } finally {
                        $('#overlay').hide();
                        $('#loadingMessage p').text('');
                    }
                } else {
                    if (esEdicion) {
                        guardado = window.PB_PERFILES.actualizar(perfilExistente.id, res.value);
                    } else {
                        guardado = window.PB_PERFILES.crear(res.value);
                    }
                }

                await PB_DB.cerrar();
                renderSelectorPerfiles();
                await cargarVistaDesdeIndexedDB();
                await actualizarBadgePendientes();

                const destino = esEdicion && subpaginaActual && subpaginaActual.url
                    ? subpaginaActual
                    : { url: 'gestion-empleados/pages/dashboard.html', title: 'Resumen de Colaboradores', icon: 'fas fa-home' };
                abrirSubpaginaInline(destino.url, destino.title, destino.icon, null, false);

                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: 'success',
                    title: sincronizadoConSheets
                        ? (esEdicion
                            ? `Perfil actualizado en Google Sheets (${window.PB_PERFILES.formatearEtiqueta(guardado)})`
                            : `Perfil y libro creados en Google Sheets (${window.PB_PERFILES.formatearEtiqueta(guardado)})`)
                        : (esEdicion
                            ? `Perfil actualizado (${window.PB_PERFILES.formatearEtiqueta(guardado)})`
                            : `Perfil creado (${window.PB_PERFILES.formatearEtiqueta(guardado)})`),
                    showConfirmButton: false,
                    timer: 2600
                });
                return true;
            } catch (err) {
                await Swal.fire('No se pudo guardar', err.message || 'Verifica los datos del perfil.', 'warning');
                return false;
            }
        }

        async function abrirGestorPerfiles() {
            const lista = window.PB_PERFILES ? window.PB_PERFILES.listar() : [];
            const activoId = window.PB_PERFILES ? window.PB_PERFILES.obtenerActivoId() : '';

            let cuerpoHtml = '';
            if (lista.length === 0) {
                cuerpoHtml = `
                    <div class="empty-state py-4">
                        <i class="fas fa-building"></i>
                        <p class="mb-0">Aún no has creado perfiles de Proyecto / Ubicación.</p>
                    </div>`;
            } else {
                cuerpoHtml = '<div style="max-height: 360px; overflow-y: auto; padding-right: 4px;">';
                lista.forEach(p => {
                    const esActivo = p.id === activoId;
                    const etiqueta = window.PB_PERFILES.formatearEtiqueta(p);
                    const fechaIncFmt = typeof formatearFecha === 'function'
                        ? formatearFecha(p.fechaInicioIncidentes)
                        : (p.fechaInicioIncidentes || '—');
                    cuerpoHtml += `
                        <div class="pb-perfil-list-item ${esActivo ? 'activo' : ''}">
                            <div style="min-width: 0; flex: 1;">
                                <div class="fw-bold text-truncate">
                                    ${escapeHtml(etiqueta)}
                                    ${esActivo ? '<span class="badge bg-primary ms-1" style="font-size:0.68rem;">Activo</span>' : ''}
                                </div>
                                <div class="pb-perfil-list-meta">
                                    <i class="fas fa-bullseye me-1"></i>Meta: <strong>${p.metaEmpleadosDiarios}</strong> emp.
                                    &nbsp;·&nbsp;
                                    <i class="fas fa-shield-alt me-1"></i>Incidentes desde: <strong>${escapeHtml(fechaIncFmt)}</strong>
                                </div>
                            </div>
                            <div class="d-flex align-items-center gap-1 flex-shrink-0">
                                ${p.spreadsheetUrl ? `<a href="${escapeHtml(p.spreadsheetUrl)}" target="_blank" rel="noopener" class="btn btn-outline-success btn-sm" title="Abrir libro de Google Sheets"><i class="fas fa-table"></i></a>` : ''}
                                ${!esActivo ? `<button type="button" class="btn btn-outline-primary btn-sm btn-sel-perfil-modal" data-id="${escapeHtml(p.id)}" title="Activar este perfil"><i class="fas fa-check"></i></button>` : ''}
                                <button type="button" class="btn btn-outline-secondary btn-sm btn-edit-perfil-modal" data-id="${escapeHtml(p.id)}" title="Editar perfil"><i class="fas fa-edit"></i></button>
                                <button type="button" class="btn btn-outline-danger btn-sm btn-del-perfil-modal" data-id="${escapeHtml(p.id)}" title="Eliminar perfil"><i class="fas fa-trash"></i></button>
                            </div>
                        </div>`;
                });
                cuerpoHtml += '</div>';
            }

            const result = await Swal.fire({
                title: '<i class="fas fa-layer-group text-primary me-2"></i>Perfiles de Proyecto / Ubicación',
                html: `
                    <p class="small text-muted mb-3">
                        Cada perfil maneja su propio libro de Google Sheets, personal, asistencia, ausencias, disciplina, incidentes, meta diaria y fecha de inicio de incidentes.
                    </p>
                    ${cuerpoHtml}
                `,
                width: window.innerWidth < 576 ? '95%' : '660px',
                showCancelButton: true,
                confirmButtonText: '<i class="fas fa-plus me-1"></i>Nuevo Perfil',
                cancelButtonText: 'Cerrar',
                confirmButtonColor: '#2C73D2',
                didOpen: (popup) => {
                    popup.querySelectorAll('.btn-sel-perfil-modal').forEach(btn => {
                        btn.addEventListener('click', async () => {
                            const id = btn.getAttribute('data-id');
                            Swal.close();
                            await cambiarPerfilActivo(id, true);
                        });
                    });
                    popup.querySelectorAll('.btn-edit-perfil-modal').forEach(btn => {
                        btn.addEventListener('click', async () => {
                            const id = btn.getAttribute('data-id');
                            const perf = window.PB_PERFILES.obtenerPorId(id);
                            Swal.close();
                            if (perf) {
                                await abrirModalFormularioPerfil(perf);
                            }
                        });
                    });
                    popup.querySelectorAll('.btn-del-perfil-modal').forEach(btn => {
                        btn.addEventListener('click', async () => {
                            const id = btn.getAttribute('data-id');
                            const perf = window.PB_PERFILES.obtenerPorId(id);
                            if (!perf) return;
                            const etiqueta = window.PB_PERFILES.formatearEtiqueta(perf);
                            const conf = await Swal.fire({
                                title: '¿Eliminar perfil?',
                                html: `Se eliminará el perfil <strong>${escapeHtml(etiqueta)}</strong> de la lista activa y se limpiará su copia local.<br><span class="small text-muted">El libro de Google Sheets en Google Drive se conservará como respaldo.</span>`,
                                icon: 'warning',
                                showCancelButton: true,
                                confirmButtonColor: '#e74c3c',
                                confirmButtonText: 'Sí, eliminar',
                                cancelButtonText: 'Cancelar'
                            });
                            if (!conf.isConfirmed) {
                                abrirGestorPerfiles();
                                return;
                            }
                            const urlScript = (window.PB_SYNC && typeof window.PB_SYNC.obtenerUrlScript === 'function')
                                ? window.PB_SYNC.obtenerUrlScript()
                                : '';
                            if (urlScript && perf.spreadsheetId && navigator.onLine) {
                                $('#overlay').css('display', 'flex');
                                $('#loadingMessage p').text('Actualizando índice de perfiles en Google Sheets...');
                                try {
                                    await PB_SYNC.eliminarPerfilEnServidor(id);
                                } catch (e) {
                                    console.warn('No se pudo actualizar el índice remoto al eliminar:', e);
                                } finally {
                                    $('#overlay').hide();
                                    $('#loadingMessage p').text('');
                                }
                            }
                            await window.PB_PERFILES.eliminar(id);
                            renderSelectorPerfiles();
                            const nuevoActivo = window.PB_PERFILES.obtenerActivo();
                            if (nuevoActivo) {
                                await cargarVistaDesdeIndexedDB();
                                await actualizarBadgePendientes();
                                abrirSubpaginaInline('gestion-empleados/pages/dashboard.html', 'Resumen de Colaboradores', 'fas fa-home', $('#dashboard-tab'), false);
                            } else {
                                datosLocales = {
                                    activos: [], ingresos: [], egresos: [], ausencias: [],
                                    disciplina: [], evaluaciones: [], incidentes: [], horasExtras: [], asistencia: []
                                };
                                solicitudesPermisos = [];
                                sugerenciasBuzon = [];
                                solicitudesCarnets = [];
                                verificarAsistenciaHoy();
                                actualizarBadgeSugerencias();
                                actualizarBadgeCarnets();
                                actualizarBadgePermisos();
                                actualizarIndicadorCumpleTab();
                                $('#badge-pendientes').hide();
                            }
                            Swal.fire({
                                toast: true,
                                position: 'top-end',
                                icon: 'success',
                                title: 'Perfil eliminado',
                                showConfirmButton: false,
                                timer: 1800
                            });
                        });
                    });
                }
            });

            if (result.isConfirmed) {
                await abrirModalFormularioPerfil(null);
            }
        }

        async function initializeApp() {
            // Verificar acceso exclusivo para Administradores (lectura local de sesión, 0 Firebase)
            const supSession = (window.SUPERVISION_AUTH && typeof window.SUPERVISION_AUTH.getSession === 'function')
                ? window.SUPERVISION_AUTH.getSession()
                : null;

            if (!supSession || supSession.role !== 'admin') {
                const gate = document.getElementById('geGateRestringido');
                const ws = document.getElementById('main-workspace');
                if (gate) gate.style.display = 'flex';
                if (ws) ws.style.display = 'none';
                actualizarEstadoConexion();
                return;
            }

            const gate = document.getElementById('geGateRestringido');
            const ws = document.getElementById('main-workspace');
            if (gate) gate.style.display = 'none';
            if (ws) ws.style.display = 'block';

            configurarEventos();
            aplicarEstadoAdminUI();
            actualizarEstadoConexion();

            const urlScript = (window.PB_SYNC && typeof window.PB_SYNC.obtenerUrlScript === 'function')
                ? window.PB_SYNC.obtenerUrlScript()
                : '';
            if (urlScript && navigator.onLine) {
                await PB_SYNC.descargarPerfilesDesdeServidor();
            }

            renderSelectorPerfiles();
            actualizarOffsetStickyTabs();

            const perfilActivo = window.PB_PERFILES ? window.PB_PERFILES.obtenerActivo() : null;
            if (perfilActivo) {
                abrirSubpaginaInline('gestion-empleados/pages/dashboard.html', 'Resumen de Colaboradores', 'fas fa-home', $('#dashboard-tab'), false);
                await cargarVistaDesdeIndexedDB();
                await actualizarBadgePendientes();

                if (urlScript && perfilActivo.spreadsheetId && navigator.onLine) {
                    const pendientes = (await PB_DB.obtenerPendientes()).filter(p => p.destino === 'principal');
                    if (pendientes.length === 0) {
                        const descargado = await PB_SYNC.descargarDesdeServidor(false);
                        if (descargado) {
                            renderSelectorPerfiles();
                            await cargarVistaDesdeIndexedDB();
                            await actualizarBadgePendientes();
                            notificarIframeActualizado();
                        }
                    }
                }
            }
        }

        // ==================== MODO ADMINISTRADOR ====================
        function abrirConfig() {
            document.getElementById('toggle-modo-admin').checked = modoAdmin;
            renderSelectorPerfiles();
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
            modoAdmin = Boolean(activar);
            sessionStorage.setItem('pb_sup_rrhh_modoAdmin', modoAdmin ? 'true' : 'false');
            aplicarEstadoAdminUI();
            PB_DB.notificarCambio('admin_cambiado', { modoAdmin });
            notificarIframeActualizado();

            Swal.fire({
                icon: modoAdmin ? 'success' : 'info',
                title: modoAdmin ? 'Modo Administrador activado' : 'Modo Solo Lectura activado',
                toast: true, position: 'top-end',
                showConfirmButton: false, timer: 1800
            });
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
                indicator.className = 'conexion-indicator pb-topbar-wifi online';
                icon.className = 'fas fa-wifi';
                const fechaAct = datosLocales.updatedAt ? ` (${new Date(datosLocales.updatedAt).toLocaleTimeString('es-ES')})` : '';
                tooltip.textContent = 'Conectado a internet' + fechaAct;
                banner.classList.remove('active');
                btnSync.title = 'Revisar y sincronizar pendientes';
            } else {
                indicator.className = 'conexion-indicator pb-topbar-wifi offline';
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

            $('#select-perfil-activo').on('change', async function() {
                const id = $(this).val();
                if (id) await cambiarPerfilActivo(id, true);
            });
            $('#btn-importar-excel').on('click', () => {
                if (window.PB_IMPORTAR_EXCEL && typeof window.PB_IMPORTAR_EXCEL.abrirModal === 'function') {
                    window.PB_IMPORTAR_EXCEL.abrirModal(async () => {
                        await cargarVistaDesdeIndexedDB();
                        await actualizarBadgePendientes();
                        notificarIframeActualizado();
                    });
                }
            });
            $('#btn-nuevo-perfil, #btn-crear-primer-perfil').on('click', () => {
                abrirModalFormularioPerfil(null);
            });
            $('#btn-editar-perfil').on('click', () => {
                const activo = window.PB_PERFILES ? window.PB_PERFILES.obtenerActivo() : null;
                if (activo) abrirModalFormularioPerfil(activo);
            });
            $('#btn-gestionar-perfiles').on('click', () => {
                abrirGestorPerfiles();
            });

            $('#btn-guardar-script-url').on('click', async () => {
                const input = document.getElementById('cfg-script-url');
                const estadoEl = document.getElementById('cfg-script-estado');
                const valor = input ? input.value.trim() : '';

                try {
                    const guardada = window.PB_PERFILES.guardarScriptUrl(valor);
                    if (!guardada) {
                        actualizarEstadoScriptConfigUI();
                        Swal.fire({
                            toast: true, position: 'top-end', icon: 'info',
                            title: 'URL de Google Apps Script eliminada', showConfirmButton: false, timer: 2000
                        });
                        return;
                    }

                    if (!navigator.onLine) {
                        actualizarEstadoScriptConfigUI();
                        Swal.fire({
                            toast: true, position: 'top-end', icon: 'success',
                            title: 'URL guardada (se conectará al tener internet)', showConfirmButton: false, timer: 2200
                        });
                        return;
                    }

                    if (estadoEl) {
                        estadoEl.innerHTML = '<span class="text-primary"><i class="fas fa-spinner fa-spin me-1"></i>Verificando conexión con Google Apps Script...</span>';
                    }

                    const resp = await fetch(`${guardada}?accion=ping&t=${Date.now()}`, {
                        credentials: 'omit',
                        redirect: 'follow',
                        cache: 'no-store'
                    });
                    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                    const pingData = await resp.json();
                    if (!pingData || !pingData.success) {
                        throw new Error((pingData && pingData.mensaje) || 'El script no respondió como se esperaba.');
                    }

                    await PB_SYNC.descargarPerfilesDesdeServidor();
                    renderSelectorPerfiles();

                    const activo = window.PB_PERFILES.obtenerActivo();
                    if (activo) {
                        if (activo.spreadsheetId) {
                            await PB_SYNC.descargarDesdeServidor(false);
                        }
                        await cargarVistaDesdeIndexedDB();
                        await actualizarBadgePendientes();
                        const destino = subpaginaActual && subpaginaActual.url
                            ? subpaginaActual
                            : { url: 'gestion-empleados/pages/dashboard.html', title: 'Resumen de Colaboradores', icon: 'fas fa-home' };
                        abrirSubpaginaInline(destino.url, destino.title, destino.icon, null, false);
                    }

                    Swal.fire({
                        toast: true,
                        position: 'top-end',
                        icon: 'success',
                        title: 'Conectado correctamente a Google Sheets',
                        showConfirmButton: false,
                        timer: 2400
                    });
                } catch (err) {
                    if (estadoEl) {
                        estadoEl.innerHTML = `<span class="text-danger"><i class="fas fa-exclamation-triangle me-1"></i>${escapeHtml(err.message || 'Error al verificar la URL.')}</span>`;
                    }
                    Swal.fire('No se pudo conectar', err.message || 'Verifica que el Google Apps Script esté implementado como Aplicación Web accesible por cualquier persona.', 'error');
                }
            });

            $('#btn-descargar-servidor').on('click', async () => {
                const urlScript = (window.PB_SYNC && typeof window.PB_SYNC.obtenerUrlScript === 'function')
                    ? window.PB_SYNC.obtenerUrlScript()
                    : '';
                if (!urlScript) {
                    const conf = await Swal.fire({
                        icon: 'info',
                        title: 'Configura el Google Apps Script',
                        html: 'Aún no has ingresado la URL del nuevo Google Apps Script para conectar con Google Sheets.',
                        showCancelButton: true,
                        confirmButtonText: 'Abrir Configuración',
                        cancelButtonText: 'Cerrar',
                        confirmButtonColor: '#2C73D2'
                    });
                    if (conf.isConfirmed) abrirConfig();
                    return;
                }

                if (navigator.onLine) {
                    await PB_SYNC.descargarPerfilesDesdeServidor();
                    renderSelectorPerfiles();
                }

                const activo = window.PB_PERFILES ? window.PB_PERFILES.obtenerActivo() : null;
                if (!activo) {
                    return Swal.fire('Sin perfil activo', 'Crea o selecciona un perfil de Proyecto / Ubicación primero.', 'info');
                }

                const ok = await PB_SYNC.descargarDesdeServidor(true);
                if (ok) {
                    renderSelectorPerfiles();
                    await cargarVistaDesdeIndexedDB();
                    await actualizarBadgePendientes();
                    notificarIframeActualizado();
                    Swal.fire({
                        toast: true,
                        position: 'top-end',
                        icon: 'success',
                        title: `Datos actualizados desde Google Sheets (${window.PB_PERFILES.formatearEtiqueta(activo)})`,
                        showConfirmButton: false,
                        timer: 2200
                    });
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
                        abrirSubpaginaInline('gestion-empleados/pages/control-asistencia.html', 'Control de Asistencia', 'fas fa-clipboard-list');
                    }
                });
            });

            $('#btn-sugerencias-header').on('click', () => {
                if (!modoAdmin) return;
                abrirSubpaginaInline('gestion-empleados/pages/buzon-sugerencias.html', 'Buzón de Sugerencias', 'fas fa-comment-dots');
            });

            $('#btn-carnets-header').on('click', () => {
                if (!modoAdmin) return;
                abrirSubpaginaInline('gestion-empleados/pages/solicitud-carnets.html', 'Solicitud de Carnets', 'fas fa-id-badge');
            });

            $('#btn-permisos-header').on('click', () => {
                if (!modoAdmin) return;
                abrirSubpaginaInline('gestion-empleados/pages/gestion-permisos.html', 'Gestión de Permisos', 'fas fa-file-alt');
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
            const urlScript = (window.PB_SYNC && typeof window.PB_SYNC.obtenerUrlScript === 'function')
                ? window.PB_SYNC.obtenerUrlScript()
                : '';
            if (!urlScript) {
                document.getElementById('modal-sync').classList.remove('active');
                const conf = await Swal.fire({
                    icon: 'info',
                    title: 'Falta URL de Google Apps Script',
                    html: 'Guarda la URL del nuevo Google Apps Script en <strong>Configuración</strong> para sincronizar con Google Sheets.',
                    showCancelButton: true,
                    confirmButtonText: 'Abrir Configuración',
                    cancelButtonText: 'Cerrar',
                    confirmButtonColor: '#2C73D2'
                });
                if (conf.isConfirmed) abrirConfig();
                return;
            }
            if (!isOnline) {
                Swal.fire('Sin conexión', 'Conéctate a internet para sincronizar los cambios con Google Sheets.', 'warning');
                return;
            }

            const ids = Array.from(document.querySelectorAll('.check-pend:checked')).map(c => parseInt(c.value, 10));
            if (ids.length === 0) return;

            sincronizando = true;
            document.getElementById('modal-sync').classList.remove('active');
            $('#overlay').css('display', 'flex');

            const todosPend = await PB_DB.obtenerPendientes();
            const seleccionados = todosPend.filter(p => ids.includes(p.id));
            let exitosos = 0;
            let errores = 0;
            let ultimoError = '';

            try {
                for (let i = 0; i < seleccionados.length; i++) {
                    const item = seleccionados[i];
                    $('#loadingMessage p').text(`Sincronizando ${i + 1} de ${seleccionados.length}: ${item.titulo}...`);
                    try {
                        await PB_SYNC._procesarItem(item);
                        await PB_DB.eliminarPendiente(item.id);
                        exitosos++;
                    } catch (err) {
                        console.error(`Error sincronizando item #${item.id}:`, err);
                        ultimoError = err.message || 'Error desconocido';
                        await PB_DB.actualizarEstadoPendiente(item.id, 'error', ultimoError);
                        errores++;
                        break;
                    }
                }

                if (exitosos > 0) {
                    $('#loadingMessage p').text('Actualizando copia local desde Google Sheets...');
                    await PB_SYNC.descargarDesdeServidor(false);
                }

                await cargarVistaDesdeIndexedDB();
                await actualizarBadgePendientes();
                notificarIframeActualizado();

                if (errores === 0) {
                    Swal.fire({
                        icon: 'success',
                        title: 'Sincronización Completa',
                        html: `Se sincronizaron <strong>${exitosos}</strong> cambio(s) en Google Sheets.`,
                        timer: 2400
                    });
                } else {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Sincronización detenida por error',
                        html: `Se sincronizaron <strong>${exitosos}</strong> cambio(s), pero falló un elemento:<br><small class="text-danger">${escapeHtml(ultimoError)}</small>`
                    });
                }
            } finally {
                sincronizando = false;
                $('#overlay').hide();
                $('#loadingMessage p').text('');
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
