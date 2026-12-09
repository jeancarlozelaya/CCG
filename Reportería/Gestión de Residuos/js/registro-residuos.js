        // ========== CONFIGURACIÓN GENERAL ==========
        const SCRIPT_URL_RESIDUOS = window.PIBRISA_ENDPOINTS.RESIDUOS_REGISTRO;
        const SCRIPT_URL_RECOLECCION = window.PIBRISA_ENDPOINTS.RESIDUOS_RECOLECCION;
        const SCRIPT_URL_DEVOLUCION = window.PIBRISA_ENDPOINTS.RESIDUOS_DEVOLUCION;


        let tipoUbicacionSeleccionado = "edificio";
        let localSeleccionado = "";
        let datosResiduos = [];
        let datosRecoleccion = [];
        let datosDevolucion = [];
        let tipoResiduoSeleccionado = "Común";
        let clasificacionSeleccionada = "Orgánico";
        let estadoFisicoSeleccionado = "Sólido";
        let edificioSeleccionado = "";
        let registroEnEdicion = null;
        let responsableActual = null;
        let modoEspecialResiduos = true;
        let pestañaActiva = 'residuos';
        let tiposResiduoRecoleccion = [];
        let destinoSeleccionado = "";
        let isOnline = navigator.onLine;
        let sincronizando = false;

        // Variables para Devolución
        let tipoResiduoDevolucion = "Común";
        let clasificacionDevolucion = "Orgánico";
        let estadoFisicoDevolucion = "Sólido";
        let destinoDevolucion = "Operadora";
        let destinoOtroTexto = "";

        // ========== FUNCIÓN PARA GENERAR ID ÚNICO CON RESPONSABLE ==========
        function generarIDUnico() {
            const timestamp = new Date().getTime();
            const random = Math.random().toString(36).substring(2, 10);
            const hash = Math.random().toString(36).substring(2, 6);
            const responsable = responsableActual ? responsableActual.replace(/\s+/g, '_').substring(0, 20) : 'anonimo';
            return `${timestamp}-${random}-${hash}-${responsable}`;
        }

        // ========== FUNCIONES DE INICIALIZACIÓN ==========
        document.addEventListener('DOMContentLoaded', async function() {
            try {
                if (window.PibrisaAuth) {
                    const sesion = await window.PibrisaAuth.obtenerSesion();
                    if (sesion && sesion.identidad && sesion.sessionToken) {
                        modoEspecialResiduos = window.PibrisaAuth.isMasterSession(sesion);
                        if (!modoEspecialResiduos && sesion.nombre) {
                            responsableActual = String(sesion.nombre).trim();
                        }
                    }
                }
            } catch (e) {}
            
            actualizarEstadoConexion();
            cargarResponsable();
            inicializarFechas();
            cargarDatosLocales();
            cargarUltimaSeleccion();
            actualizarContadores();
            configurarEventos();
            
            document.addEventListener('contextmenu', function(e) {
                e.preventDefault();
            });

            document.addEventListener('selectstart', function(e) {
                e.preventDefault();
            });

        });

        function inicializarFechas() {
            var today = new Date();
            var dd = String(today.getDate()).padStart(2, '0');
            var mm = String(today.getMonth() + 1).padStart(2, '0');
            var yyyy = today.getFullYear();
            document.getElementById("fecha-residuos").value = dd + '/' + mm + '/' + yyyy;
            document.getElementById("fecha-devolucion").value = dd + '/' + mm + '/' + yyyy;
            
            var year = today.getFullYear();
            var month = String(today.getMonth() + 1).padStart(2, '0');
            var day = String(today.getDate()).padStart(2, '0');
            document.getElementById("fecha-recoleccion").value = year + '-' + month + '-' + day;
        }

        function cambiarTab(tab) {
            pestañaActiva = tab;
            
            document.getElementById('tab-residuos').classList.remove('active');
            document.getElementById('tab-recoleccion').classList.remove('active');
            document.getElementById('tab-devolucion').classList.remove('active');
            document.getElementById(`tab-${tab}`).classList.add('active');
            
            document.getElementById('tab-content-residuos').classList.remove('active');
            document.getElementById('tab-content-recoleccion').classList.remove('active');
            document.getElementById('tab-content-devolucion').classList.remove('active');
            document.getElementById(`tab-content-${tab}`).classList.add('active');
            
            actualizarBadgeNotificacion();
        }

        function cargarDatosLocales() {
            let datosGuardadosResiduos = localStorage.getItem('registrosResiduos');
            if (datosGuardadosResiduos) {
                datosResiduos = JSON.parse(datosGuardadosResiduos);
            }
            
            let datosGuardadosRecoleccion = localStorage.getItem('registrosRecoleccion');
            if (datosGuardadosRecoleccion) {
                datosRecoleccion = JSON.parse(datosGuardadosRecoleccion);
            }

            let datosGuardadosDevolucion = localStorage.getItem('registrosDevolucion');
            if (datosGuardadosDevolucion) {
                datosDevolucion = JSON.parse(datosGuardadosDevolucion);
            }
        }

        function guardarDatosResiduos() {
            localStorage.setItem('registrosResiduos', JSON.stringify(datosResiduos));
        }

        function guardarDatosRecoleccion() {
            localStorage.setItem('registrosRecoleccion', JSON.stringify(datosRecoleccion));
        }

        function guardarDatosDevolucion() {
            localStorage.setItem('registrosDevolucion', JSON.stringify(datosDevolucion));
        }

        function actualizarContadores() {
            actualizarBadgeNotificacion();
            const btnSincronizar = document.getElementById('btn-sincronizar');
            if (btnSincronizar && document.getElementById('modal-registros').style.display === 'flex') {
                actualizarEstadoBotonSincronizar();
            }
        }

        function actualizarBadgeNotificacion() {
            const badge = document.getElementById('notification-badge');
            let cantidad = 0;
            
            if (pestañaActiva === 'residuos') {
                cantidad = datosResiduos.length;
            } else if (pestañaActiva === 'recoleccion') {
                cantidad = datosRecoleccion.length;
            } else {
                cantidad = datosDevolucion.length;
            }
            
            if (cantidad > 0) {
                badge.style.display = 'flex';
                badge.textContent = cantidad > 99 ? '99+' : cantidad;
            } else {
                badge.style.display = 'none';
            }
        }

function cargarUltimaSeleccion() {
    // Primero, ocultar ambos contenedores
    document.getElementById('edificios-container').style.display = 'none';
    document.getElementById('locales-container').style.display = 'none';
    
    // Limpiar selecciones activas de ambos grupos
    $('#edificio-group button').removeClass('active');
    $('#local-group button').removeClass('active');
    $('#tipo-ubicacion-group button').removeClass('active');
    
    // Cargar tipo de ubicación
    let ultimoTipoUbicacion = localStorage.getItem('ultimoTipoUbicacion');
    
    // Si no hay tipo guardado, usar 'edificio' por defecto
    if (!ultimoTipoUbicacion) {
        ultimoTipoUbicacion = 'edificio';
    }
    
    // Activar el botón correspondiente
    $(`#tipo-ubicacion-group button[data-value="${ultimoTipoUbicacion}"]`).addClass('active');
    tipoUbicacionSeleccionado = ultimoTipoUbicacion;
    
    // Mostrar el contenedor correcto
    if (ultimoTipoUbicacion === 'edificio') {
        document.getElementById('edificios-container').style.display = 'block';
        document.getElementById('locales-container').style.display = 'none';
        
        // Cargar edificio guardado
        let ultimoEdificio = localStorage.getItem('ultimoEdificio');
        if (ultimoEdificio) {
            const botonEdificio = $(`#edificio-group button[data-value="${ultimoEdificio}"]`);
            if (botonEdificio.length) {
                botonEdificio.addClass('active');
                edificioSeleccionado = ultimoEdificio;
            }
        }
        localSeleccionado = "";
        
    } else {
        document.getElementById('edificios-container').style.display = 'none';
        document.getElementById('locales-container').style.display = 'block';
        
        // Cargar local comercial guardado
        let ultimoLocal = localStorage.getItem('ultimoLocal');
        if (ultimoLocal) {
            const botonLocal = $(`#local-group button[data-value="${ultimoLocal}"]`);
            if (botonLocal.length) {
                botonLocal.addClass('active');
                localSeleccionado = ultimoLocal;
            }
        }
        edificioSeleccionado = "";
    }
    
    verificarFormularioResiduos();
}

