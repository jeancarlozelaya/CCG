        // ============================================================
        // VARIABLES GLOBALES
        // ============================================================
        let datosFiltrados = [];
        let datosRecoleccion = [];
        let datosDevoluciones = [];
        let datosIngresosMostrados = [];
        let datosDevolucionesMostrados = [];
        let mesSeleccionado = "";
        let anioSeleccionado = "";
        let edificioSeleccionado = "Todos";
        let unidadActual = "lbs";
        let tabResultadoActual = "ingresos";
        const FACTOR_CONVERSION = 0.453592;
        const scriptURL = window.PIBRISA_ENDPOINTS.RESIDUOS_TRAZABILIDAD;

        // ============================================================
        // FUNCIONES DE UNIDAD
        // ============================================================
        function cambiarUnidad(unidad) {
            unidadActual = unidad;
            
            document.getElementById('btn-libras').classList.remove('active');
            document.getElementById('btn-kilogramos').classList.remove('active');
            
            if (unidad === 'lbs') {
                document.getElementById('btn-libras').classList.add('active');
            } else {
                document.getElementById('btn-kilogramos').classList.add('active');
            }
            
            const thCantidad = document.getElementById('th-cantidad');
            const thCantidadDev = document.getElementById('th-cantidad-devolucion');
            const thTotalIngresos = document.getElementById('th-total-ingresos');
            const thTotalDevoluciones = document.getElementById('th-total-devoluciones');
            const thTotalDiferencia = document.getElementById('th-total-diferencia');
            
            const label = unidad === 'lbs' ? 'Lbs' : 'Kg';
            
            if (thCantidad) thCantidad.textContent = `Cantidad (${label})`;
            if (thCantidadDev) thCantidadDev.textContent = `Cantidad (${label})`;
            if (thTotalIngresos) thTotalIngresos.textContent = `Ingresos - Cantidad Total (${label})`;
            if (thTotalDevoluciones) thTotalDevoluciones.textContent = `Devoluciones - Cantidad Total (${label})`;
            if (thTotalDiferencia) thTotalDiferencia.textContent = `Cantidad Total (${label})`;
            
            if (datosFiltrados.length > 0 || datosDevoluciones.length > 0) {
                mostrarResultados();
                mostrarDevoluciones();
                mostrarRecoleccion();
                mostrarTotales();
            }
        }

        function convertirCantidad(cantidad) {
            if (unidadActual === 'kg') {
                return cantidad * FACTOR_CONVERSION;
            }
            return cantidad;
        }

        function getUnidadSimbolo() {
            return unidadActual === 'lbs' ? 'lbs' : 'kg';
        }

        // ============================================================
        // INICIALIZACIÓN
        // ============================================================
        document.addEventListener('DOMContentLoaded', function() {
            const today = new Date();
            const mesActual = String(today.getMonth() + 1).padStart(2, '0');
            const anioActual = today.getFullYear();
            
            document.getElementById("mes").value = mesActual;
            document.getElementById("anio").value = anioActual;
            
            configurarEventos();
            verificarFormulario();

            document.addEventListener('contextmenu', function(e) {
                e.preventDefault();
            });

            document.addEventListener('selectstart', function(e) {
                e.preventDefault();
            });
        });

        function configurarEventos() {
            $("#mes, #anio").on("change", verificarFormulario);

            $("#search-input").on("keyup", function() {
                mostrarResultados();
            });

            $("#search-devolucion").on("keyup", function() {
                mostrarDevoluciones();
            });

            $("#search-recoleccion").on("keyup", function() {
                mostrarRecoleccion();
            });
        }

        function verificarFormulario() {
            const mes = $("#mes").val();
            const anio = $("#anio").val();

            if (mes.trim() !== "" && anio.trim() !== "") {
                $("#filtrar").prop("disabled", false);
            } else {
                $("#filtrar").prop("disabled", true);
            }
        }

        function cambiarResultTab(tab) {
            tabResultadoActual = tab;
            
            document.getElementById('tab-ingresos').classList.remove('active');
            document.getElementById('tab-devoluciones').classList.remove('active');
            document.getElementById(`tab-${tab}`).classList.add('active');
            
            document.getElementById('tab-content-ingresos').classList.remove('active');
            document.getElementById('tab-content-devoluciones').classList.remove('active');
            document.getElementById(`tab-content-${tab}`).classList.add('active');
        }

        // ============================================================
        // FILTRAR DATOS
        // ============================================================
