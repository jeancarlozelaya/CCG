    // =========================================================================
    // CONFIGURACIÓN
    // =========================================================================
    const SCRIPT_URL = window.PIBRISA_ENDPOINTS.REPORTES_ENVIO;
    const TIPO_ACTIVIDAD = "Hojas de Liberación";

    const EDIFICIOS_VALIDOS = ['CBA', 'CBB', 'CBC', 'Torre #1', 'Torre #2', 'Otro'];
    const UBICACIONES_CON_NUMERO = ['Oficina Privada', 'Sala de Juntas'];
    const UBICACIONES_SIN_NUMERO = ['Baños Públicos', 'Comedor', 'Espacio Abierto'];

    const NIVELES_POR_EDIFICIO = {
        'CBA': 5,
        'CBB': 7,
        'CBC': 7,
        'Torre #1': 23,
        'Torre #2': 24
    };

    let archivosPendientes = [];
    let archivosSubidos = [];
    let isSyncing = false;
    let editandoId = null;

    // Configuración de PDF.js
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';

    // =========================================================================
    // ID ÚNICO DE REPORTE
    // =========================================================================
    function generarReporteId() {
        const ts = Date.now();
        const rand = Math.random().toString(36).slice(2, 10).toUpperCase();
        return `ENV-${ts}-${rand}`;
    }

    // =========================================================================
    // LIMPIAR SUFIJO "(contenido)" DEL NOMBRE
    // =========================================================================
    function limpiarNombreArchivo(nombreArchivo) {
        let nombre = normalizarNombreArchivo(nombreArchivo)
            .replace(/\.pdf$/i, '')
            .trim();

        let anterior;
        do {
            anterior = nombre;
            nombre = nombre.replace(/\s*\([^)]*\)\s*$/g, '').trim();
        } while (nombre !== anterior);

        return nombre;
    }

    // =========================================================================
    // PARSEAR NOMBRE
    // =========================================================================
    function parsearNombreArchivo(nombreArchivo) {
        const nombreNormalizado = normalizarNombreArchivo(nombreArchivo);
        const nombre = limpiarNombreArchivo(nombreNormalizado);
        const problemas = [];

        const datos = {
            fecha: '',
            edificio: '',
            nivel: '',
            ubicacion: '',
            numeroOficina: '',
            nombreOriginal: nombreNormalizado
        };

        const fechaMatch = nombre.match(/^(\d{2})-(\d{2})-(\d{4})(?:\s|$)/);
        if (!fechaMatch) {
            problemas.push('Falta la fecha al inicio (formato: DD-MM-AAAA)');
        } else {
            const dia = parseInt(fechaMatch[1]);
            const mes = parseInt(fechaMatch[2]);
            const anio = parseInt(fechaMatch[3]);
            const fechaObj = new Date(anio, mes - 1, dia);
            const fechaTexto = `${fechaMatch[1]}-${fechaMatch[2]}-${fechaMatch[3]}`;
            if (fechaObj.getFullYear() !== anio || fechaObj.getMonth() !== mes - 1 || fechaObj.getDate() !== dia) {
                problemas.push(`Fecha inválida: "${fechaTexto}"`);
            } else {
                datos.fecha = fechaTexto;
            }
        }

        const partes = nombre.split(' - ').map(p => p.trim());

        if (partes.length < 2 || !partes[1]) {
            problemas.push('Falta el edificio (CBA, CBB, CBC, Torre #1, Torre #2, Otro)');
        } else if (!EDIFICIOS_VALIDOS.includes(partes[1])) {
            problemas.push(`Edificio inválido: "${partes[1]}"`);
        } else {
            datos.edificio = partes[1];
        }

        if (datos.edificio === 'Otro') {
            if (partes.length < 3 || !partes[2]) {
                problemas.push('Cuando el edificio es "Otro", falta el texto descriptivo');
            } else {
                datos.ubicacion = partes[2];
            }
            return { valido: problemas.length === 0, datos, problemas, nombreLimpio: nombre };
        }

        if (datos.edificio && datos.edificio !== 'Otro') {
            if (partes.length < 3 || !partes[2]) {
                problemas.push('Falta el nivel (formato: "Nivel N")');
            } else {
                const nivelMatch = partes[2].match(/^Nivel\s+(\d+)$/i);
                if (!nivelMatch) {
                    problemas.push(`Nivel inválido: "${partes[2]}" (debe ser "Nivel N")`);
                } else {
                    datos.nivel = nivelMatch[1];
                }
            }

            if (partes.length < 4 || !partes[3]) {
                problemas.push('Falta la ubicación (Baños Públicos, Comedor, Espacio Abierto, Oficina Privada, Sala de Juntas)');
            } else {
                const ubicacion = partes[3];
                const esValida = UBICACIONES_CON_NUMERO.includes(ubicacion) || UBICACIONES_SIN_NUMERO.includes(ubicacion);
                if (!esValida) {
                    problemas.push(`Ubicación inválida: "${ubicacion}"`);
                } else {
                    datos.ubicacion = ubicacion;
                }
            }

            if (UBICACIONES_CON_NUMERO.includes(datos.ubicacion)) {
                if (partes.length >= 5 && partes[4]) {
                    datos.numeroOficina = partes[4];
                } else {
                    datos.numeroOficina = 'Sin número';
                }
            } else if (datos.ubicacion && partes.length >= 5 && partes[4]) {
                problemas.push(`La ubicación "${datos.ubicacion}" no debe llevar número`);
            }
        }

        return { valido: problemas.length === 0, datos, problemas, nombreLimpio: nombre };
    }

    // =========================================================================
    // CONSTRUIR NOMBRE DESDE LOS CAMPOS
    // =========================================================================
    function construirNombreDesdeCampos(campos) {
        const partes = [];
        partes.push(campos.fecha);
        partes.push(campos.edificio);

        if (campos.edificio === 'Otro') {
            if (campos.ubicacion) partes.push(campos.ubicacion);
            return partes.filter(Boolean).join(' - ') + '.pdf';
        }

        if (campos.nivel) partes.push(`Nivel ${campos.nivel}`);
        if (campos.ubicacion) partes.push(campos.ubicacion);

        if (UBICACIONES_CON_NUMERO.includes(campos.ubicacion)) {
            if (campos.numeroOficina && campos.numeroOficina !== 'Sin número') {
                partes.push(campos.numeroOficina);
            }
        }

        return partes.filter(Boolean).join(' - ') + '.pdf';
    }

    // =========================================================================
    // FECHA ENTRE FORMATOS
    // =========================================================================
    function fechaAInput(fechaDDMMYYYY) {
        const m = fechaDDMMYYYY.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        if (!m) return '';
        return `${m[3]}-${m[2]}-${m[1]}`;
    }

    function fechaDesdeInput(fechaISO) {
        const m = fechaISO.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return '';
        return `${m[3]}-${m[2]}-${m[1]}`;
    }

    // =========================================================================
    // LECTURA DE ARCHIVOS
    // =========================================================================
    function leerArchivoComoBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    async function agregarArchivos(files) {
        const archivosValidos = Array.from(files).filter(f =>
            f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
        );

        if (archivosValidos.length === 0) {
            Swal.fire({
                icon: 'warning',
                title: 'Archivos no válidos',
                text: 'Solo se aceptan archivos PDF.',
                timer: 2000,
                showConfirmButton: false
            });
            return;
        }

        let agregados = 0;
        let conProblemas = 0;

        for (const file of archivosValidos) {
            const nombreNormalizado = normalizarNombreArchivo(file.name);
            const existe = archivosPendientes.some(a => normalizarNombreArchivo(a.nombreOriginal) === nombreNormalizado) ||
                          archivosSubidos.some(a => normalizarNombreArchivo(a.nombreOriginal) === nombreNormalizado);
            if (existe) continue;

            try {
                const base64 = await leerArchivoComoBase64(file);
                const parseo = parsearNombreArchivo(nombreNormalizado);

                archivosPendientes.push({
                    id: Date.now() + Math.random(),
                    reporteId: generarReporteId(),
                    ...parseo.datos,
                    base64: base64,
                    subido: false,
                    valido: parseo.valido,
                    problemas: parseo.problemas,
                    timestamp: new Date().toISOString()
                });

                agregados++;
                if (!parseo.valido) conProblemas++;
            } catch (error) {
                console.error('Error procesando archivo:', error);
            }
        }

        renderizarListas();
        actualizarBadges();
        $('#fileInput').val('');
        guardarEnLocalStorage();

        if (agregados > 0) {
            Swal.fire({
                icon: conProblemas > 0 ? 'warning' : 'success',
                title: conProblemas > 0
                    ? `${agregados} archivo(s) agregado(s)`
                    : '¡Archivos listos!',
                html: conProblemas > 0
                    ? `<div style="text-align:left;font-size:0.9rem;">
                        <div style="color:#2ecc71;font-weight:600;margin-bottom:6px;">
                            <i class="fas fa-check-circle"></i> ${agregados} agregado(s)
                        </div>
                        <div style="color:#f39c12;font-weight:600;">
                            <i class="fas fa-exclamation-triangle"></i> ${conProblemas} con datos a revisar
                        </div>
                        <div style="margin-top:8px;font-size:0.82rem;color:#6c757d;">
                            Usa el botón <b>ojo</b> para ver el PDF y el botón <b>lápiz</b> para corregir los datos.
                        </div>
                       </div>`
                    : `${agregados} archivo(s) agregado(s) correctamente.`,
                timer: conProblemas > 0 ? undefined : 2500,
                showConfirmButton: conProblemas > 0
            });
        }
    }

    // =========================================================================
    // RENDERIZAR LISTAS
    // =========================================================================
    function renderizarListas() {
        renderizarPendientes();
        renderizarSubidos();
        actualizarBotones();
    }

    function construirInfoTexto(a) {
        if (!a.edificio) return '⚠️ Datos no detectados';
        let texto = a.edificio;
        if (a.nivel) texto += ` - Nivel ${a.nivel}`;
        if (a.ubicacion) texto += ` - ${a.ubicacion}`;
        if (a.numeroOficina) texto += ` - ${a.numeroOficina}`;
        return texto;
    }

    function renderizarPendientes() {
        const container = document.getElementById('lista-pendientes');

        if (archivosPendientes.length === 0) {
            container.innerHTML = `
                <div class="text-center p-4 text-muted">
                    <i class="fas fa-check-circle fa-2x mb-2 d-block text-success"></i>
                    No hay archivos pendientes de subir.
                </div>
            `;
            return;
        }

        let html = '';
        archivosPendientes.forEach((a) => {
            const infoTexto = construirInfoTexto(a);
            const esValido = a.valido !== false;
            const claseItem = esValido ? '' : 'list-group-item-warning';

            const badgeHtml = esValido
                ? `<span class="status-badge bg-warning text-dark" id="status-pendiente-${a.id}">
                       <i class="fas fa-hourglass-half me-1"></i>Pendiente
                   </span>`
                : `<span class="status-badge bg-danger" id="status-pendiente-${a.id}">
                       <i class="fas fa-exclamation-triangle me-1"></i>Editar datos
                   </span>`;

            const problemasHtml = (!esValido && a.problemas && a.problemas.length > 0)
                ? `<div class="item-alertas show">
                       <div class="alerta-titulo">
                           <i class="fas fa-times-circle"></i> Datos incompletos o inválidos
                       </div>
                       <ul>
                           ${a.problemas.map(p => `<li>${p}</li>`).join('')}
                       </ul>
                       <div style="margin-top:6px;color:#6c757d;font-size:0.75rem;">
                           Toca <i class="fas fa-eye text-info"></i> para ver el PDF y <i class="fas fa-edit text-primary"></i> para corregir.
                       </div>
                   </div>`
                : '';

            const mostrarDatos = esValido && (a.fecha || a.edificio);
            const datosHtml = mostrarDatos
                ? `<div class="item-datos show">
                       <div class="dato-row">
                           <span class="dato"><i class="far fa-calendar-alt"></i><strong>Fecha:</strong> ${a.fecha || '—'}</span>
                           <span class="dato"><i class="fas fa-building"></i><strong>Edificio:</strong> ${a.edificio || '—'}</span>
                           ${a.nivel ? `<span class="dato"><i class="fas fa-layer-group"></i><strong>Nivel:</strong> ${a.nivel}</span>` : ''}
                           ${a.ubicacion ? `<span class="dato"><i class="fas fa-map-marker-alt"></i><strong>Ubicación:</strong> ${a.ubicacion}</span>` : ''}
                           ${a.numeroOficina ? `<span class="dato"><i class="fas fa-hashtag"></i><strong>Número:</strong> ${a.numeroOficina}</span>` : ''}
                       </div>
                   </div>`
                : '';

            html += `
                <div class="list-group-item ${claseItem} d-flex align-items-center flex-wrap" id="row-pendiente-${a.id}">
                    <div class="checkbox-container me-2">
                        <input class="form-check-input check-pendiente" type="checkbox" value="${a.id}">
                    </div>
                    <div class="info-text">
                        <h6>${infoTexto}</h6>
                        <small>
                            <i class="far fa-file-pdf me-1"></i>${a.nombreOriginal}
                        </small>
                    </div>
                    <div class="action-buttons">
                        ${badgeHtml}
                        <button class="btn btn-sm btn-outline-primary btn-ver-pdf-pendiente" data-id="${a.id}" title="Ver PDF">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-primary btn-editar-pendiente" data-id="${a.id}" title="Editar datos">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-danger btn-eliminar-pendiente" data-id="${a.id}" title="Eliminar">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                    ${problemasHtml}
                    ${datosHtml}
                </div>
            `;
        });

        container.innerHTML = html;
    }

    function renderizarSubidos() {
        const container = document.getElementById('lista-subidos');

        if (archivosSubidos.length === 0) {
            container.innerHTML = `
                <div class="text-center p-4 text-muted">
                    <i class="fas fa-cloud-upload-alt fa-2x mb-2 d-block text-secondary"></i>
                    No hay archivos subidos aún.
                </div>
            `;
            return;
        }

        let html = '';
        archivosSubidos.forEach(a => {
            const infoTexto = construirInfoTexto(a);
            html += `
                <div class="list-group-item list-group-item-success d-flex align-items-center" id="row-subido-${a.id}">
                    <div class="checkbox-container me-2">
                        <input class="form-check-input check-subido" type="checkbox" value="${a.id}">
                    </div>
                    <div class="info-text">
                        <h6>${infoTexto}</h6>
                        <small>
                            <i class="far fa-calendar-alt me-1"></i>${a.fecha || 'Sin fecha'}
                            <span class="mx-2">|</span>
                            <i class="far fa-file-pdf me-1"></i>${a.nombreOriginal}
                        </small>
                    </div>
                    <div class="action-buttons">
                        <span class="status-badge bg-success">
                            <i class="fas fa-check me-1"></i>Subido
                        </span>
                        <button class="btn btn-sm btn-outline-primary btn-ver-pdf-subido" data-id="${a.id}" title="Ver PDF">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-danger btn-eliminar-subido" data-id="${a.id}" title="Eliminar">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    // =========================================================================
    // BADGES / BOTONES
    // =========================================================================
    function actualizarBadges() {
        document.getElementById('badge-pendientes').textContent = archivosPendientes.length;
        document.getElementById('badge-subidos').textContent = archivosSubidos.length;
    }

    function actualizarBotones() {
        const pendSeleccionados = document.querySelectorAll('.check-pendiente:checked').length;
        const subSeleccionados = document.querySelectorAll('.check-subido:checked').length;

        document.getElementById('btn-subir-seleccionados').disabled = pendSeleccionados === 0 || isSyncing;
        document.getElementById('btn-delete-pendientes-sel').disabled = pendSeleccionados === 0 || isSyncing;
        document.getElementById('btn-delete-subidos-sel').disabled = subSeleccionados === 0 || isSyncing;
    }

    // =========================================================================
    // VISOR PDF (con PDF.js)
    // =========================================================================
    async function abrirVisorPDF(base64, nombre) {
        const base64Limpio = base64.includes(',') ? base64.split(',')[1] : base64;

        // Preparar modal
        $('#pdfViewerTitulo').text(`Visualizador — ${nombre}`);
        $('#pdfRenderContainer').empty().hide();
        $('#pdfLoading').show();

        const modalEl = document.getElementById('modalPDF');
        const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modal.show();

        try {
            const pdfData = atob(base64Limpio);
            const loadingTask = pdfjsLib.getDocument({ data: pdfData });
            const pdf = await loadingTask.promise;

            const container = document.getElementById('pdfRenderContainer');
            container.innerHTML = '';

            // Ancho disponible del contenedor (aún oculto = usar viewport)
            const anchoDisponible = Math.min(
                window.innerWidth - 40,
                document.querySelector('.modal-pdf-body').clientWidth - 20 || window.innerWidth - 40
            );

            const pixelRatio = (window.devicePixelRatio || 1) * 1.5;

            for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                const page = await pdf.getPage(pageNum);
                const vpO = page.getViewport({ scale: 1 });

                const visualScale = anchoDisponible / vpO.width;
                const viewport = page.getViewport({ scale: visualScale * pixelRatio });

                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;
                canvas.style.width = '100%';
                canvas.style.maxWidth = `${anchoDisponible}px`;

                container.appendChild(canvas);
                await page.render({ canvasContext: context, viewport }).promise;
            }

            // Mostrar render y ocultar loading
            $('#pdfLoading').hide();
            container.style.display = 'flex';
            container.scrollTop = 0;

        } catch (error) {
            console.error('Error al renderizar PDF:', error);
            $('#pdfLoading').html(`
                <div class="text-white text-center px-3">
                    <i class="fas fa-exclamation-triangle fa-3x mb-3"></i>
                    <p class="mb-0">No se pudo mostrar el PDF.</p>
                </div>
            `);
        }
    }

    // =========================================================================
    // MODAL DE EDICIÓN
    // =========================================================================
    function abrirEditor(id) {
        const archivo = archivosPendientes.find(a => a.id === id);
        if (!archivo) return;

        editandoId = id;

        $('#editFecha').val(fechaAInput(archivo.fecha || ''));
        $('#editEdificio').val(archivo.edificio || '');
        $('#editOtro').val(archivo.edificio === 'Otro' ? (archivo.ubicacion || '') : '');
        $('#editUbicacion').val(archivo.edificio === 'Otro' ? '' : (archivo.ubicacion || ''));
        $('#editNumero').val(
            archivo.numeroOficina && archivo.numeroOficina !== 'Sin número'
                ? archivo.numeroOficina : ''
        );

        actualizarNivelesModal(archivo.edificio, archivo.nivel);
        actualizarVisibilidadModal(archivo.edificio);
        actualizarPreviewModal();

        const modal = new bootstrap.Modal(document.getElementById('modalEditar'));
        modal.show();
    }

    function actualizarNivelesModal(edificio, nivelActual) {
        const $nivel = $('#editNivel');
        $nivel.empty();

        if (!edificio || edificio === 'Otro') {
            $nivel.append('<option value="">Seleccione un edificio primero...</option>');
            $nivel.prop('disabled', true);
            return;
        }

        const maxNivel = NIVELES_POR_EDIFICIO[edificio] || 0;
        $nivel.append('<option value="">Seleccionar Nivel...</option>');
        for (let i = 0; i <= maxNivel; i++) {
            $nivel.append(`<option value="${i}">Nivel ${i}</option>`);
        }
        if (nivelActual !== undefined && nivelActual !== null && nivelActual !== '') {
            $nivel.val(String(nivelActual));
        }
        $nivel.prop('disabled', false);
    }

    function actualizarVisibilidadModal(edificio) {
        if (edificio === 'Otro') {
            $('#editNivelGroup').hide();
            $('#editUbicacionGroup').hide();
            $('#editNumeroGroup').hide();
            $('#editOtroGroup').show();
        } else {
            $('#editNivelGroup').show();
            $('#editUbicacionGroup').show();
            $('#editOtroGroup').hide();
            const ubicacion = $('#editUbicacion').val();
            if (UBICACIONES_CON_NUMERO.includes(ubicacion)) {
                $('#editNumeroGroup').show();
            } else {
                $('#editNumeroGroup').hide();
            }
        }
    }

    function actualizarPreviewModal() {
        const fechaISO = $('#editFecha').val();
        const fechaDDMM = fechaDesdeInput(fechaISO);
        const edificio = $('#editEdificio').val();
        const nivel = $('#editNivel').val();
        const ubicacion = edificio === 'Otro' ? $('#editOtro').val() : $('#editUbicacion').val();
        const numero = $('#editNumero').val().trim();

        const campos = {
            fecha: fechaDDMM,
            edificio: edificio,
            nivel: nivel,
            ubicacion: ubicacion,
            numeroOficina: numero || 'Sin número'
        };

        const preview = construirNombreDesdeCampos(campos);
        const $preview = $('#editPreviewNombre');
        const $texto = $('#editPreviewTexto');

        $texto.text(preview || '—');

        const faltanDatos = !fechaDDMM || !edificio ||
            (edificio !== 'Otro' && (!nivel || !ubicacion)) ||
            (edificio === 'Otro' && !ubicacion);

        if (faltanDatos) {
            $preview.addClass('sin-fecha');
        } else {
            $preview.removeClass('sin-fecha');
        }
    }

    function guardarEdicion() {
        const archivo = archivosPendientes.find(a => a.id === editandoId);
        if (!archivo) return;

        const fechaISO = $('#editFecha').val();
        const fechaDDMM = fechaDesdeInput(fechaISO);
        const edificio = $('#editEdificio').val();
        const nivel = $('#editNivel').val();
        const ubicacion = edificio === 'Otro' ? $('#editOtro').val().trim() : $('#editUbicacion').val();
        const numero = $('#editNumero').val().trim();

        if (!fechaDDMM) {
            Swal.fire('Falta la fecha', 'Debes seleccionar una fecha.', 'warning');
            return;
        }
        if (!edificio) {
            Swal.fire('Falta el edificio', 'Debes seleccionar un edificio.', 'warning');
            return;
        }
        if (edificio !== 'Otro') {
            if (!nivel) {
                Swal.fire('Falta el nivel', 'Debes seleccionar un nivel.', 'warning');
                return;
            }
            if (!ubicacion) {
                Swal.fire('Falta la ubicación', 'Debes seleccionar una ubicación.', 'warning');
                return;
            }
        } else {
            if (!ubicacion) {
                Swal.fire('Falta el texto', 'Cuando el edificio es "Otro", debes especificar la ubicación.', 'warning');
                return;
            }
        }

        archivo.fecha = fechaDDMM;
        archivo.edificio = edificio;
        archivo.nivel = edificio === 'Otro' ? '' : nivel;
        archivo.ubicacion = ubicacion;
        archivo.numeroOficina = UBICACIONES_CON_NUMERO.includes(ubicacion)
            ? (numero || 'Sin número')
            : '';

        archivo.nombreLimpio = construirNombreDesdeCampos({
            fecha: archivo.fecha,
            edificio: archivo.edificio,
            nivel: archivo.nivel,
            ubicacion: archivo.ubicacion,
            numeroOficina: archivo.numeroOficina
        });

        const parseo = parsearNombreArchivo(archivo.nombreLimpio);
        archivo.valido = parseo.valido;
        archivo.problemas = parseo.problemas;

        const modal = bootstrap.Modal.getInstance(document.getElementById('modalEditar'));
        if (modal) modal.hide();

        renderizarListas();
        guardarEnLocalStorage();

        Swal.fire({
            icon: 'success',
            title: 'Datos actualizados',
            text: 'El archivo está listo para subirse.',
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2000
        });
    }

    // =========================================================================
    // SUBIR ARCHIVOS
    // =========================================================================
    async function subirArchivos(ids) {
        if (ids.length === 0) return;
        if (isSyncing) return;

        const conProblemas = archivosPendientes.filter(a => ids.includes(a.id) && a.valido === false);
        if (conProblemas.length > 0) {
            Swal.fire({
                icon: 'error',
                title: 'Hay archivos con datos pendientes',
                html: `
                    <div style="text-align:left;font-size:0.9rem;">
                        <p>Edita los siguientes archivos antes de subirlos:</p>
                        <ul style="margin-top:8px;">
                            ${conProblemas.map(p => `<li style="word-break:break-all;">${p.nombreOriginal}</li>`).join('')}
                        </ul>
                    </div>
                `,
                confirmButtonText: 'Entendido'
            });
            return;
        }

        isSyncing = true;
        actualizarBotones();

        document.querySelectorAll('.check-pendiente').forEach(el => el.disabled = true);
        document.querySelectorAll('.action-buttons .btn').forEach(el => el.disabled = true);

        let exitos = 0;
        let errores = 0;
        const erroresLista = [];

        for (const id of ids) {
            const index = archivosPendientes.findIndex(a => a.id === id);
            if (index === -1) continue;

            const archivo = archivosPendientes[index];
            const row = document.getElementById(`row-pendiente-${id}`);

            if (row) {
                const statusSpan = document.getElementById(`status-pendiente-${id}`);
                if (statusSpan) {
                    statusSpan.className = 'status-badge bg-info text-white';
                    statusSpan.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i>Subiendo...';
                }
            }

            try {
                const nombreFinal = normalizarNombreArchivo(archivo.nombreLimpio || archivo.nombreOriginal || '');

                const requestData = {
                    reporteId: archivo.reporteId,
                    tipoActividad: TIPO_ACTIVIDAD,
                    proyecto: archivo.edificio || 'SinProyecto',
                    nivel: archivo.nivel || '',
                    ubicacion: archivo.ubicacion || '',
                    numeroOficina: archivo.numeroOficina || '',
                    fecha: archivo.fecha || new Date().toISOString().split('T')[0],
                    nombreArchivo: nombreFinal,
                    pdfBase64: archivo.base64
                };

                await fetch(SCRIPT_URL, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(requestData)
                });

                const subido = { ...archivo, nombreOriginal: nombreFinal, subido: true, subidoEn: new Date().toISOString() };
                archivosSubidos.push(subido);
                archivosPendientes.splice(index, 1);
                exitos++;

                if (row) row.remove();
            } catch (error) {
                console.error(`Error subiendo archivo ${archivo.nombreOriginal}:`, error);
                errores++;
                erroresLista.push(`${archivo.nombreOriginal}: ${error.message}`);

                if (row) {
                    const statusSpan = document.getElementById(`status-pendiente-${id}`);
                    if (statusSpan) {
                        statusSpan.className = 'status-badge bg-danger';
                        statusSpan.innerHTML = '<i class="fas fa-times me-1"></i>Error';
                    }
                }
            }

            await new Promise(r => setTimeout(r, 500));
        }

        renderizarListas();
        actualizarBadges();
        guardarEnLocalStorage();

        isSyncing = false;
        actualizarBotones();

        if (errores === 0) {
            Swal.fire({
                icon: 'success',
                title: '¡Proceso completado!',
                text: `Se subieron ${exitos} archivo(s) correctamente.`,
                timer: 3000,
                showConfirmButton: false
            });
        } else {
            Swal.fire({
                icon: 'warning',
                title: 'Proceso con errores',
                html: `
                    <strong>Exitosos:</strong> ${exitos}<br>
                    <strong>Errores:</strong> ${errores}<br>
                    <div style="font-size:0.85rem;color:#6c757d;margin-top:10px;text-align:left;max-height:150px;overflow-y:auto;">
                        ${erroresLista.map(e => `<div>• ${e}</div>`).join('')}
                    </div>
                `
            });
        }
    }

    // =========================================================================
    // ELIMINAR ARCHIVOS
    // =========================================================================
    function eliminarArchivos(ids, tipo) {
        if (ids.length === 0) return;

        Swal.fire({
            title: '¿Eliminar archivos?',
            text: `Se eliminarán ${ids.length} archivo(s) de la lista.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#e74c3c'
        }).then((result) => {
            if (result.isConfirmed) {
                if (tipo === 'pendientes') {
                    archivosPendientes = archivosPendientes.filter(a => !ids.includes(a.id));
                } else {
                    archivosSubidos = archivosSubidos.filter(a => !ids.includes(a.id));
                }
                renderizarListas();
                actualizarBadges();
                guardarEnLocalStorage();
            }
        });
    }

    // =========================================================================
    // LOCAL STORAGE
    // =========================================================================
    function guardarEnLocalStorage() {
        const todos = [...archivosPendientes, ...archivosSubidos];
        localStorage.setItem('archivosPendientes', JSON.stringify(todos));
    }

    function cargarDeLocalStorage() {
        const guardados = localStorage.getItem('archivosPendientes');
        if (guardados) {
            try {
                const parsed = JSON.parse(guardados);
                archivosPendientes = parsed.filter(a => !a.subido);
                archivosSubidos = parsed.filter(a => a.subido);
                archivosPendientes.forEach(a => {
                    if (!a.reporteId) a.reporteId = generarReporteId();
                    const nombreNorm = normalizarNombreArchivo(a.nombreOriginal);
                    if (a.nombreOriginal && a.nombreOriginal !== nombreNorm) {
                        a.nombreOriginal = nombreNorm;
                        if (!a.nombreLimpio) {
                            const parseo = parsearNombreArchivo(a.nombreOriginal);
                            Object.assign(a, parseo.datos);
                            a.valido = parseo.valido;
                            a.problemas = parseo.problemas;
                        }
                    } else if (a.valido === undefined) {
                        const parseo = parsearNombreArchivo(a.nombreOriginal);
                        a.valido = parseo.valido;
                        a.problemas = parseo.problemas;
                    }
                });
                renderizarListas();
                actualizarBadges();
            } catch (e) { console.error(e); }
        }
    }

    // =========================================================================
    // EVENTOS
    // =========================================================================
    document.addEventListener('DOMContentLoaded', function() {
        cargarDeLocalStorage();

        const dropZone = document.getElementById('dropZone');
        const fileInput = document.getElementById('fileInput');

        dropZone.addEventListener('click', () => fileInput.click());

        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('drag-over');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
            if (e.dataTransfer.files.length > 0) {
                agregarArchivos(e.dataTransfer.files);
            }
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                agregarArchivos(e.target.files);
            }
        });

        document.getElementById('check-all-pendientes').addEventListener('change', function() {
            document.querySelectorAll('.check-pendiente').forEach(el => {
                el.checked = this.checked;
            });
            actualizarBotones();
        });

        document.getElementById('check-all-subidos').addEventListener('change', function() {
            document.querySelectorAll('.check-subido').forEach(el => {
                el.checked = this.checked;
            });
            actualizarBotones();
        });

        document.addEventListener('change', function(e) {
            if (e.target.classList.contains('check-pendiente') || e.target.classList.contains('check-subido')) {
                actualizarBotones();
            }
        });

        document.getElementById('btn-subir-seleccionados').addEventListener('click', function() {
            const ids = [];
            document.querySelectorAll('.check-pendiente:checked').forEach(el => {
                ids.push(parseFloat(el.value));
            });
            if (ids.length > 0) subirArchivos(ids);
        });

        document.getElementById('btn-delete-pendientes-sel').addEventListener('click', function() {
            const ids = [];
            document.querySelectorAll('.check-pendiente:checked').forEach(el => {
                ids.push(parseFloat(el.value));
            });
            if (ids.length > 0) eliminarArchivos(ids, 'pendientes');
        });

        document.getElementById('btn-delete-subidos-sel').addEventListener('click', function() {
            const ids = [];
            document.querySelectorAll('.check-subido:checked').forEach(el => {
                ids.push(parseFloat(el.value));
            });
            if (ids.length > 0) eliminarArchivos(ids, 'subidos');
        });

        // --- Ver PDF pendientes ---
        document.addEventListener('click', function(e) {
            if (e.target.closest('.btn-ver-pdf-pendiente')) {
                const btn = e.target.closest('.btn-ver-pdf-pendiente');
                const id = parseFloat(btn.dataset.id);
                const archivo = archivosPendientes.find(a => a.id === id);
                if (archivo && archivo.base64) {
                    abrirVisorPDF(archivo.base64, archivo.nombreOriginal);
                }
            }
        });

        // --- Ver PDF subidos ---
        document.addEventListener('click', function(e) {
            if (e.target.closest('.btn-ver-pdf-subido')) {
                const btn = e.target.closest('.btn-ver-pdf-subido');
                const id = parseFloat(btn.dataset.id);
                const archivo = archivosSubidos.find(a => a.id === id);
                if (archivo && archivo.base64) {
                    abrirVisorPDF(archivo.base64, archivo.nombreOriginal);
                }
            }
        });

        // --- Editar ---
        document.addEventListener('click', function(e) {
            if (e.target.closest('.btn-editar-pendiente')) {
                const btn = e.target.closest('.btn-editar-pendiente');
                const id = parseFloat(btn.dataset.id);
                abrirEditor(id);
            }
        });

        // --- Eliminar individual ---
        document.addEventListener('click', function(e) {
            if (e.target.closest('.btn-eliminar-pendiente')) {
                const btn = e.target.closest('.btn-eliminar-pendiente');
                const id = parseFloat(btn.dataset.id);
                eliminarArchivos([id], 'pendientes');
            }
        });

        document.addEventListener('click', function(e) {
            if (e.target.closest('.btn-eliminar-subido')) {
                const btn = e.target.closest('.btn-eliminar-subido');
                const id = parseFloat(btn.dataset.id);
                eliminarArchivos([id], 'subidos');
            }
        });

        // --- Eventos del modal de edición ---
        $('#editEdificio').on('change', function() {
            const edificio = $(this).val();
            actualizarNivelesModal(edificio);
            actualizarVisibilidadModal(edificio);
            actualizarPreviewModal();
        });

        $('#editUbicacion').on('change', function() {
            actualizarVisibilidadModal($('#editEdificio').val());
            actualizarPreviewModal();
        });

        $('#editFecha, #editNivel, #editNumero, #editOtro').on('input change', function() {
            actualizarPreviewModal();
        });

        $('#btnGuardarEdicion').on('click', guardarEdicion);

        // --- Reset del visor al cerrar ---
        $('#modalPDF').on('hidden.bs.modal', function() {
            $('#pdfRenderContainer').empty().hide();
            $('#pdfLoading').show().html(`
                <div class="spinner-border text-light mb-3" role="status" style="width:3rem; height:3rem;"></div>
                <span>Cargando PDF...</span>
            `);
            $('#pdfViewerTitulo').text('Visualizador de PDF');
        });
    });

    function normalizarNombreArchivo(nombreArchivo) {
        if (!nombreArchivo) return '';
        return nombreArchivo
            .replace(/\bTorre[_\s]+#?[_\s]*(\d+)\b/gi, 'Torre #$1')
            .replace(/Ba[_ ]os[_ ]P[_ ]blicos/gi, 'Baños Públicos')
            .replace(/Sin[_ ]n[_ ]mero/gi, 'Sin número')
            .replace(/_/g, ' ');
    }
