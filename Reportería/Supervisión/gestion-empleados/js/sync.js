// ==================== MOTOR DE SINCRONIZACIÓN CON EL SERVIDOR (POR PERFIL) ====================
const PB_SYNC = {
    _sincronizando: false,

    _obtenerPerfilOError() {
        const perfil = (window.PB_PERFILES && typeof window.PB_PERFILES.obtenerActivo === 'function')
            ? window.PB_PERFILES.obtenerActivo()
            : null;
        if (!perfil || !perfil.id) {
            throw new Error('Selecciona un perfil de Proyecto / Ubicación primero.');
        }
        return perfil;
    },

    _obtenerUrlServidor() {
        if (window.PB_PERFILES && typeof window.PB_PERFILES.obtenerScriptUrl === 'function') {
            return window.PB_PERFILES.obtenerScriptUrl();
        }
        if (typeof obtenerUrlServidorGlobal === 'function') {
            return obtenerUrlServidorGlobal();
        }
        return (window.PIBRISA_ENDPOINTS && window.PIBRISA_ENDPOINTS.EMPLEADOS_GLOBAL) || '';
    },

    _obtenerAutor() {
        if (typeof obtenerUsuarioActualSup === 'function') return obtenerUsuarioActualSup();
        if (window.PB_PERFILES && typeof window.PB_PERFILES.obtenerUsuarioActual === 'function') {
            return window.PB_PERFILES.obtenerUsuarioActual();
        }
        return { nombre: 'Usuario', foto: '' };
    },

    _generarEnvioId(prefijo) {
        if (typeof generarEnvioId === 'function') return generarEnvioId(prefijo);
        return 'env_' + (prefijo || 'op') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    },

    async _fetchSeguro(url, opciones, reintentos = 2) {
        let ultimoErr = null;
        for (let intento = 0; intento <= reintentos; intento++) {
            try {
                const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
                const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 25000) : null;
                const opts = Object.assign({ credentials: 'omit', redirect: 'follow' }, opciones || {});
                if (ctrl) opts.signal = ctrl.signal;
                try {
                    const resp = await fetch(url, opts);
                    if (timer) clearTimeout(timer);
                    return resp;
                } catch (err) {
                    if (timer) clearTimeout(timer);
                    throw err;
                }
            } catch (err) {
                ultimoErr = err;
                if (intento < reintentos) {
                    await new Promise(r => setTimeout(r, 900 * (intento + 1)));
                }
            }
        }
        throw ultimoErr || new Error('No se pudo conectar con el servidor.');
    },

    async descargarDesdeServidor(mostrarOverlay = true) {
        if (!navigator.onLine) {
            if (mostrarOverlay && window.Swal) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Sin conexión a internet',
                    text: 'Trabajarás con los últimos datos guardados localmente. Cuando recuperes conexión podrás sincronizar.'
                });
            }
            return { ok: false, motivo: 'offline' };
        }

        const perfil = (window.PB_PERFILES && window.PB_PERFILES.obtenerActivo()) || null;
        if (!perfil || !perfil.id) {
            return { ok: false, motivo: 'sin_perfil' };
        }

        const pendientesCount = await PB_DB.contarPendientes();
        if (pendientesCount > 0 && mostrarOverlay && window.Swal) {
            const confirmacion = await Swal.fire({
                icon: 'question',
                title: 'Tienes cambios pendientes por enviar',
                html: `Hay <b>${pendientesCount}</b> operación(es) locales sin enviar al servidor.<br>¿Deseas enviarlas primero antes de actualizar?`,
                showCancelButton: true,
                showDenyButton: true,
                confirmButtonText: '<i class="fas fa-cloud-upload-alt"></i> Enviar y actualizar',
                denyButtonText: 'Solo actualizar desde el servidor',
                cancelButtonText: 'Cancelar'
            });
            if (confirmacion.isConfirmed) {
                return await this.sincronizarTodo();
            }
            if (!confirmacion.isDenied) {
                return { ok: false, motivo: 'cancelado' };
            }
        }

        if (mostrarOverlay && window.Swal) {
            Swal.fire({
                title: 'Actualizando datos...',
                text: 'Sincronizando información del proyecto con el servidor.',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });
        }

        try {
            const baseUrl = this._obtenerUrlServidor();
            const qs = `&perfilId=${encodeURIComponent(perfil.id)}&spreadsheetId=${encodeURIComponent(perfil.spreadsheetId || '')}&_t=${Date.now()}`;

            const respPrincipal = await this._fetchSeguro(`${baseUrl}?accion=obtener_datos${qs}`, { method: 'GET' }, 2);
            const respMensajeria = await this._fetchSeguro(`${baseUrl}?accion=obtener_mensajeria${qs}`, { method: 'GET' }, 1).catch(() => null);

            if (!respPrincipal.ok) {
                throw new Error(`El servidor respondió con estado HTTP ${respPrincipal.status}.`);
            }
            const data = await respPrincipal.json();
            if (!data || data.error) {
                throw new Error((data && (data.mensaje || data.error)) || 'No se pudieron obtener los datos del perfil.');
            }

            const normalizarLista = (arr) => (Array.isArray(arr) ? arr : []).map(item =>
                typeof corregirFecha === 'function' ? corregirFecha({ ...item }) : { ...item }
            );

            const datosLimpios = {
                activos: normalizarLista(data.activos),
                ingresos: normalizarLista(data.ingresos),
                egresos: normalizarLista(data.egresos),
                ausencias: normalizarLista(data.ausencias),
                disciplina: normalizarLista(data.disciplina),
                evaluaciones: normalizarLista(data.evaluaciones),
                incidentes: normalizarLista(data.incidentes),
                asistencia: normalizarLista(data.asistencia)
            };

            if (typeof PB_DB.guardarServidorBase === 'function') {
                await PB_DB.guardarServidorBase(datosLimpios);
            } else {
                await PB_DB.guardarCache('principal', datosLimpios);
            }

            // Re-aplicar pendientes locales sobre la copia fresca si el usuario eligió "Solo actualizar"
            const pendientesRestantes = await PB_DB.obtenerPendientes();
            if (pendientesRestantes.length > 0 && typeof PB_DB.aplicarOperacionEnCache === 'function') {
                const copia = JSON.parse(JSON.stringify(datosLimpios));
                pendientesRestantes.forEach(item => {
                    if (item.destino === 'principal') PB_DB.aplicarOperacionEnCache(copia, item);
                });
                await PB_DB.guardarCache('principal', copia);
            }

            // Guardar caché de Mensajería (Buzón, Carnets, Permisos, Exámenes, Encuestas)
            if (respMensajeria && respMensajeria.ok) {
                try {
                    const msgData = await respMensajeria.json();
                    if (msgData && !msgData.error) {
                        if (Array.isArray(msgData.sugerencias)) await PB_DB.guardarCache('sugerencias', msgData.sugerencias);
                        if (Array.isArray(msgData.carnets)) await PB_DB.guardarCache('carnets', msgData.carnets);
                        if (Array.isArray(msgData.permisos)) await PB_DB.guardarCache('permisos', msgData.permisos);
                        if (Array.isArray(msgData.examenes)) await PB_DB.guardarCache('examenes', msgData.examenes);
                        if (Array.isArray(msgData.encuestas)) await PB_DB.guardarCache('encuestas', msgData.encuestas);
                    }
                } catch (eMsg) {}
            }

            PB_DB.notificarCambio('datos_actualizados', { perfilId: perfil.id });

            if (mostrarOverlay && window.Swal) {
                Swal.close();
            }
            return { ok: true, datos: datosLimpios };
        } catch (error) {
            if (mostrarOverlay && window.Swal) {
                Swal.fire({
                    icon: 'error',
                    title: 'No se pudo actualizar',
                    text: /failed to fetch|load failed|abort|network/i.test(String(error && error.message || ''))
                        ? 'La conexión con el servidor tardó demasiado o se interrumpió. Intenta nuevamente con el botón Actualizar.'
                        : (error.message || 'Ocurrió un error al comunicarse con el servidor.')
                });
            }
            return { ok: false, error: error.message };
        }
    },

    async _enviarPostServidor(paramsObj) {
        const url = this._obtenerUrlServidor();
        const perfil = this._obtenerPerfilOError();
        const autor = this._obtenerAutor();

        const body = new URLSearchParams();
        body.append('perfilId', perfil.id);
        if (perfil.spreadsheetId) body.append('spreadsheetId', perfil.spreadsheetId);
        if (!paramsObj.autorNombre && autor.nombre) body.append('autorNombre', autor.nombre);
        if (!paramsObj.autorFoto && autor.foto) body.append('autorFoto', autor.foto);

        Object.entries(paramsObj || {}).forEach(([k, v]) => {
            if (v === undefined || v === null) return;
            body.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
        });

        const res = await this._fetchSeguro(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: body.toString()
        }, 1);
        if (!res.ok) {
            throw new Error(`Error del servidor (HTTP ${res.status})`);
        }
        const texto = await res.text();
        try {
            const parsed = JSON.parse(texto);
            if (parsed && (parsed.success === false || parsed.error === true || typeof parsed.error === 'string')) {
                throw new Error(parsed.error && typeof parsed.error === 'string' ? parsed.error : (parsed.mensaje || 'Error al guardar en el servidor.'));
            }
            return parsed;
        } catch (eParse) {
            if (eParse && eParse.message && !/JSON/i.test(eParse.message)) throw eParse;
            if (/error/i.test(texto) && !/éxito/i.test(texto)) {
                throw new Error(texto.slice(0, 200));
            }
            return { success: true, raw: texto };
        }
    },

    async _procesarItem(item) {
        const envioBase = item.envioId || this._generarEnvioId(item.accion || 'op');
        const autorPayload = {};
        if (item.autorNombre) autorPayload.autorNombre = item.autorNombre;
        if (item.autorFoto) autorPayload.autorFoto = item.autorFoto;

        // 1. Actualización masiva de fotos (se sube cada foto individualmente con su propio envioId)
        if (item.accion === 'subir_fotos_masivo') {
            const fotos = Array.isArray(item.fotos) ? item.fotos : [];
            for (let idx = 0; idx < fotos.length; idx++) {
                const f = fotos[idx];
                if (!f || !f.archivoBase64) continue;
                await this._enviarPostServidor({
                    accion: 'subir_foto',
                    envioId: `${envioBase}_f${idx}`,
                    identidad: f.identidad || '',
                    nombre: f.nombre || '',
                    archivoBase64: f.archivoBase64,
                    nombreArchivo: f.nombreArchivo || `${f.identidad || 'foto'}.jpg`,
                    tipoMime: f.tipoMime || 'image/jpeg',
                    ...autorPayload
                });
            }
            return;
        }

        // 2. Permisos / Buzón / Carnets / Temas de Participación
        if (item.destino === 'permisos') {
            await this._enviarPostServidor({
                accion: item.accion || 'actualizar_estado_permiso',
                envioId: envioBase,
                ...(item.payload || {}),
                ...autorPayload
            });
            return;
        }

        if (item.destino === 'buzon') {
            await this._enviarPostServidor({
                accion: item.accion || 'marcar_vista_buzon',
                envioId: envioBase,
                ...(item.payload || {}),
                ...autorPayload
            });
            return;
        }

        if (item.destino === 'carnets') {
            await this._enviarPostServidor({
                accion: item.accion || 'marcar_vista_carnets',
                envioId: envioBase,
                ...(item.payload || {}),
                ...autorPayload
            });
            return;
        }

        // 3. Operaciones principales
        const payload = {
            accion: item.accion,
            envioId: envioBase,
            ...(item.payload || {}),
            ...autorPayload
        };
        await this._enviarPostServidor(payload);

        // Si el registro incluía fotos adjuntas, subirlas después de crear/editar
        if (Array.isArray(item.fotos) && item.fotos.length > 0) {
            for (let idx = 0; idx < item.fotos.length; idx++) {
                const f = item.fotos[idx];
                if (!f || !f.archivoBase64) continue;
                await this._enviarPostServidor({
                    accion: 'subir_foto',
                    envioId: `${envioBase}_foto_${idx}`,
                    identidad: f.identidad || '',
                    nombre: f.nombre || '',
                    archivoBase64: f.archivoBase64,
                    nombreArchivo: f.nombreArchivo || `${f.identidad || 'foto'}.jpg`,
                    tipoMime: f.tipoMime || 'image/jpeg',
                    ...autorPayload
                });
            }
        }
    },

    async sincronizarTodo(opciones = {}) {
        if (this._sincronizando) {
            return { ok: false, motivo: 'en_curso' };
        }
        if (!navigator.onLine) {
            if (!opciones.silencioso && window.Swal) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Sin conexión a internet',
                    text: 'Tus cambios siguen guardados localmente. Conéctate a internet para sincronizar con el servidor.'
                });
            }
            return { ok: false, motivo: 'offline' };
        }

        this._sincronizando = true;
        try {
            const pendientes = await PB_DB.obtenerPendientes();

            if (pendientes.length === 0) {
                const res = await this.descargarDesdeServidor(!opciones.silencioso);
                if (res.ok && !opciones.silencioso && window.Swal) {
                    Swal.fire({
                        icon: 'success',
                        title: 'Datos actualizados',
                        text: 'La información del proyecto se sincronizó correctamente con el servidor.',
                        timer: 1800,
                        showConfirmButton: false
                    });
                }
                return res;
            }

            if (!opciones.silencioso && window.Swal) {
                Swal.fire({
                    title: 'Sincronizando con el servidor...',
                    html: `Enviando <b id="pb-sync-progreso">1 / ${pendientes.length}</b> cambios pendientes...`,
                    allowOutsideClick: false,
                    didOpen: () => Swal.showLoading()
                });
            }

            let exitos = 0;
            let errores = 0;
            let ultimoError = '';

            for (let i = 0; i < pendientes.length; i++) {
                const item = pendientes[i];
                const elProg = document.getElementById('pb-sync-progreso');
                if (elProg) elProg.textContent = `${i + 1} / ${pendientes.length}`;

                try {
                    await PB_DB.actualizarEstadoPendiente(item.id, 'enviando', '');
                    await this._procesarItem(item);
                    await PB_DB.eliminarPendiente(item.id);
                    exitos++;
                } catch (err) {
                    errores++;
                    ultimoError = (err && err.message) ? err.message : 'Error desconocido';
                    await PB_DB.actualizarEstadoPendiente(item.id, 'error', ultimoError);
                }
            }

            // Descargar estado limpio actualizado desde el servidor
            await this.descargarDesdeServidor(false);
            PB_DB.notificarCambio('pendientes_actualizados');

            if (!opciones.silencioso && window.Swal) {
                if (errores === 0) {
                    Swal.fire({
                        icon: 'success',
                        title: 'Sincronización completada',
                        text: `Se enviaron ${exitos} cambio(s) al servidor correctamente.`,
                        timer: 2000,
                        showConfirmButton: false
                    });
                } else {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Sincronización parcial',
                        html: `Enviados: <b>${exitos}</b> · Con error: <b>${errores}</b><br><small class="text-muted">${ultimoError}</small>`
                    });
                }
            }
            return { ok: errores === 0, exitos, errores };
        } finally {
            this._sincronizando = false;
        }
    },

    async descartarPendientes(ids = []) {
        if (typeof PB_DB.descartarPendientes === 'function') {
            await PB_DB.descartarPendientes(ids);
        } else {
            for (const id of ids) {
                await PB_DB.eliminarPendiente(id);
            }
        }
        PB_DB.notificarCambio('datos_actualizados');
        PB_DB.notificarCambio('pendientes_actualizados');
    },

    async abrirModalColaPendientes(onUpdateCallback) {
        const pendientes = await PB_DB.obtenerPendientes();
        if (pendientes.length === 0) {
            if (window.Swal) {
                Swal.fire({
                    icon: 'info',
                    title: 'Sin cambios pendientes',
                    text: 'Todos los registros están sincronizados con el servidor.'
                });
            }
            return;
        }

        const esc = (s) => String(s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

        const listaHtml = pendientes.map(p => {
            const fecha = p.creadoEn ? new Date(p.creadoEn).toLocaleString('es-HN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
            const badgeEstado = p.estado === 'error'
                ? `<span class="badge bg-danger">Error</span>`
                : `<span class="badge bg-warning text-dark">Pendiente</span>`;
            const errHtml = p.errorMsg ? `<div class="small text-danger mt-1"><i class="fas fa-exclamation-circle me-1"></i>${esc(p.errorMsg)}</div>` : '';
            return `
                <div class="d-flex align-items-start justify-content-between gap-2 p-2 border rounded mb-2 text-start" data-pendiente-row="${p.id}">
                    <div class="flex-grow-1" style="min-width:0;">
                        <div class="d-flex align-items-center gap-2 flex-wrap">
                            <strong class="small">${esc(p.titulo || p.accion)}</strong>
                            ${badgeEstado}
                            <span class="text-muted" style="font-size:0.74rem;">${esc(fecha)}</span>
                        </div>
                        <div class="small text-muted text-truncate">${esc(p.detalle || '')}</div>
                        ${errHtml}
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-danger btn-descartar-pendiente flex-shrink-0" data-id="${p.id}" title="Descartar y deshacer cambio">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>`;
        }).join('');

        const result = await Swal.fire({
            title: `Cambios Pendientes por Sincronizar (${pendientes.length})`,
            html: `
                <div style="max-height:55vh; overflow-y:auto; padding-right:4px;">${listaHtml}</div>
                <div class="mt-2 small text-muted text-start">
                    <i class="fas fa-info-circle me-1"></i>
                    Si descartas un cambio, se deshará automáticamente en la vista local.
                </div>`,
            width: '620px',
            showCancelButton: true,
            showDenyButton: true,
            confirmButtonText: '<i class="fas fa-cloud-upload-alt me-1"></i> Sincronizar todo ahora',
            denyButtonText: '<i class="fas fa-undo me-1"></i> Descartar todo',
            denyButtonColor: '#dc2626',
            cancelButtonText: 'Cerrar',
            didOpen: (popup) => {
                popup.querySelectorAll('.btn-descartar-pendiente').forEach(btn => {
                    btn.addEventListener('click', async () => {
                        const id = Number(btn.getAttribute('data-id'));
                        if (!id) return;
                        btn.disabled = true;
                        await this.descartarPendientes([id]);
                        const row = popup.querySelector(`[data-pendiente-row="${id}"]`);
                        if (row) row.remove();
                        if (typeof onUpdateCallback === 'function') onUpdateCallback();
                        const restantes = await PB_DB.contarPendientes();
                        if (restantes === 0) {
                            Swal.close();
                            Swal.fire({
                                icon: 'success',
                                title: 'Cambio descartado',
                                text: 'Los datos locales volvieron al último estado guardado en el servidor.',
                                timer: 1800,
                                showConfirmButton: false
                            });
                        }
                    });
                });
            }
        });

        if (result.isConfirmed) {
            await this.sincronizarTodo();
            if (typeof onUpdateCallback === 'function') onUpdateCallback();
        } else if (result.isDenied) {
            const conf = await Swal.fire({
                icon: 'warning',
                title: '¿Descartar todos los cambios pendientes?',
                text: 'Se desharán todos los cambios locales que aún no se han enviado al servidor.',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                confirmButtonText: 'Sí, descartar y deshacer',
                cancelButtonText: 'Cancelar'
            });
            if (conf.isConfirmed) {
                const todos = await PB_DB.obtenerPendientes();
                await this.descartarPendientes(todos.map(t => t.id));
                if (typeof onUpdateCallback === 'function') onUpdateCallback();
                Swal.fire({
                    icon: 'success',
                    title: 'Cambios descartados',
                    text: 'Se restauró la información local al estado del servidor.',
                    timer: 1800,
                    showConfirmButton: false
                });
            }
        }
    }
};

window.PB_SYNC = PB_SYNC;