function filtrarDatos() {
    mesSeleccionado = $("#mes").val();
    anioSeleccionado = $("#anio").val();

    $('#overlay').css('display', 'flex');
    $('#search-input').val('');
    $('#search-devolucion').val('');
    $('#search-recoleccion').val('');
    $('#search-container').hide();
    $('#search-devolucion-container').hide();
    $('#search-recoleccion-container').hide();
    $('#resultados-container').hide();
    $('#recoleccion-container').hide();

    $.ajax({
        url: scriptURL,
        type: "POST",
        data: {
            action: "obtenerReporte",
            mes: mesSeleccionado,
            anio: anioSeleccionado,
            edificio: edificioSeleccionado
        },
        success: function(response) {
            $('#overlay').hide();
            
            let responseData;
            try {
                responseData = typeof response === 'string' ? JSON.parse(response) : response;
            } catch (e) {
                responseData = {success: false, message: 'Respuesta no válida del servidor'};
            }
            
            if (responseData.success) {
                datosFiltrados = responseData.datos || [];
                datosRecoleccion = responseData.recoleccion || [];
                datosDevoluciones = responseData.devoluciones || [];

                // ORDEN DE UBICACIONES ACTUALIZADO
                const ubicacionOrden = {
                    // Edificios
                    "CBA": 1,
                    "CBB": 2,
                    "CBC": 3,
                    "Torre #1": 4,
                    "Torre #2": 5,
                    // Locales Comerciales
                    "A-05: Pronto #1": 6,
                    "A-06: Espresso Americano #1": 7,
                    "A-07: City Net": 8,
                    "T2-02: Punto Farma": 9,
                    "T2-03: Sumitec": 10,
                    "B-01: Galeano": 11,
                    "B-02: Cofinter": 12,
                    "B-03: Cuscatlan": 13,
                    "B-04: Claro": 14,
                    "B-05: Ficohsa": 15,
                    "B-06: Davivienda": 16,
                    "B-07: Lafise": 17,
                    "C-01: Occidente": 18,
                    "T1-01: Espresso Americano #2": 19,
                    "T1-02: Sagrada Familia": 20,
                    "T1-03: Pacasa": 21,
                    "T1-04: Pronto #2": 22
                };

                datosFiltrados.sort((a, b) => {
                    try {
                        const ordenA = ubicacionOrden[a.edificio] || 99;
                        const ordenB = ubicacionOrden[b.edificio] || 99;
                        
                        if (ordenA !== ordenB) {
                            return ordenA - ordenB;
                        }

                        const dateA = new Date(a.fecha.split('/').reverse().join('-'));
                        const dateB = new Date(b.fecha.split('/').reverse().join('-'));
                        
                        if (isNaN(dateA.getTime())) return 1;
                        if (isNaN(dateB.getTime())) return -1;
                        return dateA.getTime() - dateB.getTime();

                    } catch (e) {
                        try {
                            const dateA = new Date(a.fecha);
                            const dateB = new Date(b.fecha);
                            if (isNaN(dateA.getTime())) return 1;
                            if (isNaN(dateB.getTime())) return -1;
                            return dateA.getTime() - dateB.getTime();
                        } catch (e2) {
                            return 0;
                        }
                    }
                });

                datosDevoluciones.sort((a, b) => {
                    try {
                        const dateA = new Date(a.fecha.split('/').reverse().join('-'));
                        const dateB = new Date(b.fecha.split('/').reverse().join('-'));
                        if (isNaN(dateA.getTime())) return 1;
                        if (isNaN(dateB.getTime())) return -1;
                        return dateA.getTime() - dateB.getTime();
                    } catch (e) {
                        return 0;
                    }
                });

                mostrarResultados();
                mostrarDevoluciones();
                mostrarRecoleccion();
                mostrarTotales();
                
                if (datosFiltrados.length > 0) {
                    $('#search-container').show();
                }
                
                if (datosDevoluciones.length > 0) {
                    $('#search-devolucion-container').show();
                }
                
                if (datosRecoleccion && datosRecoleccion.length > 0) {
                    $('#search-recoleccion-container').show();
                }

                $('#resultados-container').show();

            } else {
                Swal.fire({
                    title: 'Error',
                    text: responseData.message || 'Error al obtener los datos',
                    icon: 'error',
                    confirmButtonText: 'Entendido',
                    confirmButtonColor: '#e74c3c'
                });
            }
        },
        error: function(xhr, status, error) {
            $('#overlay').hide();
            
            let errorMessage = 'No se pudo conectar al servidor. ';
            if (xhr.status === 0) {
                errorMessage += 'Verifica tu conexión a internet.';
            } else {
                errorMessage += `Error ${xhr.status}: ${error}`;
            }
            
            Swal.fire({
                title: 'Error de Conexión',
                text: errorMessage,
                icon: 'error',
                confirmButtonText: 'Entendido',
                confirmButtonColor: '#e74c3c'
            });
        }
    });
}


        // ============================================================
        // FUNCIONES DE FORMATEO
        // ============================================================
        function formatearFecha(fecha) {
            if (!fecha) return 'N/A';
            
            if (typeof fecha === 'string' && fecha.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
                return fecha;
            }
            
            try {
                const date = new Date(fecha);
                if (isNaN(date.getTime())) {
                    return fecha;
                }
                
                const dia = String(date.getUTCDate()).padStart(2, '0');
                const mes = String(date.getUTCMonth() + 1).padStart(2, '0');
                const anio = date.getUTCFullYear();
                
                if (anio < 2000) return fecha;
                
                return `${dia}/${mes}/${anio}`;
            } catch (e) {
                return fecha;
            }
        }

        function formatearNombre(nombre) {
            if (!nombre || nombre === 'No especificado' || nombre === 'N/A') return nombre;
            
            return nombre.toLowerCase().split(' ').map(palabra => {
                if (palabra.length > 0) {
                    return palabra.charAt(0).toUpperCase() + palabra.slice(1);
                }
                return palabra;
            }).join(' ');
        }

        function obtenerNombreMes(numeroMes) {
            const meses = [
                'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
            ];
            return meses[parseInt(numeroMes) - 1];
        }

        function getUnidadSimboloPDF() {
            return unidadActual === 'lbs' ? 'lbs' : 'kg';
        }

        function convertirCantidadPDF(cantidad) {
            if (unidadActual === 'kg') {
                return cantidad * FACTOR_CONVERSION;
            }
            return cantidad;
        }

        // ============================================================
        // MOSTRAR INGRESOS
        // ============================================================
        function mostrarResultados() {
            const cuerpoTabla = document.getElementById('cuerpo-tabla');
            const fullSearchTerm = $('#search-input').val().toLowerCase().trim();
            const searchTerms = fullSearchTerm.split(' ').filter(term => term.length > 0);

            cuerpoTabla.innerHTML = '';

            if (searchTerms.length > 0) {
                datosIngresosMostrados = datosFiltrados.filter(registro => {
                    const searchableString = [
                        registro.edificio || '',
                        registro.tipoResiduo || '',
                        registro.clasificacion || '',
                        registro.estadoFisico || '',
                        registro.responsable || ''
                    ].join(' ').toLowerCase();
                    
                    return searchTerms.every(term => searchableString.includes(term));
                });
            } else {
                datosIngresosMostrados = datosFiltrados;
            }

            if (datosIngresosMostrados.length === 0) {
                let mensaje = "";
                if (datosFiltrados.length === 0) {
                    mensaje = `
                        <td colspan="7" class="empty-state">
                            <i class="fas fa-inbox"></i>
                            <h3>No se encontraron registros</h3>
                            <p>No hay datos de ingresos para el mes y año seleccionados.</p>
                        </td>`;
                    $("#generar-pdf").prop("disabled", true).hide();
                } else {
                    mensaje = `
                        <tr class="no-results">
                            <td colspan="7">
                                <i class="fas fa-search" style="margin-right: 8px;"></i>
                                No se encontraron registros que coincidan con "<strong>${fullSearchTerm}</strong>".
                            </td>
                        </tr>`;
                    $("#generar-pdf").prop("disabled", false).show();
                }
                cuerpoTabla.innerHTML = `<tr>${mensaje}</tr>`;
                return;
            }

            datosIngresosMostrados.forEach(registro => {
                const fila = document.createElement('tr');
                const cantidadConvertida = convertirCantidad(registro.cantidad);
                fila.innerHTML = `
                    <td>${formatearFecha(registro.fecha)}</td>
                    <td>${registro.edificio}</td>
                    <td>${registro.tipoResiduo}</td>
                    <td>${cantidadConvertida.toFixed(2)}</td>
                    <td>${registro.clasificacion}</td>
                    <td>${registro.estadoFisico}</td>
                    <td>${formatearNombre(registro.responsable) || 'N/A'}</td>
                `;
                cuerpoTabla.appendChild(fila);
            });

            $("#generar-pdf").prop("disabled", false).show();
        }

        // ============================================================
        // MOSTRAR DEVOLUCIONES
        // ============================================================
        function mostrarDevoluciones() {
            const cuerpoTabla = document.getElementById('cuerpo-tabla-devoluciones');
            const fullSearchTerm = $('#search-devolucion').val().toLowerCase().trim();
            const searchTerms = fullSearchTerm.split(' ').filter(term => term.length > 0);

            cuerpoTabla.innerHTML = '';

            if (searchTerms.length > 0) {
                datosDevolucionesMostrados = datosDevoluciones.filter(registro => {
                    const searchableString = [
                        registro.tipoResiduo || '',
                        registro.clasificacion || '',
                        registro.estadoFisico || '',
                        registro.destino || '',
                        registro.responsable || ''
                    ].join(' ').toLowerCase();
                    
                    return searchTerms.every(term => searchableString.includes(term));
                });
            } else {
                datosDevolucionesMostrados = datosDevoluciones;
            }

            if (datosDevolucionesMostrados.length === 0) {
                let mensaje = "";
                if (datosDevoluciones.length === 0) {
                    mensaje = `
                        <td colspan="7" class="empty-state">
                            <i class="fas fa-inbox"></i>
                            <h3>No se encontraron devoluciones</h3>
                            <p>No hay datos de devoluciones para el mes y año seleccionados.</p>
                        </td>`;
                } else {
                    mensaje = `
                        <tr class="no-results">
                            <td colspan="7">
                                <i class="fas fa-search" style="margin-right: 8px;"></i>
                                No se encontraron devoluciones que coincidan con "<strong>${fullSearchTerm}</strong>".
                            </td>
                        </tr>`;
                }
                cuerpoTabla.innerHTML = `<tr>${mensaje}</tr>`;
                return;
            }

            datosDevolucionesMostrados.forEach(registro => {
                const fila = document.createElement('tr');
                const cantidadConvertida = convertirCantidad(registro.cantidad);
                fila.innerHTML = `
                    <td>${formatearFecha(registro.fecha)}</td>
                    <td>${registro.tipoResiduo}</td>
                    <td>${cantidadConvertida.toFixed(2)}</td>
                    <td>${registro.clasificacion}</td>
                    <td>${registro.estadoFisico}</td>
                    <td>${registro.destino || 'N/A'}</td>
                    <td>${formatearNombre(registro.responsable) || 'N/A'}</td>
                `;
                cuerpoTabla.appendChild(fila);
            });
        }

        // ============================================================
        // MOSTRAR TOTALES (SIN SUMATORIA FINAL)
        // ============================================================
        function mostrarTotales() {
            const cuerpoTotales = document.getElementById('cuerpo-totales');
            cuerpoTotales.innerHTML = '';

            const tipos = ['Común', 'Plástico', 'Aluminio', 'Cartón', 'Papel', 'Vidrio', 'Chatarra', 'RPBI'];
            
            const totalesIngresos = {};
            const totalesDevoluciones = {};
            
            tipos.forEach(t => {
                totalesIngresos[t] = 0;
                totalesDevoluciones[t] = 0;
            });

            datosFiltrados.forEach(registro => {
                const tipo = registro.tipoResiduo;
                if (totalesIngresos.hasOwnProperty(tipo)) {
                    totalesIngresos[tipo] += parseFloat(registro.cantidad) || 0;
                }
            });

            datosDevoluciones.forEach(registro => {
                const tipo = registro.tipoResiduo;
                if (totalesDevoluciones.hasOwnProperty(tipo)) {
                    totalesDevoluciones[tipo] += parseFloat(registro.cantidad) || 0;
                }
            });

            const simbolo = getUnidadSimbolo();

            tipos.forEach(tipo => {
                const ingresos = convertirCantidad(totalesIngresos[tipo] || 0);
                const devoluciones = convertirCantidad(totalesDevoluciones[tipo] || 0);
                const diferencia = ingresos - devoluciones;
                
                const fila = document.createElement('tr');
                fila.innerHTML = `
                    <td>${tipo}</td>
                    <td>${ingresos.toFixed(2)} ${simbolo}</td>
                    <td>${devoluciones.toFixed(2)} ${simbolo}</td>
                    <td>${diferencia.toFixed(2)} ${simbolo}</td>
                `;
                cuerpoTotales.appendChild(fila);
            });
        }

        // ============================================================
        // MOSTRAR RECOLECCIÓN
        // ============================================================
        function mostrarRecoleccion() {
            const cuerpoRecoleccion = document.getElementById('cuerpo-tabla-recoleccion');
            const containerRecoleccion = document.getElementById('recoleccion-container');
            const searchContainer = document.getElementById('search-recoleccion-container');
            
            cuerpoRecoleccion.innerHTML = '';
            
            if (!datosRecoleccion || datosRecoleccion.length === 0) {
                containerRecoleccion.style.display = 'none';
                return;
            }
            
            containerRecoleccion.style.display = 'block';
            
            const searchTerm = $('#search-recoleccion').val().toLowerCase().trim();
            
            let datosFiltradosRec = datosRecoleccion;
            if (searchTerm) {
                datosFiltradosRec = datosRecoleccion.filter(registro => {
                    const searchableString = [
                        registro.tiposResiduo.join(' '),
                        registro.destino,
                        registro.responsable
                    ].join(' ').toLowerCase();
                    return searchableString.includes(searchTerm);
                });
            }
            
            if (datosFiltradosRec.length > 0) {
                searchContainer.style.display = 'block';
                datosFiltradosRec.forEach(registro => {
                    const fila = document.createElement('tr');
                    fila.innerHTML = `
                        <td>${registro.fechaSalida}</td>
                        <td>${registro.tiposResiduo.join(', ')}</td>
                        <td>${registro.destino}</td>
                        <td>${formatearNombre(registro.responsable)}</td>
                    `;
                    cuerpoRecoleccion.appendChild(fila);
                });
            } else {
                searchContainer.style.display = 'block';
                cuerpoRecoleccion.innerHTML = `
                    <tr>
                        <td colspan="4" class="empty-state">
                            <i class="fas fa-search"></i>
                            <p>No se encontraron registros que coincidan con "${searchTerm}"</p>
                        </td>
                    </tr>
                `;
            }
        }

        // ============================================================
        // GENERAR PDF
        // ============================================================
        function generarPDF() {
            if (datosFiltrados.length === 0 && datosDevoluciones.length === 0 && (!datosRecoleccion || datosRecoleccion.length === 0)) {
                Swal.fire('Error', 'No hay datos para generar el PDF.', 'error');
                return;
            }

            $('#overlay').css('display', 'flex');

            setTimeout(() => {
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF({
                    orientation: 'landscape',
                    unit: 'mm',
                    format: 'letter'
                });

                const pageWidth = doc.internal.pageSize.getWidth();
                const pageHeight = doc.internal.pageSize.getHeight();
                const margin = 10;
                let startY = 40;
                let totalPagesExp = "{total_pages_count_placeholder}";
                const simboloUnidad = getUnidadSimboloPDF();
                let esPrimeraPagina = true;

                // ============================================================
                // FUNCIÓN DE ENCABEZADO (SOLO PARA PRIMERA PÁGINA)
                // ============================================================
                function addHeader() {
                    const iconUrl = "../../Imágenes/Icono.png";
                    const img = new Image();
                    img.src = iconUrl;
                    doc.addImage(img, 'PNG', margin, 12, 20, 20);

                    doc.setFontSize(11);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(44, 62, 80);
                    doc.text('REGISTRO DE TRAZABILIDAD & VOLUMEN DE RESIDUOS', margin + 25, 16);
                    doc.text(`Período: ${obtenerNombreMes(mesSeleccionado)} ${anioSeleccionado}`, margin + 25, 22);
                    doc.text(`Unidad: ${simboloUnidad.toUpperCase()}`, margin + 25, 28);
                    
                    doc.setFontSize(8);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(100, 100, 100);
                    doc.text(`Generado: ${new Date().toLocaleDateString('es-ES')}`, pageWidth - margin, 15, { align: 'right' });
                }

                // ============================================================
                // FUNCIÓN DE PIE DE PÁGINA
                // ============================================================
                function addFooter(data) {
                    doc.setFontSize(8);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(100, 100, 100);
                    
                    var str = "Página " + doc.internal.getNumberOfPages();
                    if (typeof doc.putTotalPages === 'function') {
                        str = str + " de " + totalPagesExp;
                    }
                    doc.text(str, pageWidth - margin, pageHeight - 10, { align: 'right' });
                }

                // ============================================================
                // FUNCIÓN PARA NUEVA PÁGINA (SOLO PIE DE PÁGINA, SIN ENCABEZADO)
                // ============================================================
                function nuevaPaginaSinHeader() {
                    doc.addPage();
                    // No llamamos a addHeader() aquí
                    // Solo agregamos el pie de página automáticamente con autoTable
                }

                // ============================================================
                // FUNCIÓN PARA NUEVA PÁGINA CON ENCABEZADO (SOLO PRIMERA VEZ)
                // ============================================================
                function nuevaPaginaConHeader() {
                    doc.addPage();
                    if (esPrimeraPagina) {
                        addHeader();
                        esPrimeraPagina = false;
                    }
                }

                // ============================================================
                // PÁGINA 1: TOTALES POR TIPO DE RESIDUO
                // ============================================================
                // Primera página: mostramos el encabezado
                addHeader();
                esPrimeraPagina = false;
                startY = 40;

                const tipos = ['Común', 'Plástico', 'Aluminio', 'Cartón', 'Papel', 'Vidrio', 'Chatarra', 'RPBI'];
                
                const totalesIngresos = {};
                const totalesDevoluciones = {};
                
                tipos.forEach(t => {
                    totalesIngresos[t] = 0;
                    totalesDevoluciones[t] = 0;
                });

                datosFiltrados.forEach(reg => {
                    const tipo = reg.tipoResiduo;
                    if (totalesIngresos.hasOwnProperty(tipo)) {
                        totalesIngresos[tipo] += parseFloat(reg.cantidad) || 0;
                    }
                });

                datosDevoluciones.forEach(reg => {
                    const tipo = reg.tipoResiduo;
                    if (totalesDevoluciones.hasOwnProperty(tipo)) {
                        totalesDevoluciones[tipo] += parseFloat(reg.cantidad) || 0;
                    }
                });

                doc.setFontSize(14);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(44, 62, 80);
                doc.text(`TOTALES POR TIPO DE RESIDUO - UNIDAD: ${simboloUnidad.toUpperCase()}`, pageWidth / 2, startY, { align: 'center' });
                startY += 6;

                const headerRow = ['Tipo'];
                const ingresosRow = ['Ingresos'];
                const devolucionesRow = ['Devoluciones'];
                const diferenciaRow = ['Total (Diferencia)'];

                tipos.forEach(tipo => {
                    const ingresos = convertirCantidadPDF(totalesIngresos[tipo] || 0);
                    const devoluciones = convertirCantidadPDF(totalesDevoluciones[tipo] || 0);
                    const diferencia = ingresos - devoluciones;
                    
                    headerRow.push(tipo);
                    ingresosRow.push(`${ingresos.toFixed(2)} ${simboloUnidad}`);
                    devolucionesRow.push(`${devoluciones.toFixed(2)} ${simboloUnidad}`);
                    diferenciaRow.push(`${diferencia.toFixed(2)} ${simboloUnidad}`);
                });

                const totalesData = [headerRow, ingresosRow, devolucionesRow, diferenciaRow];

                doc.autoTable({
                    startY: startY,
                    head: [totalesData[0]],
                    body: totalesData.slice(1),
                    theme: 'grid',
                    headStyles: {
                        fillColor: [44, 62, 80],
                        textColor: 255,
                        fontStyle: 'bold',
                        fontSize: 8,
                        halign: 'center'
                    },
                    bodyStyles: {
                        fontSize: 7,
                        textColor: 0,
                        halign: 'center'
                    },
                    margin: { left: margin, right: margin },
                    tableWidth: pageWidth - (2 * margin),
                    didDrawPage: addFooter
                });

                startY = doc.lastAutoTable.finalY + 15;

                // ============================================================
                // REGISTROS DE RECOLECCIÓN (MISMA PÁGINA, SIN ENCABEZADO)
                // ============================================================
                if (datosRecoleccion && datosRecoleccion.length > 0) {
                    const rectHeight = 8;
                    doc.setFillColor(46, 204, 113);
                    doc.rect(margin, startY, pageWidth - (2 * margin), rectHeight, 'F');
                    
                    doc.setFontSize(12);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(255, 255, 255);
                    doc.text('REGISTROS DE RECOLECCIÓN DE RESIDUOS', pageWidth / 2, startY + (rectHeight / 2), {
                        align: 'center',
                        baseline: 'middle'
                    });
                    startY += rectHeight + 10;

                    const datosRecoleccionTabla = datosRecoleccion.map(reg => {
                        const tiposFormateados = reg.tiposResiduo.map(tipo => tipo.charAt(0).toUpperCase() + tipo.slice(1).toLowerCase());
                        const responsableFormateado = reg.responsable ? 
                            reg.responsable.toLowerCase().split(' ').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ') : 
                            'No Especificado';
                        
                        return [
                            reg.fechaSalida,
                            tiposFormateados.join(', '),
                            reg.destino,
                            responsableFormateado
                        ];
                    });

                    const availableWidth = pageWidth - (2 * margin);
                    
                    doc.autoTable({
                        startY: startY,
                        head: [['Fecha Salida', 'Tipos de Residuo', 'Destino', 'Responsable']],
                        body: datosRecoleccionTabla,
                        theme: 'grid',
                        headStyles: {
                            fillColor: [46, 204, 113],
                            textColor: 255,
                            fontStyle: 'bold',
                            fontSize: 8,
                            halign: 'center'
                        },
                        bodyStyles: {
                            fontSize: 7,
                            textColor: 0,
                            halign: 'center'
                        },
                        margin: { left: margin, right: margin },
                        tableWidth: 'auto',
                        styles: {
                            cellPadding: 2,
                            fontSize: 7,
                            lineColor: [0, 0, 0],
                            lineWidth: 0.1,
                            halign: 'center'
                        },
                        columnStyles: {
                            0: { cellWidth: availableWidth * 0.12 },
                            1: { cellWidth: availableWidth * 0.38 },
                            2: { cellWidth: availableWidth * 0.35 },
                            3: { cellWidth: availableWidth * 0.15 }
                        },
                        didDrawPage: addFooter
                    });
                }

                // ============================================================
                // REGISTROS DE DEVOLUCIÓN (NUEVA PÁGINA - SIN ENCABEZADO)
                // ============================================================
                if (datosDevoluciones && datosDevoluciones.length > 0) {
                    // Nueva página sin encabezado
                    doc.addPage();
                    startY = 20;

                    const rectHeight = 8;
                    doc.setFillColor(155, 89, 182);
                    doc.rect(margin, startY, pageWidth - (2 * margin), rectHeight, 'F');
                    
                    doc.setFontSize(12);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(255, 255, 255);
                    doc.text('REGISTROS DE DEVOLUCIÓN DE RESIDUOS', pageWidth / 2, startY + (rectHeight / 2), {
                        align: 'center',
                        baseline: 'middle'
                    });
                    startY += rectHeight + 10;

                    const devData = datosDevoluciones.map(reg => {
                        const cantidadConvertida = convertirCantidadPDF(reg.cantidad);
                        return [
                            reg.fecha || '',
                            reg.tipoResiduo || '',
                            cantidadConvertida.toFixed(2),
                            reg.clasificacion || '',
                            reg.estadoFisico || '',
                            reg.destino || '',
                            formatearNombre(reg.responsable) || ''
                        ];
                    });

                    const availableWidth = pageWidth - (2 * margin);
                    
                    doc.autoTable({
                        startY: startY,
                        head: [['Fecha', 'Tipo Residuo', `Cantidad (${simboloUnidad})`, 'Clasificación', 'Estado Físico', 'Destino', 'Responsable']],
                        body: devData,
                        theme: 'grid',
                        headStyles: {
                            fillColor: [155, 89, 182],
                            textColor: 255,
                            fontStyle: 'bold',
                            fontSize: 8,
                            halign: 'center'
                        },
                        bodyStyles: {
                            fontSize: 7,
                            textColor: 0,
                            halign: 'center'
                        },
                        margin: { left: margin, right: margin },
                        tableWidth: availableWidth,
                        styles: {
                            cellPadding: 2,
                            fontSize: 7,
                            lineColor: [0, 0, 0],
                            lineWidth: 0.1,
                            halign: 'center'
                        },
                        columnStyles: {
                            0: { cellWidth: availableWidth * 0.12 },
                            1: { cellWidth: availableWidth * 0.14 },
                            2: { cellWidth: availableWidth * 0.14 },
                            3: { cellWidth: availableWidth * 0.14 },
                            4: { cellWidth: availableWidth * 0.14 },
                            5: { cellWidth: availableWidth * 0.16 },
                            6: { cellWidth: availableWidth * 0.16 }
                        },
                        didDrawPage: addFooter
                    });
                }

                // ============================================================
                // DETALLE DE INGRESOS POR EDIFICIO (NUEVA PÁGINA - SIN ENCABEZADO)
                // ============================================================
                const datosAgrupados = {};
                
                datosFiltrados.forEach(reg => {
                    if (!datosAgrupados[reg.edificio]) {
                        datosAgrupados[reg.edificio] = {
                            registros: [],
                            totales: { común: 0, plástico: 0, aluminio: 0, cartón: 0, papel: 0, vidrio: 0, chatarra: 0, rpbi: 0 }
                        };
                    }
                    datosAgrupados[reg.edificio].registros.push(reg);
                    
                    const tipo = reg.tipoResiduo.toLowerCase();
                    if (datosAgrupados[reg.edificio].totales.hasOwnProperty(tipo)) {
                        datosAgrupados[reg.edificio].totales[tipo] += parseFloat(reg.cantidad) || 0;
                    }
                });

// ORDEN COMPLETO: Edificios + Locales Comerciales
const edificiosOrdenPDF = [
    "CBA", "CBB", "CBC", "Torre #1", "Torre #2",
    "A-05: Pronto #1", "A-06: Espresso Americano #1", "A-07: City Net",
    "T2-02: Punto Farma", "T2-03: Sumitec",
    "B-01: Galeano", "B-02: Cofinter", "B-03: Cuscatlan", "B-04: Claro",
    "B-05: Ficohsa", "B-06: Davivienda", "B-07: Lafise",
    "C-01: Occidente",
    "T1-01: Espresso Americano #2", "T1-02: Sagrada Familia", "T1-03: Pacasa", "T1-04: Pronto #2"
];
const edificiosAProcesar = edificiosOrdenPDF.filter(e => datosAgrupados.hasOwnProperty(e));

                if (edificiosAProcesar.length > 0) {
                    // Primera página de edificios (sin encabezado)
                    doc.addPage();
                    startY = 20;
                    
                    let primerEdificio = true;

                    for (const edificio of edificiosAProcesar) {
                        const dataEdificio = datosAgrupados[edificio];
                        
                        if (!dataEdificio || dataEdificio.registros.length === 0) {
                            continue;
                        }
                        
                        if (!primerEdificio) {
                            doc.addPage();
                            startY = 20;
                        } else {
                            primerEdificio = false;
                        }
                        
                        // Título del Edificio
                        const rectHeight = 10;
                        doc.setFillColor(52, 152, 219);
                        doc.rect(margin, startY, pageWidth - (2 * margin), rectHeight, 'F');
                        
                        doc.setFontSize(14);
                        doc.setFont('helvetica', 'bold');
                        doc.setTextColor(255, 255, 255);
                        
// Determinar si es edificio o local comercial
const esLocal = edificio.includes(':');
const tituloUbicacion = esLocal ? `Local Comercial: ${edificio}` : `Edificio: ${edificio}`;

doc.text(tituloUbicacion, pageWidth / 2, startY + (rectHeight / 2), {
    align: 'center',
    baseline: 'middle'
});
                        startY += rectHeight + 8;

                        // TABLA DE TOTALES (por edificio)
                        doc.setFontSize(12);
                        doc.setFont('helvetica', 'bold');
                        doc.setTextColor(44, 62, 80);
                        doc.text(`TOTALES POR TIPO DE RESIDUO - UNIDAD: ${simboloUnidad.toUpperCase()}`, pageWidth / 2, startY, { align: 'center' });
                        
                        const totalesDataEdif = [
                            ['Común', 'Plástico', 'Aluminio', 'Cartón', 'Papel', 'Vidrio', 'Chatarra', 'RPBI'],
                            [
                                `${convertirCantidadPDF(dataEdificio.totales.común).toFixed(2)} ${simboloUnidad}`,
                                `${convertirCantidadPDF(dataEdificio.totales.plástico).toFixed(2)} ${simboloUnidad}`,
                                `${convertirCantidadPDF(dataEdificio.totales.aluminio).toFixed(2)} ${simboloUnidad}`,
                                `${convertirCantidadPDF(dataEdificio.totales.cartón).toFixed(2)} ${simboloUnidad}`,
                                `${convertirCantidadPDF(dataEdificio.totales.papel).toFixed(2)} ${simboloUnidad}`,
                                `${convertirCantidadPDF(dataEdificio.totales.vidrio).toFixed(2)} ${simboloUnidad}`,
                                `${convertirCantidadPDF(dataEdificio.totales.chatarra).toFixed(2)} ${simboloUnidad}`,
                                `${convertirCantidadPDF(dataEdificio.totales.rpbi).toFixed(2)} ${simboloUnidad}`
                            ]
                        ];
                        
                        doc.autoTable({
                            startY: startY + 4,
                            head: [totalesDataEdif[0]],
                            body: [totalesDataEdif[1]],
                            theme: 'grid',
                            headStyles: {
                                fillColor: [44, 62, 80],
                                textColor: 255,
                                fontStyle: 'bold',
                                fontSize: 8,
                                halign: 'center'
                            },
                            bodyStyles: {
                                fontSize: 8,
                                textColor: 0,
                                halign: 'center'
                            },
                            margin: { left: margin, right: margin },
                            tableWidth: pageWidth - (2 * margin),
                            styles: { cellPadding: 3, fontSize: 8, halign: 'center' },
                            didDrawPage: addFooter
                        });
                        
                        startY = doc.lastAutoTable.finalY + 10;

                        // DETALLE DE REGISTROS (por edificio)
                        if (dataEdificio.registros.length > 0) {
                            doc.setFontSize(12);
                            doc.setFont('helvetica', 'bold');
                            doc.setTextColor(44, 62, 80);
                            doc.text('DETALLE DE REGISTROS', pageWidth / 2, startY, { align: 'center' });

                            const datosTabla = dataEdificio.registros.map(registro => {
                                const clasificacionOrganico = registro.clasificacion.toLowerCase().includes('orgánico') ? 'X' : '';
                                const clasificacionInorganico = registro.clasificacion.toLowerCase().includes('inorgánico') ? 'X' : '';
                                const estadoSolido = registro.estadoFisico.toLowerCase().includes('sólido') ? 'X' : '';
                                const estadoLiquido = registro.estadoFisico.toLowerCase().includes('líquido') ? 'X' : '';
                                const estadoGaseoso = registro.estadoFisico.toLowerCase().includes('gaseoso') ? 'X' : '';
                                
                                const cantidadConvertida = convertirCantidadPDF(registro.cantidad);
                                const cantidadStr = cantidadConvertida.toFixed(2);
                                
                                const cantidadComun = registro.tipoResiduo.toLowerCase().includes('común') ? cantidadStr : '';
                                const cantidadPlastico = registro.tipoResiduo.toLowerCase().includes('plástico') ? cantidadStr : '';
                                const cantidadAluminio = registro.tipoResiduo.toLowerCase().includes('aluminio') ? cantidadStr : '';
                                const cantidadCarton = registro.tipoResiduo.toLowerCase().includes('cartón') ? cantidadStr : '';
                                const cantidadPapel = registro.tipoResiduo.toLowerCase().includes('papel') ? cantidadStr : '';
                                const cantidadVidrio = registro.tipoResiduo.toLowerCase().includes('vidrio') ? cantidadStr : '';
                                const cantidadChatarra = registro.tipoResiduo.toLowerCase().includes('chatarra') ? cantidadStr : '';
                                const cantidadRPBI = registro.tipoResiduo.toLowerCase().includes('rpbi') ? cantidadStr : '';
                                
                                const responsableFormateado = registro.responsable ? 
                                    registro.responsable.toLowerCase().split(' ').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ') : 
                                    'N/A';
                                
                                return [
                                    formatearFecha(registro.fecha),
                                    cantidadComun,
                                    cantidadPlastico,
                                    cantidadAluminio,
                                    cantidadCarton,
                                    cantidadPapel,
                                    cantidadVidrio,
                                    cantidadChatarra,
                                    cantidadRPBI,
                                    clasificacionOrganico,
                                    clasificacionInorganico,
                                    estadoSolido,
                                    estadoLiquido,
                                    estadoGaseoso,
                                    responsableFormateado
                                ];
                            });

                            const availableWidth = pageWidth - (2 * margin);
                            const columnWidths = {
                                0: availableWidth * 0.06,
                                1: availableWidth * 0.05,
                                2: availableWidth * 0.05,
                                3: availableWidth * 0.05,
                                4: availableWidth * 0.05,
                                5: availableWidth * 0.05,
                                6: availableWidth * 0.05,
                                7: availableWidth * 0.05,
                                8: availableWidth * 0.05,
                                9: availableWidth * 0.05,
                                10: availableWidth * 0.05,
                                11: availableWidth * 0.05,
                                12: availableWidth * 0.05,
                                13: availableWidth * 0.05,
                                14: availableWidth * 0.13
                            };
                            
                            const head = [
                                [
                                    { content: 'Fecha', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
                                    { content: `Tipo de Residuo (${simboloUnidad.toUpperCase()})`, colSpan: 8, styles: { halign: 'center' } },
                                    { content: 'Clasificación', colSpan: 2, styles: { halign: 'center' } },
                                    { content: 'Estado Físico', colSpan: 3, styles: { halign: 'center' } },
                                    { content: 'Responsable', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } }
                                ],
                                [
                                    'Común', 'Plástico', 'Aluminio', 'Cartón', 'Papel', 'Vidrio', 'Chatarra', 'RPBI',
                                    'Orgánico', 'Inorgánico',
                                    'Sólido', 'Líquido', 'Gaseoso'
                                ]
                            ];

                            doc.autoTable({
                                startY: startY + 4,
                                head: head,
                                body: datosTabla,
                                theme: 'grid',
                                headStyles: {
                                    fillColor: [52, 152, 219],
                                    textColor: 255,
                                    fontStyle: 'bold',
                                    fontSize: 5,
                                    halign: 'center',
                                    valign: 'middle',
                                    cellPadding: 1
                                },
                                bodyStyles: {
                                    fontSize: 5,
                                    textColor: 0,
                                    halign: 'center',
                                    valign: 'middle',
                                    cellPadding: 1
                                },
                                margin: { left: margin, right: margin },
                                tableWidth: availableWidth,
                                styles: {
                                    cellPadding: 1,
                                    fontSize: 5,
                                    lineColor: [0, 0, 0],
                                    lineWidth: 0.1
                                },
                                columnStyles: columnWidths,
                                didDrawPage: addFooter
                            });
                            
                            startY = doc.lastAutoTable.finalY + 15;
                        } else {
                            startY += 15;
                        }
                    }
                }

                if (typeof doc.putTotalPages === 'function') {
                    doc.putTotalPages(totalPagesExp);
                }

                const pdfName = `Reporte General - ${mesSeleccionado}-${anioSeleccionado} - ${simboloUnidad.toUpperCase()} - Registro de Trazabilidad & Volumen de Residuos.pdf`;
                const pdfBlob = doc.output('blob');
                const pdfFile = new File([pdfBlob], pdfName, { type: 'application/pdf' });

                $('#overlay').hide();

                Swal.fire({
                    html: `
                        <div style="text-align: center;">
                            <p style="font-size: 1.1em; margin-bottom: 15px;">Reporte generado correctamente</p>
                            <div style="color: #28a745; font-size: 2em; margin-bottom: 15px;">
                                <i class="fas fa-check-circle"></i>
                            </div>
                            <p style="font-size: 0.9em; color: #666; margin-bottom: 10px;">
                                <strong>Reporte:</strong> General<br>
                                <strong>Período:</strong> ${obtenerNombreMes(mesSeleccionado)} ${anioSeleccionado}<br>
                                <strong>Unidad:</strong> ${simboloUnidad.toUpperCase()}<br>
                                <strong>Registros:</strong> ${datosFiltrados.length} ingresos | ${datosDevoluciones.length} devoluciones | ${datosRecoleccion ? datosRecoleccion.length : 0} recolecciones
                            </p>
                            <p style="font-size: 0.9em; color: #666; margin-bottom: 20px;">¿Qué deseas hacer con el PDF?</p>
                            <div style="display: flex; justify-content: center; gap: 10px;">
                                <button id="sharePdfBtn" class="swal2-confirm swal2-styled" style="background-color: #007bff;">
                                    <i class="fas fa-share-alt"></i> Compartir
                                </button>
                                <button id="downloadPdfBtn" class="swal2-cancel swal2-styled" style="background-color: #6c757d;">
                                    <i class="fas fa-download"></i> Descargar
                                </button>
                            </div>
                        </div>
                    `,
                    icon: 'success',
                    showConfirmButton: false,
                    showCloseButton: true,
                    allowOutsideClick: false,
                    didOpen: () => {
                        document.getElementById('sharePdfBtn').addEventListener('click', async function() {
                            try {
                                if (navigator.share) {
                                    await navigator.share({
                                        files: [pdfFile],
                                        title: pdfName,
                                        text: `Comparto el reporte de residuos del período ${obtenerNombreMes(mesSeleccionado)} ${anioSeleccionado} en ${simboloUnidad.toUpperCase()}.`
                                    });
                                } else {
                                    doc.save(pdfName);
                                }
                            } catch (error) {
                                console.error('Error al compartir el archivo:', error);
                                if (error.name !== 'AbortError') {
                                    doc.save(pdfName);
                                }
                            }
                        });
                        
                        document.getElementById('downloadPdfBtn').addEventListener('click', function() {
                            doc.save(pdfName);
                        });
                    }
                }).then((result) => {
                    if (result.dismiss === Swal.DismissReason.close) {
                    }
                });

            }, 500);
        }