function mostrarContenedorCorrecto(tipo) {
    if (tipo === 'edificio') {
        document.getElementById('edificios-container').style.display = 'block';
        document.getElementById('locales-container').style.display = 'none';
        // Solo resetear locales, mantener edificio si existe
        $('#local-group button').removeClass('active');
        localSeleccionado = "";
        
        // Si hay un edificio seleccionado, asegurar que esté activo
        if (edificioSeleccionado) {
            $(`#edificio-group button[data-value="${edificioSeleccionado}"]`).addClass('active');
        }
    } else {
        document.getElementById('edificios-container').style.display = 'none';
        document.getElementById('locales-container').style.display = 'block';
        // Solo resetear edificios, mantener local si existe
        $('#edificio-group button').removeClass('active');
        edificioSeleccionado = "";
        
        // Si hay un local seleccionado, asegurar que esté activo
        if (localSeleccionado) {
            $(`#local-group button[data-value="${localSeleccionado}"]`).addClass('active');
        }
    }
}


function guardarUltimaSeleccion() {
    // Guardar el tipo de ubicación
    if (tipoUbicacionSeleccionado) {
        localStorage.setItem('ultimoTipoUbicacion', tipoUbicacionSeleccionado);
    }
    
    // Guardar la selección correspondiente sin limpiar la otra
    if (tipoUbicacionSeleccionado === 'edificio') {
        if (edificioSeleccionado) {
            localStorage.setItem('ultimoEdificio', edificioSeleccionado);
        } else {
            // Si no hay edificio seleccionado, mantener el último guardado
            // No lo borramos
        }
    } else {
        if (localSeleccionado) {
            localStorage.setItem('ultimoLocal', localSeleccionado);
        } else {
            // Si no hay local seleccionado, mantener el último guardado
            // No lo borramos
        }
    }
}


function resetearSeleccionesUbicacion() {
    // Obtener el tipo de ubicación actual
    const tipoActual = tipoUbicacionSeleccionado;
    
    // Si no hay tipo seleccionado, usar 'edificio' por defecto
    if (!tipoActual) {
        tipoUbicacionSeleccionado = 'edificio';
    }
    
    // Limpiar selecciones activas de los botones de ubicación
    $('#edificio-group button').removeClass('active');
    $('#local-group button').removeClass('active');
    
    // Resetear las variables de selección
    edificioSeleccionado = "";
    localSeleccionado = "";
    
    // Mostrar el contenedor correcto
    if (tipoUbicacionSeleccionado === 'edificio') {
        document.getElementById('edificios-container').style.display = 'block';
        document.getElementById('locales-container').style.display = 'none';
        // No limpiar el tipo de ubicación, mantenerlo
        $('#tipo-ubicacion-group button').removeClass('active');
        $(`#tipo-ubicacion-group button[data-value="edificio"]`).addClass('active');
    } else {
        document.getElementById('edificios-container').style.display = 'none';
        document.getElementById('locales-container').style.display = 'block';
        $('#tipo-ubicacion-group button').removeClass('active');
        $(`#tipo-ubicacion-group button[data-value="local"]`).addClass('active');
    }
    
    // NO limpiar localStorage, mantener las últimas selecciones guardadas
    // Pero actualizar el tipo de ubicación guardado
    localStorage.setItem('ultimoTipoUbicacion', tipoUbicacionSeleccionado);
    
    verificarFormularioResiduos();
}



        function resetearSeleccionesResiduos() {
            $('#tipo-residuo-residuos button').removeClass('active');
            $('#tipo-residuo-residuos button[data-value="Común"]').addClass('active');
            tipoResiduoSeleccionado = "Común";
            
            $('#clasificacion-residuos button').removeClass('active');
            $('#clasificacion-residuos button[data-value="Orgánico"]').addClass('active');
            clasificacionSeleccionada = "Orgánico";
            
            $('#estado-fisico-residuos button').removeClass('active');
            $('#estado-fisico-residuos button[data-value="Sólido"]').addClass('active');
            estadoFisicoSeleccionado = "Sólido";
        }

        function resetearSeleccionesDevolucion() {
            $('#tipo-residuo-devolucion button').removeClass('active');
            $('#tipo-residuo-devolucion button[data-value="Común"]').addClass('active');
            tipoResiduoDevolucion = "Común";
            
            $('#clasificacion-devolucion button').removeClass('active');
            $('#clasificacion-devolucion button[data-value="Orgánico"]').addClass('active');
            clasificacionDevolucion = "Orgánico";
            
            $('#estado-fisico-devolucion button').removeClass('active');
            $('#estado-fisico-devolucion button[data-value="Sólido"]').addClass('active');
            estadoFisicoDevolucion = "Sólido";
            
            $('#destino-devolucion button').removeClass('active');
            $('#destino-devolucion button[data-value="Operadora"]').addClass('active');
            destinoDevolucion = "Operadora";
            $('#destino-otro-container').hide();
            $('#destino-otro-input').val('');
            destinoOtroTexto = "";
        }

