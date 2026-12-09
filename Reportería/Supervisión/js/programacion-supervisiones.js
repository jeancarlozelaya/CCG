const URL_SCRIPT_GOOGLE = window.PIBRISA_ENDPOINTS.SUPERVISION_DATOS;
const CATALOGOS = window.SUPERVISION_CATALOGOS || { SUPERVISORES: [], CONFIG_SUB_UBICACIONES: {}, CONFIG_PROYECTOS: { proyectos: {} } };
const SUPERVISORES_LIST = CATALOGOS.SUPERVISORES || [];
const UBICACIONES_POR_PROYECTO = (CATALOGOS.CONFIG_PROYECTOS && CATALOGOS.CONFIG_PROYECTOS.proyectos) || {};
const SUB_UBICACIONES_CONFIG = CATALOGOS.CONFIG_SUB_UBICACIONES || {};

const STORAGE_ADMIN_KEY = 'pibrisa_sup_admin_pwd';
const STORAGE_PROY_PWDS = 'pibrisa_sup_proy_pwds';

let modoAdmin = false;
let adminPassword = '';
let passwordsPorProyecto = {};
let programacionActual = [];
let proyectoConsultado = '';
let modalProgramacion = null;

function showLoading(sub = '') {
    const ov = document.getElementById('overlay');
    const h4 = document.querySelector('#loadingMessage h4');
    const p = document.getElementById('loadingSubtext');
    if (h4) h4.textContent = 'Por favor espera un momento...';
    if (p) {
        p.textContent = sub || '';
        p.style.display = sub ? 'block' : 'none';
    }
    if (ov) ov.style.display = 'flex';
}

function hideLoading() {
    const ov = document.getElementById('overlay');
    if (ov) ov.style.display = 'none';
}

function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function cargarEstadoAcceso() {
    try {
        const savedAdmin = sessionStorage.getItem(STORAGE_ADMIN_KEY);
        if (savedAdmin) {
            modoAdmin = true;
            adminPassword = savedAdmin;
        }
        const savedMap = sessionStorage.getItem(STORAGE_PROY_PWDS);
        if (savedMap) {
            passwordsPorProyecto = JSON.parse(savedMap) || {};
        }
    } catch (e) {}
    actualizarIndicadoresAcceso();
}

function guardarPasswordsProyecto() {
    try {
        sessionStorage.setItem(STORAGE_PROY_PWDS, JSON.stringify(passwordsPorProyecto));
    } catch (e) {}
}

function actualizarIndicadoresAcceso() {
    const indAdmin = document.getElementById('indicadorAdmin');
    const indAcceso = document.getElementById('indicadorAcceso');
    const toggle = document.getElementById('toggle-modo-admin');
    const proy = document.getElementById('filtroProyecto')?.value || '';

    if (indAdmin) indAdmin.classList.toggle('visible', modoAdmin);
    if (toggle) toggle.checked = modoAdmin;
    if (indAcceso) {
        const verificado = !modoAdmin && Boolean(proy && passwordsPorProyecto[proy]);
        indAcceso.classList.toggle('visible', verificado);
    }
}

function getAuthPayload(proyecto) {
    if (modoAdmin && adminPassword) {
        return { password: adminPassword, adminPassword: adminPassword };
    }
    const pwd = passwordsPorProyecto[proyecto] || '';
    return { password: pwd, adminPassword: '' };
}

async function asegurarAccesoProyecto(proyecto) {
    if (!proyecto) return false;
    if (modoAdmin && adminPassword) return true;
    if (passwordsPorProyecto[proyecto]) return true;

    const { value: pwd, isConfirmed } = await Swal.fire({
        title: `Acceso a ${proyecto}`,
        text: 'Ingresa la contraseña del proyecto para consultar o programar supervisiones:',
        input: 'password',
        inputPlaceholder: 'Contraseña del proyecto',
        showCancelButton: true,
        confirmButtonText: 'Ingresar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#2563eb'
    });
    if (!isConfirmed || !pwd) return false;

    showLoading();
    try {
        const resp = await fetch(URL_SCRIPT_GOOGLE, {
            method: 'POST',
            body: JSON.stringify({
                action: 'validarPassword',
                proyecto: proyecto,
                password: pwd
            })
        }).then(r => r.json());
        hideLoading();

        if (resp.status === 'success' && resp.data && resp.data.valida) {
            passwordsPorProyecto[proyecto] = pwd;
            guardarPasswordsProyecto();
            actualizarIndicadoresAcceso();
            return true;
        }
        Swal.fire('Acceso denegado', 'Contraseña incorrecta para este proyecto.', 'error');
        return false;
    } catch (e) {
        hideLoading();
        Swal.fire('Error', 'No se pudo validar el acceso con el servidor.', 'error');
        return false;
    }
}

