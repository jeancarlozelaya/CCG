// ==================== MOTOR DE SINCRONIZACIÓN (MODO LOCAL POR PERFIL) ====================
// En esta versión global de Supervisión todos los datos se guardan localmente en IndexedDB
// por cada perfil (Proyecto / Ubicación) sin consumir lecturas ni escrituras de Firebase
// ni tocar los endpoints de Google Apps Script del proyecto CCG.
const PB_SYNC = {
    enProgreso: false,
    MODO_LOCAL: true,

    async descargarDesdeServidor(mostrarOverlay = true) {
        if (mostrarOverlay) {
            $('#overlay').css('display', 'flex');
            $('#loadingMessage p').text('Actualizando vista local del perfil...');
        }
        try {
            PB_DB.notificarCambio('servidor_descargado');
            return true;
        } finally {
            if (mostrarOverlay) {
                $('#overlay').hide();
                $('#loadingMessage p').text('');
            }
        }
    },

    async _procesarItem() {
        // Sin sincronización en la nube aún (modo local por perfil)
        throw new Error('La sincronización con Firebase aún no está activada. Todos los cambios permanecen guardados localmente por perfil.');
    },

    async sincronizarTodo() {
        const perfil = (window.PB_PERFILES && typeof window.PB_PERFILES.obtenerActivo === 'function')
            ? window.PB_PERFILES.obtenerActivo()
            : null;
        const nombrePerfil = perfil ? window.PB_PERFILES.formatearEtiqueta(perfil) : 'actual';
        await Swal.fire({
            icon: 'info',
            title: 'Modo Local Activo',
            html: `Todos los registros del perfil <strong>${nombrePerfil}</strong> están guardados localmente en este dispositivo.<br><br>
                   <span class="small text-muted">Aún no se envían datos a Firebase para no consumir lecturas ni escrituras mientras finalizamos la configuración.</span>`,
            confirmButtonText: 'Entendido',
            confirmButtonColor: '#2C73D2'
        });
        return false;
    },

    async abrirModalColaPendientes(onUpdateCallback) {
        const pendientes = await PB_DB.obtenerPendientes();
        const perfil = (window.PB_PERFILES && typeof window.PB_PERFILES.obtenerActivo === 'function')
            ? window.PB_PERFILES.obtenerActivo()
            : null;
        const nombrePerfil = perfil ? window.PB_PERFILES.formatearEtiqueta(perfil) : 'sin perfil';

        if (pendientes.length === 0) {
            Swal.fire({
                icon: 'success',
                title: 'Registro local al día',
                text: `No hay operaciones en cola para el perfil "${nombrePerfil}".`,
                confirmButtonText: 'Entendido'
            });
            return;
        }

        let listaHtml = '<div id="lista-cola-pendientes" style="max-height: 400px; overflow-y: auto; padding-right: 4px;">';
        pendientes.forEach((p, idx) => {
            const fecha = new Date(p.timestamp).toLocaleString('es-ES');
            const badgeFotos = (p.fotos && p.fotos.length > 0)
                ? `<span class="badge bg-info ms-1"><i class="fas fa-camera me-1"></i>${p.fotos.length} foto(s)</span>`
                : '';

            listaHtml += `
                <div class="pending-item-card" data-id="${p.id}">
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-weight: 700; color: #2c3e50; font-size: 0.92rem;">
                            #${idx + 1} - ${p.titulo} ${badgeFotos}
                        </div>
                        ${p.detalle ? `<div style="font-size: 0.82rem; color: #555; margin-top: 2px;">${p.detalle}</div>` : ''}
                        <div style="font-size: 0.72rem; color: #888; margin-top: 3px;">
                            <i class="fas fa-clock me-1"></i>${fecha}
                        </div>
                    </div>
                    <button class="btn btn-outline-danger btn-sm btn-descartar-pendiente" data-id="${p.id}" title="Quitar de la lista">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>`;
        });
        listaHtml += '</div>';

        await Swal.fire({
            title: `<i class="fas fa-database text-primary me-2"></i>Cambios Locales (${pendientes.length})`,
            html: `
                <p class="text-muted small mb-3">Cambios guardados localmente en el perfil <strong>${nombrePerfil}</strong> (sin conexión a Firebase por el momento).</p>
                ${listaHtml}
            `,
            width: window.innerWidth < 576 ? '95%' : '680px',
            showCancelButton: false,
            confirmButtonText: 'Cerrar',
            confirmButtonColor: '#2C73D2',
            didOpen: () => {
                $(document).off('click', '.btn-descartar-pendiente').on('click', '.btn-descartar-pendiente', async function() {
                    const id = parseInt($(this).data('id'), 10);
                    await PB_DB.eliminarPendiente(id);
                    if (onUpdateCallback) onUpdateCallback();
                    PB_SYNC.abrirModalColaPendientes(onUpdateCallback);
                });
            },
            willClose: () => {
                $(document).off('click', '.btn-descartar-pendiente');
            }
        });
    }
};
