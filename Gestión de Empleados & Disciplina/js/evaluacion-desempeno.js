        const MAX_PDFS_ALMACENADOS = 5;
        let totalCriterios = 0;
        let empleadosData = [];

        const canvas = document.getElementById("firmaCanvas");
        const canvasColaborador = document.getElementById("firmaCanvasColaborador");
        let padEvaluador = null;
        let padColaborador = null;

        function initializeCanvas() {
            if (window.PibrisaSignature && typeof window.PibrisaSignature.create === 'function') {
                if (!padColaborador && canvasColaborador) {
                    padColaborador = window.PibrisaSignature.create(canvasColaborador, {
                        title: 'Firma del Colaborador (Opcional)',
                        required: false,
                        containerId: 'firmaContainerColaborador',
                        eraserButtonId: 'toggleEraserColaborador',
                        undoButtonId: 'undoColaborador',
                        redoButtonId: 'redoColaborador',
                        clearButtonId: 'clearSignatureColaborador',
                        onChange: () => setTimeout(verificarFormulario, 30)
                    });
                }
                if (!padEvaluador && canvas) {
                    padEvaluador = window.PibrisaSignature.create(canvas, {
                        title: 'Firma del Evaluador',
                        required: true,
                        containerId: 'firmaContainer',
                        eraserButtonId: 'toggleEraser',
                        undoButtonId: 'undo',
                        redoButtonId: 'redo',
                        clearButtonId: 'clearSignature',
                        onChange: () => setTimeout(verificarFormulario, 30)
                    });
                }
            }
            setTimeout(verificarFormulario, 100);
        }

        function updateButtonStates() {
            if (padEvaluador) padEvaluador.syncStatus(true);
            if (padColaborador) padColaborador.syncStatus(true);
        }

        function clearSignature(canvasElement) {
            const pad = window.PibrisaSignature && window.PibrisaSignature.get(canvasElement);
            if (pad) pad.clear(false);
            setTimeout(verificarFormulario, 60);
        }

        function setupSignatureEvents() {
            initializeCanvas();
        }
        
        // INICIO: Funciones de Autocompletado (Modificadas)
        async function cargarEmpleados() {
            const urlObtener = window.PIBRISA_ENDPOINTS.EMPLEADOS_OBTENER;
            const inputEmpleado = $('#nombreEmpleado');

            const aplicarEmpleados = (activos) => {
                if (Array.isArray(activos) && activos.length > 0) {
                    empleadosData = activos.slice().sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es'));
                    inputEmpleado.attr('placeholder', 'Escriba para buscar un empleado...');
                }
            };

            try {
                if (window.PibrisaEmployees && typeof window.PibrisaEmployees.loadActivos === 'function') {
                    const res = await window.PibrisaEmployees.loadActivos({
                        url: urlObtener,
                        onUpdate: (info) => {
                            if (info && Array.isArray(info.activos)) {
                                aplicarEmpleados(info.activos);
                            }
                        }
                    });
                    if (res && Array.isArray(res.activos) && res.activos.length > 0) {
                        aplicarEmpleados(res.activos);
                        return;
                    }
                }
                const response = await fetch(urlObtener + '?t=' + Date.now());
                const data = await response.json();
                if (data && Array.isArray(data.activos)) {
                    aplicarEmpleados(data.activos);
                } else {
                    throw new Error("No se encontraron datos de empleados activos.");
                }
            } catch (error) {
                console.error("Error al cargar empleados:", error);
                if (empleadosData.length === 0) {
                    inputEmpleado.attr('placeholder', 'Error al cargar empleados');
                    Swal.fire('Error', 'No se pudo obtener la lista de empleados. Por favor, revise la conexión o la URL del script.', 'error');
                }
            }
        }
        
        function setupAutocomplete() {
            const input = $('#nombreEmpleado');
            const list = $('.autocomplete-list');
            const hiddenId = $('#identidadEmpleado');

            input.on('input', function() {
                const valor = input.val().trim().toLowerCase();
                hiddenId.val(''); // Limpiar la identidad si el usuario modifica el campo
                
                if (valor.length < 2) { // Empezar a buscar después de 2 caracteres
                    list.hide().empty();
                    verificarFormulario();
                    return;
                }

                const sugerencias = empleadosData.filter(col => col.nombre.toLowerCase().includes(valor));
                list.empty();

                if (sugerencias.length > 0) {
                    sugerencias.forEach(sug => {
                        list.append(`<div class="autocomplete-item" data-id="${sug.identidad}">${sug.nombre}</div>`);
                    });
                    list.show();
                } else {
                    list.hide();
                }
                verificarFormulario(); // Verificar en cada pulsación
            });

            // Usar delegación de eventos para los ítems creados dinámicamente
            $(document).on('click', '.autocomplete-item', function() {
                const nombre = $(this).text();
                const id = $(this).data('id');
                input.val(nombre);
                hiddenId.val(id);
                list.hide().empty();
                verificarFormulario();
            });

            // Ocultar la lista si se hace clic fuera del contenedor
            $(document).on('click', function(e) {
                if (!$(e.target).closest('.autocomplete-container').length) {
                    list.hide();
                }
            });
        }
        // FIN: Funciones de Autocompletado

        function crearCriteriosDeEvaluacion() {
            const criterios = {
                productividad: ["Capacidad del empleado para completar las tareas de limpieza asignadas en el tiempo estipulado.", "Medición de la eficiencia en la realización de las labores diarias.", "Revisión de la calidad de la limpieza realizada en las áreas asignadas.", "Observación de la atención al detalle y la capacidad para mantener los estándares de limpieza requeridos.", "Evaluación del uso adecuado de productos de limpieza y equipos.", "Minimización del desperdicio y cuidado de los recursos proporcionados.", "Tiene la capacidad y autonomía para realizar las tareas asignadas de forma independiente sin necesidad de supervisión constante."],
                iniciativa: ["Se muestra asequible al cambio.", "Se anticipa a las dificultades.", "Tiene gran capacidad para resolver problemas.", "Muestra aptitud para integrarse al equipo.", "Se identifica fácilmente con los objetivos del equipo.", "Planifica sus actividades.", "Se preocupa por alcanzar las metas.", "Mantiene un seguimiento efectivo y preciso de los registros proporcionados para documentar sus actividades diarias en el trabajo."],
                conducta: ["Registro de la puntualidad y asistencia del empleado.", "Manejo de ausencias y justificaciones en caso de retrasos.", "Observación de la actitud del empleado hacia el trabajo y sus compañeros.", "Colaboración con el equipo y disposición para realizar tareas adicionales cuando sea necesario.", "Respeto y seguimiento de las normas de seguridad, higiene y procedimientos establecidos.", "Adherencia a las políticas internas del proyecto.", "Evita los conflictos dentro del trabajo."]
            };
            totalCriterios = 0;

            const crearOpciones = (pilar, index) => `
                <div class="rating-options">
                    <input type="radio" id="${pilar}-cumple-${index}" name="${pilar}-${index}" value="2"><label for="${pilar}-cumple-${index}">Cumple</label>
                    <input type="radio" id="${pilar}-parcial-${index}" name="${pilar}-${index}" value="1"><label for="${pilar}-parcial-${index}">Cumple Parcial</label>
                    <input type="radio" id="${pilar}-nocumple-${index}" name="${pilar}-${index}" value="0"><label for="${pilar}-nocumple-${index}">No Cumple</label>
                </div>`;

            const popularContenedor = (idContenedor, pilar, listaCriterios) => {
                const container = document.getElementById(idContenedor);
                listaCriterios.forEach((criterio, index) => {
                    const item = document.createElement('div');
                    item.className = 'rating-item';
                    item.innerHTML = `<div class="rating-label">${criterio}</div>${crearOpciones(pilar, index)}`;
                    container.appendChild(item);
                    totalCriterios++;
                });
            };

            popularContenedor('productividadContainer', 'prod', criterios.productividad);
            popularContenedor('iniciativaContainer', 'inic', criterios.iniciativa);
            popularContenedor('conductaContainer', 'cond', criterios.conducta);
            
            document.querySelectorAll('input[type="radio"]').forEach(radio => {
                radio.addEventListener('change', () => {
                    calcularResultados();
                    verificarFormulario();
                });
            });
        }

        function calcularResultados() {
            const calcularPuntos = containerId => Array.from(document.querySelectorAll(`#${containerId} input[type="radio"]:checked`)).reduce((sum, radio) => sum + parseInt(radio.value), 0);

            const puntosProductividad = calcularPuntos('productividadContainer');
            const puntosIniciativa = calcularPuntos('iniciativaContainer');
            const puntosConducta = calcularPuntos('conductaContainer');

            $('#puntosProductividad').text(puntosProductividad);
            $('#puntosIniciativa').text(puntosIniciativa);
            $('#puntosConducta').text(puntosConducta);
            
            const totalPuntos = puntosProductividad + puntosIniciativa + puntosConducta;
            $('#puntosTotal').text(totalPuntos);

            const notaFinal = (totalPuntos * 100) / 44;
            $('#notaFinal').text(notaFinal.toFixed(2));
        }

        function isCanvasBlank(canvasEl) {
            if (!canvasEl) return true;
            if (window.PibrisaSignature && typeof window.PibrisaSignature.isBlank === 'function') {
                return window.PibrisaSignature.isBlank(canvasEl);
            }
            return true;
        }

        function verificarFormulario() {
            const otrosCampos = ["#puesto", "#fechaEvaluacion", "#nombreEvaluador"];
            const otrosCamposLlenos = otrosCampos.every(campo => $(campo).val() && $(campo).val().trim() !== "");
            
            const nombreEmpleadoValido = $('#nombreEmpleado').val().trim() !== '' && $('#identidadEmpleado').val().trim() !== '';
            
            const calificacionesCompletas = document.querySelectorAll('input[type="radio"]:checked').length === totalCriterios;
            const hayFirmaEvaluador = !isCanvasBlank(document.getElementById('firmaCanvas'));
            
            $("#generarPdf").prop("disabled", !(otrosCamposLlenos && nombreEmpleadoValido && calificacionesCompletas && hayFirmaEvaluador));
        }

        document.addEventListener('DOMContentLoaded', function() {
            document.getElementById("fechaEvaluacion").value = new Date().toISOString().split('T')[0];
            initializeCanvas();
            setupSignatureEvents();
            crearCriteriosDeEvaluacion();
            cargarEmpleados();
            setupAutocomplete(); // Llamar a la nueva función
            configurarEventos();
            setTimeout(mostrarBotonesConstanciasPendientes, 1000);
            updateButtonStates();
        });

        function configurarEventos() {
            // Eventos para todos los campos, excepto el de nombre de empleado que ya es manejado
            $("input:not(#nombreEmpleado), textarea, select").on("input change", verificarFormulario);
            $('#generarPdf').on('click', generarPDF);
        }

        async function guardarPDFEnStorage(pdfBlob, pdfData) {
            try {
                let pdfsExistentes = JSON.parse(localStorage.getItem('pdfsEvaluacionesDesempeno') || '[]');
                const reader = new FileReader();
                const dataUrl = await new Promise(resolve => {
                    reader.onloadend = () => resolve(reader.result);
                    reader.readAsDataURL(pdfBlob);
                });
                const nuevoPDF = { ...pdfData, data: dataUrl, timestamp: Date.now() };
                pdfsExistentes.unshift(nuevoPDF);
                if (pdfsExistentes.length > MAX_PDFS_ALMACENADOS) {
                    pdfsExistentes.pop();
                }
                localStorage.setItem('pdfsEvaluacionesDesempeno', JSON.stringify(pdfsExistentes));
                mostrarBotonesConstanciasPendientes();
            } catch (error) { console.error('Error al guardar PDF:', error); }
        }

        function formatearFecha(fecha, paraArchivo = false) {
            if (!fecha) return '';
            const date = new Date(fecha + 'T00:00:00');
            return paraArchivo ? `${date.getDate()}-${date.getMonth() + 1}-${date.getFullYear()}` : date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
        }
        
        async function enviarDatosAGoogleSheet() {
            // =========================================================================
            // ¡IMPORTANTE! Reemplaza esta URL con la URL de tu script implementado.
            // =========================================================================
            const URL_SCRIPT_SALIDA = window.PIBRISA_ENDPOINTS.EVALUACION_DESEMPENO_ENVIAR; 

            if (URL_SCRIPT_SALIDA === "URL_DE_TU_SCRIPT_SALIDA_AQUI") {
                 Swal.fire({
                    icon: 'error',
                    title: 'Configuración Incompleta',
                    text: 'Se debe configurar la URL del script "Salida" para poder guardar los datos.',
                });
                return false;
            }

            const getScores = (containerId) => {
                return Array.from(document.querySelectorAll(`#${containerId} .rating-item`)).map(item => {
                    return item.querySelector('input:checked')?.value || '0';
                });
            };

            const payload = {
                fecha: $('#fechaEvaluacion').val(),
                nombre: $('#nombreEmpleado').val(),
                identidad: $('#identidadEmpleado').val(),
                productividad: getScores('productividadContainer'),
                iniciativa: getScores('iniciativaContainer'),
                conducta: getScores('conductaContainer'),
                observaciones: $('#comentariosGenerales').val(),
                compromiso: $('#compromisoMejora').val(),
                recomendaciones: $('#recomendaciones').val()
            };
            
            try {
                const response = await fetch(URL_SCRIPT_SALIDA, {
                    method: 'POST',
                    mode: 'cors',
                    cache: 'no-cache',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(payload),
                    redirect: 'follow'
                });
                const result = await response.json();
                if(result.status !== 'success'){
                    throw new Error(result.message);
                }
                return true; 
            } catch (error) {
                console.error("Error al enviar datos a Google Sheet:", error);
                Swal.fire('Error de Conexión', `No se pudieron registrar los datos en la hoja de cálculo. <br><small>Error: ${error.message}</small>`, 'error');
                return false;
            }
        }


        async function generarPDF() {
            const confirmacion = await Swal.fire({
                title: '¿Generar Evaluación?',
                html: `<div style="text-align: center;"><p style="font-size: 1.1em; margin-bottom: 15px;">¿Estás seguro de que quieres generar la evaluación de desempeño?</p><div style="color: #f39c12; font-size: 2.5em; margin-bottom: 15px;"><i class="fas fa-exclamation-triangle"></i></div><p style="font-size: 0.9em; color: #666; margin-bottom: 10px;"><strong>Empleado:</strong> ${$("#nombreEmpleado").val()}<br><strong>Fecha de evaluación:</strong> ${formatearFecha($("#fechaEvaluacion").val())}</p><p style="font-size: 0.85em; color: #e74c3c; font-style: italic;">Esta acción registrará los datos y generará un documento formal.</p></div>`,
                icon: 'warning', showCancelButton: true, confirmButtonColor: '#3085d6', cancelButtonColor: '#d33', confirmButtonText: 'Sí, generar', cancelButtonText: 'Cancelar', reverseButtons: true, focusCancel: true
            });
            if (!confirmacion.isConfirmed) return;
            
            $('#overlay').css('display', 'flex');
            $('#loadingStatus').text('Enviando datos a la hoja de cálculo...');

            const datosEnviados = await enviarDatosAGoogleSheet();
            if (!datosEnviados) {
                $('#overlay').hide();
                return;
            }

            $('#loadingStatus').text('Generando el documento PDF...');

            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', format: 'letter', unit: 'mm' });
            
            const getCalificaciones = (containerId) => {
                return Array.from(document.querySelectorAll(`#${containerId} .rating-item`)).map(item => {
                    const criterio = item.querySelector('.rating-label').textContent;
                    let puntajeTexto = 'No Cumple';
                    const valor = item.querySelector('input:checked')?.value;
                    if (valor === '1') puntajeTexto = 'Cumple Parcial';
                    if (valor === '2') puntajeTexto = 'Cumple';
                    return [criterio, puntajeTexto];
                });
            };

            const data = {
                nombreEmpleado: $("#nombreEmpleado").val(), puesto: $("#puesto").val(), fechaEvaluacion: $("#fechaEvaluacion").val(), nombreEvaluador: $("#nombreEvaluador").val(),
                comentarios: $("#comentariosGenerales").val(), compromiso: $("#compromisoMejora").val(), recomendaciones: $("#recomendaciones").val(),
                calificaciones: {
                    productividad: getCalificaciones('productividadContainer'), iniciativa: getCalificaciones('iniciativaContainer'), conducta: getCalificaciones('conductaContainer')
                },
                resultados: {
                    productividad: $("#puntosProductividad").text(), iniciativa: $("#puntosIniciativa").text(), conducta: $("#puntosConducta").text(),
                    total: $("#puntosTotal").text(), final: $("#notaFinal").text()
                }
            };
            
            const margin = 12, pageWidth = doc.internal.pageSize.getWidth(), textWidth = pageWidth - 2 * margin;
            let y = 15;
            
            doc.setFont("times", "bold").setFontSize(14).text("EVALUACIÓN DE DESEMPEÑO Y CONDUCTA", pageWidth / 2, y, { align: 'center' });
            y += 8;
            doc.setDrawColor(100, 100, 100).setLineWidth(0.3).line(margin, y, pageWidth - margin, y);
            y += 10;
            
            doc.setFontSize(10).setTextColor(0, 0, 0);
            doc.setFont("times", "bold").text("Fecha de Evaluación:", margin, y);
            doc.setFont("times", "normal").text(formatearFecha(data.fechaEvaluacion), margin + 35, y);
            doc.setFont("times", "bold").text("Evaluador:", pageWidth / 2, y);
            doc.setFont("times", "normal").text(data.nombreEvaluador, pageWidth / 2 + 20, y);
            y += 6;
            doc.setFont("times", "bold").text("Empleado:", margin, y);
            doc.setFont("times", "normal").text(data.nombreEmpleado, margin + 20, y);
            doc.setFont("times", "bold").text("Puesto:", pageWidth / 2, y);
            doc.setFont("times", "normal").text(data.puesto, pageWidth / 2 + 15, y);
            y += 12;

            const addSectionTable = (title, tableData, subtotal) => {
                if (y > doc.internal.pageSize.getHeight() - 80) { doc.addPage(); y = 15; }
                
                doc.setFont("times", "bold").setFontSize(11).text(title, margin, y);
                y += 7;
                doc.autoTable({
                    startY: y, 
                    head: [["Criterio", "Calificación"]], 
                    body: tableData,
                    foot: [['Total Puntos', subtotal]],
                    theme: 'grid',
                    headStyles: { fillColor: [80, 80, 80], textColor: [255, 255, 255], font: "times", fontSize: 9, cellPadding: 1.5, halign: 'center' },
                    footStyles: { fillColor: [80, 80, 80], textColor: [255, 255, 255], font: "times", fontSize: 9, fontStyle: 'bold', halign: 'center' },
                    styles: { fontSize: 8, font: "times", cellPadding: 1 },
                    columnStyles: { 0: { cellWidth: textWidth * 0.8 }, 1: { halign: 'center' } },
                });
                y = doc.autoTable.previous.finalY + 8;
            };
            addSectionTable("I. Productividad", data.calificaciones.productividad, data.resultados.productividad);
            addSectionTable("II. Iniciativa", data.calificaciones.iniciativa, data.resultados.iniciativa);
            addSectionTable("III. Conducta Laboral", data.calificaciones.conducta, data.resultados.conducta);
            
            const addTextAreaContent = (title, content) => {
                if (content && content.trim() !== '') {
                    if (y > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); y = 15; }
                    doc.setFont("times", "bold").setFontSize(10).text(title, margin, y);
                    y += 5;
                    doc.setFont("times", "normal").setFontSize(9);
                    const lines = doc.splitTextToSize(content, textWidth - 5);
                    doc.text(lines, margin + 2, y);
                    y += (lines.length * 3.5) + 8;
                }
            };
            
            let hasCommentary = (data.comentarios && data.comentarios.trim() !== '') || (data.compromiso && data.compromiso.trim() !== '') || (data.recomendaciones && data.recomendaciones.trim() !== '');
            if (hasCommentary) {
                if (y > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); y = 15; }
                doc.setFont("times", "bold").setFontSize(11).text("IV. Comentarios, Compromisos y Recomendaciones", margin, y);
                y += 10;
                addTextAreaContent("Observaciones y Comentarios Adicionales:", data.comentarios);
                addTextAreaContent("Compromiso de Mejora del Evaluado:", data.compromiso);
                addTextAreaContent("Recomendaciones del evaluador:", data.recomendaciones);
            }

            if (y > doc.internal.pageSize.getHeight() - 80) { doc.addPage(); y = 15; }
            doc.setFont("times", "bold").setFontSize(11).text("V. Resultado Final", margin, y);
            y += 8;
            doc.setFont("times", "normal").setFontSize(10);
            doc.text(`Total de Puntos: ${data.resultados.total}`, margin, y); y += 8;

            const notaFinalLabel = "Nota Final:";
            const notaFinalValue = data.resultados.final;
            doc.setFont("times", "bold").setFontSize(12);
            const labelWidth = doc.getTextWidth(notaFinalLabel);
            doc.text(notaFinalLabel, margin, y + 2);

            const valueX = margin + labelWidth + 3;
            doc.setFont("times", "bold").setFontSize(16);
            const valueWidth = doc.getTextWidth(notaFinalValue);
            
            doc.setFillColor(46, 204, 113);
            doc.roundedRect(valueX - 2, y - 5, valueWidth + 4, 10, 2, 2, 'F');
            doc.setTextColor(255, 255, 255);
            doc.text(notaFinalValue, valueX, y + 2);
            
            doc.setTextColor(0,0,0);
            y += 10;
            
            doc.setFont("times", "italic").setFontSize(8).setTextColor(127, 140, 141);
            const explanation = `La Nota Final se calcula con la fórmula: (Total de Puntos × 100) / 44, donde 44 es el puntaje máximo posible.`;
            doc.text(explanation, margin, y);
            y += 15;

            if (y > doc.internal.pageSize.getHeight() - 45) { doc.addPage(); y = 25; }
            const firmaWidth = 45, firmaHeight = 18, espacio = 15, anchoTotal = firmaWidth * 3 + espacio * 2;
            const inicioX = (pageWidth - anchoTotal) / 2;
            
            const addFirma = (imgDataUrl, x, label, label2 = null, blankCanvas) => {
                if (!blankCanvas) doc.addImage(imgDataUrl, 'PNG', x, y, firmaWidth, firmaHeight);
                doc.setDrawColor(0,0,0).setLineWidth(0.2).line(x, y + firmaHeight + 1, x + firmaWidth, y + firmaHeight + 1);
                doc.setFont("times", "bold").setFontSize(9).setTextColor(0,0,0).text(label, x + firmaWidth/2, y + firmaHeight + 6, { align: 'center' });
                if (label2) doc.text(label2, x + firmaWidth/2, y + firmaHeight + 10, { align: 'center' });
            };

            addFirma(canvasColaborador.toDataURL(), inicioX, "COLABORADOR", null, isCanvasBlank(canvasColaborador));
            addFirma(canvas.toDataURL(), inicioX + firmaWidth + espacio, "EVALUADOR", null, isCanvasBlank(canvas));
            addFirma('', inicioX + (firmaWidth + espacio) * 2, "COORDINADOR", "DE CC.HH.", true);
            
            const nombreArchivo = `${formatearFecha(data.fechaEvaluacion, true)} - Evaluación - ${data.nombreEmpleado}.pdf`;
            const pdfBlob = doc.output('blob');
            const pdfFile = new File([pdfBlob], nombreArchivo, { type: 'application/pdf' });
            await guardarPDFEnStorage(pdfBlob, { name: nombreArchivo, empleado: data.nombreEmpleado, fecha: formatearFecha(data.fechaEvaluacion) });
            
            setTimeout(() => {
                $('#overlay').hide();
                Swal.fire({
                    title: '¡Éxito!',
                    html: `<div style="text-align: center;"><p style="font-size: 1.1em; margin-bottom: 15px;">Evaluación de desempeño generada correctamente</p><div style="color: #28a745; font-size: 2em; margin-bottom: 15px;"><i class="fas fa-check-circle"></i></div><p style="font-size: 0.9em; color: #666; margin-bottom: 20px;">¿Qué deseas hacer con el PDF?</p><div style="display: flex; justify-content: center; gap: 10px;"><button id="sharePdfBtn" class="swal2-confirm swal2-styled" style="background-color: #007bff;"><i class="fas fa-share-alt"></i> Compartir</button><button id="downloadPdfBtn" class="swal2-cancel swal2-styled" style="background-color: #6c757d;"><i class="fas fa-download"></i> Descargar</button></div><p style="font-size: 0.8em; color: #888; margin-top: 15px;"><i class="fas fa-info-circle"></i> El PDF también se ha guardado localmente.</p></div>`,
                    icon: 'success', showConfirmButton: false, showCloseButton: true, allowOutsideClick: false,
                    didOpen: () => {
                        $('#sharePdfBtn').on('click', async () => {
                            try {
                                if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
                                    await navigator.share({ files: [pdfFile], title: nombreArchivo });
                                } else { doc.save(nombreArchivo); }
                            } catch (error) { if (error.name !== 'AbortError') doc.save(nombreArchivo); }
                        });
                        $('#downloadPdfBtn').on('click', () => doc.save(nombreArchivo));
                    }
                }).then(() => location.reload());
            }, 500);
        }
        
        function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
        function scrollToBottom() { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }
        window.addEventListener('scroll', () => {
            $('#scroll-top-button').toggle(window.scrollY > 300);
            $('#scroll-bottom-button').toggle((window.innerHeight + window.scrollY) < document.body.offsetHeight - 100);
        });

        function mostrarBotonesConstanciasPendientes() {
            const pdfs = JSON.parse(localStorage.getItem('pdfsEvaluacionesDesempeno') || '[]');
            const boton = $('#constancia-pendiente-button');
            if (pdfs.length > 0) {
                boton.addClass('pendiente').find('.badge').text(pdfs.length);
                boton.attr('title', `Tienes ${pdfs.length} evaluación(es) pendiente(s)`);
            } else {
                boton.removeClass('pendiente');
            }
        }

        function mostrarTodasLasConstancias() {
            const pdfs = JSON.parse(localStorage.getItem('pdfsEvaluacionesDesempeno') || '[]');
            if (pdfs.length === 0) { Swal.fire('Información', 'No hay evaluaciones guardadas.', 'info'); return; }
            
            let html = `<div style="max-height: 400px; overflow-y: auto; margin-bottom: 20px;">${pdfs.map((pdf, i) => `
                <div style="border: 2px solid #6c757d; border-radius: 10px; padding: 15px; margin-bottom: 12px; text-align: left; background-color: ${pdf.data ? '#f8fff8' : '#fff8f8'};">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                        <strong style="font-size: 1.1em;">${pdf.empleado}</strong>
                        <span style="font-size: 0.8em; color: #6c757d;">#${i + 1}</span>
                    </div>
                    <div style="font-size: 0.9em; color: #555; margin-bottom: 8px;">
                        <div><strong>Fecha:</strong> ${pdf.fecha}</div>
                        <div><strong>Generado:</strong> ${new Date(pdf.timestamp).toLocaleString()}</div>
                    </div>
                    <div style="display: flex; justify-content: center; gap: 8px; flex-wrap: wrap;">
                        <button onclick="compartirConstancia(${i})" class="swal2-confirm swal2-styled" style="background-color: #007bff; font-size: 12px; padding: 8px 12px;"><i class="fas fa-share-alt"></i> Compartir</button>
                        <button onclick="descargarConstancia(${i})" class="swal2-confirm swal2-styled" style="background-color: #28a745; font-size: 12px; padding: 8px 12px;"><i class="fas fa-download"></i> Descargar</button>
                        <button onclick="eliminarConstancia(${i})" class="swal2-cancel swal2-styled" style="background-color: #dc3545; font-size: 12px; padding: 8px 12px;"><i class="fas fa-trash"></i> Eliminar</button>
                    </div>
                </div>`).join('')}</div>
                <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;">
                    <button id="eliminarTodasBtn" class="swal2-cancel swal2-styled" style="background-color: #dc3545; font-size: 12px; padding: 10px 15px;"><i class="fas fa-trash-alt"></i> Eliminar todas</button>
                    <button onclick="Swal.close()" class="swal2-confirm swal2-styled" style="background-color: #6c757d; font-size: 12px; padding: 10px 15px;"><i class="fas fa-times"></i> Cerrar</button>
                </div>`;

            Swal.fire({
                title: `Evaluaciones Recientes (${pdfs.length})`, html, icon: 'info', showConfirmButton: false, showCloseButton: true, width: '95%', maxWidth: '700px',
                didOpen: () => $('#eliminarTodasBtn').on('click', () => {
                    Swal.fire({ title: '¿Eliminar todas las evaluaciones?', text: "Esta acción no se puede deshacer.", icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33', confirmButtonText: 'Sí, eliminar todo' })
                        .then(r => { if (r.isConfirmed) { localStorage.removeItem('pdfsEvaluacionesDesempeno'); mostrarBotonesConstanciasPendientes(); Swal.fire('Eliminadas', '', 'success').then(() => Swal.close()); }});
                })
            });
        }
        
        async function dataUrlToBlob(dataUrl) { return await (await fetch(dataUrl)).blob(); }

        async function compartirConstancia(i) {
            const pdf = JSON.parse(localStorage.getItem('pdfsEvaluacionesDesempeno'))[i];
            if (!pdf.data) { Swal.fire('Error', 'PDF no disponible para compartir.', 'error'); return; }
            const file = new File([await dataUrlToBlob(pdf.data)], pdf.name, { type: 'application/pdf' });
            try {
                if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: pdf.name });
                else descargarConstancia(i);
            } catch (e) { if (e.name !== 'AbortError') descargarConstancia(i); }
        }

        function descargarConstancia(i) {
            const pdf = JSON.parse(localStorage.getItem('pdfsEvaluacionesDesempeno'))[i];
            if (!pdf.data) { Swal.fire('Error', 'PDF no disponible para descargar.', 'error'); return; }
            const a = document.createElement('a'); a.href = pdf.data; a.download = pdf.name;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
        }

        function eliminarConstancia(i) {
            const pdfs = JSON.parse(localStorage.getItem('pdfsEvaluacionesDesempeno'));
            Swal.fire({ title: '¿Eliminar esta evaluación?', icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33', confirmButtonText: 'Sí, eliminar' })
                .then(r => { if (r.isConfirmed) {
                    pdfs.splice(i, 1);
                    localStorage.setItem('pdfsEvaluacionesDesempeno', JSON.stringify(pdfs));
                    mostrarBotonesConstanciasPendientes();
                    Swal.fire('Eliminada', '', 'success').then(() => { Swal.close(); if(pdfs.length > 0) mostrarTodasLasConstancias(); });
                }});
        }
