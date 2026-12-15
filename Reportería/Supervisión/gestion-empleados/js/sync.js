// ==================== MOTOR DE SINCRONIZACIÓN (GOOGLE APPS SCRIPT MULTI-PROYECTO) ====================
// Conecta cada perfil (Proyecto / Ubicación) con su libro de Google Sheets mediante
// PIBRISA-12-Gestion-Empleados-Global.gs.
// Mensajería (Permisos, Buzón, Carnets) aún NO se envía al script (se conectará con Gestión y Bienestar).
const PB_SYNC = {
    enProgreso: false,

    obtenerUrlScript() {
        return (typeof getScriptUrlGlobal === 'function') ? getScriptUrlGlobal() : '';
    },

    async descargarPerfilesDesdeServidor() {
        const url = this.obtenerUrlScript();
        if (!url || !navigator.onLine) return false;
        try {
            const resp = await fetch(`${url}?accion=listar_perfiles&t=${Date.now()}`, {
                credentials: 'omit',
                redirect: 'follow',
                cache: 'no-store'
            });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();
            if (data && data.success && Array.isArray(data.perfiles)) {
                window.PB_PERFILES.sincronizarListaDesdeServidor(data.perfiles);
                return true;
            }
        } catch (err) {
            console.warn('No se pudo cargar la lista remota de perfiles:', err);
        }
        return false;
    },

    async crearPerfilEnServidor(perfilData) {
        const url = this.obtenerUrlScript();
        if (!url) return null;
        if (!navigator.onLine) {
            throw new Error('Sin conexión a internet para crear el libro de Google Sheets.');
        }
        const autor = (typeof obtenerUsuarioActualSup === 'function') ? obtenerUsuarioActualSup() : { nombre: 'Usuario', foto: '' };
        const res = await this._enviarPostDirecto(url, {
            accion: 'crear_perfil',
            envioId: typeof generarEnvioId === 'function' ? generarEnvioId('PRF') : ('PRF-' + Date.now()),
            autorNombre: autor.nombre,
            autorFoto: autor.foto,
            id: perfilData.id || '',
            proyecto: perfilData.proyecto,
            ubicacion: perfilData.ubicacion || '',
            metaEmpleadosDiarios: perfilData.metaEmpleadosDiarios,
            fechaInicioIncidentes: perfilData.fechaInicioIncidentes
        });
        if (!res || !res.success || !res.perfil) {
            throw new Error((res && (res.error || res.mensaje)) || 'No se pudo crear el perfil en Google Sheets.');
        }
        return res.perfil;
    },

    async editarPerfilEnServidor(id, perfilData) {
        const url = this.obtenerUrlScript();
        if (!url) return null;
        if (!navigator.onLine) {
            throw new Error('Sin conexión a internet para actualizar el perfil en Google Sheets.');
        }
        const autor = (typeof obtenerUsuarioActualSup === 'function') ? obtenerUsuarioActualSup() : { nombre: 'Usuario', foto: '' };
        const res = await this._enviarPostDirecto(url, {
            accion: 'editar_perfil',
            envioId: typeof generarEnvioId === 'function' ? generarEnvioId('PRF') : ('PRF-' + Date.now()),
            autorNombre: autor.nombre,
            autorFoto: autor.foto,
            id: id,
            proyecto: perfilData.proyecto,
            ubicacion: perfilData.ubicacion || '',
            metaEmpleadosDiarios: perfilData.metaEmpleadosDiarios,
            fechaInicioIncidentes: perfilData.fechaInicioIncidentes
        });
        if (!res || !res.success || !res.perfil) {
            throw new Error((res && (res.error || res.mensaje)) || 'No se pudo actualizar el perfil en Google Sheets.');
        }
        return res.perfil;
    },

    async eliminarPerfilEnServidor(id) {
        const url = this.obtenerUrlScript();
        if (!url || !navigator.onLine) return false;
        const autor = (typeof obtenerUsuarioActualSup === 'function') ? obtenerUsuarioActualSup() : { nombre: 'Usuario', foto: '' };
        const res = await this._enviarPostDirecto(url, {
            accion: 'eliminar_perfil',
            envioId: typeof generarEnvioId === 'function' ? generarEnvioId('PRF') : ('PRF-' + Date.now()),
            autorNombre: autor.nombre,
            autorFoto: autor.foto,
            id: id
        });
        return Boolean(res && res.success);
    },

    async asegurarLibroPerfil(perfil) {
        if (!perfil) return null;
        if (perfil.spreadsheetId) return perfil;
        const url = this.obtenerUrlScript();
        if (!url || !navigator.onLine) return perfil;

        await this.descargarPerfilesDesdeServidor();
        const actualizado = window.PB_PERFILES.obtenerPorId(perfil.id);
        if (actualizado && actualizado.spreadsheetId) return actualizado;

        const creado = await this.crearPerfilEnServidor({
            id: perfil.id,
            proyecto: perfil.proyecto,
            ubicacion: perfil.ubicacion || '',
            metaEmpleadosDiarios: perfil.metaEmpleadosDiarios,
            fechaInicioIncidentes: perfil.fechaInicioIncidentes
        });
        return window.PB_PERFILES.guardarPerfilDesdeServidor(creado);
    },

    async _enviarPostDirecto(url, paramsObj) {
        const body = new URLSearchParams();
        for (const [k, v] of Object.entries(paramsObj)) {
            if (v !== undefined && v !== null) {
                body.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
            }
        }

        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            credentials: 'omit',
            redirect: 'follow',
            body: body.toString()
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }

        const text = await res.text();
        if (text.trim().startsWith('{')) {
            const json = JSON.parse(text);
            if (json.success === false || json.error === true) {
                throw new Error(json.error || json.mensaje || 'Error en Google Apps Script');
            }
            return json;
        }
        if (text.trim() !== 'Éxito') {
            throw new Error(text || 'Respuesta inesperada de Google Apps Script');
        }
        return { success: true, text: text.trim() };
    },

    async descargarDesdeServidor(mostrarOverlay = true, opciones = {}) {
        const url = this.obtenerUrlScript();
        let perfil = window.PB_PERFILES ? window.PB_PERFILES.obtenerActivo() : null;

        if (!perfil) {
            return false;
        }

        if (!url) {
            if (mostrarOverlay) {
                Swal.fire({
                    icon: 'error',
                    title: 'No se encontró el servicio de Google Sheets',
                    html: 'Recarga la página para cargar la configuración más reciente del sistema.',
                    confirmButtonText: 'Entendido',
                    confirmButtonColor: '#2C73D2'
                });
            }
            return false;
        }

        if (!perfil.spreadsheetId && navigator.onLine) {
            try {
                perfil = await this.asegurarLibroPerfil(perfil);
            } catch (e) {
                console.warn('No se pudo vincular automáticamente el libro del perfil:', e);
            }
        }

        if (!perfil || !perfil.spreadsheetId) {
            if (mostrarOverlay) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Perfil aún sin libro en Google Sheets',
                    html: `No se pudo vincular el libro de Google Sheets para <strong>${window.PB_PERFILES.formatearEtiqueta(perfil)}</strong>. Verifica tu conexión e intenta de nuevo.`,
                    confirmButtonText: 'Entendido'
                });
            }
            return false;
        }

        if (!navigator.onLine) {
            if (mostrarOverlay) {
                Swal.fire('Sin conexión', 'No hay internet para descargar datos desde Google Sheets. Seguirás trabajando con la copia local.', 'warning');
            }
            return false;
        }

        if (!opciones.omitirConfirmacionPendientes) {
            const pendientesCount = (await PB_DB.obtenerPendientes()).filter(p => p.destino === 'principal').length;
            if (pendientesCount > 0 && mostrarOverlay) {
                const confirmacion = await Swal.fire({
                    title: 'Tienes cambios sin sincronizar',
                    html: `Hay <strong>${pendientesCount} cambio(s)</strong> pendientes de subir a Google Sheets.<br><br>
                           Si descargas ahora sin sincronizar primero, la vista local volverá al estado del libro.<br><br>
                           ¿Qué deseas hacer?`,
                    icon: 'warning',
                    showCancelButton: true,
                    showDenyButton: true,
                    confirmButtonText: 'Sincronizar primero',
                    denyButtonText: 'Descargar de todas formas',
                    cancelButtonText: 'Cancelar'
                });

                if (confirmacion.isConfirmed) {
                    return await this.sincronizarTodo();
                } else if (!confirmacion.isDenied) {
                    return false;
                }
            }
        }

        if (mostrarOverlay) {
            $('#overlay').css('display', 'flex');
            $('#loadingMessage p').text('Descargando datos desde Google Sheets...');
        }

        try {
            const qs = `accion=obtener_datos&perfilId=${encodeURIComponent(perfil.id)}&spreadsheetId=${encodeURIComponent(perfil.spreadsheetId)}&t=${Date.now()}`;
            const respuesta = await fetch(`${url}?${qs}`, {
                credentials: 'omit',
                redirect: 'follow',
                cache: 'no-store'
            });
            if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
            const data = await respuesta.json();

            if (data.error) {
                throw new Error(data.mensaje || data.error);
            }

            if (data.perfil && data.perfil.id) {
                window.PB_PERFILES.guardarPerfilDesdeServidor(data.perfil);
            }

            const datosNormalizados = {
                activos: (data.activos || []).map(corregirFecha),
                ingresos: (data.ingresos || []).map(corregirFecha),
                egresos: (data.egresos || []).map(corregirFecha),
                ausencias: (data.ausencias || []).map(corregirFecha),
                disciplina: (data.disciplina || []).map(corregirFecha),
                evaluaciones: (data.evaluaciones || []).map(corregirFecha),
                incidentes: (data.incidentes || []).map(corregirFecha),
                asistencia: (data.asistencia || []).map(corregirFecha)
            };

            if (typeof PB_DB.guardarServidorBase === 'function') {
                await PB_DB.guardarServidorBase(datosNormalizados);
            } else {
                await PB_DB.guardarCache('principal', datosNormalizados);
            }
            PB_DB.notificarCambio('servidor_descargado');
            return true;
        } catch (error) {
            console.error('Error descargando desde Google Sheets:', error);
            if (mostrarOverlay) {
                Swal.fire('Error de conexión', 'No se pudo descargar desde Google Sheets: ' + error.message, 'error');
            }
            return false;
        } finally {
            if (mostrarOverlay) {
                $('#overlay').hide();
                $('#loadingMessage p').text('');
            }
        }
    },

    async _procesarItem(item) {
        if (item.destino === 'permisos' || item.destino === 'buzon' || item.destino === 'carnets') {
            throw new Error('Mensajería aún no está conectada al Google Apps Script (pendiente módulo de Gestión y Bienestar).');
        }

        const url = this.obtenerUrlScript();
        if (!url) {
            throw new Error('No se encontró el endpoint de Google Sheets. Recarga la página e intenta de nuevo.');
        }

        let perfil = window.PB_PERFILES ? window.PB_PERFILES.obtenerActivo() : null;
        if (perfil && !perfil.spreadsheetId) {
            perfil = await this.asegurarLibroPerfil(perfil);
        }
        if (!perfil || !perfil.spreadsheetId) {
            throw new Error('El perfil activo no tiene un libro de Google Sheets vinculado.');
        }

        const autorFallback = (typeof obtenerUsuarioActualSup === 'function') ? obtenerUsuarioActualSup() : { nombre: 'Usuario', foto: '' };
        const envioIdBase = item.envioId || ('ENV-LEGACY-' + item.id);
        const autorNombre = item.autorNombre || autorFallback.nombre || 'Usuario';
        const autorFoto = item.autorFoto !== undefined ? item.autorFoto : (autorFallback.foto || '');

        const params = {
            accion: item.accion,
            envioId: envioIdBase,
            autorNombre,
            autorFoto,
            perfilId: perfil.id,
            spreadsheetId: perfil.spreadsheetId,
            ...(item.payload || {})
        };
        await this._enviarPostDirecto(url, params);

        if (item.fotos && item.fotos.length > 0) {
            for (let idx = 0; idx < item.fotos.length; idx++) {
                const fotoObj = item.fotos[idx];
                await this._enviarPostDirecto(url, {
                    accion: 'subir_foto',
                    envioId: `${envioIdBase}_FOTO_${idx}`,
                    autorNombre,
                    autorFoto,
                    perfilId: perfil.id,
                    spreadsheetId: perfil.spreadsheetId,
                    colaborador: fotoObj.colaborador,
                    archivo: fotoObj.archivoBase64,
                    esEdicion: fotoObj.esEdicion ? 'true' : 'false'
                });
            }
        }
    },

    async sincronizarTodo() {
        if (this.enProgreso) return false;
        const url = this.obtenerUrlScript();
        if (!url) {
            await Swal.fire({
                icon: 'error',
                title: 'No se encontró el servicio de Google Sheets',
                html: 'Recarga la página para obtener la configuración actualizada del sistema.',
                confirmButtonText: 'Entendido',
                confirmButtonColor: '#2C73D2'
            });
            return false;
        }
        if (!navigator.onLine) {
            Swal.fire('Sin internet', 'Conéctate a internet antes de sincronizar.', 'warning');
            return false;
        }

        const pendientes = await PB_DB.obtenerPendientes();
        if (pendientes.length === 0) {
            Swal.fire('Todo al día', 'No hay cambios pendientes por sincronizar.', 'info');
            return true;
        }

        this.enProgreso = true;
        let exitosos = 0;
        let errores = 0;

        $('#overlay').css('display', 'flex');

        try {
            for (let i = 0; i < pendientes.length; i++) {
                const item = pendientes[i];
                $('#loadingMessage p').text(`Sincronizando ${i + 1} de ${pendientes.length}: ${item.titulo}...`);
                try {
                    await this._procesarItem(item);
                    await PB_DB.eliminarPendiente(item.id);
                    exitosos++;
                } catch (err) {
                    console.error(`Error sincronizando item #${item.id}:`, err);
                    await PB_DB.actualizarEstadoPendiente(item.id, 'error', err.message);
                    errores++;
                    break;
                }
            }

            if (errores === 0) {
                $('#loadingMessage p').text('Actualizando copia local desde Google Sheets...');
                await this.descargarDesdeServidor(false);
                Swal.fire({
                    icon: 'success',
                    title: 'Sincronización Completa',
                    html: `Se sincronizaron <strong>${exitosos}</strong> cambio(s) correctamente.`,
                    timer: 2500
                });
                return true;
            } else {
                Swal.fire({
                    icon: 'warning',
                    title: 'Sincronización detenida por error',
                    html: `Se sincronizaron <strong>${exitosos}</strong> cambio(s), pero falló un elemento.<br>Revisa la lista de pendientes para ver el detalle.`
                });
                return false;
            }
        } finally {
            this.enProgreso = false;
            $('#overlay').hide();
            $('#loadingMessage p').text('');
            PB_DB.notificarCambio('sync_finalizado');
        }
    }
};
window.PB_SYNC = PB_SYNC;