// =========================================================
// MODAL CONFIGURACIÓN (MODO ADMINISTRADOR)
// =========================================================

function abrirConfig() {
    document.getElementById('toggle-modo-admin').checked = modoAdmin;
    document.getElementById('cfgModalBackdrop').classList.add('open');
    document.getElementById('cfgModalWrapper').classList.add('open');
}

function cerrarConfig() {
    document.getElementById('cfgModalBackdrop').classList.remove('open');
    document.getElementById('cfgModalWrapper').classList.remove('open');
}

async function manejarToggleAdmin(activado) {
    if (!activado) {
        modoAdmin = false;
        adminPassword = '';
        try { sessionStorage.removeItem(STORAGE_ADMIN_KEY); } catch (e) {}
        actualizarIndicadoresAcceso();
        Swal.fire({
            icon: 'info',
            title: 'Modo Administrador desactivado',
            toast: true, position: 'top-end', showConfirmButton: false, timer: 2000
        });
        return;
    }

    const { value: pwd, isConfirmed } = await Swal.fire({
        title: 'Activar Modo Administrador',
        input: 'password',
        inputPlaceholder: 'Contraseña de administrador',
        showCancelButton: true,
        confirmButtonText: 'Activar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#2563eb'
    });
    if (!isConfirmed || !pwd) {
        document.getElementById('toggle-modo-admin').checked = false;
        return;
    }

    showLoading();
    try {
        const resp = await fetch(URL_SCRIPT_GOOGLE, {
            method: 'POST',
            body: JSON.stringify({ action: 'validarAdminPassword', password: pwd })
        }).then(r => r.json());
        hideLoading();

        if (resp.status === 'success' && resp.data && resp.data.valida) {
            modoAdmin = true;
            adminPassword = pwd;
            try { sessionStorage.setItem(STORAGE_ADMIN_KEY, pwd); } catch (e) {}
            actualizarIndicadoresAcceso();
            cerrarConfig();
            Swal.fire({
                icon: 'success',
                title: 'Modo Administrador activado',
                toast: true, position: 'top-end', showConfirmButton: false, timer: 2200
            });
            return;
        }
        document.getElementById('toggle-modo-admin').checked = false;
        Swal.fire('Contraseña incorrecta', 'La contraseña de administrador no es válida.', 'error');
    } catch (e) {
        hideLoading();
        document.getElementById('toggle-modo-admin').checked = false;
        Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
    }
}

// =========================================================
// INICIALIZACIÓN DE CATÁLOGOS (IDÉNTICOS A REPORTE DE SUPERVISIÓN)
// =========================================================