function configurarEventos() {
    // Eventos para el selector de tipo de ubicación
    $('#tipo-ubicacion-group button').on('click', function() {
        $('#tipo-ubicacion-group button').removeClass('active');
        $(this).addClass('active');
        tipoUbicacionSeleccionado = $(this).data('value');
        mostrarContenedorCorrecto(tipoUbicacionSeleccionado);
        guardarUltimaSeleccion();
        verificarFormularioResiduos();
    });

    // Eventos para Edificios
    $('#edificio-group button').on('click', function() {
        $('#edificio-group button').removeClass('active');
        $(this).addClass('active');
        edificioSeleccionado = $(this).data('value');
        guardarUltimaSeleccion();
        verificarFormularioResiduos();
    });

    // Eventos para Locales Comerciales
    $('#local-group button').on('click', function() {
        $('#local-group button').removeClass('active');
        $(this).addClass('active');
        localSeleccionado = $(this).data('value');
        guardarUltimaSeleccion();
        verificarFormularioResiduos();
    });

    // Eventos para Residuos
    $('#tipo-residuo-residuos button').on('click', function() {
        $('#tipo-residuo-residuos button').removeClass('active');
        $(this).addClass('active');
        tipoResiduoSeleccionado = $(this).data('value');
        verificarFormularioResiduos();
    });

    $('#clasificacion-residuos button').on('click', function() {
        $('#clasificacion-residuos button').removeClass('active');
        $(this).addClass('active');
        clasificacionSeleccionada = $(this).data('value');
        verificarFormularioResiduos();
    });

    $('#estado-fisico-residuos button').on('click', function() {
        $('#estado-fisico-residuos button').removeClass('active');
        $(this).addClass('active');
        estadoFisicoSeleccionado = $(this).data('value');
        verificarFormularioResiduos();
    });

    $("#cantidad-residuos").on("change input", verificarFormularioResiduos);

    // Eventos para Recolección
    $('#tipo-residuo-recoleccion button').on('click', function() {
        $(this).toggleClass('selected');
        actualizarTiposSeleccionados();
        verificarFormularioRecoleccion();
    });
    
    $("#fecha-recoleccion").on("change", verificarFormularioRecoleccion);
    
    $('#destino-recoleccion button').on('click', function() {
        if (!$(this).prop('disabled')) {
            $('#destino-recoleccion button').removeClass('active');
            $(this).addClass('active');
            destinoSeleccionado = $(this).data('value');
            verificarFormularioRecoleccion();
        }
    });

    // Eventos para Devolución
    $('#tipo-residuo-devolucion button').on('click', function() {
        $('#tipo-residuo-devolucion button').removeClass('active');
        $(this).addClass('active');
        tipoResiduoDevolucion = $(this).data('value');
        verificarFormularioDevolucion();
    });

    $('#clasificacion-devolucion button').on('click', function() {
        $('#clasificacion-devolucion button').removeClass('active');
        $(this).addClass('active');
        clasificacionDevolucion = $(this).data('value');
        verificarFormularioDevolucion();
    });

    $('#estado-fisico-devolucion button').on('click', function() {
        $('#estado-fisico-devolucion button').removeClass('active');
        $(this).addClass('active');
        estadoFisicoDevolucion = $(this).data('value');
        verificarFormularioDevolucion();
    });

    $('#destino-devolucion button').on('click', function() {
        $('#destino-devolucion button').removeClass('active');
        $(this).addClass('active');
        destinoDevolucion = $(this).data('value');
        
        if (destinoDevolucion === 'Otro') {
            $('#destino-otro-container').show();
            $('#destino-otro-input').focus();
        } else {
            $('#destino-otro-container').hide();
            $('#destino-otro-input').val('');
            destinoOtroTexto = "";
        }
        verificarFormularioDevolucion();
    });

    $('#destino-otro-input').on('input', function() {
        destinoOtroTexto = $(this).val().trim();
        verificarFormularioDevolucion();
    });

    $("#cantidad-devolucion").on("change input", verificarFormularioDevolucion);
}


        // ========== VALIDACIONES DE FORMULARIOS ==========
function verificarFormularioResiduos() {
    let cantidad = $("#cantidad-residuos").val();
    let ubicacionValida = false;
    
    if (tipoUbicacionSeleccionado === 'edificio') {
        ubicacionValida = edificioSeleccionado !== "";
    } else {
        ubicacionValida = localSeleccionado !== "";
    }

    if (ubicacionValida && cantidad.trim() !== "" && parseFloat(cantidad) > 0) {
        $("#registrar-residuos").prop("disabled", false);
    } else {
        $("#registrar-residuos").prop("disabled", true);
    }
}

        function verificarFormularioRecoleccion() {
            let fecha = $("#fecha-recoleccion").val();
            let destinoValido = destinoSeleccionado && destinoSeleccionado.trim() !== "";

            const mezclaValida = !(tiposResiduoRecoleccion.includes('RPBI') && tiposResiduoRecoleccion.length > 1) &&
                                 !(tiposResiduoRecoleccion.includes('Común') && tiposResiduoRecoleccion.some(t => t !== 'Común'));

            if (fecha && tiposResiduoRecoleccion.length > 0 && destinoValido && mezclaValida) {
                $("#registrar-recoleccion").prop("disabled", false);
            } else {
                $("#registrar-recoleccion").prop("disabled", true);
            }
        }

        function verificarFormularioDevolucion() {
            let cantidad = $("#cantidad-devolucion").val();
            let destinoValido = false;

            if (destinoDevolucion === 'Operadora' || destinoDevolucion === 'PIBRISA') {
                destinoValido = true;
            } else if (destinoDevolucion === 'Otro') {
                destinoValido = destinoOtroTexto !== "";
            }

            if (cantidad.trim() !== "" && parseFloat(cantidad) > 0 && destinoValido) {
                $("#registrar-devolucion").prop("disabled", false);
            } else {
                $("#registrar-devolucion").prop("disabled", true);
            }
        }

        // ========== REGISTRO DE RESIDUOS ==========
