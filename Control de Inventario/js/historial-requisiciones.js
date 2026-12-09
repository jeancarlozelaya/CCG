// =========================================================================
// HISTORIAL DE REQUISICIONES (General + EPP + Botiquín)
// =========================================================================
const URL_OBTENER = window.PIBRISA_ENDPOINTS.PRODUCTOS_OBTENER;
const URL_GUARDAR = window.PIBRISA_ENDPOINTS.PRODUCTOS_GUARDAR;

const LS_CACHE_CATEGORIAS = "gp_cache_categorias";
const LS_CACHE_CATEGORIAS_EPP = "gp_cache_categorias_epp";

let isOnline = navigator.onLine;
let categorias = [];
let categoriasEPP = [];

let historialRequisiciones = [];
let historialRequisicionesFiltrado = [];
let filtroOrigenReq = 'todos';
let reqItemsSeleccionados = new Set();
let reqCantidadesRetornar = new Map();
let gruposExpandidosReq = new Set();

function showLoading() {
    const ov = document.getElementById('overlay');
    if (ov) ov.style.display = 'flex';
}
function hideLoading() {
    const ov = document.getElementById('overlay');
    if (ov) ov.style.display = 'none';
}

function normalizarUrlImagen(url) {
    if (!url) return '';
    let u = String(url).trim();
    if (u === '' || u === '(local)' || u.startsWith('__PENDIENTE__')) return '';
    let m = u.match(/^https?:\/\/drive\.google\.com\/thumbnail\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';
    m = u.match(/^https?:\/\/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';
    m = u.match(/^https?:\/\/drive\.google\.com\/open\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';
    m = u.match(/^https?:\/\/drive\.google\.com\/uc\?[^#]*?\bid=([\w-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000';
    return u;
}

function cargarCacheCatalogoLocal() {
    try {
        const c = localStorage.getItem(LS_CACHE_CATEGORIAS);
        const ce = localStorage.getItem(LS_CACHE_CATEGORIAS_EPP);
        if (c) categorias = JSON.parse(c) || [];
        if (ce) categoriasEPP = JSON.parse(ce) || [];
    } catch {}
}

function actualizarEstadoConexion() {
    isOnline = navigator.onLine;
    const indicator = document.getElementById('conexion-indicator');
    const icon = document.getElementById('conexion-icon');
    const tooltip = document.getElementById('conexion-tooltip');
    const banner = document.getElementById('offline-banner');
    if (!indicator || !icon || !tooltip || !banner) return;

    if (isOnline) {
        indicator.className = 'conexion-indicator online';
        icon.className = 'fas fa-wifi';
        tooltip.textContent = 'Conectado a internet';
        banner.classList.remove('active');
    } else {
        indicator.className = 'conexion-indicator offline';
        icon.className = 'fas fa-wifi-slash';
        tooltip.textContent = 'Sin conexión - Modo offline';
        banner.classList.add('active');
    }
}

window.addEventListener('online', () => {
    actualizarEstadoConexion();
    cargarHistorialRequisiciones();
});
window.addEventListener('offline', () => actualizarEstadoConexion());

document.addEventListener('DOMContentLoaded', async () => {
    actualizarEstadoConexion();
    cargarCacheCatalogoLocal();

    // Cargar catálogo de imágenes en segundo plano si hay red, junto al historial
    if (navigator.onLine) {
        cargarImagenesCatalogoSilencioso();
    }
    await cargarHistorialRequisiciones();
});

async function cargarImagenesCatalogoSilencioso() {
    try {
        const dataProd = await $.get(URL_OBTENER + '?modulo=productos');
        if (dataProd && !dataProd.error) {
            categorias = dataProd.categorias || [];
            categoriasEPP = dataProd.categoriasEPP || [];
            try {
                localStorage.setItem(LS_CACHE_CATEGORIAS, JSON.stringify(categorias));
                localStorage.setItem(LS_CACHE_CATEGORIAS_EPP, JSON.stringify(categoriasEPP));
            } catch {}
            if (historialRequisicionesFiltrado.length > 0) {
                renderizarHistorialRequisiciones();
            }
        }
    } catch (err) {
        console.warn('No se pudieron cargar imágenes del catálogo:', err);
    }
}

function obtenerImagenProducto(nombreProducto, origen) {
    const lista = origen === 'epp' ? categoriasEPP : categorias;
    for (const cat of lista) {
        const p = (cat.productos || []).find(x => x.nombre === nombreProducto);
        if (p) {
            if (p.imagen && !p.imagen.startsWith('__PENDIENTE__')) return normalizarUrlImagen(p.imagen);
            if (p.imagenPreview) return normalizarUrlImagen(p.imagenPreview);
        }
    }
    return '';
}

function normalizarRequisicionesAgrupadas(listaRaw) {
    if (!Array.isArray(listaRaw) || listaRaw.length === 0) return [];

    if (Array.isArray(listaRaw[0].productos)) {
        return listaRaw.map((g, idx) => ({
            id: g.id || `REQ_${idx}`,
            origen: g.origen || 'general',
            fecha: g.fecha || '-',
            hora: g.hora || '-',
            nombre: g.nombre || '-',
            destino: g.destino || '',
            productos: g.productos || [],
            totalProductos: (g.productos || []).length,
            totalUnidades: g.totalUnidades !== undefined
                ? g.totalUnidades
                : (g.productos || []).reduce((s, p) => s + (parseFloat(p.cantidad) || 0), 0)
        }));
    }

    const mapa = {};
    const orden = [];
    listaRaw.forEach((r, idx) => {
        const origen = r.origen || 'general';
        const key = `${origen}_${r.id || `${r.fecha || ''}_${r.hora || ''}_${r.nombre || ''}_${r.destino || ''}` || idx}`;
        if (!mapa[key]) {
            mapa[key] = {
                id: r.id || `ITEM_${idx}`,
                origen: origen,
                fecha: r.fecha || '-',
                hora: r.hora || '-',
                nombre: r.nombre || '-',
                destino: r.destino || '',
                productos: [],
                totalProductos: 0,
                totalUnidades: 0
            };
            orden.push(key);
        }
        if (r.producto) {
            const cant = parseFloat(r.cantidad) || 0;
            mapa[key].productos.push({ producto: r.producto, cantidad: cant });
            mapa[key].totalUnidades += cant;
            mapa[key].totalProductos = mapa[key].productos.length;
        }
    });
    return orden.map(k => mapa[k]);
}

function getGroupUniqueKey(grupo) {
    return `${grupo.origen || 'general'}::${grupo.id}`;
}

function makeItemKey(origen, id, producto) {
    return `${origen || 'general'}::${id}|||${producto}`;
}

async function cargarHistorialRequisiciones() {
    if (!navigator.onLine) {
        Swal.fire('Sin conexión', 'Se requiere internet para consultar el historial de requisiciones.', 'warning');
        return;
    }

    showLoading();
    try {
        const response = await $.get(URL_OBTENER + '?tipo=requisiciones');
        hideLoading();

        if (response.error) {
            Swal.fire('Error', 'No se pudo cargar el historial de requisiciones', 'error');
            return;
        }

        historialRequisiciones = normalizarRequisicionesAgrupadas(response.requisiciones || []);
        reqItemsSeleccionados.clear();
        reqCantidadesRetornar.clear();
        filtrarHistorialRequisiciones();
    } catch (error) {
        hideLoading();
        console.error('Error cargando historial de requisiciones:', error);
        Swal.fire('Error', 'No se pudo conectar al servidor', 'error');
    }
}

function aplicarFiltroOrigenReq(origen) {
    filtroOrigenReq = origen;
    document.querySelectorAll('#filtros-req-origen .filter-chip').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.origen === origen);
    });
    filtrarHistorialRequisiciones();
}

function filtrarHistorialRequisiciones() {
    const q = (document.getElementById('buscarRequisicion').value || '').trim().toLowerCase();

    historialRequisicionesFiltrado = historialRequisiciones.filter(grupo => {
        if (filtroOrigenReq !== 'todos' && grupo.origen !== filtroOrigenReq) return false;
        if (!q) return true;
        const matchHeader =
            (grupo.fecha && grupo.fecha.toLowerCase().includes(q)) ||
            (grupo.hora && grupo.hora.toLowerCase().includes(q)) ||
            (grupo.nombre && grupo.nombre.toLowerCase().includes(q)) ||
            (grupo.destino && grupo.destino.toLowerCase().includes(q));
        const matchProd = (grupo.productos || []).some(p => (p.producto || '').toLowerCase().includes(q));
        return matchHeader || matchProd;
    });

    renderizarHistorialRequisiciones();
}

function getCantidadRetornarItem(key, maxCantidad) {
    if (reqCantidadesRetornar.has(key)) {
        const v = reqCantidadesRetornar.get(key);
        if (!isNaN(v) && v >= 1 && v <= maxCantidad) return v;
    }
    return maxCantidad;
}

function renderizarHistorialRequisiciones() {
    const container = document.getElementById('req-groups-container');
    container.innerHTML = '';

    let totalItems = 0;
    let totalUnidades = 0;
    historialRequisicionesFiltrado.forEach(g => {
        totalItems += (g.productos || []).length;
        totalUnidades += (g.totalUnidades || 0);
    });

    document.getElementById('stats-requisiciones').innerHTML = `
        <div class="stat-pill"><i class="fas fa-clipboard-check text-primary"></i> Requisiciones: <span class="stat-val">${historialRequisicionesFiltrado.length}</span></div>
        <div class="stat-pill"><i class="fas fa-boxes text-primary"></i> Productos: <span class="stat-val">${totalItems}</span></div>
        <div class="stat-pill success"><i class="fas fa-cubes text-success"></i> Total Unidades: <span class="stat-val">${totalUnidades}</span></div>
    `;

    if (historialRequisicionesFiltrado.length === 0) {
        container.innerHTML = `
            <div class="text-center text-muted py-5">
                <i class="fas fa-clipboard fa-3x mb-2" style="color:#ced4da;"></i>
                <p class="mb-0">No se encontraron requisiciones para mostrar.</p>
            </div>`;
        actualizarControlesSeleccionReq();
        return;
    }

    historialRequisicionesFiltrado.forEach(grupo => {
        const groupKey = getGroupUniqueKey(grupo);
        const productosGrupo = grupo.productos || [];
        const seleccionadosEnGrupo = productosGrupo.filter(p => reqItemsSeleccionados.has(makeItemKey(grupo.origen, grupo.id, p.producto))).length;
        const todosGrupoSel = productosGrupo.length > 0 && seleccionadosEnGrupo === productosGrupo.length;
        const parcialGrupoSel = seleccionadosEnGrupo > 0 && seleccionadosEnGrupo < productosGrupo.length;
        const expandido = gruposExpandidosReq.has(groupKey);

        const origenBadge = grupo.origen === 'epp'
            ? '<span class="badge-origen epp">EPP + Botiquín</span>'
            : '<span class="badge-origen general">General</span>';

        const card = document.createElement('div');
        card.className = `req-group-card${expandido ? ' expanded' : ''}${seleccionadosEnGrupo > 0 ? ' has-selected' : ''}`;

        const filasHtml = productosGrupo.map(p => {
            const key = makeItemKey(grupo.origen, grupo.id, p.producto);
            const checked = reqItemsSeleccionados.has(key);
            const img = obtenerImagenProducto(p.producto, grupo.origen);
            const valRetornar = getCantidadRetornarItem(key, p.cantidad);

            return `
                <tr class="${checked ? 'item-selected' : ''}">
                    <td style="width: 36px;">
                        <input type="checkbox" class="cb-req-item"
                               data-origen="${escapeHtml(grupo.origen)}"
                               data-group-id="${escapeHtml(grupo.id)}"
                               data-producto="${escapeHtml(p.producto)}"
                               data-cantidad="${p.cantidad}"
                               ${checked ? 'checked' : ''}>
                    </td>
                    <td>
                        <div class="req-prod-cell">
                            ${img ? `<img src="${escapeHtml(img)}" data-preview-src="${escapeHtml(img)}" data-preview-title="${escapeHtml(p.producto)}" title="Ver foto" onerror="this.style.display='none'" loading="lazy" decoding="async">` : `<i class="fas fa-box text-muted"></i>`}
                            <span class="fw-semibold">${escapeHtml(p.producto)}</span>
                        </div>
                    </td>
                    <td class="text-center fw-bold" style="width: 95px;">${p.cantidad}</td>
                    <td class="text-center" style="width: 110px;">
                        <input type="number" class="retornar-cant-input"
                               min="1" max="${p.cantidad}" step="1"
                               value="${valRetornar}"
                               data-origen="${escapeHtml(grupo.origen)}"
                               data-group-id="${escapeHtml(grupo.id)}"
                               data-producto="${escapeHtml(p.producto)}"
                               data-max="${p.cantidad}">
                    </td>
                    <td class="text-end" style="width: 120px;">
                        <button type="button" class="btn btn-sm btn-success fw-semibold btn-retornar-uno"
                                data-origen="${escapeHtml(grupo.origen)}"
                                data-group-id="${escapeHtml(grupo.id)}"
                                data-producto="${escapeHtml(p.producto)}"
                                data-max="${p.cantidad}"
                                title="Retornar al inventario">
                            <i class="fas fa-undo me-1"></i> Retornar
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        card.innerHTML = `
            <div class="req-group-header">
                <input type="checkbox" class="cb-req-grupo" ${todosGrupoSel ? 'checked' : ''}>
                <div class="req-group-info">
                    <div class="req-group-title">
                        ${origenBadge}
                        <span><i class="fas fa-user text-primary me-1"></i>${escapeHtml(grupo.nombre)}</span>
                        ${grupo.destino && grupo.destino !== '-' ? `<span class="badge bg-info text-dark">${escapeHtml(grupo.destino)}</span>` : ''}
                        <span class="badge bg-secondary">${productosGrupo.length} prod. / ${grupo.totalUnidades} uds.</span>
                        ${seleccionadosEnGrupo > 0 ? `<span class="badge bg-primary">${seleccionadosEnGrupo} sel.</span>` : ''}
                    </div>
                    <div class="req-group-meta">
                        <span><i class="fas fa-calendar"></i> ${escapeHtml(grupo.fecha)}</span>
                        <span><i class="fas fa-clock"></i> ${escapeHtml(grupo.hora)}</span>
                    </div>
                </div>
                <i class="fas fa-chevron-right req-expand-icon"></i>
            </div>
            <div class="req-group-body">
                <table class="req-items-table">
                    <thead>
                        <tr>
                            <th></th>
                            <th>Producto</th>
                            <th class="text-center">Cantidad</th>
                            <th class="text-center">A Retornar</th>
                            <th class="text-end">Acción</th>
                        </tr>
                    </thead>
                    <tbody>${filasHtml}</tbody>
                </table>
            </div>
        `;

        const cbGrupo = card.querySelector('.cb-req-grupo');
        cbGrupo.indeterminate = parcialGrupoSel;

        card.querySelector('.req-group-header').addEventListener('click', (e) => {
            if (e.target === cbGrupo) return;
            if (gruposExpandidosReq.has(groupKey)) {
                gruposExpandidosReq.delete(groupKey);
                card.classList.remove('expanded');
            } else {
                gruposExpandidosReq.add(groupKey);
                card.classList.add('expanded');
            }
        });

        cbGrupo.addEventListener('change', () => {
            productosGrupo.forEach(p => {
                const key = makeItemKey(grupo.origen, grupo.id, p.producto);
                if (cbGrupo.checked) reqItemsSeleccionados.add(key);
                else reqItemsSeleccionados.delete(key);
            });
            renderizarHistorialRequisiciones();
        });

        card.querySelectorAll('.cb-req-item').forEach(cb => {
            cb.addEventListener('change', () => {
                const key = makeItemKey(cb.dataset.origen, cb.dataset.groupId, cb.dataset.producto);
                if (cb.checked) reqItemsSeleccionados.add(key);
                else reqItemsSeleccionados.delete(key);
                renderizarHistorialRequisiciones();
            });
        });

        card.querySelectorAll('img[data-preview-src]').forEach(imgEl => {
            imgEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
                    window.PibrisaUI.openPhotoViewer([imgEl.dataset.previewSrc], 0, imgEl.dataset.previewTitle || 'Producto');
                }
            });
        });

        card.querySelectorAll('.retornar-cant-input').forEach(inp => {
            const validarInput = (mostrarAviso) => {
                const maxVal = parseFloat(inp.dataset.max);
                const key = makeItemKey(inp.dataset.origen, inp.dataset.groupId, inp.dataset.producto);
                let val = parseFloat(inp.value);

                if (isNaN(val) || val < 1) {
                    val = 1;
                    inp.value = 1;
                } else if (val > maxVal) {
                    val = maxVal;
                    inp.value = maxVal;
                    if (mostrarAviso) {
                        Swal.fire({
                            toast: true,
                            position: 'top-end',
                            icon: 'warning',
                            title: `Máximo permitido: ${maxVal}`,
                            showConfirmButton: false,
                            timer: 2000
                        });
                    }
                }
                reqCantidadesRetornar.set(key, val);
            };

            inp.addEventListener('input', () => {
                const maxVal = parseFloat(inp.dataset.max);
                const key = makeItemKey(inp.dataset.origen, inp.dataset.groupId, inp.dataset.producto);
                const val = parseFloat(inp.value);
                if (!isNaN(val) && val > maxVal) {
                    inp.value = maxVal;
                    reqCantidadesRetornar.set(key, maxVal);
                    Swal.fire({
                        toast: true,
                        position: 'top-end',
                        icon: 'warning',
                        title: `No puede ser mayor a ${maxVal}`,
                        showConfirmButton: false,
                        timer: 2000
                    });
                } else if (!isNaN(val) && val >= 1) {
                    reqCantidadesRetornar.set(key, val);
                }
            });
            inp.addEventListener('change', () => validarInput(true));
            inp.addEventListener('blur', () => validarInput(false));
        });

        card.querySelectorAll('.btn-retornar-uno').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = makeItemKey(btn.dataset.origen, btn.dataset.groupId, btn.dataset.producto);
                const maxCant = parseFloat(btn.dataset.max);
                const cantRetornar = getCantidadRetornarItem(key, maxCant);
                ejecutarRetornoRequisiciones([{
                    origen: btn.dataset.origen,
                    id: btn.dataset.groupId,
                    producto: btn.dataset.producto,
                    cantidadOriginal: maxCant,
                    cantidadRetornar: cantRetornar
                }]);
            });
        });

        container.appendChild(card);
    });

    actualizarControlesSeleccionReq();
}

function toggleTodosGruposReq(expandir) {
    if (expandir) {
        historialRequisicionesFiltrado.forEach(g => gruposExpandidosReq.add(getGroupUniqueKey(g)));
    } else {
        gruposExpandidosReq.clear();
    }
    renderizarHistorialRequisiciones();
}

function toggleSeleccionarTodosReq() {
    const checkAll = document.getElementById('seleccionarTodosReq');
    historialRequisicionesFiltrado.forEach(g => {
        (g.productos || []).forEach(p => {
            const key = makeItemKey(g.origen, g.id, p.producto);
            if (checkAll.checked) reqItemsSeleccionados.add(key);
            else reqItemsSeleccionados.delete(key);
        });
    });
    renderizarHistorialRequisiciones();
}

function actualizarControlesSeleccionReq() {
    let totalVisibles = 0;
    let visiblesSel = 0;
    historialRequisicionesFiltrado.forEach(g => {
        (g.productos || []).forEach(p => {
            totalVisibles++;
            if (reqItemsSeleccionados.has(makeItemKey(g.origen, g.id, p.producto))) visiblesSel++;
        });
    });

    const checkAll = document.getElementById('seleccionarTodosReq');
    checkAll.checked = totalVisibles > 0 && visiblesSel === totalVisibles;
    checkAll.indeterminate = visiblesSel > 0 && visiblesSel < totalVisibles;

    const totalSel = reqItemsSeleccionados.size;
    document.getElementById('badgeSeleccionadosReq').textContent = `${totalSel} sel.`;
    document.getElementById('btnRestaurarSeleccionadas').disabled = totalSel === 0;
}

function obtenerItemsSeleccionadosLista() {
    const items = [];
    historialRequisiciones.forEach(g => {
        (g.productos || []).forEach(p => {
            const key = makeItemKey(g.origen, g.id, p.producto);
            if (reqItemsSeleccionados.has(key)) {
                items.push({
                    origen: g.origen,
                    id: g.id,
                    producto: p.producto,
                    cantidadOriginal: p.cantidad,
                    cantidadRetornar: getCantidadRetornarItem(key, p.cantidad)
                });
            }
        });
    });
    return items;
}

function retornarSeleccionadas() {
    const items = obtenerItemsSeleccionadosLista();
    if (items.length === 0) return;
    ejecutarRetornoRequisiciones(items);
}

async function ejecutarRetornoRequisiciones(items) {
    if (!navigator.onLine) {
        Swal.fire('Sin conexión', 'Necesitas internet para retornar productos al inventario.', 'warning');
        return;
    }

    for (const item of items) {
        if (isNaN(item.cantidadRetornar) || item.cantidadRetornar <= 0 || item.cantidadRetornar > item.cantidadOriginal) {
            Swal.fire('Cantidad inválida', `La cantidad a retornar de "${item.producto}" debe estar entre 1 y ${item.cantidadOriginal}.`, 'warning');
            return;
        }
    }

    const totalUnidades = items.reduce((s, x) => s + (parseFloat(x.cantidadRetornar) || 0), 0);
    const previewHtml = `
        <div style="text-align:left; font-size:0.88rem; max-height:220px; overflow:auto;">
            <p class="mb-2">Se devolverán al inventario <strong>${items.length}</strong> producto(s) (<strong>${totalUnidades}</strong> unidades):</p>
            <ul class="ps-3 mb-0">
                ${items.map(i => `<li><strong>${escapeHtml(i.producto)}</strong>: retornar <strong>${i.cantidadRetornar}</strong> de ${i.cantidadOriginal}</li>`).join('')}
            </ul>
        </div>
    `;

    const conf = await Swal.fire({
        title: '¿Retornar al inventario?',
        html: previewHtml,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, retornar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#2ecc71'
    });
    if (!conf.isConfirmed) return;

    showLoading();
    try {
        const response = await fetch(URL_GUARDAR, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                accion: 'restaurarRequisicionesPorId',
                payload: {
                    items: items.map(i => ({
                        origen: i.origen,
                        id: i.id,
                        producto: i.producto,
                        cantidadRetornar: i.cantidadRetornar
                    }))
                }
            }),
            redirect: 'follow'
        });

        const text = await response.text();
        const data = JSON.parse(text);
        hideLoading();

        if (data.status === 'success') {
            await Swal.fire('Éxito', data.message || 'Retorno realizado correctamente.', 'success');
            await cargarHistorialRequisiciones();
        } else {
            Swal.fire('Error', data.message || 'No se pudo completar el retorno', 'error');
        }
    } catch (err) {
        hideLoading();
        Swal.fire('Error', 'Error de conexión: ' + (err.message || 'Desconocido'), 'error');
    }
}

function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return String(text).replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
}