function inicializarFiltros() {
    const selProy = document.getElementById('filtroProyecto');
    const selMpProy = document.getElementById('mpProyecto');
    const proyectos = Object.keys(UBICACIONES_POR_PROYECTO);

    selProy.innerHTML = '';
    selMpProy.innerHTML = '<option value="">Seleccionar Proyecto...</option>';
    proyectos.forEach(p => {
        const opt1 = document.createElement('option');
        opt1.value = p;
        opt1.textContent = p;
        selProy.appendChild(opt1);

        const opt2 = document.createElement('option');
        opt2.value = p;
        opt2.textContent = p;
        selMpProy.appendChild(opt2);
    });

    const selColFiltro = document.getElementById('filtroColaborador');
    const selMpCol = document.getElementById('mpColaborador');
    selColFiltro.innerHTML = '<option value="">Todos los colaboradores</option>';
    selMpCol.innerHTML = '<option value="">Seleccionar Colaborador...</option>';
    SUPERVISORES_LIST.forEach(sup => {
        const optF = document.createElement('option');
        optF.value = sup;
        optF.textContent = sup;
        selColFiltro.appendChild(optF);

        const optM = document.createElement('option');
        optM.value = sup;
        optM.textContent = sup;
        selMpCol.appendChild(optM);
    });

    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const hoy = new Date();
    const selMes = document.getElementById('filtroMes');
    selMes.innerHTML = '';
    meses.forEach((m, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx + 1);
        opt.textContent = m;
        if (idx === hoy.getMonth()) opt.selected = true;
        selMes.appendChild(opt);
    });

    const selAnio = document.getElementById('filtroAnio');
    selAnio.innerHTML = '';
    const anioActual = hoy.getFullYear();
    for (let y = anioActual + 1; y >= 2024; y--) {
        const opt = document.createElement('option');
        opt.value = String(y);
        opt.textContent = String(y);
        if (y === anioActual) opt.selected = true;
        selAnio.appendChild(opt);
    }
}

function actualizarUbicacionesModal(ubicacionPreseleccionada = '') {
    const proyecto = document.getElementById('mpProyecto').value;
    const colUbi = document.getElementById('mpColUbicacion');
    const selUbi = document.getElementById('mpUbicacion');
    const colSub = document.getElementById('mpColSubUbicacion');
    const selSub = document.getElementById('mpSubUbicacion');

    colSub.style.display = 'none';
    selSub.innerHTML = '';
    selSub.disabled = true;
    selSub.required = false;

    const ubicaciones = UBICACIONES_POR_PROYECTO[proyecto] || [];
    if (!proyecto || ubicaciones.length === 0) {
        colUbi.style.display = 'none';
        selUbi.innerHTML = '';
        selUbi.disabled = true;
        selUbi.required = false;
        return;
    }

    colUbi.style.display = 'block';
    selUbi.innerHTML = '<option value="">Seleccionar Ubicación...</option>';
    ubicaciones.forEach(u => {
        const opt = document.createElement('option');
        opt.value = u;
        opt.textContent = u;
        if (ubicacionPreseleccionada && ubicacionPreseleccionada === u) opt.selected = true;
        selUbi.appendChild(opt);
    });
    selUbi.disabled = false;
    selUbi.required = true;
}

function actualizarSubUbicacionesModal(subPreseleccionada = '') {
    const proyecto = document.getElementById('mpProyecto').value;
    const ubicacion = document.getElementById('mpUbicacion').value;
    const colSub = document.getElementById('mpColSubUbicacion');
    const selSub = document.getElementById('mpSubUbicacion');

    selSub.innerHTML = '';
    selSub.disabled = true;
    selSub.required = false;

    const subList = (SUB_UBICACIONES_CONFIG[proyecto] && SUB_UBICACIONES_CONFIG[proyecto][ubicacion]) || [];
    if (!proyecto || !ubicacion || subList.length === 0) {
        colSub.style.display = 'none';
        return;
    }

    colSub.style.display = 'block';
    selSub.innerHTML = '<option value="">Seleccionar Sub Ubicación...</option>';
    subList.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s;
        if (subPreseleccionada && subPreseleccionada === s) opt.selected = true;
        selSub.appendChild(opt);
    });
    selSub.disabled = false;
    selSub.required = true;
}

function obtenerFechaHoyISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function formatearFechaProgramada(isoStr) {
    const m = String(isoStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return { fecha: isoStr || 'Sin fecha', diaSemana: '' };
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
    const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    return {
        fecha: `${m[3]}/${m[2]}/${m[1]}`,
        diaSemana: dias[dt.getDay()] || ''
    };
}

function resolverEstadoLocal(item) {
    if (item.realizada || item.estado === 'Realizada') return 'Realizada';
    const hoyIso = obtenerFechaHoyISO();
    const f = String(item.fechaProgramada || '').trim();
    if (!f) return 'Pendiente';
    if (f < hoyIso) return 'Atrasada';
    if (f === hoyIso) return 'Hoy';
    return 'Pendiente';
}

// =========================================================
// CONSULTA Y RENDERIZADO
// =========================================================

async function consultarProgramacion(solicitarAuth = true) {
    const proyecto = document.getElementById('filtroProyecto').value;
    const mes = document.getElementById('filtroMes').value;
    const anio = document.getElementById('filtroAnio').value;
    if (!proyecto) return;

    if (solicitarAuth) {
        const ok = await asegurarAccesoProyecto(proyecto);
        if (!ok) return;
    }

    showLoading();
    try {
        const resp = await fetch(URL_SCRIPT_GOOGLE, {
            method: 'POST',
            body: JSON.stringify({
                action: 'obtenerProgramacion',
                proyecto: proyecto,
                mes: Number(mes),
                anio: Number(anio),
                ...getAuthPayload(proyecto)
            })
        }).then(r => r.json());
        hideLoading();

        if (resp.status !== 'success') {
            Swal.fire('Error', resp.message || 'No se pudo cargar la programación.', 'error');
            return;
        }

        proyectoConsultado = proyecto;
        programacionActual = (resp.data && Array.isArray(resp.data.programacion)) ? resp.data.programacion : [];
        document.getElementById('programacionContent').style.display = 'block';
        document.getElementById('tituloProyectoActivo').textContent = proyecto;
        actualizarIndicadoresAcceso();
        renderizarProgramacion();
    } catch (e) {
        hideLoading();
        console.error(e);
        Swal.fire('Error', 'No se pudo conectar con el servidor.', 'error');
    }
}

function renderizarProgramacion() {
    const filtroCol = document.getElementById('filtroColaborador').value;
    const filtradas = programacionActual
        .filter(p => !filtroCol || p.colaborador === filtroCol)
        .slice()
        .sort((a, b) => String(a.fechaProgramada || '').localeCompare(String(b.fechaProgramada || '')));

    let realizadas = 0;
    let pendientes = 0;
    let atrasadas = 0;
    filtradas.forEach(item => {
        const est = resolverEstadoLocal(item);
        if (est === 'Realizada') realizadas++;
        else if (est === 'Atrasada') atrasadas++;
        else pendientes++;
    });

    document.getElementById('kpiTotal').textContent = String(filtradas.length);
    document.getElementById('kpiRealizadas').textContent = String(realizadas);
    document.getElementById('kpiPendientes').textContent = String(pendientes);
    document.getElementById('kpiAtrasadas').textContent = String(atrasadas);

    const tbody = document.getElementById('programacionCuerpo');
    const vacia = document.getElementById('programacionVacia');
    tbody.innerHTML = '';

    if (filtradas.length === 0) {
        vacia.style.display = 'block';
        return;
    }
    vacia.style.display = 'none';

    filtradas.forEach(item => {
        const idEsc = escapeHtml(item.id);
        const ubicTexto = [item.ubicacion, item.subUbicacion].filter(Boolean).join(' · ') || 'General (todo el proyecto)';
        const fInfo = formatearFechaProgramada(item.fechaProgramada);
        const est = resolverEstadoLocal(item);

        let estadoHtml = '';
        if (est === 'Realizada') {
            estadoHtml = `<div class="estado-prog estado-realizada"><i class="fas fa-check-circle"></i>Realizada</div>` +
                (item.fechaRealizacion ? `<div class="small text-muted num-tabular">El ${escapeHtml(item.fechaRealizacion)}</div>` : '');
        } else if (est === 'Hoy') {
            estadoHtml = `<div class="estado-prog estado-hoy"><i class="fas fa-calendar-day"></i>Para hoy</div>`;
        } else if (est === 'Atrasada') {
            estadoHtml = `<div class="estado-prog estado-atrasada"><i class="fas fa-exclamation-circle"></i>Atrasada</div>`;
        } else {
            estadoHtml = `<div class="estado-prog estado-pendiente"><i class="far fa-clock"></i>Pendiente</div>`;
        }

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="fecha-prog-dia">${escapeHtml(fInfo.fecha)}</div>
                ${fInfo.diaSemana ? `<div class="fecha-prog-semana">${escapeHtml(fInfo.diaSemana)}</div>` : ''}
            </td>
            <td>
                <div class="fw-semibold"><i class="far fa-user me-1 text-primary"></i>${escapeHtml(item.colaborador || 'Sin asignar')}</div>
            </td>
            <td>
                <div class="fw-semibold">${escapeHtml(item.proyecto || proyectoConsultado)}</div>
                <div class="small text-muted">${escapeHtml(ubicTexto)}</div>
                ${item.notas ? `<div class="small text-muted mt-1"><i class="far fa-sticky-note me-1"></i>${escapeHtml(item.notas)}</div>` : ''}
            </td>
            <td>${estadoHtml}</td>
            <td class="text-center">
                <div class="d-inline-flex align-items-center gap-1">
                    <button type="button" class="btn btn-primary btn-sm fw-semibold" onclick="iniciarSupervisionProgramada('${idEsc}')" title="Iniciar supervisión con estos datos">
                        <i class="fas fa-play me-1"></i>Iniciar
                    </button>
                    <button type="button" class="btn btn-action btn-edit-prog" onclick="abrirModalProgramacion('${idEsc}')" title="Editar">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button type="button" class="btn btn-action btn-del-prog" onclick="eliminarProgramacionConfirm('${idEsc}')" title="Eliminar">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// =========================================================
// CREAR / EDITAR / ELIMINAR / INICIAR
// =========================================================

function abrirModalProgramacion(id = '') {
    const item = id ? programacionActual.find(p => p.id === id) : null;
    const titulo = document.getElementById('mpTitulo');
    const proyDefault = item ? (item.proyecto || proyectoConsultado) : (proyectoConsultado || document.getElementById('filtroProyecto').value);

    document.getElementById('mpId').value = item ? item.id : '';
    document.getElementById('mpFechaProgramada').value = item && item.fechaProgramada ? item.fechaProgramada : obtenerFechaHoyISO();
    document.getElementById('mpColaborador').value = item ? (item.colaborador || '') : (document.getElementById('filtroColaborador').value || '');
    document.getElementById('mpProyecto').value = proyDefault || '';
    document.getElementById('mpProyecto').disabled = Boolean(item);

    actualizarUbicacionesModal(item ? (item.ubicacion || '') : '');
    actualizarSubUbicacionesModal(item ? (item.subUbicacion || '') : '');

    document.getElementById('mpNotas').value = item ? (item.notas || '') : '';

    titulo.innerHTML = item
        ? '<i class="fas fa-edit me-2 text-primary"></i>Editar Programación'
        : '<i class="fas fa-calendar-plus me-2 text-primary"></i>Programar Supervisión';

    modalProgramacion.show();
}

async function guardarProgramacion(ev) {
    ev.preventDefault();
    const id = document.getElementById('mpId').value.trim();
    const fechaProgramada = document.getElementById('mpFechaProgramada').value.trim();
    const colaborador = document.getElementById('mpColaborador').value.trim();
    const proyecto = document.getElementById('mpProyecto').value.trim();
    const selUbi = document.getElementById('mpUbicacion');
    const selSub = document.getElementById('mpSubUbicacion');
    const ubicacion = (!selUbi.disabled && selUbi.value) ? selUbi.value.trim() : '';
    const subUbicacion = (!selSub.disabled && selSub.value) ? selSub.value.trim() : '';
    const notas = document.getElementById('mpNotas').value.trim();

    if (!fechaProgramada || !colaborador || !proyecto) {
        Swal.fire('Campos incompletos', 'Selecciona Fecha a Supervisar, Colaborador y Proyecto.', 'warning');
        return;
    }
    if (!selUbi.disabled && !ubicacion) {
        Swal.fire('Ubicación requerida', 'Selecciona la ubicación correspondiente al proyecto.', 'warning');
        return;
    }
    if (!selSub.disabled && !subUbicacion) {
        Swal.fire('Sub Ubicación requerida', 'Selecciona la sub ubicación correspondiente.', 'warning');
        return;
    }

    const ok = await asegurarAccesoProyecto(proyecto);
    if (!ok) return;

    showLoading();
    try {
        const resp = await fetch(URL_SCRIPT_GOOGLE, {
            method: 'POST',
            body: JSON.stringify({
                action: 'guardarProgramacion',
                proyecto: proyecto,
                id: id,
                fechaProgramada: fechaProgramada,
                colaborador: colaborador,
                ubicacion: ubicacion,
                subUbicacion: subUbicacion,
                notas: notas,
                activa: true,
                ...getAuthPayload(proyecto)
            })
        }).then(r => r.json());
        hideLoading();

        if (resp.status !== 'success') {
            Swal.fire('Error', resp.message || 'No se pudo guardar la programación.', 'error');
            return;
        }

        modalProgramacion.hide();
        document.getElementById('filtroProyecto').value = proyecto;
        const mFecha = fechaProgramada.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (mFecha) {
            const selAnio = document.getElementById('filtroAnio');
            const selMes = document.getElementById('filtroMes');
            if (selAnio && Array.from(selAnio.options).some(o => o.value === mFecha[1])) {
                selAnio.value = mFecha[1];
            }
            if (selMes) {
                selMes.value = String(parseInt(mFecha[2], 10));
            }
        }
        await consultarProgramacion(false);
        Swal.fire({
            icon: 'success',
            title: id ? 'Programación actualizada' : 'Supervisión programada',
            toast: true, position: 'top-end', showConfirmButton: false, timer: 2200
        });
    } catch (e) {
        hideLoading();
        console.error(e);
        Swal.fire('Error', 'Error de conexión al guardar la programación.', 'error');
    }
}

async function eliminarProgramacionConfirm(id) {
    const item = programacionActual.find(p => p.id === id);
    if (!item) return;

    const res = await Swal.fire({
        title: '¿Eliminar programación?',
        text: `${item.colaborador} — ${item.proyecto}${item.ubicacion ? ' · ' + item.ubicacion : ''}${item.subUbicacion ? ' · ' + item.subUbicacion : ''}`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#dc2626'
    });
    if (!res.isConfirmed) return;

    showLoading();
    try {
        const resp = await fetch(URL_SCRIPT_GOOGLE, {
            method: 'POST',
            body: JSON.stringify({
                action: 'eliminarProgramacion',
                proyecto: proyectoConsultado,
                id: id,
                ...getAuthPayload(proyectoConsultado)
            })
        }).then(r => r.json());
        hideLoading();

        if (resp.status !== 'success') {
            Swal.fire('Error', resp.message || 'No se pudo eliminar.', 'error');
            return;
        }
        await consultarProgramacion(false);
        Swal.fire({
            icon: 'success',
            title: 'Programación eliminada',
            toast: true, position: 'top-end', showConfirmButton: false, timer: 2000
        });
    } catch (e) {
        hideLoading();
        Swal.fire('Error', 'No se pudo eliminar la programación.', 'error');
    }
}

function iniciarSupervisionProgramada(id) {
    const item = programacionActual.find(p => p.id === id);
    if (!item) return;

    const params = new URLSearchParams();
    if (item.proyecto || proyectoConsultado) params.set('proyecto', item.proyecto || proyectoConsultado);
    if (item.ubicacion) params.set('ubicacion', item.ubicacion);
    if (item.subUbicacion) params.set('subUbicacion', item.subUbicacion);
    if (item.colaborador) params.set('supervisor', item.colaborador);

    window.location.href = `Reporte de Supervisión.html?${params.toString()}`;
}

// =========================================================
// ARRANQUE
// =========================================================

window.addEventListener('DOMContentLoaded', () => {
    modalProgramacion = new bootstrap.Modal(document.getElementById('modalProgramacion'));
    inicializarFiltros();
    cargarEstadoAcceso();

    document.getElementById('cfgModalBackdrop')?.addEventListener('click', cerrarConfig);
    document.getElementById('toggle-modo-admin')?.addEventListener('change', function () {
        manejarToggleAdmin(this.checked);
    });

    document.getElementById('filtroColaborador')?.addEventListener('change', renderizarProgramacion);
    document.getElementById('filtroProyecto')?.addEventListener('change', actualizarIndicadoresAcceso);

    document.getElementById('mpProyecto')?.addEventListener('change', () => {
        actualizarUbicacionesModal('');
        actualizarSubUbicacionesModal('');
    });
    document.getElementById('mpUbicacion')?.addEventListener('change', () => {
        actualizarSubUbicacionesModal('');
    });
});
