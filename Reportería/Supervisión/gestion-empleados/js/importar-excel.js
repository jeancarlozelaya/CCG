// ==================== IMPORTACIÓN DE COLABORADORES DESDE EXCEL POR PERFIL ====================
// Formato exacto de 10 columnas:
//   1. Identidad
//   2. Nombre Completo
//   3. Fecha de Nacimiento
//   4. Sexo
//   5. Móvil
//   6. Foto
//   7. Contacto de Emergencia
//   8. Móvil de Emergencia
//   9. Fecha de Inicio
//  10. Contrato
(function (global) {
    'use strict';

    const COLUMNAS_PLANTILLA = [
        'Identidad',
        'Nombre Completo',
        'Fecha de Nacimiento',
        'Sexo',
        'Móvil',
        'Foto',
        'Contacto de Emergencia',
        'Móvil de Emergencia',
        'Fecha de Inicio',
        'Contrato'
    ];

    function escaparHtml(s) {
        if (s === null || s === undefined) return '';
        return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function normalizarHeader(h) {
        return String(h || '')
            .trim()
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ');
    }

    function limpiarTexto(val) {
        if (val === null || val === undefined) return '';
        return String(val).trim().replace(/\s+/g, ' ');
    }

    function normalizarId(val) {
        return String(val || '').trim().replace(/\s+/g, '');
    }

    function excelSerialAISO(serial) {
        // Epoch estándar de Excel (con ajuste por año bisiesto 1900)
        const utcDays = Math.floor(serial - 25569);
        const utcMs = utcDays * 86400 * 1000;
        const d = new Date(utcMs);
        if (isNaN(d.getTime())) return '';
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, '0');
        const day = String(d.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function parsearFechaExcel(val) {
        if (val === null || val === undefined || val === '') return '';
        if (val instanceof Date && !isNaN(val.getTime())) {
            const y = val.getFullYear();
            const m = String(val.getMonth() + 1).padStart(2, '0');
            const day = String(val.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }
        if (typeof val === 'number' && Number.isFinite(val) && val > 1000 && val < 100000) {
            return excelSerialAISO(val);
        }
        const s = String(val).trim();
        if (!s) return '';
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

        const dmY = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (dmY) {
            const dd = dmY[1].padStart(2, '0');
            const mm = dmY[2].padStart(2, '0');
            const yyyy = dmY[3];
            return `${yyyy}-${mm}-${dd}`;
        }

        const parsed = new Date(s);
        if (!isNaN(parsed.getTime())) {
            const y = parsed.getFullYear();
            const m = String(parsed.getMonth() + 1).padStart(2, '0');
            const day = String(parsed.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }
        return '';
    }

    function normalizarSexo(val) {
        const s = normalizarHeader(val);
        if (!s) return '';
        if (s === 'm' || s.startsWith('masc') || s === 'hombre' || s === 'varon') return 'Masculino';
        if (s === 'f' || s.startsWith('fem') || s === 'mujer') return 'Femenino';
        return limpiarTexto(val);
    }

    function detectarMapaColumnas(filaEncabezado) {
        const alias = {
            identidad: ['identidad', 'id', 'dni', 'numero de identidad', 'cedula'],
            nombre: ['nombre completo', 'nombre', 'colaborador', 'empleado'],
            fechaNacimiento: ['fecha de nacimiento', 'fecha nacimiento', 'nacimiento', 'f. nacimiento'],
            sexo: ['sexo', 'genero'],
            movil: ['movil', 'celular', 'telefono', 'tel'],
            foto: ['foto', 'foto url', 'fotourl', 'imagen', 'url foto'],
            contactoEmergencia: ['contacto de emergencia', 'contacto emergencia', 'emergencia'],
            movilEmergencia: ['movil de emergencia', 'movil emergencia', 'telefono de emergencia', 'tel emergencia', 'celular de emergencia'],
            fechaInicio: ['fecha de inicio', 'fecha inicio', 'fecha ingreso', 'fecha de ingreso', 'ingreso'],
            duracionContrato: ['contrato', 'duracion contrato', 'duracion de contrato', 'tipo de contrato']
        };

        const headersNorm = (filaEncabezado || []).map(normalizarHeader);
        const mapa = {};
        let coincidencias = 0;

        for (const [campo, listaAlias] of Object.entries(alias)) {
            const idx = headersNorm.findIndex(h => listaAlias.includes(h));
            if (idx !== -1) {
                mapa[campo] = idx;
                coincidencias++;
            }
        }

        // Si el archivo coincide con los encabezados esperados (>= 3 columnas), usamos el mapa detectado.
        // Si no trae encabezados reconocibles o coincide posicionalmente, usamos el orden fijo 0..9.
        const tieneEncabezados = coincidencias >= 3;
        const posicional = {
            identidad: 0,
            nombre: 1,
            fechaNacimiento: 2,
            sexo: 3,
            movil: 4,
            foto: 5,
            contactoEmergencia: 6,
            movilEmergencia: 7,
            fechaInicio: 8,
            duracionContrato: 9
        };

        return {
            tieneEncabezados,
            mapa: tieneEncabezados ? Object.assign({}, posicional, mapa) : posicional
        };
    }

    function descargarPlantillaExcel(perfil) {
        if (typeof XLSX === 'undefined') {
            Swal.fire('Librería no disponible', 'No se pudo cargar el generador de Excel. Recarga la página e intenta de nuevo.', 'error');
            return;
        }
        const ejemplo = [
            COLUMNAS_PLANTILLA,
            [
                '0801-1995-01234',
                'María Fernanda López',
                '1995-05-14',
                'Femenino',
                '9988-7766',
                '',
                'Carlos López',
                '9911-2233',
                (window.PB_PERFILES ? window.PB_PERFILES.hoyISO() : new Date().toISOString().slice(0, 10)),
                '6 meses'
            ]
        ];
        const ws = XLSX.utils.aoa_to_sheet(ejemplo);
        ws['!cols'] = [
            { wch: 18 }, { wch: 28 }, { wch: 20 }, { wch: 12 }, { wch: 14 },
            { wch: 26 }, { wch: 24 }, { wch: 20 }, { wch: 16 }, { wch: 16 }
        ];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Colaboradores');
        const sufijo = perfil
            ? window.PB_PERFILES.formatearEtiqueta(perfil).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40)
            : 'Perfil';
        XLSX.writeFile(wb, `Plantilla_Colaboradores_${sufijo}.xlsx`);
    }

    async function leerArchivoExcel(file, activosExistentes) {
        if (typeof XLSX === 'undefined') {
            throw new Error('No se pudo cargar el lector de Excel. Verifica tu conexión e intenta de nuevo.');
        }

        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
        const primeraHoja = wb.SheetNames[0];
        if (!primeraHoja) throw new Error('El archivo Excel no contiene hojas.');

        const ws = wb.Sheets[primeraHoja];
        const filas = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
        if (!filas || filas.length === 0) {
            throw new Error('El archivo seleccionado está vacío.');
        }

        const { tieneEncabezados, mapa } = detectarMapaColumnas(filas[0]);
        const inicio = tieneEncabezados ? 1 : 0;

        const idsExistentes = new Set((activosExistentes || []).map(c => normalizarId(c.identidad)).filter(Boolean));
        const idsEnArchivo = new Set();

        const validos = [];
        const duplicados = [];
        const invalidos = [];

        for (let i = inicio; i < filas.length; i++) {
            const row = filas[i];
            if (!Array.isArray(row) || row.every(cell => limpiarTexto(cell) === '')) continue;

            const numFila = i + 1;
            const identidad = limpiarTexto(row[mapa.identidad]);
            const nombre = limpiarTexto(row[mapa.nombre]);
            const fechaNacimiento = parsearFechaExcel(row[mapa.fechaNacimiento]);
            const sexo = normalizarSexo(row[mapa.sexo]);
            const movil = limpiarTexto(row[mapa.movil]);
            const fotoUrl = limpiarTexto(row[mapa.foto]);
            const contactoEmergencia = limpiarTexto(row[mapa.contactoEmergencia]);
            const movilEmergencia = limpiarTexto(row[mapa.movilEmergencia]);
            const fechaInicio = parsearFechaExcel(row[mapa.fechaInicio]) || (window.PB_PERFILES ? window.PB_PERFILES.hoyISO() : new Date().toISOString().slice(0, 10));
            const duracionContrato = limpiarTexto(row[mapa.duracionContrato]) || '6 meses';

            if (!identidad || !nombre) {
                invalidos.push({ fila: numFila, motivo: 'Falta Identidad o Nombre Completo' });
                continue;
            }

            const idNorm = normalizarId(identidad);
            if (idsExistentes.has(idNorm)) {
                duplicados.push({ fila: numFila, identidad, nombre, motivo: 'Ya existe en Personal Activo' });
                continue;
            }
            if (idsEnArchivo.has(idNorm)) {
                duplicados.push({ fila: numFila, identidad, nombre, motivo: 'Identidad repetida en el archivo' });
                continue;
            }

            idsEnArchivo.add(idNorm);
            validos.push({
                identidad,
                nombre,
                fechaNacimiento,
                sexo,
                movil,
                fotoUrl,
                contactoEmergencia,
                movilEmergencia,
                fechaInicio,
                duracionContrato
            });
        }

        return { validos, duplicados, invalidos, totalFilas: validos.length + duplicados.length + invalidos.length };
    }

    async function abrirModal(onImportedCallback) {
        const perfil = window.PB_PERFILES ? window.PB_PERFILES.obtenerActivo() : null;
        if (!perfil) {
            await Swal.fire('Sin perfil activo', 'Crea o selecciona un perfil de Proyecto / Ubicación antes de importar colaboradores.', 'info');
            return;
        }

        const etiquetaPerfil = window.PB_PERFILES.formatearEtiqueta(perfil);
        const datosActuales = await PB_DB.obtenerDatosPrincipales();
        const activosActuales = datosActuales.activos || [];

        let resultadoAnalisis = null;

        const res = await Swal.fire({
            title: '<i class="fas fa-file-excel text-success me-2"></i>Importar Colaboradores desde Excel',
            html: `
                <div class="text-start">
                    <div class="alert alert-light border small py-2 px-3 mb-3">
                        <strong>Perfil destino:</strong> ${escaparHtml(etiquetaPerfil)}
                        <div class="text-muted mt-1">
                            Orden de columnas esperado: <code>Identidad</code>, <code>Nombre Completo</code>, <code>Fecha de Nacimiento</code>, <code>Sexo</code>, <code>Móvil</code>, <code>Foto</code>, <code>Contacto de Emergencia</code>, <code>Móvil de Emergencia</code>, <code>Fecha de Inicio</code>, <code>Contrato</code>.
                        </div>
                    </div>
                    <div class="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
                        <label for="input-excel-colaboradores" class="form-label fw-semibold small mb-0">
                            Selecciona archivo (.xlsx, .xls o .csv)
                        </label>
                        <button type="button" class="btn btn-outline-success btn-sm" id="btn-descargar-plantilla-excel">
                            <i class="fas fa-download me-1"></i>Descargar Plantilla
                        </button>
                    </div>
                    <input type="file" id="input-excel-colaboradores" class="form-control mb-3" accept=".xlsx,.xls,.csv">
                    <div id="excel-preview-container"></div>
                </div>
            `,
            width: window.innerWidth < 640 ? '96%' : '760px',
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-upload me-1"></i>Importar Colaboradores',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#16a34a',
            didOpen: (popup) => {
                const confirmBtn = Swal.getConfirmButton();
                if (confirmBtn) confirmBtn.disabled = true;

                const btnPlantilla = popup.querySelector('#btn-descargar-plantilla-excel');
                if (btnPlantilla) {
                    btnPlantilla.addEventListener('click', () => descargarPlantillaExcel(perfil));
                }

                const inputFile = popup.querySelector('#input-excel-colaboradores');
                const previewBox = popup.querySelector('#excel-preview-container');

                if (inputFile) {
                    inputFile.addEventListener('change', async () => {
                        resultadoAnalisis = null;
                        if (confirmBtn) confirmBtn.disabled = true;
                        const file = inputFile.files && inputFile.files[0];
                        if (!file) {
                            previewBox.innerHTML = '';
                            return;
                        }

                        previewBox.innerHTML = '<div class="text-center py-3 text-muted small"><i class="fas fa-spinner fa-spin me-2"></i>Analizando archivo Excel...</div>';
                        try {
                            const analisis = await leerArchivoExcel(file, activosActuales);
                            resultadoAnalisis = analisis;

                            let resumenHtml = `
                                <div class="d-flex flex-wrap gap-2 mb-2">
                                    <span class="badge bg-success">Listos para importar: ${analisis.validos.length}</span>
                                    ${analisis.duplicados.length > 0 ? `<span class="badge bg-warning text-dark">Duplicados omitidos: ${analisis.duplicados.length}</span>` : ''}
                                    ${analisis.invalidos.length > 0 ? `<span class="badge bg-danger">Filas incompletas: ${analisis.invalidos.length}</span>` : ''}
                                </div>`;

                            if (analisis.validos.length > 0) {
                                const muestra = analisis.validos.slice(0, 6);
                                resumenHtml += `
                                    <div class="table-responsive border rounded" style="max-height: 220px; overflow-y: auto;">
                                        <table class="table table-sm table-striped mb-0" style="font-size: 0.78rem;">
                                            <thead class="table-light">
                                                <tr>
                                                    <th>Identidad</th>
                                                    <th>Nombre Completo</th>
                                                    <th>Sexo</th>
                                                    <th>Móvil</th>
                                                    <th>Fecha Inicio</th>
                                                    <th>Contrato</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                ${muestra.map(c => `
                                                    <tr>
                                                        <td>${escaparHtml(c.identidad)}</td>
                                                        <td>${escaparHtml(c.nombre)}</td>
                                                        <td>${escaparHtml(c.sexo || '—')}</td>
                                                        <td>${escaparHtml(c.movil || '—')}</td>
                                                        <td>${escaparHtml(c.fechaInicio || '—')}</td>
                                                        <td>${escaparHtml(c.duracionContrato || '—')}</td>
                                                    </tr>`).join('')}
                                            </tbody>
                                        </table>
                                    </div>
                                    ${analisis.validos.length > 6 ? `<div class="small text-muted mt-1">Mostrando 6 de ${analisis.validos.length} colaboradores válidos.</div>` : ''}`;
                                if (confirmBtn) confirmBtn.disabled = false;
                            } else {
                                resumenHtml += `<div class="alert alert-warning small mb-0">No se encontraron colaboradores nuevos válidos para importar.</div>`;
                            }

                            previewBox.innerHTML = resumenHtml;
                        } catch (err) {
                            previewBox.innerHTML = `<div class="alert alert-danger small mb-0"><i class="fas fa-exclamation-triangle me-1"></i>${escaparHtml(err.message)}</div>`;
                        }
                    });
                }
            },
            preConfirm: () => {
                if (!resultadoAnalisis || !resultadoAnalisis.validos || resultadoAnalisis.validos.length === 0) {
                    Swal.showValidationMessage('Selecciona un archivo Excel con al menos un colaborador válido.');
                    return false;
                }
                return resultadoAnalisis;
            }
        });

        if (!res.isConfirmed || !res.value) return;

        const { validos, duplicados, invalidos } = res.value;
        $('#overlay').css('display', 'flex');
        $('#loadingMessage p').text(`Importando ${validos.length} colaborador(es)...`);

        try {
            const urlScript = (window.PB_SYNC && typeof window.PB_SYNC.obtenerUrlScript === 'function')
                ? window.PB_SYNC.obtenerUrlScript()
                : '';

            let enviadoDirecto = false;
            let perfilDestino = perfil;
            const autorImp = (typeof obtenerUsuarioActualSup === 'function')
                ? obtenerUsuarioActualSup()
                : { nombre: 'Usuario', foto: '' };
            const envioIdImp = (typeof generarEnvioId === 'function')
                ? generarEnvioId('EXC')
                : ('EXC-' + Date.now());
            const ahoraIso = new Date().toISOString();

            if (urlScript && navigator.onLine) {
                try {
                    if (!perfilDestino.spreadsheetId && window.PB_SYNC && typeof window.PB_SYNC.asegurarLibroPerfil === 'function') {
                        perfilDestino = await PB_SYNC.asegurarLibroPerfil(perfilDestino);
                    }
                    if (perfilDestino && perfilDestino.spreadsheetId) {
                        await PB_SYNC._enviarPostDirecto(urlScript, {
                            accion: 'registrar_colaboradores_masivo',
                            envioId: envioIdImp,
                            autorNombre: autorImp.nombre,
                            autorFoto: autorImp.foto,
                            perfilId: perfilDestino.id,
                            spreadsheetId: perfilDestino.spreadsheetId,
                            modoImportacion: 'excel',
                            datos: JSON.stringify(validos)
                        });
                        enviadoDirecto = true;
                    }
                } catch (errEnvio) {
                    console.warn('No se pudo subir directo a Google Sheets, se guarda en cola local:', errEnvio);
                }
            }

            if (!enviadoDirecto) {
                await PB_DB.agregarPendiente({
                    envioId: envioIdImp,
                    titulo: `Importar Excel (${validos.length} Colaboradores)`,
                    detalle: `Perfil: ${etiquetaPerfil}`,
                    destino: 'principal',
                    accion: 'registrar_colaboradores_masivo',
                    payload: { datos: JSON.stringify(validos), modoImportacion: 'excel' }
                });
            }

            const nuevosCache = validos.map(c => ({
                ...c,
                modificadoPor: autorImp.nombre,
                modificadoPorFoto: autorImp.foto,
                modificadoEn: ahoraIso,
                _pendienteSync: !enviadoDirecto
            }));

            await PB_DB.actualizarDatosPrincipales(cache => {
                cache.activos = [...(cache.activos || []), ...nuevosCache];
                cache.ingresos = [...(cache.ingresos || []), ...nuevosCache];
                return cache;
            });

            if (enviadoDirecto) {
                const baseReg = await PB_DB.obtenerCache('principal_servidor');
                if (baseReg && baseReg.datos) {
                    baseReg.datos.activos = [...(baseReg.datos.activos || []), ...nuevosCache.map(({ _pendienteSync, ...r }) => r)];
                    baseReg.datos.ingresos = [...(baseReg.datos.ingresos || []), ...nuevosCache.map(({ _pendienteSync, ...r }) => r)];
                    await PB_DB.guardarCache('principal_servidor', baseReg.datos);
                }
            }

            if (typeof onImportedCallback === 'function') {
                await onImportedCallback();
            }

            await Swal.fire({
                icon: 'success',
                title: 'Importación completada',
                html: `Se importaron <strong>${validos.length}</strong> colaborador(es) en <strong>${escaparHtml(etiquetaPerfil)}</strong>.` +
                    (duplicados.length > 0 ? `<br><span class="small text-muted">Omitidos por duplicado: ${duplicados.length}</span>` : '') +
                    (invalidos.length > 0 ? `<br><span class="small text-muted">Filas incompletas omitidas: ${invalidos.length}</span>` : '') +
                    (enviadoDirecto
                        ? `<br><span class="small text-success fw-semibold"><i class="fas fa-check-circle me-1"></i>Guardado directamente en Google Sheets.</span>`
                        : `<br><span class="small text-muted">Guardado localmente y agregado a pendientes de sincronización.</span>`),
                confirmButtonColor: '#2C73D2'
            });
        } catch (err) {
            await Swal.fire('Error al importar', err.message || 'Ocurrió un error procesando la importación.', 'error');
        } finally {
            $('#overlay').hide();
            $('#loadingMessage p').text('');
        }
    }

    global.PB_IMPORTAR_EXCEL = {
        COLUMNAS_PLANTILLA,
        descargarPlantillaExcel,
        abrirModal
    };
})(window);
