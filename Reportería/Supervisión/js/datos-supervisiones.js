        const URL_SCRIPT_GOOGLE = window.PIBRISA_ENDPOINTS.SUPERVISION_DATOS;
        
        let chartMensual = null;
        let chartAnual = null;
        let chartUbicaciones = null;
        let datosTablaGlobal = [];
        let datosPapeleraGlobal = [];
        let modalPDF = null;
        let modalPapelera = null;
        let modalHallazgosReporte = null;
        let reporteModalActual = null;
        let pdfDescargaActualFn = null;

        let tabDashboardActual = 'resumen';
        let datosHallazgosGlobal = [];
        let hallazgosCargadosPara = '';
        let filtroEstadoHallazgo = 'TODOS';
        let ultimoDashboardData = null;

        const sessionPasswords = {};
        let proyectoActivo = null;
        function getAdminSessionToken() {
            const ses = window.SUPERVISION_AUTH ? window.SUPERVISION_AUTH.getSession() : null;
            return (ses && ses.role === 'admin' && ses.token) ? ses.token : '';
        }
        let modoAdmin = sessionStorage.getItem('modoAdmin') === 'true' || Boolean(getAdminSessionToken());

        function getAdminPasswordSession() {
            return modoAdmin ? (sessionStorage.getItem('adminPasswordSession') || '') : '';
        }

        function getAuthPayload(proyecto) {
            return {
                password: sessionPasswords[proyecto] || '',
                adminPassword: getAdminPasswordSession(),
                sessionToken: getAdminSessionToken()
            };
        }

        // Estado del body antes de abrir modales (para restaurar)
        let bodyStateBackup = null;

        const mesesNombres = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

        // =========================================================
        // FIX FOCUS SWEETALERT
        // =========================================================
        function fixSwalFocus() {
            const observer = new MutationObserver(() => {
                const swalContainers = document.querySelectorAll('.swal2-container');
                swalContainers.forEach(sw => {
                    if (sw.getAttribute('aria-hidden') === 'true') sw.removeAttribute('aria-hidden');
                    if (sw.getAttribute('tabindex') === '-1') sw.removeAttribute('tabindex');
                    let p = sw.parentElement;
                    while (p && p !== document.body) {
                        if (p.getAttribute('aria-hidden') === 'true') p.removeAttribute('aria-hidden');
                        p = p.parentElement;
                    }
                });
                if (swalContainers.length > 0) {
                    const activeEl = document.activeElement;
                    const inputSwal = document.querySelector('.swal2-container .swal2-input, .swal2-container .swal2-textarea');
                    if (inputSwal && activeEl !== inputSwal && 
                        !swalContainers[swalContainers.length - 1].contains(activeEl)) {
                        setTimeout(() => { try { inputSwal.focus(); } catch(e) {} }, 50);
                    }
                }
            });
            observer.observe(document.body, {
                childList: true, subtree: true, attributes: true,
                attributeFilter: ['aria-hidden', 'tabindex', 'class']
            });
        }

        // Guarda el estado del body para restaurarlo después
        function guardarEstadoBody() {
            bodyStateBackup = {
                overflow: document.body.style.overflow,
                paddingRight: document.body.style.paddingRight,
                modalOpen: document.body.classList.contains('modal-open')
            };
        }

        // Restaura el estado del body y limpia cualquier backdrop huérfano
        function restaurarEstadoBody() {
            setTimeout(() => {
                // Solo limpia si NO hay ningún modal de Bootstrap realmente abierto
                const bootstrapModalesAbiertos = document.querySelectorAll('.modal.show').length;
                if (bootstrapModalesAbiertos === 0) {
                    document.querySelectorAll('.modal-backdrop').forEach(bd => bd.remove());
                    document.body.classList.remove('modal-open');
                    document.body.style.overflow = '';
                    document.body.style.paddingRight = '';
                } else if (bodyStateBackup) {
                    // Si hay un modal Bootstrap abierto, restaurar el estado guardado
                    document.body.classList.add('modal-open');
                    if (bodyStateBackup.paddingRight) {
                        document.body.style.paddingRight = bodyStateBackup.paddingRight;
                    }
                }
            }, 150);
        }

        function swalConInput(config) {
            // No hacemos nada especial más que forzar foco. El observer ya limpia aria-hidden.
            return Swal.fire(config);
        }

        function focusPDF() {
            const iframe = document.getElementById('iframePDF');
            if (iframe) {
                iframe.focus();
                try { iframe.contentWindow.focus(); } catch(e) {}
            }
        }

        // =========================================================
        // INICIALIZACIÓN
        // =========================================================
        window.onload = function() {
            fixSwalFocus();

            modalPDF = new bootstrap.Modal(document.getElementById('modalPDF'));
            document.getElementById('modalPDF').addEventListener('shown.bs.modal', function () {
                document.body.classList.add('pdf-abierto');
                setTimeout(focusPDF, 100);
            });
            document.getElementById('modalPDF').addEventListener('hidden.bs.modal', function () {
                document.body.classList.remove('pdf-abierto');
                limpiarVisorPDF();
                restaurarEstadoBody();
            });

            modalPapelera = new bootstrap.Modal(document.getElementById('modalPapelera'));
            modalPapelera._element.addEventListener('hidden.bs.modal', function () {
                restaurarEstadoBody();
            });

            modalHallazgosReporte = new bootstrap.Modal(document.getElementById('modalHallazgosReporte'));
            modalHallazgosReporte._element.addEventListener('hidden.bs.modal', function () {
                reporteModalActual = null;
                restaurarEstadoBody();
            });

            document.getElementById('btnDescargarPdfModal')?.addEventListener('click', function () {
                if (typeof pdfDescargaActualFn === 'function') pdfDescargaActualFn();
            });

            document.getElementById('buscarHallazgo')?.addEventListener('input', renderizarHallazgos);

            document.getElementById('toggle-modo-admin').checked = modoAdmin;
            aplicarEstadoAdminUI();

            // Inicializar selects de mes/año
            const selectMes = document.getElementById('filtroMes');
            mesesNombres.forEach((m, i) => {
                let opt = document.createElement('option');
                opt.value = (i + 1).toString().padStart(2, '0');
                opt.text = m;
                if(i === new Date().getMonth()) opt.selected = true;
                selectMes.appendChild(opt);
            });

            const selectAnio = document.getElementById('filtroAnio');
            const currentYear = new Date().getFullYear();
            const prevYear = currentYear - 1;

            let optPrev = document.createElement('option');
            optPrev.value = prevYear; optPrev.text = prevYear;
            selectAnio.appendChild(optPrev);

            let optCurr = document.createElement('option');
            optCurr.value = currentYear; optCurr.text = currentYear; optCurr.selected = true;
            selectAnio.appendChild(optCurr);

            document.getElementById('filtroTabla').addEventListener('keyup', filtrarTablaLocal);

            document.getElementById('filtroProyecto').addEventListener('change', function() {
                const nuevo = this.value;
                if (proyectoActivo !== nuevo) {
                    proyectoActivo = null;
                    document.getElementById('indicadorAcceso').classList.remove('active');
                    if (!modoAdmin) {
                        document.getElementById('btnVerPapelera').style.display = 'none';
                    }
                }
            });

            // Toggle del modo admin
            document.getElementById('toggle-modo-admin').addEventListener('change', function() {
                manejarToggleAdmin(this.checked);
            });

            cargarProyectos();
        };

        // =========================================================
        // MODAL CONFIG MANUAL (NO bootstrap.Modal)
        // =========================================================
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

        // Cerrar al hacer clic en el backdrop
        document.getElementById('cfgModalBackdrop').addEventListener('click', cerrarConfig);

        async function manejarToggleAdmin(activar) {
            const $toggle = document.getElementById('toggle-modo-admin');
            // Resetear visualmente el toggle al estado anterior
            $toggle.checked = !activar;

            // Cerrar el modal manual de configuración
            cerrarConfig();
            await new Promise(resolve => setTimeout(resolve, 250));

            if (activar) {
                const result = await swalConInput({
                    title: 'Activar Modo Administrador',
                    html: `<p>Ingresa la contraseña general para activar las funciones avanzadas.</p>`,
                    input: 'password',
                    inputPlaceholder: 'Contraseña general',
                    inputAttributes: { autocapitalize: 'off', autocomplete: 'off' },
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'Activar',
                    confirmButtonColor: '#2ecc71',
                    cancelButtonText: 'Cancelar',
                    allowOutsideClick: false,
                    didOpen: () => {
                        setTimeout(() => {
                            const inp = document.querySelector('.swal2-container .swal2-input');
                            if (inp) inp.focus();
                        }, 100);
                    }
                });

                restaurarEstadoBody();

                if (!result.isConfirmed) {
                    setTimeout(abrirConfig, 200);
                    return;
                }

                const passwordIngresada = result.value;
                if (!passwordIngresada) {
                    Swal.fire('Atención', 'Debes ingresar la contraseña.', 'warning');
                    setTimeout(abrirConfig, 200);
                    return;
                }

                showLoading();
                try {
                    const resp = await fetch(URL_SCRIPT_GOOGLE, {
                        method: 'POST',
                        body: JSON.stringify({ action: "validarAdminPassword", password: passwordIngresada })
                    }).then(r => r.json());
                    hideLoading();

                    if (resp.status === "success" && resp.data.valida) {
                        modoAdmin = true;
                        sessionStorage.setItem('modoAdmin', 'true');
                        sessionStorage.setItem('adminPasswordSession', passwordIngresada);
                        aplicarEstadoAdminUI();
                        Swal.fire({
                            icon: 'success',
                            title: 'Modo Administrador activado',
                            toast: true, position: 'top-end',
                            showConfirmButton: false, timer: 2000
                        });
                    } else {
                        Swal.fire('Contraseña incorrecta', 'No se pudo activar el modo administrador.', 'error');
                        setTimeout(abrirConfig, 200);
                    }
                } catch (e) {
                    hideLoading();
                    Swal.fire('Error', 'No se pudo validar la contraseña.', 'error');
                    setTimeout(abrirConfig, 200);
                }
            } else {
                modoAdmin = false;
                sessionStorage.removeItem('modoAdmin');
                sessionStorage.removeItem('adminPasswordSession');
                aplicarEstadoAdminUI();
                Swal.fire({
                    icon: 'info',
                    title: 'Modo Administrador desactivado',
                    toast: true, position: 'top-end',
                    showConfirmButton: false, timer: 2000
                });
            }
        }

        function aplicarEstadoAdminUI() {
            const $btnPapelera = document.getElementById('btnVerPapelera');
            const $indicadorAdmin = document.getElementById('indicadorAdmin');
            const $btnConfig = document.getElementById('btnConfig');
            const $toggle = document.getElementById('toggle-modo-admin');

            $toggle.checked = modoAdmin;

            if (modoAdmin) {
                $indicadorAdmin.classList.add('active');
                $btnConfig.classList.add('admin-active');
                const proyecto = document.getElementById('filtroProyecto').value;
                if (proyecto) $btnPapelera.style.display = 'flex';
            } else {
                $indicadorAdmin.classList.remove('active');
                $btnConfig.classList.remove('admin-active');
                $btnPapelera.style.display = 'none';
            }

            if (datosTablaGlobal.length > 0) {
                renderizarTabla(datosTablaGlobal);
            }
            if (datosHallazgosGlobal.length > 0) {
                renderizarHallazgos();
            }
        }

        // =========================================================
        // CARGA DE PROYECTOS
        // =========================================================
        function poblarSelectProyectosDashboard(lista) {
            const select = document.getElementById('filtroProyecto');
            if (!select) return;
            const prev = select.value;
            select.innerHTML = '';
            if (Array.isArray(lista) && lista.length > 0) {
                lista.forEach(p => {
                    let opt = document.createElement('option');
                    opt.value = p; opt.text = p;
                    if (prev && prev === p) opt.selected = true;
                    select.appendChild(opt);
                });
            } else {
                let opt = document.createElement('option');
                opt.value = ""; opt.text = "Sin proyectos";
                select.appendChild(opt);
            }
        }

        function cargarProyectos() {
            const iniciales = window.SUPERVISION_AUTH
                ? window.SUPERVISION_AUTH.getCachedProyectos()
                : [];
            if (iniciales.length > 0) {
                poblarSelectProyectosDashboard(iniciales);
            } else {
                showLoading();
            }

            fetch(URL_SCRIPT_GOOGLE, {
                method: 'POST',
                body: JSON.stringify({ action: "obtenerProyectos" })
            })
            .then(res => res.json())
            .then(data => {
                if (iniciales.length === 0) hideLoading();
                if (data.status === "success" && data.data && Array.isArray(data.data.proyectos) && data.data.proyectos.length > 0) {
                    if (window.SUPERVISION_AUTH) window.SUPERVISION_AUTH.setCachedProyectos(data.data.proyectos);
                    poblarSelectProyectosDashboard(data.data.proyectos);
                } else if (iniciales.length === 0) {
                    poblarSelectProyectosDashboard([]);
                    Swal.fire('Atención', data.message || 'No se encontraron proyectos con hojas de cálculo.', 'info');
                }
            })
            .catch(err => {
                if (iniciales.length === 0) {
                    hideLoading();
                    console.error(err);
                    Swal.fire("Error", "Problema de conexión al cargar proyectos.", "error");
                }
            });
        }

        function showLoading() { document.getElementById('overlay').style.display = 'flex'; }
        function hideLoading() { document.getElementById('overlay').style.display = 'none'; }

        // =========================================================
        // VALIDACIÓN DE PASSWORD DEL PROYECTO
        // =========================================================
        async function asegurarPasswordProyecto(proyecto) {
            if (modoAdmin) {
                if (getAdminPasswordSession() || getAdminSessionToken()) {
                    proyectoActivo = proyecto;
                    document.getElementById('indicadorAcceso').classList.add('active');
                    document.getElementById('btnVerPapelera').style.display = 'flex';
                    return true;
                }
                // Si el modo admin venía guardado de una sesión previa sin clave en memoria, pedirla una sola vez
                const resAdmin = await swalConInput({
                    title: 'Confirmar Modo Administrador',
                    html: `<p>Ingresa la contraseña general una vez para consultar cualquier proyecto sin volver a pedir clave.</p>`,
                    input: 'password',
                    inputPlaceholder: 'Contraseña general',
                    inputAttributes: { autocapitalize: 'off', autocomplete: 'off' },
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'Confirmar',
                    cancelButtonText: 'Cancelar',
                    confirmButtonColor: '#2ecc71',
                    allowOutsideClick: false
                });
                restaurarEstadoBody();
                if (!resAdmin.isConfirmed || !resAdmin.value) return false;
                showLoading();
                try {
                    const resp = await fetch(URL_SCRIPT_GOOGLE, {
                        method: 'POST',
                        body: JSON.stringify({ action: "validarAdminPassword", password: resAdmin.value })
                    }).then(r => r.json());
                    hideLoading();
                    if (resp.status === "success" && resp.data.valida) {
                        sessionStorage.setItem('adminPasswordSession', resAdmin.value);
                        proyectoActivo = proyecto;
                        document.getElementById('indicadorAcceso').classList.add('active');
                        document.getElementById('btnVerPapelera').style.display = 'flex';
                        return true;
                    } else {
                        Swal.fire('Contraseña incorrecta', 'La contraseña general no es válida.', 'error');
                        return false;
                    }
                } catch (e) {
                    hideLoading();
                    Swal.fire('Error', 'No se pudo validar la contraseña.', 'error');
                    return false;
                }
            }

            if (sessionPasswords[proyecto]) return true;

            const result = await swalConInput({
                title: 'Acceso restringido',
                html: `
                    <div class="text-start">
                        <p>Ingresa la contraseña del proyecto <strong>${proyecto}</strong> para visualizar su información.</p>
                    </div>
                `,
                input: 'password',
                inputPlaceholder: 'Contraseña',
                inputAttributes: { autocapitalize: 'off', autocomplete: 'off' },
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Acceder',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: '#3498db',
                allowOutsideClick: false,
                didOpen: () => {
                    setTimeout(() => {
                        const inp = document.querySelector('.swal2-container .swal2-input');
                        if (inp) inp.focus();
                    }, 100);
                }
            });

            restaurarEstadoBody();

            if (!result.isConfirmed) return false;

            const passwordIngresada = result.value;
            if (!passwordIngresada) {
                Swal.fire('Atención', 'Debes ingresar la contraseña.', 'warning');
                return false;
            }

            showLoading();
            try {
                const resp = await fetch(URL_SCRIPT_GOOGLE, {
                    method: 'POST',
                    body: JSON.stringify({ action: "validarPassword", proyecto: proyecto, password: passwordIngresada })
                }).then(r => r.json());
                hideLoading();

                if (resp.status === "success" && resp.data.valida) {
                    sessionPasswords[proyecto] = passwordIngresada;
                    proyectoActivo = proyecto;
                    document.getElementById('indicadorAcceso').classList.add('active');
                    if (modoAdmin) {
                        document.getElementById('btnVerPapelera').style.display = 'flex';
                    }
                    return true;
                } else {
                    Swal.fire('Acceso denegado', 'La contraseña es incorrecta.', 'error');
                    return false;
                }
            } catch (e) {
                hideLoading();
                Swal.fire('Error', 'No se pudo validar la contraseña. Intenta de nuevo.', 'error');
                return false;
            }
        }

        // =========================================================
        // CONSULTA DE DATOS
        // =========================================================
        const DATOS_CACHE_PREFIX = 'pibrisa_datos_sup_v1:';
        let consultaDatosSeq = 0;

        function getDatosCacheKey(proyecto, mesVal, anio) {
            return `${DATOS_CACHE_PREFIX}${proyecto}:${anio}-${mesVal}`;
        }

        function leerDatosCache(proyecto, mesVal, anio) {
            try {
                const raw = sessionStorage.getItem(getDatosCacheKey(proyecto, mesVal, anio));
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                if (!parsed || !parsed.info) return null;
                if (Date.now() - Number(parsed.ts || 0) > 10 * 60 * 1000) return null;
                return parsed.info;
            } catch (e) {
                return null;
            }
        }

        function guardarDatosCache(proyecto, mesVal, anio, info) {
            try {
                sessionStorage.setItem(getDatosCacheKey(proyecto, mesVal, anio), JSON.stringify({
                    ts: Date.now(),
                    info
                }));
            } catch (e) {}
        }

        function invalidarDatosCacheProyecto(proyecto) {
            try {
                const pref = `${DATOS_CACHE_PREFIX}${proyecto}:`;
                const toRemove = [];
                for (let i = 0; i < sessionStorage.length; i++) {
                    const k = sessionStorage.key(i);
                    if (k && k.startsWith(pref)) toRemove.push(k);
                }
                toRemove.forEach(k => sessionStorage.removeItem(k));
            } catch (e) {}
        }

        async function consultarDatos(forzarOverlay = false) {
            const proyecto = document.getElementById('filtroProyecto').value;
            const mesVal = document.getElementById('filtroMes').value;
            const anio = document.getElementById('filtroAnio').value;

            if (!proyecto) {
                Swal.fire("Atención", "Selecciona un proyecto.", "warning");
                return;
            }

            const autorizado = await asegurarPasswordProyecto(proyecto);
            if (!autorizado) return;

            const seq = ++consultaDatosSeq;
            const cachedInfo = !forzarOverlay ? leerDatosCache(proyecto, mesVal, anio) : null;

            if (cachedInfo) {
                document.getElementById('alertNoData').style.display = 'none';
                renderizarDashboard(cachedInfo, mesVal, anio);
                if (!cachedInfo.existeHoja || cachedInfo.totalSupervisiones === 0) {
                    document.getElementById('alertNoData').style.display = 'block';
                }
            } else {
                showLoading();
                document.getElementById('dashboardContent').style.display = 'none';
                document.getElementById('alertNoData').style.display = 'none';
            }

            fetch(URL_SCRIPT_GOOGLE, {
                method: 'POST',
                body: JSON.stringify({ 
                    action: "obtenerDatos", 
                    proyecto: proyecto, 
                    mes: mesVal, 
                    anio: anio,
                    ...getAuthPayload(proyecto)
                })
            })
            .then(res => res.json())
            .then(data => {
                if (!cachedInfo) hideLoading();
                if (seq !== consultaDatosSeq) return;
                if (data.status === "error") {
                    if (!cachedInfo) Swal.fire("Error", data.message, "error");
                    return;
                }
                const info = data.data;
                guardarDatosCache(proyecto, mesVal, anio, info);
                document.getElementById('alertNoData').style.display = 'none';
                renderizarDashboard(info, mesVal, anio);
                
                if (!info.existeHoja || info.totalSupervisiones === 0) {
                     document.getElementById('alertNoData').style.display = 'block';
                }
            })
            .catch(err => {
                if (!cachedInfo) {
                    hideLoading();
                    console.error("Error:", err);
                    Swal.fire("Error", "Problema de conexión con el servidor.", "error");
                }
            });
        }

        function renderizarDashboard(data, mesVal, anio) {
            document.getElementById('dashboardContent').style.display = 'block';
            ultimoDashboardData = data;
            datosTablaGlobal = data.listaReportes || [];
            ordenarDatosPorFecha(datosTablaGlobal, 'desc');

            const proyecto = document.getElementById('filtroProyecto').value;
            if (Array.isArray(data.hallazgosLista)) {
                datosHallazgosGlobal = data.hallazgosLista;
                hallazgosCargadosPara = proyecto;
            } else {
                datosHallazgosGlobal = [];
                hallazgosCargadosPara = '';
            }

            renderizarKPIsDashboard(data, mesVal, anio);

            if (tabDashboardActual === 'hallazgos') {
                if (hallazgosCargadosPara === proyecto) renderizarHallazgos();
                else cargarHallazgos(true);
            }

            const nombreMes = mesesNombres[parseInt(mesVal) - 1];

            const commonOpts = (titulo) => ({
                responsive: true, maintainAspectRatio: false,
                plugins: { 
                    title: { display: true, text: titulo, font: {size: 12} }, 
                    legend: { display: false },
                    tooltip: { callbacks: { label: ctx => `Supervisiones: ${ctx.raw}` } }
                }
            });

            const esOscuroChart = document.documentElement.classList.contains('modo-oscuro');
            Chart.defaults.color = esOscuroChart ? '#cbd5e1' : '#666666';
            Chart.defaults.borderColor = esOscuroChart ? 'rgba(148, 163, 184, 0.18)' : 'rgba(0, 0, 0, 0.1)';
            if (Chart.defaults.plugins && Chart.defaults.plugins.title) {
                Chart.defaults.plugins.title.color = esOscuroChart ? '#f1f5f9' : '#2c3e50';
            }

            const ctxMensual = document.getElementById('chartMensual');
            if (chartMensual) chartMensual.destroy();
            chartMensual = new Chart(ctxMensual, {
                type: 'bar',
                data: {
                    labels: data.datosGraficoDia.labels,
                    datasets: [{ label: 'Supervisiones', data: data.datosGraficoDia.data, backgroundColor: '#3498db', borderRadius: 4 }]
                },
                options: { 
                    ...commonOpts(`Supervisiones Diarias - ${nombreMes} ${anio}`), 
                    scales: { 
                        x: { title: { display: true, text: 'Día del mes', font: { weight: 'bold', size: 10 } }, ticks: { font: { size: 9 } } },
                        y: { title: { display: true, text: 'N° Supervisiones', font: { weight: 'bold', size: 10 } }, beginAtZero: true, ticks: { precision: 0, font: { size: 9 } } }
                    } 
                }
            });

            const ctxAnual = document.getElementById('chartAnual');
            if (chartAnual) chartAnual.destroy();
            chartAnual = new Chart(ctxAnual, {
                type: 'line',
                data: {
                    labels: data.datosGraficoAnual.labels,
                    datasets: [{ 
                        label: 'Supervisiones', data: data.datosGraficoAnual.data, 
                        borderColor: '#3498db', backgroundColor: 'rgba(52, 152, 219, 0.1)', 
                        fill: true, tension: 0.3,
                        pointBackgroundColor: '#3498db', pointBorderColor: '#fff',
                        pointBorderWidth: 2, pointRadius: 4
                    }]
                },
                options: {
                    ...commonOpts(`Tendencia Anual - ${anio}`),
                    scales: { 
                        x: { ticks: { font: { size: 9 } } },
                        y: { title: { display: true, text: 'Supervisiones', font: { weight: 'bold', size: 10 } }, beginAtZero: true, ticks: { precision: 0, font: { size: 9 } } } 
                    }
                }
            });

            const seccion = document.getElementById('seccionUbicaciones');
            const labelsUbi = data.supervisionesPorUbicacion?.labels || [];
            const dataUbi = data.supervisionesPorUbicacion?.data || [];

            if (labelsUbi.length > 0) {
                seccion.style.display = 'block';
                const ctxUbi = document.getElementById('chartUbicaciones');
                if (chartUbicaciones) chartUbicaciones.destroy();
                chartUbicaciones = new Chart(ctxUbi, {
                    type: 'bar',
                    data: {
                        labels: labelsUbi,
                        datasets: [{
                            label: 'Supervisiones por Ubicación', data: dataUbi,
                            backgroundColor: ['#3498db','#2ecc71','#e74c3c','#f39c12','#9b59b6','#1abc9c','#e67e22','#34495e','#16a085','#c0392b','#8e44ad','#27ae60','#d35400','#2980b9','#7f8c8d'],
                            borderRadius: 5
                        }]
                    },
                    options: {
                        responsive: true, maintainAspectRatio: false,
                        plugins: {
                            title: { display: true, text: `Supervisiones por Ubicación - ${nombreMes} ${anio}`, font: {size: 12} },
                            legend: { display: false },
                            tooltip: { callbacks: { label: ctx => `Supervisiones: ${ctx.raw}` } }
                        },
                        scales: {
                            x: { title: { display: true, text: 'Ubicación', font: { weight: 'bold', size: 10 } }, ticks: { font: { size: 9 } } },
                            y: { title: { display: true, text: 'N° Supervisiones', font: { weight: 'bold', size: 10 } }, beginAtZero: true, ticks: { precision: 0, font: { size: 9 } } }
                        }
                    }
                });
            } else {
                seccion.style.display = 'none';
                if (chartUbicaciones) { chartUbicaciones.destroy(); chartUbicaciones = null; }
            }

            renderizarTabla(datosTablaGlobal);
        }

        function ordenarDatosPorFecha(datos, direccion = 'desc') {
            return datos.sort((a, b) => {
                const fechaA = a.fecha.split('/').reverse().join('-');
                const fechaB = b.fecha.split('/').reverse().join('-');
                return direccion === 'desc' ? new Date(fechaB) - new Date(fechaA) : new Date(fechaA) - new Date(fechaB);
            });
        }

        function filtrarTablaLocal() {
            const texto = document.getElementById('filtroTabla').value.toLowerCase();
            const filas = datosTablaGlobal.filter(item => 
                (item.supervisor || '').toLowerCase().includes(texto) ||
                (item.ubicacion || '').toLowerCase().includes(texto) ||
                (item.subUbicacion || '').toLowerCase().includes(texto) ||
                item.fecha.includes(texto)
            );
            renderizarTabla(filas);
        }

        // =========================================================
        // PDF
        // =========================================================
        function limpiarVisorPDF() {
            const body = document.getElementById('pdfModalBody');
            if (body) body.innerHTML = '';
            pdfDescargaActualFn = null;
            const btnDesc = document.getElementById('btnDescargarPdfModal');
            if (btnDesc) btnDesc.style.display = 'none';
        }

        function verPDF(url) {
            if(!url) return;
            let previewUrl = url;
            if (url.includes('/view')) {
                previewUrl = url.replace(/\/view.*/, '/preview');
            }
            const titleEl = document.getElementById('modalPdfTitle');
            if (titleEl) titleEl.innerHTML = '<i class="fas fa-file-pdf me-2"></i>Visualizador de Reporte de Supervisión';
            const btnDesc = document.getElementById('btnDescargarPdfModal');
            if (btnDesc) btnDesc.style.display = 'none';
            pdfDescargaActualFn = null;

            const body = document.getElementById('pdfModalBody');
            if (body) {
                body.innerHTML = '';
                const iframe = document.createElement('iframe');
                iframe.id = 'iframePDF';
                iframe.className = 'modal-pdf-iframe';
                iframe.setAttribute('allow', 'autoplay');
                iframe.src = previewUrl;
                body.appendChild(iframe);
            }
            modalPDF.show();
        }

        function getDriveId(url) {
            if (!url) return null;
            let match = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
            if (match) return match[1];
            match = url.match(/id=([a-zA-Z0-9-_]+)/);
            return match ? match[1] : null;
        }

        function descargarPDF(url) {
            const id = getDriveId(url);
            if (id) window.open(`https://drive.google.com/uc?export=download&id=${id}`, '_blank');
            else Swal.fire('Error', 'No se pudo obtener el ID del archivo', 'error');
        }

        async function compartirPDF(url, supervisor, fecha) {
            if (navigator.share) {
                try {
                    await navigator.share({
                        title: `Supervisión - ${supervisor} (${fecha})`,
                        text: `Reporte de supervisión del ${fecha}`,
                        url: url
                    });
                } catch (err) { console.log('Error compartiendo:', err); }
            } else {
                navigator.clipboard.writeText(url).then(() => {
                    Swal.fire({ icon: 'success', title: 'Enlace copiado', text: 'El enlace del reporte se copió al portapapeles.', timer: 2000, showConfirmButton: false });
                });
            }
        }

        // =========================================================
        // TABLA PRINCIPAL
        // =========================================================
        function renderizarTabla(lista) {
            const tbody = document.getElementById('tablaCuerpo');
            const aviso = document.getElementById('sinResultadosFiltro');
            tbody.innerHTML = '';
            
            if (lista.length === 0) { aviso.style.display = 'block'; return; }
            aviso.style.display = 'none';

            lista.forEach((item) => {
                const origIndex = datosTablaGlobal.indexOf(item);
                let botones = '<span class="text-muted small">-</span>';
                
                if (item.url && item.url.includes('http')) {
                    const btnVer = `<button class="btn btn-action btn-pdf" onclick="verPDF('${item.url}')" title="Ver Reporte"><i class="fas fa-eye"></i></button>`;
                    const btnShare = `<button class="btn btn-action btn-share" onclick="compartirPDF('${item.url}', '${(item.supervisor||'').replace(/'/g,'')}', '${item.fecha}')" title="Compartir"><i class="fas fa-share-alt"></i></button>`;
                    const btnDownload = `<button class="btn btn-action btn-download" onclick="descargarPDF('${item.url}')" title="Descargar"><i class="fas fa-download"></i></button>`;
                    const btnDelete = modoAdmin 
                        ? `<button class="btn btn-action btn-delete" onclick="confirmarEliminar(${origIndex})" title="Eliminar"><i class="fas fa-trash-alt"></i></button>` 
                        : '';
                    
                    botones = `<div class="d-flex justify-content-center">${btnVer}${btnShare}${btnDownload}${btnDelete}</div>`;
                } else {
                    if (modoAdmin) {
                        botones = `<div class="d-flex justify-content-center">
                            <button class="btn btn-action btn-delete" onclick="confirmarEliminar(${origIndex})" title="Eliminar"><i class="fas fa-trash-alt"></i></button>
                        </div>`;
                    }
                }

                const supervisor = item.supervisor || '<span class="text-muted small">-</span>';
                const ubicacion = item.ubicacion ? `<span class="badge badge-ubicacion">${escapeHtml(item.ubicacion)}</span>` : '<span class="text-muted small">-</span>';
                const subUbicacion = item.subUbicacion ? `<span class="badge badge-sub">${escapeHtml(item.subUbicacion)}</span>` : '<span class="text-muted small">-</span>';

                let puntajeHtml = '<span class="text-muted small">—</span>';
                if (item.puntaje !== null && item.puntaje !== undefined && !isNaN(Number(item.puntaje))) {
                    const pNum = Number(item.puntaje);
                    const cls = pNum >= 90 ? 'high' : (pNum >= 75 ? 'mid' : 'low');
                    puntajeHtml = `<span class="score-text ${cls}">${pNum.toFixed(1)}%</span>`;
                }

                let hallazgosHtml = '<span class="text-muted small">—</span>';
                if (item.hallazgos !== null && item.hallazgos !== undefined && !isNaN(Number(item.hallazgos))) {
                    const hNum = parseInt(item.hallazgos, 10);
                    if (hNum > 0) {
                        hallazgosHtml = `<button type="button" class="hallazgo-count-btn" onclick="abrirHallazgosDeReporte(${origIndex})" title="Ver hallazgos de este reporte"><i class="fas fa-exclamation-circle"></i>${hNum}</button>`;
                    } else {
                        hallazgosHtml = '<span class="text-success fw-semibold num-tabular">0</span>';
                    }
                }

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td class="fw-bold num-tabular">${escapeHtml(item.fecha)}</td>
                    <td><span class="badge badge-supervisor">${escapeHtml(supervisor)}</span></td>
                    <td>${ubicacion}</td>
                    <td>${subUbicacion}</td>
                    <td class="text-center">${puntajeHtml}</td>
                    <td class="text-center">${hallazgosHtml}</td>
                    <td class="text-center">${botones}</td>
                `;
                tbody.appendChild(tr);
            });
        }

        // =========================================================
        // ELIMINAR (a la papelera)
        // =========================================================
        async function confirmarEliminar(index) {
            const item = datosTablaGlobal[index];
            if (!item) return;

            const proyecto = document.getElementById('filtroProyecto').value;
            
            const ok = await asegurarPasswordProyecto(proyecto);
            if (!ok) return;

            const passwordProyecto = sessionPasswords[proyecto] || '';

            if (modoAdmin) {
                const result = await swalConInput({
                    title: 'Eliminar Reporte de Supervisión',
                    html: `
                        <p>El reporte se moverá a la papelera de reciclaje del proyecto <strong>${proyecto}</strong>.</p>
                        <div class="alert alert-info small mt-2 mb-0">
                            <strong>Modo Administrador activo.</strong><br>
                            ¿Deseas proceder con la eliminación?
                        </div>
                    `,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Sí, eliminar',
                    confirmButtonColor: '#e74c3c',
                    cancelButtonText: 'Cancelar',
                    allowOutsideClick: false
                });
                restaurarEstadoBody();
                if (!result.isConfirmed) return;
                ejecutarEliminacion(item, proyecto, passwordProyecto);
                return;
            }

            const result = await swalConInput({
                title: 'Eliminar Reporte de Supervisión',
                html: `<p>El reporte se moverá a la papelera de reciclaje del proyecto <strong>${proyecto}</strong>.</p>`,
                input: 'password',
                inputPlaceholder: 'Contraseña del proyecto',
                inputAttributes: { autocapitalize: 'off', autocomplete: 'off' },
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Eliminar',
                confirmButtonColor: '#e74c3c',
                cancelButtonText: 'Cancelar',
                allowOutsideClick: false,
                preConfirm: (pass) => {
                    if (!pass) { Swal.showValidationMessage('Debes ingresar la contraseña'); return false; }
                    if (pass !== passwordProyecto) { Swal.showValidationMessage('Contraseña incorrecta'); return false; }
                    return pass;
                }
            });
            restaurarEstadoBody();
            if (!result.isConfirmed) return;
            ejecutarEliminacion(item, proyecto, passwordProyecto);
        }

        function ejecutarEliminacion(item, proyecto, passwordProyecto) {
            const mesVal = document.getElementById('filtroMes').value;
            const anio = document.getElementById('filtroAnio').value;

            showLoading();

            fetch(URL_SCRIPT_GOOGLE, {
                method: 'POST',
                body: JSON.stringify({ 
                    action: "eliminarReporte", 
                    proyecto: proyecto,
                    mes: mesVal, anio: anio,
                    ...getAuthPayload(proyecto),
                    rowNumber: item.rowNumber,
                    fileUrl: item.url,
                    supervisor: item.supervisor,
                    fechaReporte: item.fecha,
                    ubicacion: item.ubicacion,
                    subUbicacion: item.subUbicacion
                })
            })
            .then(res => res.json())
            .then(data => {
                hideLoading();
                if (data.status === "success") {
                    invalidarDatosCacheProyecto(proyecto);
                    Swal.fire("Eliminado", data.data.message, "success").then(() => consultarDatos(true));
                } else {
                    Swal.fire("Error", data.message, "error");
                }
            })
            .catch(err => {
                hideLoading();
                Swal.fire("Error", "No se pudo conectar con el servidor.", "error");
            });
        }

        // =========================================================
        // PAPELERA
        // =========================================================
        async function abrirPapelera() {
            const proyecto = document.getElementById('filtroProyecto').value;
            
            if (!proyecto) {
                Swal.fire('Atención', 'Selecciona un proyecto primero.', 'warning');
                return;
            }

            if (!modoAdmin) {
                Swal.fire('Acceso restringido', 'Activa el Modo Administrador para acceder a la papelera.', 'warning');
                return;
            }

            const ok = await asegurarPasswordProyecto(proyecto);
            if (!ok) return;

            showLoading();
            try {
                const resp = await fetch(URL_SCRIPT_GOOGLE, {
                    method: 'POST',
                    body: JSON.stringify({ action: "obtenerPapelera", proyecto: proyecto, ...getAuthPayload(proyecto) })
                }).then(r => r.json());

                hideLoading();

                if (resp.status !== "success") {
                    Swal.fire('Error', resp.message, 'error');
                    return;
                }

                datosPapeleraGlobal = resp.data.items;
                document.getElementById('papeleraProyectoNombre').textContent = proyecto;
                renderizarPapelera(datosPapeleraGlobal);
                modalPapelera.show();
            } catch (e) {
                hideLoading();
                console.error(e);
                Swal.fire('Error', 'No se pudo cargar la papelera.', 'error');
            }
        }

        function renderizarPapelera(items) {
            const tbody = document.getElementById('papeleraCuerpo');
            const vacia = document.getElementById('papeleraVacia');
            tbody.innerHTML = '';

            if (!items || items.length === 0) {
                vacia.style.display = 'block';
                return;
            }
            vacia.style.display = 'none';

            items.forEach((it, idx) => {
                const ubic = it.ubicacion || '-';
                const sub = it.subUbicacion || '-';
                const fechaElim = it.fechaEliminacion || '-';
                const horaElim = it.horaEliminacion ? ' ' + it.horaEliminacion : '';

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td class="fw-bold">${it.fechaReporte || '-'}</td>
                    <td>${it.supervisor || '-'}</td>
                    <td>${ubic !== '-' ? `<span class="badge badge-ubicacion">${ubic}</span>` : '-'}</td>
                    <td>${sub !== '-' ? `<span class="badge badge-sub">${sub}</span>` : '-'}</td>
                    <td class="small text-muted">${fechaElim}${horaElim}</td>
                    <td class="text-center">
                        ${it.url ? `<button class="btn btn-action btn-pdf" onclick="verPDF('${it.url}')" title="Ver PDF"><i class="fas fa-eye"></i></button>` : ''}
                        <button class="btn btn-action btn-restore" onclick="confirmarRestaurar(${idx})" title="Restaurar"><i class="fas fa-undo"></i></button>
                        <button class="btn btn-action btn-delete" onclick="confirmarEliminarDefinitivo(${idx})" title="Borrar definitivamente"><i class="fas fa-trash-alt"></i></button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        }

        async function confirmarRestaurar(index) {
            const item = datosPapeleraGlobal[index];
            if (!item) return;

            const proyecto = document.getElementById('filtroProyecto').value;
            
            const ok = await asegurarPasswordProyecto(proyecto);
            if (!ok) return;
            const passwordProyecto = sessionPasswords[proyecto] || '';

            if (modoAdmin) {
                const result = await swalConInput({
                    title: 'Restaurar Reporte',
                    html: `
                        <div class="text-start">
                            <p>El reporte se restaurará a su hoja original del mes.</p>
                            <div class="alert alert-info small mt-2 mb-2">
                                <strong>Fecha:</strong> ${item.fechaReporte}<br>
                                <strong>Supervisor:</strong> ${item.supervisor}<br>
                                <strong>Ubicación:</strong> ${item.ubicacion || '-'}
                            </div>
                            <div class="alert alert-success small mt-2 mb-0">
                                <strong>Modo Administrador activo.</strong> ¿Deseas proceder?
                            </div>
                        </div>
                    `,
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'Sí, restaurar',
                    confirmButtonColor: '#3498db',
                    cancelButtonText: 'Cancelar',
                    allowOutsideClick: false
                });
                restaurarEstadoBody();
                if (!result.isConfirmed) return;
            } else {
                const result = await swalConInput({
                    title: 'Restaurar Reporte',
                    html: `
                        <div class="text-start">
                            <p>El reporte se restaurará a su hoja original del mes.</p>
                            <div class="alert alert-info small mt-2 mb-2">
                                <strong>Fecha:</strong> ${item.fechaReporte}<br>
                                <strong>Supervisor:</strong> ${item.supervisor}<br>
                                <strong>Ubicación:</strong> ${item.ubicacion || '-'}
                            </div>
                            <p class="small">Para confirmar, ingresa la contraseña del proyecto:</p>
                        </div>
                    `,
                    input: 'password',
                    inputPlaceholder: 'Contraseña del proyecto',
                    inputAttributes: { autocapitalize: 'off', autocomplete: 'off' },
                    icon: 'question',
                    showCancelButton: true,
                    confirmButtonText: 'Restaurar',
                    confirmButtonColor: '#3498db',
                    cancelButtonText: 'Cancelar',
                    allowOutsideClick: false,
                    preConfirm: (pass) => {
                        if (!pass) { Swal.showValidationMessage('Debes ingresar la contraseña'); return false; }
                        if (pass !== passwordProyecto) { Swal.showValidationMessage('Contraseña incorrecta'); return false; }
                        return pass;
                    }
                });
                restaurarEstadoBody();
                if (!result.isConfirmed) return;
            }

            showLoading();
            try {
                const resp = await fetch(URL_SCRIPT_GOOGLE, {
                    method: 'POST',
                    body: JSON.stringify({
                        action: "restaurarReporte",
                        proyecto: proyecto,
                        ...getAuthPayload(proyecto),
                        papeleraRow: item.rowNumber
                    })
                }).then(r => r.json());

                hideLoading();

                if (resp.status === "success") {
                    invalidarDatosCacheProyecto(proyecto);
                    Swal.fire("Restaurado", resp.data.message, "success")
                        .then(() => abrirPapelera());
                } else {
                    Swal.fire("Error", resp.message, "error");
                }
            } catch (e) {
                hideLoading();
                console.error(e);
                Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
            }
        }

        async function confirmarEliminarDefinitivo(index) {
            const item = datosPapeleraGlobal[index];
            if (!item) return;

            const proyecto = document.getElementById('filtroProyecto').value;
            
            const ok = await asegurarPasswordProyecto(proyecto);
            if (!ok) return;

            if (modoAdmin) {
                const result = await swalConInput({
                    title: 'Eliminar DEFINITIVAMENTE',
                    html: `
                        <div class="text-start">
                            <p>El registro se eliminará de la papelera y el PDF se moverá a la carpeta basurero de Drive.</p>
                            <div class="alert alert-danger small mt-2 mb-0">
                                <strong>ADVERTENCIA:</strong> Esta acción no se puede deshacer.
                            </div>
                            <div class="alert alert-success small mt-2 mb-0">
                                <strong>Modo Administrador activo.</strong> ¿Deseas proceder?
                            </div>
                        </div>
                    `,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Sí, borrar definitivamente',
                    confirmButtonColor: '#c0392b',
                    cancelButtonText: 'Cancelar',
                    allowOutsideClick: false
                });
                restaurarEstadoBody();
                if (!result.isConfirmed) return;

                showLoading();
                try {
                    const resp = await fetch(URL_SCRIPT_GOOGLE, {
                        method: 'POST',
                        body: JSON.stringify({
                            action: "eliminarDefinitivo",
                            proyecto: proyecto,
                            ...getAuthPayload(proyecto),
                            papeleraRow: item.rowNumber,
                            fileUrl: item.url
                        })
                    }).then(r => r.json());

                    hideLoading();

                    if (resp.status === "success") {
                        Swal.fire("Eliminado definitivamente", resp.data.message, "success")
                            .then(() => abrirPapelera());
                    } else {
                        Swal.fire("Error", resp.message, "error");
                    }
                } catch (e) {
                    hideLoading();
                    console.error(e);
                    Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
                }
                return;
            }

            const result = await swalConInput({
                title: 'Eliminar DEFINITIVAMENTE',
                html: `
                    <div class="text-start">
                        <p>El registro se eliminará de la papelera y el PDF se moverá a la carpeta basurero de Drive.</p>
                        <div class="alert alert-danger small mt-2 mb-0">
                            <strong>ADVERTENCIA:</strong> Esta acción no se puede deshacer.
                        </div>
                        <p class="small mt-2">Ingresa la contraseña general para confirmar:</p>
                    </div>
                `,
                input: 'password',
                inputPlaceholder: 'Contraseña general',
                inputAttributes: { autocapitalize: 'off', autocomplete: 'off' },
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Borrar definitivamente',
                confirmButtonColor: '#c0392b',
                cancelButtonText: 'Cancelar',
                allowOutsideClick: false,
                preConfirm: (pass) => {
                    if (!pass) { Swal.showValidationMessage('Debes ingresar la contraseña'); return false; }
                    return pass;
                }
            });
            restaurarEstadoBody();
            if (!result.isConfirmed) return;
            const passwordGeneral = result.value;

            showLoading();
            try {
                const resp = await fetch(URL_SCRIPT_GOOGLE, {
                    method: 'POST',
                    body: JSON.stringify({
                        action: "eliminarDefinitivo",
                        proyecto: proyecto,
                        ...getAuthPayload(proyecto),
                        passwordGeneral: passwordGeneral,
                        papeleraRow: item.rowNumber,
                        fileUrl: item.url
                    })
                }).then(r => r.json());

                hideLoading();

                if (resp.status === "success") {
                    Swal.fire("Eliminado definitivamente", resp.data.message, "success")
                        .then(() => abrirPapelera());
                } else {
                    Swal.fire("Error", resp.message, "error");
                }
            } catch (e) {
                hideLoading();
                console.error(e);
                Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
            }
        }

        // Cerrar config con tecla ESC
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                const cfgWrapper = document.getElementById('cfgModalWrapper');
                if (cfgWrapper.classList.contains('show')) {
                    cerrarConfig();
                }
            }
        });

        // =========================================================
        // HELPERS GENERALES, KPIs Y PESTAÑAS DEL WORKSPACE
        // =========================================================

        function escapeHtml(str) {
            return String(str === null || str === undefined ? '' : str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function normalizarFechaClave(fechaStr) {
            const s = String(fechaStr || '').trim();
            if (!s) return '';
            const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
            if (dm) return `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
            const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
            if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
            return s;
        }

        function renderizarKPIsDashboard(data, mesVal, anio) {
            const nombreMes = mesesNombres[parseInt(mesVal, 10) - 1] || '';

            const elPuntaje = document.getElementById('kpiPuntaje');
            const elPuntajeSub = document.getElementById('kpiPuntajeSub');
            if (elPuntaje) {
                elPuntaje.classList.remove('kpi-ok', 'kpi-warn', 'kpi-danger');
                if (data.puntajePromedio !== null && data.puntajePromedio !== undefined) {
                    const p = Number(data.puntajePromedio);
                    elPuntaje.textContent = `${p.toFixed(1)}%`;
                    if (p >= 90) elPuntaje.classList.add('kpi-ok');
                    else if (p >= 75) elPuntaje.classList.add('kpi-warn');
                    else elPuntaje.classList.add('kpi-danger');
                    if (elPuntajeSub) elPuntajeSub.textContent = p >= 90 ? 'Cumple meta operativa (≥ 90%)' : 'Por debajo de meta (90%)';
                } else {
                    elPuntaje.textContent = '—';
                    if (elPuntajeSub) elPuntajeSub.textContent = 'Sin reportes con calificación aún';
                }
            }

            const elTotal = document.getElementById('kpiTotalSup');
            const elTotalSub = document.getElementById('kpiTotalSupSub');
            if (elTotal) elTotal.textContent = String(data.totalSupervisiones || 0);
            if (elTotalSub) elTotalSub.textContent = `${nombreMes} ${anio}`;

            actualizarKPIsHallazgos(data.hallazgosResumen);
        }

        function actualizarKPIsHallazgos(resumen) {
            const r = resumen || { abiertos: 0, enProceso: 0, cerrados: 0, vencidos: 0, promedioHorasCierre: null, areasRecurrentes: [] };
            const activos = (r.abiertos || 0) + (r.enProceso || 0);
            const elActivos = document.getElementById('kpiHallazgosAbiertos');
            const elVencidos = document.getElementById('kpiHallazgosVencidos');
            const elSla = document.getElementById('kpiSlaCierre');
            const elSlaSub = document.getElementById('kpiSlaCierreSub');
            const elBadgeTab = document.getElementById('tabCountHallazgos');

            if (elActivos) {
                elActivos.textContent = String(activos);
                elActivos.classList.remove('kpi-ok', 'kpi-warn', 'kpi-danger');
                if (activos === 0) elActivos.classList.add('kpi-ok');
                else if ((r.vencidos || 0) > 0) elActivos.classList.add('kpi-danger');
                else elActivos.classList.add('kpi-warn');
            }

            if (elVencidos) {
                elVencidos.classList.remove('kpi-sub-danger');
                if ((r.vencidos || 0) > 0) {
                    elVencidos.textContent = `${r.vencidos} vencido${r.vencidos > 1 ? 's' : ''} · ${r.enProceso || 0} en proceso`;
                    elVencidos.classList.add('kpi-sub-danger');
                } else {
                    elVencidos.textContent = activos > 0 ? `${r.abiertos || 0} abiertos · ${r.enProceso || 0} en proceso` : 'Sin hallazgos pendientes';
                }
            }

            if (elSla) {
                if (r.promedioHorasCierre !== null && r.promedioHorasCierre !== undefined) {
                    elSla.textContent = `${Number(r.promedioHorasCierre).toFixed(1)} h`;
                } else {
                    elSla.textContent = '—';
                }
            }
            if (elSlaSub) {
                elSlaSub.textContent = `${r.cerrados || 0} cerrado${(r.cerrados || 0) === 1 ? '' : 's'}`;
            }

            if (elBadgeTab) {
                if (activos > 0) {
                    elBadgeTab.textContent = String(activos);
                    elBadgeTab.style.display = 'inline-block';
                } else {
                    elBadgeTab.style.display = 'none';
                }
            }

            const elAreas = document.getElementById('hallazgosAreasRecurrentes');
            if (elAreas) {
                if (Array.isArray(r.areasRecurrentes) && r.areasRecurrentes.length > 0) {
                    const top = r.areasRecurrentes.slice(0, 3).map(a => `${a.area} (${a.cantidad})`).join(' · ');
                    elAreas.innerHTML = `<strong>Áreas más recurrentes:</strong> ${escapeHtml(top)}`;
                } else {
                    elAreas.textContent = 'Consulta de estado y comprobantes Antes vs. Después de los hallazgos del proyecto.';
                }
            }
        }

        function cambiarTabDashboard(tab) {
            tabDashboardActual = tab;
            document.querySelectorAll('.seg-tab').forEach(btn => {
                const isTarget = btn.getAttribute('data-tab') === tab;
                btn.classList.toggle('active', isTarget);
                btn.setAttribute('aria-selected', isTarget ? 'true' : 'false');
            });
            document.querySelectorAll('.workspace-panel').forEach(panel => {
                panel.style.display = panel.id === `panel-${tab}` ? 'block' : 'none';
            });

            if (tab === 'hallazgos') cargarHallazgos(false);
        }

        // =========================================================
        // MODAL DE HALLAZGOS POR REPORTE (DESDE HISTORIAL)
        // =========================================================

        async function abrirHallazgosDeReporte(index) {
            const reporte = datosTablaGlobal[index];
            if (!reporte) return;
            reporteModalActual = reporte;

            const proyecto = document.getElementById('filtroProyecto').value;
            if (hallazgosCargadosPara !== proyecto) {
                await cargarHallazgos(true);
            }

            renderizarModalHallazgosDeReporte(reporte);
            modalHallazgosReporte.show();
        }

        function obtenerHallazgosDeReporte(reporte) {
            if (!reporte) return [];
            const rId = String(reporte.reporteId || '').trim();
            if (rId) {
                const porId = datosHallazgosGlobal.filter(h => String(h.reporteId || '').trim() === rId);
                if (porId.length > 0) return porId;
            }
            const fechaRef = normalizarFechaClave(reporte.fecha);
            const ubicRef = String(reporte.ubicacion || '').trim().toLowerCase();
            return datosHallazgosGlobal.filter(h => {
                const mismaFecha = normalizarFechaClave(h.fechaCreacion) === fechaRef;
                const mismaUbic = !ubicRef || String(h.ubicacion || '').trim().toLowerCase() === ubicRef;
                return mismaFecha && mismaUbic;
            });
        }

        function construirBotonesAccionHallazgo(h) {
            const idEsc = escapeHtml(h.idHallazgo);
            const btnVer = `<button class="btn btn-action btn-pdf" onclick="verPDFHallazgoPorId('${idEsc}')" title="Ver PDF Antes vs. Después"><i class="fas fa-eye"></i></button>`;
            const btnShare = `<button class="btn btn-action btn-share" onclick="compartirImagenHallazgoPorId('${idEsc}')" title="Compartir evidencia (imagen)"><i class="fas fa-share-alt"></i></button>`;
            const btnDownload = `<button class="btn btn-action btn-download" onclick="descargarPDFHallazgoPorId('${idEsc}')" title="Descargar PDF"><i class="fas fa-download"></i></button>`;
            const btnDel = modoAdmin
                ? `<button class="btn btn-action btn-delete" onclick="eliminarHallazgoConfirm('${idEsc}')" title="Eliminar hallazgo"><i class="fas fa-trash-alt"></i></button>`
                : '';
            return `<div class="d-flex justify-content-center">${btnVer}${btnShare}${btnDownload}${btnDel}</div>`;
        }

        function renderizarModalHallazgosDeReporte(reporte) {
            const proyecto = document.getElementById('filtroProyecto').value || '';
            const lista = obtenerHallazgosDeReporte(reporte);

            document.getElementById('mhrTitulo').innerHTML = `<i class="fas fa-clipboard-list me-2 text-primary"></i>Hallazgos del Reporte (${lista.length})`;
            document.getElementById('mhrSubtitulo').textContent = `${proyecto}${reporte.ubicacion ? ' · ' + reporte.ubicacion : ''}${reporte.subUbicacion ? ' · ' + reporte.subUbicacion : ''} · ${reporte.fecha || ''} · Supervisor: ${reporte.supervisor || '—'}`;

            const abiertos = lista.filter(h => h.estado === 'Abierto').length;
            const enProceso = lista.filter(h => h.estado === 'En Proceso').length;
            const cerrados = lista.filter(h => h.estado === 'Cerrado').length;
            document.getElementById('mhrSummary').innerHTML = `
                <span class="mhr-summary-item">Total: <strong>${lista.length}</strong></span>
                <span class="mhr-summary-sep">|</span>
                <span class="mhr-summary-item status-abierto"><span class="status-dot"></span>Abiertos: ${abiertos}</span>
                <span class="mhr-summary-sep">|</span>
                <span class="mhr-summary-item status-proceso"><span class="status-dot"></span>En Proceso: ${enProceso}</span>
                <span class="mhr-summary-sep">|</span>
                <span class="mhr-summary-item status-cerrado"><span class="status-dot"></span>Cerrados: ${cerrados}</span>
            `;

            const tbody = document.getElementById('mhrCuerpo');
            const vacio = document.getElementById('mhrVacio');
            tbody.innerHTML = '';

            if (lista.length === 0) {
                vacio.style.display = 'block';
                return;
            }
            vacio.style.display = 'none';

            lista.forEach(h => {
                const prioCls = h.prioridad === 'Crítica' ? 'prio-critica' : (h.prioridad === 'Baja' ? 'prio-baja' : 'prio-media');
                const estadoCls = h.estado === 'Cerrado' ? 'status-cerrado' : (h.estado === 'En Proceso' ? 'status-proceso' : 'status-abierto');
                const idEsc = escapeHtml(h.idHallazgo);
                const fotosBadge = `${h.fotoAntesUrl ? `<button type="button" class="btn btn-link p-0 me-1 align-baseline text-danger" onclick="verFotosHallazgoPorId('${idEsc}', 'antes')" title="Ver foto Antes"><i class="fas fa-camera"></i></button>` : ''}${h.fotoDespuesUrl ? `<button type="button" class="btn btn-link p-0 align-baseline text-success" onclick="verFotosHallazgoPorId('${idEsc}', 'despues')" title="Ver foto Después"><i class="fas fa-check-circle"></i></button>` : ''}`;

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>
                        <div class="folio-code">${idEsc}</div>
                        <div class="small text-muted num-tabular">${escapeHtml(h.fechaCreacion || '')}</div>
                    </td>
                    <td><div class="fw-semibold">${escapeHtml(h.area || 'General')}</div></td>
                    <td>
                        <div class="fw-semibold">${escapeHtml(h.hallazgo)} ${fotosBadge}</div>
                        ${h.observacion ? `<div class="small text-muted">${escapeHtml(h.observacion)}</div>` : ''}
                        ${h.accionCorrectiva ? `<div class="small text-success mt-1"><i class="fas fa-check me-1"></i>${escapeHtml(h.accionCorrectiva)}</div>` : ''}
                    </td>
                    <td><span class="prio-text ${prioCls}">${escapeHtml(h.prioridad)}</span></td>
                    <td>
                        <div class="small fw-semibold">${escapeHtml(h.responsable || 'Sin asignar')}</div>
                        <div class="small text-muted num-tabular">${escapeHtml(h.fechaLimite || 'Sin fecha')}</div>
                        ${h.vencido ? '<div class="vencido-tag"><i class="fas fa-clock me-1"></i>Vencido</div>' : ''}
                    </td>
                    <td>
                        <span class="status-label ${estadoCls}"><span class="status-dot"></span>${escapeHtml(h.estado)}</span>
                        ${h.estado === 'Cerrado' && h.horasResolucion !== null ? `<div class="small text-muted num-tabular mt-1">${h.horasResolucion} h</div>` : ''}
                    </td>
                    <td class="text-center">${construirBotonesAccionHallazgo(h)}</td>
                `;
                tbody.appendChild(tr);
            });
        }

        // =========================================================
        // MÓDULO SEGUIMIENTO DE HALLAZGOS (SOLO LECTURA)
        // =========================================================

        async function cargarHallazgos(force = false) {
            const proyecto = document.getElementById('filtroProyecto').value;
            if (!proyecto) return;
            const ok = await asegurarPasswordProyecto(proyecto);
            if (!ok) return;

            if (!force && hallazgosCargadosPara === proyecto) {
                renderizarHallazgos();
                return;
            }

            const loading = document.getElementById('hallazgosLoading');
            if (loading) loading.style.display = 'block';

            try {
                const resp = await fetch(URL_SCRIPT_GOOGLE, {
                    method: 'POST',
                    body: JSON.stringify({
                        action: 'obtenerHallazgos',
                        proyecto: proyecto,
                        ...getAuthPayload(proyecto)
                    })
                }).then(r => r.json());

                if (loading) loading.style.display = 'none';
                if (resp.status !== 'success') {
                    Swal.fire('Error', resp.message || 'No se pudieron cargar los hallazgos.', 'error');
                    return;
                }

                datosHallazgosGlobal = resp.data.hallazgos || [];
                hallazgosCargadosPara = proyecto;
                actualizarKPIsHallazgos(resp.data.resumen);
                renderizarHallazgos();
                if (reporteModalActual) {
                    renderizarModalHallazgosDeReporte(reporteModalActual);
                }
            } catch (e) {
                if (loading) loading.style.display = 'none';
                console.error(e);
                Swal.fire('Error', 'Error de conexión al consultar hallazgos.', 'error');
            }
        }

        function filtrarHallazgosEstado(estado) {
            filtroEstadoHallazgo = estado;
            document.querySelectorAll('.seg-filter').forEach(b => {
                b.classList.toggle('active', b.getAttribute('data-estado') === estado);
            });
            renderizarHallazgos();
        }

        function renderizarHallazgos() {
            const tbody = document.getElementById('hallazgosCuerpo');
            const vacio = document.getElementById('hallazgosVacio');
            if (!tbody) return;

            const q = (document.getElementById('buscarHallazgo')?.value || '').trim().toLowerCase();
            const filtrados = datosHallazgosGlobal.filter(h => {
                if (filtroEstadoHallazgo === 'VENCIDOS' && !h.vencido) return false;
                else if (filtroEstadoHallazgo !== 'TODOS' && filtroEstadoHallazgo !== 'VENCIDOS' && h.estado !== filtroEstadoHallazgo) return false;

                if (q) {
                    const blob = `${h.idHallazgo} ${h.ubicacion} ${h.subUbicacion} ${h.area} ${h.hallazgo} ${h.observacion} ${h.responsable} ${h.supervisor}`.toLowerCase();
                    if (!blob.includes(q)) return false;
                }
                return true;
            });

            tbody.innerHTML = '';
            if (filtrados.length === 0) {
                if (vacio) vacio.style.display = 'block';
                return;
            }
            if (vacio) vacio.style.display = 'none';

            filtrados.forEach(h => {
                const prioCls = h.prioridad === 'Crítica' ? 'prio-critica' : (h.prioridad === 'Baja' ? 'prio-baja' : 'prio-media');
                const estadoCls = h.estado === 'Cerrado' ? 'status-cerrado' : (h.estado === 'En Proceso' ? 'status-proceso' : 'status-abierto');
                const idEsc = escapeHtml(h.idHallazgo);
                const fotosBadge = `${h.fotoAntesUrl ? `<button type="button" class="btn btn-link p-0 me-1 align-baseline text-danger" onclick="verFotosHallazgoPorId('${idEsc}', 'antes')" title="Ver foto Antes"><i class="fas fa-camera"></i></button>` : ''}${h.fotoDespuesUrl ? `<button type="button" class="btn btn-link p-0 align-baseline text-success" onclick="verFotosHallazgoPorId('${idEsc}', 'despues')" title="Ver foto Después"><i class="fas fa-check-circle"></i></button>` : ''}`;

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>
                        <div class="folio-code">${idEsc}</div>
                        <div class="small text-muted num-tabular">${escapeHtml(h.fechaCreacion || '')}</div>
                    </td>
                    <td>
                        <div class="fw-semibold">${escapeHtml(h.ubicacion || 'General')}</div>
                        <div class="small text-muted">${escapeHtml(h.area || '')}${h.subUbicacion ? ' · ' + escapeHtml(h.subUbicacion) : ''}</div>
                    </td>
                    <td>
                        <div class="fw-semibold">${escapeHtml(h.hallazgo)} ${fotosBadge}</div>
                        ${h.observacion ? `<div class="small text-muted">${escapeHtml(h.observacion)}</div>` : ''}
                        ${h.accionCorrectiva ? `<div class="small text-success mt-1"><i class="fas fa-check me-1"></i>${escapeHtml(h.accionCorrectiva)}</div>` : ''}
                    </td>
                    <td><span class="prio-text ${prioCls}">${escapeHtml(h.prioridad)}</span></td>
                    <td>
                        <div class="small fw-semibold">${escapeHtml(h.responsable || 'Sin asignar')}</div>
                        <div class="small text-muted num-tabular">${escapeHtml(h.fechaLimite || 'Sin fecha')}</div>
                        ${h.vencido ? '<div class="vencido-tag"><i class="fas fa-clock me-1"></i>Vencido</div>' : ''}
                    </td>
                    <td>
                        <span class="status-label ${estadoCls}"><span class="status-dot"></span>${escapeHtml(h.estado)}</span>
                        ${h.estado === 'Cerrado' && h.horasResolucion !== null ? `<div class="small text-muted num-tabular mt-1">${h.horasResolucion} h</div>` : ''}
                    </td>
                    <td class="text-center">${construirBotonesAccionHallazgo(h)}</td>
                `;
                tbody.appendChild(tr);
            });
        }

        function verFotosHallazgoPorId(idHallazgo, cual = 'antes') {
            const h = datosHallazgosGlobal.find(x => x.idHallazgo === idHallazgo);
            if (!h) return;
            const lista = [];
            const titulos = [];
            let idxInicial = 0;

            if (h.fotoAntesUrl) {
                lista.push(h.fotoAntesUrl);
                titulos.push(`Evidencia ANTES — ${h.idHallazgo}`);
            }
            if (h.fotoDespuesUrl) {
                if (cual === 'despues') idxInicial = lista.length;
                lista.push(h.fotoDespuesUrl);
                titulos.push(`Evidencia DESPUÉS — ${h.idHallazgo}`);
            }
            if (!lista.length) return;

            if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
                window.PibrisaUI.openPhotoViewer(lista, idxInicial, titulos[idxInicial] || `Evidencia — ${h.idHallazgo}`, {
                    icon: 'fas fa-images',
                    titles: titulos
                });
            }
        }

        async function eliminarHallazgoConfirm(idHallazgo) {
            const res = await Swal.fire({
                title: `¿Eliminar hallazgo ${idHallazgo}?`,
                text: 'Esta acción eliminará el ticket de seguimiento de la hoja de hallazgos.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Sí, eliminar',
                cancelButtonText: 'Cancelar',
                confirmButtonColor: '#dc2626'
            });
            if (!res.isConfirmed) return;

            const proyecto = document.getElementById('filtroProyecto').value;
            showLoading();
            try {
                const resp = await fetch(URL_SCRIPT_GOOGLE, {
                    method: 'POST',
                    body: JSON.stringify({
                        action: 'eliminarHallazgo',
                        proyecto: proyecto,
                        ...getAuthPayload(proyecto),
                        idHallazgo: idHallazgo
                    })
                }).then(r => r.json());
                hideLoading();
                if (resp.status === 'success') {
                    await cargarHallazgos(true);
                    Swal.fire({ icon: 'success', title: 'Hallazgo eliminado', toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });
                } else {
                    Swal.fire('Error', resp.message || 'No se pudo eliminar.', 'error');
                }
            } catch (e) {
                hideLoading();
                Swal.fire('Error', 'Error de conexión.', 'error');
            }
        }

        // =========================================================
        // COMPARTIR EVIDENCIA DE HALLAZGO COMO ARCHIVO DE IMAGEN
        // =========================================================

        async function obtenerFotosHallazgoBase64(proyecto, urls) {
            const limpias = (urls || []).filter(Boolean);
            if (!limpias.length) return {};
            try {
                const respImg = await fetch(URL_SCRIPT_GOOGLE, {
                    method: 'POST',
                    body: JSON.stringify({
                        action: 'obtenerFotosBase64',
                        proyecto: proyecto,
                        ...getAuthPayload(proyecto),
                        urls: limpias
                    })
                }).then(r => r.json());
                if (respImg.status === 'success' && respImg.data && respImg.data.base64Map) {
                    return respImg.data.base64Map;
                }
            } catch (errImg) {
                console.warn('No se pudieron descargar fotos de Drive:', errImg);
            }
            return {};
        }

        function cargarImagenCanvas(src) {
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = src;
            });
        }

        function envolverTextoCanvas(ctx, texto, maxWidth, maxLines = 3) {
            const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean);
            if (!palabras.length) return [];
            const lineas = [];
            let actual = palabras[0];
            for (let i = 1; i < palabras.length; i++) {
                const prueba = actual + ' ' + palabras[i];
                if (ctx.measureText(prueba).width <= maxWidth) {
                    actual = prueba;
                } else {
                    lineas.push(actual);
                    actual = palabras[i];
                    if (lineas.length >= maxLines - 1) break;
                }
            }
            if (lineas.length < maxLines) lineas.push(actual);
            return lineas;
        }

        async function construirArchivoImagenHallazgo(h, proyecto, fotoAntesB64, fotoDespuesB64) {
            const esComparativo = Boolean(fotoAntesB64 && fotoDespuesB64);
            let imgAntes = null;
            let imgDespues = null;
            if (fotoAntesB64) { try { imgAntes = await cargarImagenCanvas(fotoAntesB64); } catch (e) {} }
            if (fotoDespuesB64) { try { imgDespues = await cargarImagenCanvas(fotoDespuesB64); } catch (e) {} }

            const W = esComparativo ? 1280 : 1080;
            const pad = 34;
            const headerH = 88;
            const footerH = h.accionCorrectiva ? 255 : 220;
            const bodyH = esComparativo
                ? 560
                : (imgAntes || imgDespues
                    ? Math.min(880, Math.max(460, Math.round((W - pad * 2) * ((imgAntes || imgDespues).height / (imgAntes || imgDespues).width))))
                    : 240);
            const H = headerH + bodyH + pad + footerH;

            const canvas = document.createElement('canvas');
            canvas.width = W;
            canvas.height = H;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, W, H);

            // Encabezado
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(0, 0, W, headerH);
            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
            ctx.fillText(esComparativo ? `ANTES VS. DESPUÉS · ${h.idHallazgo || ''}` : `EVIDENCIA DE HALLAZGO · ${h.idHallazgo || ''}`, pad, 42);
            ctx.fillStyle = '#94a3b8';
            ctx.font = '21px "Segoe UI", Arial, sans-serif';
            const ubicStr = [proyecto, h.ubicacion, h.subUbicacion].filter(Boolean).join(' · ');
            ctx.fillText(ubicStr.slice(0, 74), pad, 72);

            const badgeColor = h.estado === 'Cerrado' ? '#16a34a' : (h.prioridad === 'Crítica' ? '#dc2626' : '#d97706');
            const badgeText = h.estado === 'Cerrado' ? 'CERRADO' : (h.prioridad || 'Media').toUpperCase();
            ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
            const bw = ctx.measureText(badgeText).width + 32;
            ctx.fillStyle = badgeColor;
            ctx.fillRect(W - pad - bw, 24, bw, 40);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(badgeText, W - pad - bw + 16, 51);

            const boxY = headerH + 18;
            if (esComparativo) {
                const gap = 20;
                const colW = Math.floor((W - pad * 2 - gap) / 2);
                const drawPanel = (x, label, color, img) => {
                    ctx.fillStyle = '#1e293b';
                    ctx.fillRect(x, boxY, colW, bodyH);
                    ctx.fillStyle = color;
                    ctx.fillRect(x, boxY, colW, 42);
                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText(label, x + colW / 2, boxY + 28);
                    ctx.textAlign = 'left';
                    if (img) {
                        const availH = bodyH - 54;
                        const availW = colW - 16;
                        const scale = Math.min(availW / img.width, availH / img.height);
                        const dw = Math.round(img.width * scale);
                        const dh = Math.round(img.height * scale);
                        ctx.drawImage(img, x + 8 + Math.round((availW - dw) / 2), boxY + 48 + Math.round((availH - dh) / 2), dw, dh);
                    }
                };
                drawPanel(pad, 'EVIDENCIA ANTES', '#dc2626', imgAntes);
                drawPanel(pad + colW + gap, 'EVIDENCIA DESPUÉS', '#16a34a', imgDespues);
            } else {
                const boxW = W - pad * 2;
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(pad, boxY, boxW, bodyH);
                const unicaImg = imgDespues || imgAntes;
                if (unicaImg) {
                    const scale = Math.min(boxW / unicaImg.width, bodyH / unicaImg.height);
                    const dw = Math.round(unicaImg.width * scale);
                    const dh = Math.round(unicaImg.height * scale);
                    ctx.drawImage(unicaImg, pad + Math.round((boxW - dw) / 2), boxY + Math.round((bodyH - dh) / 2), dw, dh);
                } else {
                    ctx.fillStyle = '#94a3b8';
                    ctx.font = '600 24px "Segoe UI", Arial, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('Hallazgo sin fotografía adjunta', W / 2, boxY + bodyH / 2);
                    ctx.textAlign = 'left';
                }
            }

            const footY = boxY + bodyH + 18;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(0, footY, W, H - footY);

            ctx.fillStyle = '#60a5fa';
            ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
            ctx.fillText(`ÁREA: ${(h.area || 'General').toUpperCase()}`, pad, footY + 36);

            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 25px "Segoe UI", Arial, sans-serif';
            const qLines = envolverTextoCanvas(ctx, h.hallazgo || 'Hallazgo', W - pad * 2, 2);
            qLines.forEach((l, li) => ctx.fillText(l, pad, footY + 72 + li * 32));

            let ny = footY + 72 + qLines.length * 32 + 6;
            if (h.observacion) {
                ctx.fillStyle = '#cbd5e1';
                ctx.font = '20px "Segoe UI", Arial, sans-serif';
                const oLines = envolverTextoCanvas(ctx, `Detalle: ${h.observacion}`, W - pad * 2, 2);
                oLines.forEach((l, li) => ctx.fillText(l, pad, ny + li * 26));
                ny += oLines.length * 26 + 6;
            }
            if (h.accionCorrectiva) {
                ctx.fillStyle = '#4ade80';
                ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
                const aLines = envolverTextoCanvas(ctx, `Corrección: ${h.accionCorrectiva}`, W - pad * 2, 2);
                aLines.forEach((l, li) => ctx.fillText(l, pad, ny + li * 26));
            }

            ctx.fillStyle = '#94a3b8';
            ctx.font = '19px "Segoe UI", Arial, sans-serif';
            const metaLine = `Estado: ${h.estado || 'Abierto'}  |  Límite: ${h.fechaLimite || 'Sin fecha'}${h.responsable ? '  |  Resp: ' + h.responsable : ''}`;
            ctx.fillText(metaLine.slice(0, 96), pad, H - 22);

            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
            const nombre = `${(h.idHallazgo || 'Hallazgo').replace(/[^a-zA-Z0-9_-]/g, '_')}_Evidencia.jpg`;
            return new File([blob], nombre, { type: 'image/jpeg' });
        }

        async function compartirImagenHallazgoPorId(idHallazgo) {
            const h = datosHallazgosGlobal.find(x => x.idHallazgo === idHallazgo);
            if (!h) return;
            const proyecto = document.getElementById('filtroProyecto').value || 'Proyecto';

            showLoading();
            try {
                const urls = [];
                if (h.fotoAntesUrl) urls.push(h.fotoAntesUrl);
                if (h.fotoDespuesUrl) urls.push(h.fotoDespuesUrl);
                const base64Map = await obtenerFotosHallazgoBase64(proyecto, urls);
                const fotoAntesB64 = h.fotoAntesUrl ? (base64Map[h.fotoAntesUrl] || '') : '';
                const fotoDespuesB64 = h.fotoDespuesUrl ? (base64Map[h.fotoDespuesUrl] || '') : '';

                const file = await construirArchivoImagenHallazgo(h, proyecto, fotoAntesB64, fotoDespuesB64);
                hideLoading();

                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        files: [file],
                        title: `Evidencia ${h.idHallazgo || ''} — ${proyecto}`
                    });
                } else {
                    const url = URL.createObjectURL(file);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = file.name;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    setTimeout(() => URL.revokeObjectURL(url), 4000);
                    Swal.fire({
                        icon: 'success',
                        title: 'Imagen descargada',
                        text: 'La evidencia en imagen está lista para compartir por WhatsApp.',
                        toast: true, position: 'top-end', showConfirmButton: false, timer: 2800
                    });
                }
            } catch (err) {
                hideLoading();
                if (err && err.name !== 'AbortError') {
                    console.error(err);
                    Swal.fire('Error', 'No se pudo generar la imagen de evidencia.', 'error');
                }
            }
        }

        // =========================================================
        // PDF ANTES VS. DESPUÉS (VISTA PREVIA PDF.JS + DESCARGA)
        // =========================================================

        function verPDFHallazgoPorId(idHallazgo) {
            const h = datosHallazgosGlobal.find(x => x.idHallazgo === idHallazgo);
            if (h) generarPDFCierreHallazgo(h, 'preview');
        }

        function descargarPDFHallazgoPorId(idHallazgo) {
            const h = datosHallazgosGlobal.find(x => x.idHallazgo === idHallazgo);
            if (h) generarPDFCierreHallazgo(h, 'download');
        }

        async function renderizarPdfEnVisorModal(doc, titulo, nombreArchivo) {
            const body = document.getElementById('pdfModalBody');
            const titleEl = document.getElementById('modalPdfTitle');
            const btnDesc = document.getElementById('btnDescargarPdfModal');
            if (titleEl) titleEl.innerHTML = `<i class="fas fa-file-pdf me-2"></i>${escapeHtml(titulo)}`;
            pdfDescargaActualFn = () => doc.save(nombreArchivo);
            if (btnDesc) btnDesc.style.display = 'inline-flex';

            if (!body) return;
            body.innerHTML = '<div class="pdf-canvas-scroller" id="pdfCanvasScroller"><div class="text-white small p-4"><i class="fas fa-spinner fa-spin me-2"></i>Renderizando vista previa...</div></div>';
            modalPDF.show();

            if (window.pdfjsLib) {
                try {
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
                    const pdfBytes = new Uint8Array(doc.output('arraybuffer'));
                    const pdfDoc = await window.pdfjsLib.getDocument({ data: pdfBytes }).promise;
                    const scroller = document.getElementById('pdfCanvasScroller');
                    if (!scroller) return;
                    scroller.innerHTML = '';

                    const maxW = Math.min(880, Math.max(320, window.innerWidth - 40));
                    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
                        const page = await pdfDoc.getPage(pageNum);
                        const baseVp = page.getViewport({ scale: 1 });
                        const scale = (maxW / baseVp.width) * Math.min(window.devicePixelRatio || 1, 2);
                        const viewport = page.getViewport({ scale });

                        const canvas = document.createElement('canvas');
                        canvas.width = viewport.width;
                        canvas.height = viewport.height;
                        canvas.style.width = `${Math.round(maxW)}px`;
                        const ctx = canvas.getContext('2d');
                        await page.render({ canvasContext: ctx, viewport }).promise;
                        scroller.appendChild(canvas);
                    }
                    return;
                } catch (errPdf) {
                    console.warn('Error renderizando con pdf.js, usando visor alternativo:', errPdf);
                }
            }

            // Respaldo iframe blob URL
            const blobUrl = URL.createObjectURL(doc.output('blob'));
            body.innerHTML = '';
            const iframe = document.createElement('iframe');
            iframe.id = 'iframePDF';
            iframe.className = 'modal-pdf-iframe';
            iframe.src = blobUrl;
            body.appendChild(iframe);
        }

        async function generarPDFCierreHallazgo(h, modo = 'preview') {
            if (!window.jspdf || !window.jspdf.jsPDF) {
                Swal.fire('Cargando librería', 'Espera un momento mientras termina de cargar el generador de PDF.', 'info');
                return;
            }
            const proyecto = document.getElementById('filtroProyecto').value || 'Proyecto';
            showLoading();

            try {
                const urlsDrive = [];
                if (h.fotoAntesUrl) urlsDrive.push(h.fotoAntesUrl);
                if (h.fotoDespuesUrl) urlsDrive.push(h.fotoDespuesUrl);

                const base64Map = await obtenerFotosHallazgoBase64(proyecto, urlsDrive);

                const { jsPDF } = window.jspdf;
                const doc = new jsPDF('p', 'pt', 'letter');
                const pageW = doc.internal.pageSize.width;
                const margin = 40;
                const contentW = pageW - margin * 2;
                let y = 40;

                // Encabezado ejecutivo
                doc.setFillColor(30, 41, 59);
                doc.roundedRect(margin, y, contentW, 56, 6, 6, 'F');
                doc.setTextColor(255, 255, 255);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(15);
                doc.text('COMPROBANTE DE SEGUIMIENTO DE HALLAZGO', margin + 16, y + 24);
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(10);
                doc.text(`Pisos Brillantes  |  Proyecto: ${proyecto}`, margin + 16, y + 42);

                doc.setFont('helvetica', 'bold');
                doc.setFontSize(12);
                doc.text(h.idHallazgo || 'HAL', pageW - margin - 16, y + 25, { align: 'right' });
                doc.setFontSize(10);
                doc.text(`Estado: ${(h.estado || 'Abierto').toUpperCase()}`, pageW - margin - 16, y + 42, { align: 'right' });
                y += 72;

                // Ficha de metadatos
                doc.setTextColor(15, 23, 42);
                doc.autoTable({
                    startY: y,
                    margin: { left: margin, right: margin },
                    theme: 'grid',
                    styles: { fontSize: 9.5, cellPadding: 6, textColor: [30, 41, 59] },
                    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
                    body: [
                        ['Ubicación', `${h.ubicacion || '—'}${h.subUbicacion ? ' / ' + h.subUbicacion : ''}`, 'Área', h.area || 'General'],
                        ['Reportado por', h.supervisor || '—', 'Fecha Detección', `${h.fechaCreacion || '—'} ${h.hora || ''}`.trim()],
                        ['Responsable', h.responsable || 'Sin asignar', 'Prioridad / Límite', `${h.prioridad || 'Media'} · ${h.fechaLimite || '—'}`],
                        ['Cerrado por', h.cerradoPor || '—', 'Cierre / Tiempo', h.fechaCierre ? `${h.fechaCierre}${h.horasResolucion !== null ? ` (${h.horasResolucion} hrs)` : ''}` : 'Pendiente']
                    ],
                    columnStyles: {
                        0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 95 },
                        2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 105 }
                    }
                });
                y = doc.lastAutoTable.finalY + 14;

                // Descripción del hallazgo
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(10.5);
                doc.text('Descripción del Hallazgo:', margin, y);
                y += 14;
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(10);
                const descLines = doc.splitTextToSize(`${h.hallazgo || '—'}${h.observacion ? '\nObservación: ' + h.observacion : ''}`, contentW);
                doc.text(descLines, margin, y);
                y += descLines.length * 13 + 14;

                // Comparativo visual Antes vs. Después
                const colGap = 16;
                const colW = (contentW - colGap) / 2;
                const imgBoxH = 215;

                const drawEvidencePanel = (x, label, colorRgb, base64Src) => {
                    doc.setDrawColor(203, 213, 225);
                    doc.setFillColor(248, 250, 252);
                    doc.roundedRect(x, y, colW, imgBoxH + 26, 5, 5, 'FD');

                    doc.setFillColor(colorRgb[0], colorRgb[1], colorRgb[2]);
                    doc.rect(x, y, colW, 24, 'F');
                    doc.setTextColor(255, 255, 255);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(10);
                    doc.text(label, x + colW / 2, y + 16, { align: 'center' });

                    if (base64Src) {
                        try {
                            const fmt = base64Src.includes('image/png') ? 'PNG' : 'JPEG';
                            doc.addImage(base64Src, fmt, x + 8, y + 32, colW - 16, imgBoxH - 12, undefined, 'FAST');
                        } catch (e) {
                            doc.setTextColor(100, 116, 139);
                            doc.setFont('helvetica', 'normal');
                            doc.text('No se pudo incrustar la imagen', x + colW / 2, y + 130, { align: 'center' });
                        }
                    } else {
                        doc.setTextColor(100, 116, 139);
                        doc.setFont('helvetica', 'normal');
                        doc.setFontSize(9.5);
                        doc.text('Sin fotografía registrada', x + colW / 2, y + 130, { align: 'center' });
                    }
                };

                const fotoAntesB64 = h.fotoAntesUrl ? (base64Map[h.fotoAntesUrl] || '') : '';
                const fotoDespuesB64 = h.fotoDespuesUrl ? (base64Map[h.fotoDespuesUrl] || '') : '';

                drawEvidencePanel(margin, 'EVIDENCIA ANTES', [220, 38, 38], fotoAntesB64);
                drawEvidencePanel(margin + colW + colGap, 'EVIDENCIA DESPUÉS (CIERRE)', [22, 163, 74], fotoDespuesB64);
                y += imgBoxH + 44;

                // Acción correctiva
                doc.setTextColor(15, 23, 42);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(10.5);
                doc.text('Acción Correctiva Realizada:', margin, y);
                y += 14;
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(10);
                const accLines = doc.splitTextToSize(h.accionCorrectiva || 'Pendiente de documentar.', contentW);
                doc.text(accLines, margin, y);

                // Pie de página
                const pageH = doc.internal.pageSize.height;
                doc.setDrawColor(226, 232, 240);
                doc.line(margin, pageH - 36, pageW - margin, pageH - 36);
                doc.setFontSize(8.5);
                doc.setTextColor(100, 116, 139);
                doc.text(`Generado desde Sistema de Gestión Pisos Brillantes · ${new Date().toLocaleDateString('es-ES')}`, margin, pageH - 22);
                doc.text(h.idHallazgo || '', pageW - margin, pageH - 22, { align: 'right' });

                const nombreArchivo = `${h.idHallazgo || 'Hallazgo'}_Antes_Despues_${proyecto.replace(/\s+/g, '_')}.pdf`;
                hideLoading();

                if (modo === 'download') {
                    doc.save(nombreArchivo);
                } else {
                    await renderizarPdfEnVisorModal(doc, `Comprobante Antes vs. Después — ${h.idHallazgo || ''}`, nombreArchivo);
                }
            } catch (err) {
                hideLoading();
                console.error(err);
                Swal.fire('Error', 'No se pudo generar el PDF comparativo.', 'error');
            }
        }