function registrarEntradaResiduos() {
    let fecha = $('#fecha-residuos').val();
    let cantidad = parseFloat($('#cantidad-residuos').val());
    
    // Determinar qué ubicación usar
    let ubicacion = "";
    if (tipoUbicacionSeleccionado === 'edificio') {
        ubicacion = edificioSeleccionado;
    } else {
        ubicacion = localSeleccionado;
    }

    let registro = {
        id: generarIDUnico(),
        fecha: fecha,
        edificio: ubicacion,
        tipoResiduo: tipoResiduoSeleccionado,
        cantidad: cantidad,
        clasificacion: clasificacionSeleccionada,
        estadoFisico: estadoFisicoSeleccionado,
        timestamp: new Date().getTime(),
        syncAttempts: 0
    };

    if (registroEnEdicion !== null) {
        const index = datosResiduos.findIndex(r => r.id === registroEnEdicion.id);
        if (index !== -1) {
            datosResiduos[index] = registro;
            registroEnEdicion = null;
            localStorage.removeItem('registroEditando');
        }
    } else {
        datosResiduos.push(registro);
    }

    guardarDatosResiduos();
    actualizarContadores();

    Swal.fire({
        title: registroEnEdicion !== null ? 'Registro Actualizado' : 'Registro Exitoso',
        html: `
            <div style="text-align: center;">
                <p style="font-size: 1.1em; margin-bottom: 15px;">El registro se ha ${registroEnEdicion !== null ? 'actualizado' : 'guardado'} correctamente.</p>
                <p style="font-size: 0.9em; color: #7f8c8d;">Ubicación: ${ubicacion}</p>
                <p style="font-size: 0.9em; color: #7f8c8d;">Registros pendientes de sincronizar: ${datosResiduos.length}</p>
                <div style="color: #28a745; font-size: 2em;">
                    <i class="fas fa-check-circle"></i>
                </div>
            </div>
        `,
        icon: 'success',
        confirmButtonText: 'Aceptar',
        confirmButtonColor: '#28a745'
    }).then(() => {
        // Resetear solo los campos de residuo, NO la ubicación
        resetearSeleccionesResiduos();
        // Limpiar solo el campo de cantidad
        $('#cantidad-residuos').val('');
        $('#cantidad-residuos').focus();
        
        // Mantener la ubicación seleccionada, no la reseteamos
        // Solo aseguramos que el botón de ubicación correspondiente esté activo
        verificarFormularioResiduos();
    });
}


        // ========== REGISTRO DE RECOLECCIÓN ==========
        function actualizarTiposSeleccionados() {
            tiposResiduoRecoleccion = [];
            
            $('#tipo-residuo-recoleccion button.selected').each(function() {
                tiposResiduoRecoleccion.push($(this).data('value'));
            });
            
            const container = document.getElementById('tipos-seleccionados-container');
            const tagsContainer = document.getElementById('tipos-seleccionados-tags');
            
            if (tiposResiduoRecoleccion.length > 0) {
                container.style.display = 'flex';
                tagsContainer.innerHTML = '';
                
                tiposResiduoRecoleccion.forEach(tipo => {
                    const tag = document.createElement('span');
                    tag.className = 'tipo-tag';
                    tag.innerHTML = `${tipo} <i class="fas fa-times" onclick="eliminarTipoSeleccionado('${tipo}')"></i>`;
                    tagsContainer.appendChild(tag);
                });
            } else {
                container.style.display = 'none';
            }
            
            actualizarDestinosPermitidos();
        }

        function eliminarTipoSeleccionado(tipo) {
            $(`#tipo-residuo-recoleccion button[data-value="${tipo}"]`).removeClass('selected');
            actualizarTiposSeleccionados();
            actualizarDestinosPermitidos();
            verificarFormularioRecoleccion();
        }

        function actualizarDestinosPermitidos() {
            const botonesDestino = document.querySelectorAll('#destino-recoleccion button');
            const destinoAyuda = document.getElementById('destino-ayuda');
            const mensajeAyuda = document.getElementById('mensaje-ayuda');
            
            if (tiposResiduoRecoleccion.length === 0) {
                botonesDestino.forEach(btn => {
                    btn.disabled = false;
                    btn.classList.remove('active');
                });
                destinoSeleccionado = "";
                destinoAyuda.style.display = 'none';
                verificarFormularioRecoleccion();
                return;
            }
            
            const tieneComun = tiposResiduoRecoleccion.includes('Común');
            const tieneRPBI = tiposResiduoRecoleccion.includes('RPBI');
            const tieneReciclables = tiposResiduoRecoleccion.some(tipo => 
                ['Plástico', 'Aluminio', 'Cartón', 'Papel', 'Vidrio', 'Chatarra'].includes(tipo)
            );
            
            if (tieneComun && tiposResiduoRecoleccion.length === 1) {
                botonesDestino.forEach(btn => {
                    const valor = btn.dataset.value;
                    if (valor === 'Basurero Municipal') {
                        btn.disabled = false;
                    } else {
                        btn.disabled = true;
                        btn.classList.remove('active');
                    }
                });
                destinoAyuda.style.display = 'block';
                mensajeAyuda.textContent = 'Para residuos Común, el destino debe ser Basurero Municipal';
                
                if (destinoSeleccionado !== 'Basurero Municipal') {
                    destinoSeleccionado = '';
                }
            }
            else if (tieneRPBI) {
                if (tiposResiduoRecoleccion.length > 1) {
                    destinoAyuda.style.display = 'block';
                    mensajeAyuda.innerHTML = '<span style="color: #dc3545;"><i class="fas fa-exclamation-triangle"></i> Error: RPBI no puede combinarse con otros tipos de residuo</span>';
                    botonesDestino.forEach(btn => btn.disabled = true);
                    destinoSeleccionado = '';
                } else {
                    botonesDestino.forEach(btn => {
                        const valor = btn.dataset.value;
                        if (valor === 'Monsol') {
                            btn.disabled = false;
                        } else {
                            btn.disabled = true;
                            btn.classList.remove('active');
                        }
                    });
                    destinoAyuda.style.display = 'block';
                    mensajeAyuda.textContent = 'Para residuos RPBI, el destino debe ser Monsol';
                    
                    if (destinoSeleccionado !== 'Monsol') {
                        destinoSeleccionado = '';
                    }
                }
            }
            else if (tieneReciclables && !tieneComun && !tieneRPBI) {
                botonesDestino.forEach(btn => {
                    const valor = btn.dataset.value;
                    if (valor === 'Recacel') {
                        btn.disabled = false;
                    } else {
                        btn.disabled = true;
                        btn.classList.remove('active');
                    }
                });
                destinoAyuda.style.display = 'block';
                mensajeAyuda.textContent = 'Para residuos reciclables (Plástico, Aluminio, Cartón, Papel, Vidrio, Chatarra), el destino debe ser Recacel';
                
                if (destinoSeleccionado !== 'Recacel') {
                    destinoSeleccionado = '';
                }
            }
            else {
                destinoAyuda.style.display = 'block';
                mensajeAyuda.innerHTML = '<span style="color: #dc3545;"><i class="fas fa-exclamation-triangle"></i> Error: No se pueden mezclar tipos de residuo con diferentes destinos</span>';
                botonesDestino.forEach(btn => btn.disabled = true);
                destinoSeleccionado = '';
            }
            
            botonesDestino.forEach(btn => {
                if (btn.dataset.value === destinoSeleccionado && !btn.disabled) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
            
            verificarFormularioRecoleccion();
        }

        function registrarEntradaRecoleccion() {
            let fecha = $('#fecha-recoleccion').val();
            let destino = destinoSeleccionado;
            
            if ((tiposResiduoRecoleccion.includes('Común') && destino !== 'Basurero Municipal') ||
                (tiposResiduoRecoleccion.includes('RPBI') && destino !== 'Monsol') ||
                (tiposResiduoRecoleccion.some(t => ['Plástico', 'Aluminio', 'Cartón', 'Papel', 'Vidrio', 'Chatarra'].includes(t)) && !tiposResiduoRecoleccion.includes('Común') && !tiposResiduoRecoleccion.includes('RPBI') && destino !== 'Recacel')) {
                
                Swal.fire({
                    title: 'Destino incorrecto',
                    text: 'El destino seleccionado no es válido para los tipos de residuo elegidos',
                    icon: 'error',
                    confirmButtonText: 'Entendido'
                });
                return;
            }
            
            if ((tiposResiduoRecoleccion.includes('RPBI') && tiposResiduoRecoleccion.length > 1) ||
                (tiposResiduoRecoleccion.includes('Común') && tiposResiduoRecoleccion.some(t => t !== 'Común'))) {
                
                Swal.fire({
                    title: 'Combinación no permitida',
                    text: 'No se pueden mezclar tipos de residuo con diferentes destinos',
                    icon: 'error',
                    confirmButtonText: 'Entendido'
                });
                return;
            }
            
            let fechaParts = fecha.split('-');
            let fechaFormateada = fechaParts[2] + '/' + fechaParts[1] + '/' + fechaParts[0];

            let registro = {
                id: generarIDUnico(),
                fechaSalida: fechaFormateada,
                fechaOriginal: fecha,
                tiposResiduo: [...tiposResiduoRecoleccion],
                destino: destino,
                timestamp: new Date().getTime(),
                syncAttempts: 0
            };

            datosRecoleccion.push(registro);
            guardarDatosRecoleccion();
            actualizarContadores();

            Swal.fire({
                title: 'Registro Exitoso',
                html: `
                    <div style="text-align: center;">
                        <p style="font-size: 1.1em; margin-bottom: 15px;">El registro de recolección se ha guardado correctamente.</p>
                        <p style="font-size: 0.9em; color: #7f8c8d;">Registros pendientes de sincronizar: ${datosRecoleccion.length}</p>
                        <div style="color: #28a745; font-size: 2em;">
                            <i class="fas fa-check-circle"></i>
                        </div>
                    </div>
                `,
                icon: 'success',
                confirmButtonText: 'Aceptar',
                confirmButtonColor: '#28a745'
            }).then(() => {
                $('#tipo-residuo-recoleccion button').removeClass('selected');
                tiposResiduoRecoleccion = [];
                actualizarTiposSeleccionados();
                destinoSeleccionado = '';
                $('#destino-recoleccion button').removeClass('active');
                document.getElementById('destino-ayuda').style.display = 'none';
                
                var today = new Date();
                var year = today.getFullYear();
                var month = String(today.getMonth() + 1).padStart(2, '0');
                var day = String(today.getDate()).padStart(2, '0');
                document.getElementById("fecha-recoleccion").value = year + '-' + month + '-' + day;
                
                verificarFormularioRecoleccion();
            });
        }

        // ========== REGISTRO DE DEVOLUCIÓN ==========
        function registrarEntradaDevolucion() {
            let fecha = $('#fecha-devolucion').val();
            let cantidad = parseFloat($('#cantidad-devolucion').val());
            
            let destinoFinal = destinoDevolucion;
            if (destinoDevolucion === 'Otro') {
                destinoFinal = destinoOtroTexto;
            }

            let registro = {
                id: generarIDUnico(),
                fecha: fecha,
                tipoResiduo: tipoResiduoDevolucion,
                cantidad: cantidad,
                clasificacion: clasificacionDevolucion,
                estadoFisico: estadoFisicoDevolucion,
                destino: destinoFinal,
                timestamp: new Date().getTime(),
                syncAttempts: 0
            };

            datosDevolucion.push(registro);
            guardarDatosDevolucion();
            actualizarContadores();

            Swal.fire({
                title: 'Devolución Registrada',
                html: `
                    <div style="text-align: center;">
                        <p style="font-size: 1.1em; margin-bottom: 15px;">El registro de devolución se ha guardado correctamente.</p>
                        <p style="font-size: 0.9em; color: #7f8c8d;">Registros pendientes de sincronizar: ${datosDevolucion.length}</p>
                        <div style="color: #9b59b6; font-size: 2em;">
                            <i class="fas fa-undo-alt"></i>
                        </div>
                    </div>
                `,
                icon: 'success',
                confirmButtonText: 'Aceptar',
                confirmButtonColor: '#9b59b6'
            }).then(() => {
                resetearSeleccionesDevolucion();
                $('#cantidad-devolucion').val('');
                $('#cantidad-devolucion').focus();
                verificarFormularioDevolucion();
            });
        }

        // ========== FUNCIONES DE MODAL ==========
function mostrarModalRegistros() {
    const modal = document.getElementById('modal-registros');
    const modalBody = document.getElementById('modal-body');
    const contador = document.getElementById('contador-registros');
    const modalTitulo = document.getElementById('modal-titulo');
    
    let datosActuales = [];
    let tipoRegistro = '';
    
    if (pestañaActiva === 'residuos') {
        datosActuales = datosResiduos;
        tipoRegistro = 'Residuos';
        modalTitulo.textContent = 'Registros de Residuos Pendientes';
    } else if (pestañaActiva === 'recoleccion') {
        datosActuales = datosRecoleccion;
        tipoRegistro = 'Recolección';
        modalTitulo.textContent = 'Registros de Recolección Pendientes';
    } else {
        datosActuales = datosDevolucion;
        tipoRegistro = 'Devolución';
        modalTitulo.textContent = 'Registros de Devolución Pendientes';
    }
    
    contador.textContent = `${datosActuales.length} registro${datosActuales.length !== 1 ? 's' : ''} pendiente${datosActuales.length !== 1 ? 's' : ''}`;
    
    actualizarEstadoBotonSincronizar();
    
    if (datosActuales.length === 0) {
        modalBody.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <h3>No hay registros pendientes</h3>
                <p>Los registros que crees aparecerán aquí para revisión antes de sincronizar.</p>
            </div>
        `;
    } else {
        let tablaHTML = '';
        
        if (pestañaActiva === 'residuos') {
            tablaHTML = `
                <div class="table-container">
                    <table class="registros-table">
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Ubicación</th>
                                <th>Tipo Residuo</th>
                                <th>Cantidad (Lbs)</th>
                                <th>Clasificación</th>
                                <th>Estado Físico</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
            `;
            
            datosActuales.forEach((registro, index) => {
                const estaEnConfirmacion = registro.enConfirmacion;
                tablaHTML += `
                    <tr>
                        <td>${registro.fecha}</td>
                        <td>${registro.edificio}</td>
                        <td>${registro.tipoResiduo}</td>
                        <td>${registro.cantidad}</td>
                        <td>${registro.clasificacion}</td>
                        <td>${registro.estadoFisico}</td>
                        <td class="acciones-cell">
                            ${estaEnConfirmacion ? `
                                <button class="btn-confirmar" onclick="confirmarEliminacionResiduos(${index})" title="Confirmar eliminación">
                                    <i class="fas fa-check"></i>
                                </button>
                                <button class="btn-cancelar" onclick="cancelarEliminacionResiduos(${index})" title="Cancelar eliminación">
                                    <i class="fas fa-times"></i>
                                </button>
                            ` : `
                                <button class="btn-editar" onclick="editarRegistroResiduos(${index})" title="Editar registro">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="btn-eliminar" onclick="solicitarEliminacionResiduos(${index})" title="Eliminar registro">
                                    <i class="fas fa-trash"></i>
                                </button>
                            `}
                        </td>
                    </tr>
                `;
            });
        } else if (pestañaActiva === 'recoleccion') {
            tablaHTML = `
                <div class="table-container">
                    <table class="registros-table">
                        <thead>
                            <tr>
                                <th>Fecha Salida</th>
                                <th>Tipos de Residuo</th>
                                <th>Destino</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
            `;
            
            datosActuales.forEach((registro, index) => {
                const estaEnConfirmacion = registro.enConfirmacion;
                tablaHTML += `
                    <tr>
                        <td>${registro.fechaSalida}</td>
                        <td>${registro.tiposResiduo.join(', ')}</td>
                        <td>${registro.destino}</td>
                        <td class="acciones-cell">
                            ${estaEnConfirmacion ? `
                                <button class="btn-confirmar" onclick="confirmarEliminacionRecoleccion(${index})" title="Confirmar eliminación">
                                    <i class="fas fa-check"></i>
                                </button>
                                <button class="btn-cancelar" onclick="cancelarEliminacionRecoleccion(${index})" title="Cancelar eliminación">
                                    <i class="fas fa-times"></i>
                                </button>
                            ` : `
                                <button class="btn-eliminar" onclick="solicitarEliminacionRecoleccion(${index})" title="Eliminar registro">
                                    <i class="fas fa-trash"></i>
                                </button>
                            `}
                        </td>
                    </tr>
                `;
            });
        } else {
            // Devolución
            tablaHTML = `
                <div class="table-container">
                    <table class="registros-table">
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Tipo Residuo</th>
                                <th>Cantidad (Lbs)</th>
                                <th>Clasificación</th>
                                <th>Estado Físico</th>
                                <th>Destino</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
            `;
            
            datosActuales.forEach((registro, index) => {
                const estaEnConfirmacion = registro.enConfirmacion;
                tablaHTML += `
                    <tr>
                        <td>${registro.fecha}</td>
                        <td>${registro.tipoResiduo}</td>
                        <td>${registro.cantidad}</td>
                        <td>${registro.clasificacion}</td>
                        <td>${registro.estadoFisico}</td>
                        <td>${registro.destino}</td>
                        <td class="acciones-cell">
                            ${estaEnConfirmacion ? `
                                <button class="btn-confirmar" onclick="confirmarEliminacionDevolucion(${index})" title="Confirmar eliminación">
                                    <i class="fas fa-check"></i>
                                </button>
                                <button class="btn-cancelar" onclick="cancelarEliminacionDevolucion(${index})" title="Cancelar eliminación">
                                    <i class="fas fa-times"></i>
                                </button>
                            ` : `
                                <button class="btn-eliminar" onclick="solicitarEliminacionDevolucion(${index})" title="Eliminar registro">
                                    <i class="fas fa-trash"></i>
                                </button>
                            `}
                        </td>
                    </tr>
                `;
            });
        }
        
        tablaHTML += `
                        </tbody>
                    </table>
                </div>
                <div class="scroll-indicator">
                    <i class="fas fa-arrows-alt-h"></i> Desliza horizontalmente para ver más información
                </div>
        `;
        
        modalBody.innerHTML = tablaHTML;
    }
    
    modal.style.display = 'flex';
}


        // ========== FUNCIONES DE EDICIÓN Y ELIMINACIÓN ==========
        function editarRegistroResiduos(index) {
            const registro = datosResiduos[index];
            registroEnEdicion = registro;
            localStorage.setItem('registroEditando', JSON.stringify(registro));
            
            if (pestañaActiva !== 'residuos') {
                cambiarTab('residuos');
            }
            
            cargarRegistroEnFormulario(registro);
            cerrarModal();
            
            Swal.fire({
                title: 'Registro cargado para edición',
                text: 'El registro se ha cargado en el formulario. Realiza los cambios necesarios y guarda el registro actualizado.',
                icon: 'info',
                confirmButtonText: 'Entendido',
                confirmButtonColor: '#3498db'
            });
        }

function cargarRegistroEnFormulario(registro) {
    document.getElementById('fecha-residuos').value = registro.fecha;
    
    // Determinar si es edificio o local comercial
    const esLocal = registro.edificio.includes(':');
    
    if (esLocal) {
        // Es un local comercial
        $('#tipo-ubicacion-group button[data-value="local"]').click();
        $(`#local-group button[data-value="${registro.edificio}"]`).click();
    } else {
        // Es un edificio
        $('#tipo-ubicacion-group button[data-value="edificio"]').click();
        $(`#edificio-group button[data-value="${registro.edificio}"]`).click();
    }
    
    $(`#tipo-residuo-residuos button[data-value="${registro.tipoResiduo}"]`).click();
    $(`#clasificacion-residuos button[data-value="${registro.clasificacion}"]`).click();
    $(`#estado-fisico-residuos button[data-value="${registro.estadoFisico}"]`).click();
    document.getElementById('cantidad-residuos').value = registro.cantidad;
    $('#cantidad-residuos').focus();
}

        // Eliminación Residuos
        function solicitarEliminacionResiduos(index) {
            datosResiduos[index].enConfirmacion = true;
            guardarDatosResiduos();
            mostrarModalRegistros();
        }

        function confirmarEliminacionResiduos(index) {
            datosResiduos.splice(index, 1);
            guardarDatosResiduos();
            actualizarContadores();
            mostrarModalRegistros();
        }

        function cancelarEliminacionResiduos(index) {
            delete datosResiduos[index].enConfirmacion;
            guardarDatosResiduos();
            mostrarModalRegistros();
        }

        // Eliminación Recolección
        function solicitarEliminacionRecoleccion(index) {
            datosRecoleccion[index].enConfirmacion = true;
            guardarDatosRecoleccion();
            mostrarModalRegistros();
        }

        function confirmarEliminacionRecoleccion(index) {
            datosRecoleccion.splice(index, 1);
            guardarDatosRecoleccion();
            actualizarContadores();
            mostrarModalRegistros();
        }

        function cancelarEliminacionRecoleccion(index) {
            delete datosRecoleccion[index].enConfirmacion;
            guardarDatosRecoleccion();
            mostrarModalRegistros();
        }

        // Eliminación Devolución
        function solicitarEliminacionDevolucion(index) {
            datosDevolucion[index].enConfirmacion = true;
            guardarDatosDevolucion();
            mostrarModalRegistros();
        }

        function confirmarEliminacionDevolucion(index) {
            datosDevolucion.splice(index, 1);
            guardarDatosDevolucion();
            actualizarContadores();
            mostrarModalRegistros();
        }

        function cancelarEliminacionDevolucion(index) {
            delete datosDevolucion[index].enConfirmacion;
            guardarDatosDevolucion();
            mostrarModalRegistros();
        }

        function cerrarModal() {
            if (pestañaActiva === 'residuos') {
                datosResiduos.forEach(registro => {
                    if (registro.enConfirmacion) {
                        delete registro.enConfirmacion;
                    }
                });
                guardarDatosResiduos();
            } else if (pestañaActiva === 'recoleccion') {
                datosRecoleccion.forEach(registro => {
                    if (registro.enConfirmacion) {
                        delete registro.enConfirmacion;
                    }
                });
                guardarDatosRecoleccion();
            } else {
                datosDevolucion.forEach(registro => {
                    if (registro.enConfirmacion) {
                        delete registro.enConfirmacion;
                    }
                });
                guardarDatosDevolucion();
            }
            
            document.getElementById('modal-registros').style.display = 'none';
        }

        // ========== FUNCIONES DE RESPONSABLE ==========
        function cargarResponsable() {
            if (!modoEspecialResiduos && responsableActual) {
                actualizarInterfazResponsable();
                return;
            }
            const responsableGuardado = localStorage.getItem('responsable');
            if (responsableGuardado) {
                try {
                    responsableActual = JSON.parse(responsableGuardado);
                } catch (e) {
                    responsableActual = responsableGuardado;
                }
                actualizarInterfazResponsable();
            }
        }

        function guardarResponsable() {
            if (!modoEspecialResiduos && responsableActual) {
                cerrarModalResponsable();
                return;
            }
            const nombreInput = document.getElementById('nombre-responsable');
            const nombre = nombreInput.value.trim();
            
            if (!nombre) {
                Swal.fire({
                    title: 'Campo requerido',
                    text: 'Por favor ingrese el nombre del responsable',
                    icon: 'warning',
                    confirmButtonText: 'Entendido',
                    confirmButtonColor: '#f39c12'
                });
                return;
            }
            
            responsableActual = nombre;
            localStorage.setItem('responsable', JSON.stringify(nombre));
            
            actualizarInterfazResponsable();
            cerrarModalResponsable();
            
            Swal.fire({
                title: 'Responsable guardado',
                text: `El responsable ${nombre} ha sido guardado correctamente`,
                icon: 'success',
                confirmButtonText: 'Aceptar',
                confirmButtonColor: '#28a745',
                timer: 2000,
                showConfirmButton: true
            });
        }

        function actualizarInterfazResponsable() {
            const responsableInfo = document.getElementById('responsable-info');
            const responsableNombre = document.getElementById('responsable-nombre');
            const btnResponsable = document.getElementById('btn-responsable');
            
            if (responsableActual) {
                responsableInfo.style.display = 'flex';
                responsableNombre.textContent = responsableActual;
            } else {
                responsableInfo.style.display = 'none';
            }

            if (btnResponsable) {
                btnResponsable.style.display = (!modoEspecialResiduos && responsableActual) ? 'none' : '';
            }
            
            actualizarEstadoBotonSincronizar();
        }

        function mostrarModalResponsable() {
            if (!modoEspecialResiduos && responsableActual) return;
            const modal = document.getElementById('modal-responsable');
            const nombreInput = document.getElementById('nombre-responsable');
            
            if (responsableActual) {
                nombreInput.value = responsableActual;
            } else {
                nombreInput.value = '';
            }
            
            modal.style.display = 'flex';
        }

        function cerrarModalResponsable() {
            document.getElementById('modal-responsable').style.display = 'none';
        }

        // ========== SINCRONIZACIÓN ==========
        function actualizarEstadoBotonSincronizar() {
            const btnSincronizar = document.getElementById('btn-sincronizar');
            if (!btnSincronizar) return;
            
            let datosActuales = [];
            if (pestañaActiva === 'residuos') {
                datosActuales = datosResiduos;
            } else if (pestañaActiva === 'recoleccion') {
                datosActuales = datosRecoleccion;
            } else {
                datosActuales = datosDevolucion;
            }
            
            if (sincronizando) {
                btnSincronizar.disabled = true;
                btnSincronizar.title = 'Sincronización en curso';
            } else if (!isOnline) {
                btnSincronizar.disabled = true;
                btnSincronizar.title = 'Sin conexión a internet';
            } else if (!responsableActual) {
                btnSincronizar.disabled = true;
                btnSincronizar.title = 'Debe configurar un responsable primero';
            } else if (datosActuales.length === 0) {
                btnSincronizar.disabled = true;
                btnSincronizar.title = 'No hay registros pendientes';
            } else {
                btnSincronizar.disabled = false;
                btnSincronizar.title = 'Sincronizar datos';
            }
        }

        function sincronizarDatos() {
            if (sincronizando) {
                Swal.fire({
                    title: 'Sincronización en curso',
                    text: 'Ya hay una sincronización en proceso. Por favor espera.',
                    icon: 'info',
                    confirmButtonText: 'Entendido',
                    timer: 3000
                });
                return;
            }

            if (!isOnline) {
                Swal.fire({
                    title: 'Sin conexión',
                    text: 'No hay conexión a internet. Verifica tu conexión e intenta nuevamente.',
                    icon: 'error',
                    confirmButtonText: 'Entendido',
                    confirmButtonColor: '#e74c3c'
                });
                return;
            }

            let datosActuales = [];
            let scriptURL = '';
            let tipoRegistro = '';
            
            if (pestañaActiva === 'residuos') {
                datosActuales = datosResiduos;
                scriptURL = SCRIPT_URL_RESIDUOS;
                tipoRegistro = 'residuos';
            } else if (pestañaActiva === 'recoleccion') {
                datosActuales = datosRecoleccion;
                scriptURL = SCRIPT_URL_RECOLECCION;
                tipoRegistro = 'recoleccion';
            } else {
                datosActuales = datosDevolucion;
                scriptURL = SCRIPT_URL_DEVOLUCION;
                tipoRegistro = 'devolucion';
            }

            if (datosActuales.length === 0) {
                Swal.fire({
                    title: 'Sin datos',
                    text: 'No hay registros pendientes para sincronizar.',
                    icon: 'info',
                    confirmButtonText: 'Entendido',
                    confirmButtonColor: '#3498db'
                });
                return;
            }

            if (!responsableActual) {
                Swal.fire({
                    title: 'Responsable requerido',
                    text: 'Debe configurar un responsable antes de sincronizar',
                    icon: 'warning',
                    confirmButtonText: 'Configurar',
                    confirmButtonColor: '#f39c12',
                    showCancelButton: true,
                    cancelButtonText: 'Cancelar'
                }).then((result) => {
                    if (result.isConfirmed) {
                        cerrarModal();
                        mostrarModalResponsable();
                    }
                });
                return;
            }

            sincronizando = true;
            const btnSincronizar = document.getElementById('btn-sincronizar');
            if (btnSincronizar) {
                btnSincronizar.disabled = true;
                btnSincronizar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sincronizando...';
            }

            const idsBackup = datosActuales.map(r => r.id);

            cerrarModal();
            $('#sync-button').addClass('syncing');
            $('#overlay').css('display', 'flex');
            $('#loading-detail').text(`Sincronizando datos de ${tipoRegistro}... (Intento ${datosActuales[0]?.syncAttempts + 1 || 1})`);

            datosActuales.forEach(r => r.syncAttempts = (r.syncAttempts || 0) + 1);
            if (pestañaActiva === 'residuos') {
                guardarDatosResiduos();
            } else if (pestañaActiva === 'recoleccion') {
                guardarDatosRecoleccion();
            } else {
                guardarDatosDevolucion();
            }

            const timeoutDuration = 60000;
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => reject(new Error('Timeout')), timeoutDuration);
            });

            const ajaxPromise = new Promise((resolve, reject) => {
                
                const datosParaEnviar = datosActuales.map(registro => ({
                    ...registro,
                    responsable: responsableActual
                }));
                
                $.ajax({
                    url: scriptURL,
                    type: "POST",
                    data: {
                        registros: JSON.stringify(datosParaEnviar),
                        tipo: pestañaActiva,
                        modulo: pestañaActiva,
                        ids: JSON.stringify(idsBackup)
                    },
                    timeout: timeoutDuration,
                    success: function(response) {
                        resolve(response);
                    },
                    error: function(xhr, status, error) {
                        reject({status, error, responseText: xhr.responseText});
                    }
                });
            });

            Promise.race([ajaxPromise, timeoutPromise])
                .then(function(response) {
                    $('#overlay').hide();
                    $('#sync-button').removeClass('syncing');
                    
                    let responseData;
                    try {
                        responseData = typeof response === 'string' ? JSON.parse(response) : response;
                    } catch (e) {
                        responseData = {success: false, message: 'Respuesta no válida del servidor'};
                    }
                    
                    const idsProcesados = responseData.idsProcesados || [];
                    const idsExistentes = responseData.idsExistentes || [];
                    const idsConError = responseData.idsConError || [];
                    
                    
                    let registrosEliminados = 0;
                    let registrosMantenidos = 0;
                    
                    if (pestañaActiva === 'residuos') {
                        const originalLength = datosResiduos.length;
                        datosResiduos = datosResiduos.filter(r => {
                            if (idsProcesados.includes(r.id)) {
                                registrosEliminados++;
                                return false;
                            }
                            if (idsExistentes.includes(r.id)) {
                                registrosEliminados++;
                                return false;
                            }
                            if (idsConError.includes(r.id)) {
                                registrosMantenidos++;
                                return true;
                            }
                            registrosMantenidos++;
                            return true;
                        });
                        guardarDatosResiduos();
                    } else if (pestañaActiva === 'recoleccion') {
                        const originalLength = datosRecoleccion.length;
                        datosRecoleccion = datosRecoleccion.filter(r => {
                            if (idsProcesados.includes(r.id)) {
                                registrosEliminados++;
                                return false;
                            }
                            if (idsExistentes.includes(r.id)) {
                                registrosEliminados++;
                                return false;
                            }
                            if (idsConError.includes(r.id)) {
                                registrosMantenidos++;
                                return true;
                            }
                            registrosMantenidos++;
                            return true;
                        });
                        guardarDatosRecoleccion();
                    } else {
                        const originalLength = datosDevolucion.length;
                        datosDevolucion = datosDevolucion.filter(r => {
                            if (idsProcesados.includes(r.id)) {
                                registrosEliminados++;
                                return false;
                            }
                            if (idsExistentes.includes(r.id)) {
                                registrosEliminados++;
                                return false;
                            }
                            if (idsConError.includes(r.id)) {
                                registrosMantenidos++;
                                return true;
                            }
                            registrosMantenidos++;
                            return true;
                        });
                        guardarDatosDevolucion();
                    }
                    
                    actualizarContadores();
                    
                    let mensajeHTML = `
                        <div style="text-align: center;">
                            <p style="font-size: 1.1em; margin-bottom: 15px;">${responseData.message}</p>
                            <div style="text-align: left; margin: 15px 0; padding: 15px; background-color: #f8f9fa; border-radius: 8px;">
                                <p style="margin: 5px 0; color: #28a745;">
                                    <i class="fas fa-check-circle"></i> Sincronizados: ${idsProcesados.length}
                                </p>
                                ${idsExistentes.length > 0 ? `
                                    <p style="margin: 5px 0; color: #f39c12;">
                                        <i class="fas fa-exclamation-triangle"></i> Ya estaban en el servidor: ${idsExistentes.length}
                                    </p>
                                ` : ''}
                                ${idsConError.length > 0 ? `
                                    <p style="margin: 5px 0; color: #e74c3c;">
                                        <i class="fas fa-times-circle"></i> Con error (reintentar): ${idsConError.length}
                                    </p>
                                ` : ''}
                                <p style="margin: 5px 0; color: #3498db;">
                                    <i class="fas fa-user"></i> Responsable: ${window.PibrisaSec ? window.PibrisaSec.escapeHtml(responsableActual) : responsableActual}
                                </p>
                            </div>
                            <p style="font-size: 0.9em; color: #6c757d; margin-top: 10px;">
                                <i class="fas fa-info-circle"></i> ${registrosEliminados} registros eliminados de la lista local
                                ${registrosMantenidos > 0 ? ` | 📌 ${registrosMantenidos} registros mantenidos para reintentar` : ''}
                            </p>
                        </div>
                    `;
                    
                    let icono = 'success';
                    let titulo = 'Sincronización Exitosa';
                    
                    if (idsConError.length > 0 && idsProcesados.length === 0 && idsExistentes.length === 0) {
                        icono = 'error';
                        titulo = 'Error en Sincronización';
                    } else if (idsConError.length > 0) {
                        icono = 'warning';
                        titulo = 'Sincronización Parcial';
                    } else if (idsExistentes.length > 0 && idsProcesados.length === 0 && idsConError.length === 0) {
                        icono = 'info';
                        titulo = 'Datos ya sincronizados';
                    }
                    
                    Swal.fire({
                        title: titulo,
                        html: mensajeHTML,
                        icon: icono,
                        confirmButtonText: 'Aceptar',
                        confirmButtonColor: icono === 'success' ? '#28a745' : '#f39c12',
                        width: '600px'
                    });
                    
                    sincronizando = false;
                    if (btnSincronizar) {
                        btnSincronizar.disabled = false;
                        btnSincronizar.innerHTML = '<i class="fas fa-cloud-upload-alt"></i> Sincronizar';
                    }
                    
                    if (document.getElementById('modal-registros').style.display === 'flex') {
                        mostrarModalRegistros();
                    }
                })
                .catch(function(error) {
                    $('#overlay').hide();
                    $('#sync-button').removeClass('syncing');
                    
                    
                    sincronizando = false;
                    if (btnSincronizar) {
                        btnSincronizar.disabled = false;
                        btnSincronizar.innerHTML = '<i class="fas fa-cloud-upload-alt"></i> Sincronizar';
                    }
                    
                    const esTimeout = error.message && error.message.includes('Timeout');
                    
                    if (pestañaActiva === 'residuos') {
                        datosResiduos.forEach(r => {
                            if (r.syncAttempts > 0) r.syncAttempts--;
                        });
                        guardarDatosResiduos();
                    } else if (pestañaActiva === 'recoleccion') {
                        datosRecoleccion.forEach(r => {
                            if (r.syncAttempts > 0) r.syncAttempts--;
                        });
                        guardarDatosRecoleccion();
                    } else {
                        datosDevolucion.forEach(r => {
                            if (r.syncAttempts > 0) r.syncAttempts--;
                        });
                        guardarDatosDevolucion();
                    }
                    actualizarContadores();
                    
                    let errorMessage = '';
                    if (esTimeout) {
                        errorMessage = 'La sincronización está tomando demasiado tiempo. ';
                        errorMessage += 'Es posible que los datos se hayan guardado. ';
                        errorMessage += 'Revisa los registros para verificar si se sincronizaron correctamente.';
                    } else {
                        errorMessage = 'No se pudo conectar al servidor. ';
                        errorMessage += 'Verifica tu conexión a internet.';
                    }
                    
                    Swal.fire({
                        title: esTimeout ? 'Tiempo de espera agotado' : 'Error de Conexión',
                        html: `
                            <div style="text-align: center;">
                                <p style="font-size: 1.1em; margin-bottom: 15px;">${errorMessage}</p>
                                <p style="font-size: 0.9em; color: #7f8c8d; margin-top: 15px;">
                                    <i class="fas fa-info-circle"></i> Los registros se mantienen guardados localmente.
                                    ${esTimeout ? 'En el próximo intento se verificarán duplicados automáticamente.' : ''}
                                </p>
                                <div style="color: ${esTimeout ? '#f39c12' : '#e74c3c'}; font-size: 2em; margin-top: 15px;">
                                    <i class="fas ${esTimeout ? 'fa-clock' : 'fa-wifi-slash'}"></i>
                                </div>
                            </div>
                        `,
                        icon: esTimeout ? 'warning' : 'error',
                        confirmButtonText: 'Entendido',
                        confirmButtonColor: esTimeout ? '#f39c12' : '#e74c3c',
                        width: '500px'
                    });
                });
        }

        // ========== FUNCIONES DE CONEXIÓN ==========
        function actualizarEstadoConexion() {
            isOnline = navigator.onLine;
            
            const indicator = document.getElementById('conexion-indicator');
            const icon = document.getElementById('conexion-icon');
            const tooltip = document.getElementById('conexion-tooltip');
            const status = document.getElementById('conexion-status');
            
            if (isOnline) {
                if (indicator) {
                    indicator.className = 'conexion-indicator online';
                    indicator.title = 'Conectado a internet';
                }
                if (icon) icon.className = 'fas fa-wifi';
                if (tooltip) tooltip.textContent = 'Conectado a internet';
                
                if (status) {
                    status.className = 'conexion-status online';
                    status.innerHTML = '<i class="fas fa-wifi"></i><span>Conectado</span>';
                }

                actualizarEstadoBotonSincronizar();
                
            } else {
                if (indicator) {
                    indicator.className = 'conexion-indicator offline';
                    indicator.title = 'Sin conexión a internet';
                }
                if (icon) icon.className = 'fas fa-wifi-slash';
                if (tooltip) tooltip.textContent = 'Sin conexión - Modo offline';
                
                if (status) {
                    status.className = 'conexion-status offline';
                    status.innerHTML = '<i class="fas fa-wifi-slash"></i><span>Sin conexión</span>';
                }

                const btnSincronizar = document.getElementById('btn-sincronizar');
                if (btnSincronizar) {
                    btnSincronizar.disabled = true;
                }
                
            }
        }

        window.addEventListener('online', function() {
            actualizarEstadoConexion();
        });

        window.addEventListener('offline', function() {
            actualizarEstadoConexion();
        });

        window.onclick = function(event) {
            const modalRegistros = document.getElementById('modal-registros');
            const modalResponsable = document.getElementById('modal-responsable');
            
            if (event.target === modalRegistros) {
                cerrarModal();
            }
            if (event.target === modalResponsable) {
                cerrarModalResponsable();
            }
        }
