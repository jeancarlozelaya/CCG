    // =========================================================================
    // URLS
    // =========================================================================
    const URL_INVENTARIO_GENERAL  = window.PIBRISA_ENDPOINTS.INVENTARIO_GENERAL;
    const URL_MAQUINAS            = window.PIBRISA_ENDPOINTS.INVENTARIO_MAQUINAS;
    const URL_QUIMICOS_INVENTARIO = window.PIBRISA_ENDPOINTS.QUIMICOS_INVENTARIO;
    const URL_QUIMICOS_ENTRADAS   = window.PIBRISA_ENDPOINTS.QUIMICOS_ENTRADAS;
    const URL_QUIMICOS_SALIDAS    = window.PIBRISA_ENDPOINTS.QUIMICOS_SALIDAS;
    const URL_INVENTARIO_EPP      = URL_INVENTARIO_GENERAL + "?type=inventarioEPP";
    const URL_INVENTARIO_AREAS    = window.PIBRISA_ENDPOINTS.INVENTARIO_INSUMOS + "?action=obtenerInventarioConsolidado";
    // Mismo endpoint que Revisión & Mantenimiento de Máquinas (devuelve historial con fotos y fallas)
    const URL_MAQUINAS_MANT       = window.PIBRISA_ENDPOINTS.MAQUINAS_MANTENIMIENTO;

    let inventarioGeneral = [];
    let inventarioAreas = [];
    let inventarioAreasAgrupado = [];
    let inventarioAreasCargado = false;
    let inventarioAreasError = null;
    let subSeccionInventarioActual = 'bodega';

    let inventarioMaquinas = [];
    let historialMantenimiento = [];
    let historialMantFiltrado = [];
    let historialMantDesdeScriptCompleto = false;
    let quimicosInventario = [];
    let historialEntradas = [];
    let historialSalidas = [];

    let productosEPP = [];
    let historialEPP = [];
    let historialEPPFiltrado = [];
    const filasExpandidasEPP = new Set();
    const imagenesPorNombreEPP = new Map();

    let fallasActuales = [];
    let fallasFiltradas = [];

    // =========================================================================
    // NORMALIZACIÓN DE URLS DE GOOGLE DRIVE
    // =========================================================================
    function normalizarUrlImagen(url) {
        if (!url) return '';
        let u = String(url).trim();
        if (u === '' || u === '(local)') return '';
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

    // =========================================================================
    // NAVEGACIÓN
    // =========================================================================
    function cambiarSeccion(seccion) {
        ['inventario', 'maquinas', 'quimicos', 'epp'].forEach(s => {
            document.getElementById('seccion-' + s).style.display = 'none';
            document.getElementById('tab-' + s).classList.remove('active');
        });

        document.getElementById('seccion-' + seccion).style.display = 'block';
        document.getElementById('tab-' + seccion).classList.add('active');

        if (seccion === 'inventario') {
            actualizarBadgeInventarioGeneral();
            if (subSeccionInventarioActual === 'areas') {
                mostrarInventarioAreas();
            }
        } else if (seccion === 'maquinas') {
            const inv = document.getElementById('maquinas-inventario');
            const hist = document.getElementById('maquinas-historial');
            const fall = document.getElementById('maquinas-fallas');
            if (inv.style.display === 'block') {
                mostrarInventarioMaquinas();
            } else if (hist.style.display === 'block') {
                aplicarFiltrosMantenimiento();
            } else if (fall.style.display === 'block') {
                aplicarFiltrosFallas();
            }
        } else if (seccion === 'quimicos') {
            if (document.getElementById('quimicos-inventario').style.display === 'block') {
                mostrarInventarioQuimicos(quimicosInventario);
            } else {
                cargarHistorialQuimicos();
            }
        } else if (seccion === 'epp') {
            if (document.getElementById('epp-inventario').style.display === 'block') {
                mostrarInventarioEPP();
            } else {
                aplicarFiltrosEPP();
            }
        }
    }

    function actualizarBadgeInventarioGeneral() {
        const labelEl = document.getElementById('labelStatsGeneral');
        const valEl = document.getElementById('totalProductosGeneral');
        if (!labelEl || !valEl) return;
        if (subSeccionInventarioActual === 'areas') {
            labelEl.textContent = 'Total áreas:';
            valEl.textContent = String(inventarioAreasAgrupado.length);
        } else {
            const totalProductos = inventarioGeneral.reduce((sum, cat) => sum + cat.productos.length, 0);
            labelEl.textContent = 'Total productos:';
            valEl.textContent = String(totalProductos);
        }
    }

    function cambiarSubSeccionInventario(subSeccion) {
        const bodegaDiv = document.getElementById('inventario-bodega');
        const areasDiv = document.getElementById('inventario-areas');
        const tabBodega = document.getElementById('subtab-inv-bodega');
        const tabAreas = document.getElementById('subtab-inv-areas');
        if (!bodegaDiv || !areasDiv) return;

        subSeccionInventarioActual = subSeccion === 'areas' ? 'areas' : 'bodega';
        if (tabBodega) tabBodega.classList.toggle('active', subSeccionInventarioActual === 'bodega');
        if (tabAreas) tabAreas.classList.toggle('active', subSeccionInventarioActual === 'areas');

        if (subSeccionInventarioActual === 'areas') {
            bodegaDiv.style.display = 'none';
            areasDiv.style.display = 'block';
            if (!inventarioAreasCargado && !inventarioAreasError) {
                cargarInventarioAreas();
            } else {
                mostrarInventarioAreas();
            }
        } else {
            bodegaDiv.style.display = 'block';
            areasDiv.style.display = 'none';
        }
        actualizarBadgeInventarioGeneral();
    }

    function descargarPDFInventarioActual() {
        if (subSeccionInventarioActual === 'areas') {
            descargarPDFAreas();
        } else {
            descargarPDFGeneral();
        }
    }

    function cambiarSubSeccionMaquinas(subSeccion) {
        const inv = document.getElementById('maquinas-inventario');
        const hist = document.getElementById('maquinas-historial');
        const fall = document.getElementById('maquinas-fallas');
        const tabInv = document.getElementById('subtab-maq-inventario');
        const tabHist = document.getElementById('subtab-maq-historial');
        const tabFall = document.getElementById('subtab-maq-fallas');

        [tabInv, tabHist, tabFall].forEach(t => t && t.classList.remove('active'));

        if (subSeccion === 'inventario') {
            inv.style.display = 'block'; hist.style.display = 'none'; fall.style.display = 'none';
            tabInv.classList.add('active');
            mostrarInventarioMaquinas();
        } else if (subSeccion === 'historial') {
            inv.style.display = 'none'; hist.style.display = 'block'; fall.style.display = 'none';
            tabHist.classList.add('active');
            aplicarFiltrosMantenimiento();
        } else if (subSeccion === 'fallas') {
            inv.style.display = 'none'; hist.style.display = 'none'; fall.style.display = 'block';
            tabFall.classList.add('active');
            aplicarFiltrosFallas();
        }
    }

    function cambiarSubSeccionQuimicos(subSeccion) {
        const inventarioDiv = document.getElementById('quimicos-inventario');
        const historialDiv = document.getElementById('quimicos-historial');
        const subtabInv = document.getElementById('subtab-inventario');
        const subtabHist = document.getElementById('subtab-historial');

        if (subSeccion === 'inventario') {
            inventarioDiv.style.display = 'block'; historialDiv.style.display = 'none';
            subtabInv.classList.add('active'); subtabHist.classList.remove('active');
            mostrarInventarioQuimicos(quimicosInventario);
        } else {
            inventarioDiv.style.display = 'none'; historialDiv.style.display = 'block';
            subtabInv.classList.remove('active'); subtabHist.classList.add('active');
            cargarHistorialQuimicos();
        }
    }

    function cambiarSubSeccionEPP(subSeccion) {
        const inv = document.getElementById('epp-inventario');
        const hist = document.getElementById('epp-historial');
        const tabInv = document.getElementById('subtab-epp-inventario');
        const tabHist = document.getElementById('subtab-epp-historial');

        if (subSeccion === 'inventario') {
            inv.style.display = 'block'; hist.style.display = 'none';
            tabInv.classList.add('active'); tabHist.classList.remove('active');
            mostrarInventarioEPP();
        } else {
            inv.style.display = 'none'; hist.style.display = 'block';
            tabInv.classList.remove('active'); tabHist.classList.add('active');
            aplicarFiltrosEPP();
        }
    }

    // =========================================================================
    // INVENTARIO GENERAL
    // =========================================================================
    function cargarInventarioGeneral() {
        return new Promise((resolve, reject) => {
            $.get(URL_INVENTARIO_GENERAL, function(data) {
                if (data.error) {
                    Swal.fire('Error', 'No se pudo cargar el inventario: ' + data.mensaje, 'error');
                    reject(data.error);
                    return;
                }
                procesarInventarioGeneral(data.productos || []);
                resolve();
            }).fail(function() {
                Swal.fire('Error', 'No se pudo conectar al servidor para inventario general', 'error');
                reject();
            });
        });
    }

    function procesarInventarioGeneral(productosRaw) {
        const categoriasMap = new Map();
        let currentCategory = null;

        productosRaw.forEach(producto => {
            if (producto.nombre && producto.nombre.startsWith("-")) {
                currentCategory = producto.nombre.substring(1).trim();
                if (currentCategory !== "Químicos & Aromas" && !categoriasMap.has(currentCategory)) {
                    categoriasMap.set(currentCategory, []);
                }
                return;
            }
            if (currentCategory && currentCategory !== "Químicos & Aromas" && categoriasMap.has(currentCategory)) {
                let cantidad = producto.cantidad;
                let cantidadDisplay = cantidad;
                let cantidadClass = '';
                if (cantidad === '-') { cantidadDisplay = 'No Medible'; cantidadClass = 'ilimitado'; }
                else if (cantidad === 0 || cantidad === '0') { cantidadDisplay = '0'; cantidadClass = 'agotado'; }
                else if (!cantidad && cantidad !== 0) { return; }
                else { cantidadDisplay = cantidad; cantidadClass = ''; }

                categoriasMap.get(currentCategory).push({
                    id: producto.id || Date.now(),
                    nombre: producto.nombre || 'Sin nombre',
                    cantidad: cantidad,
                    cantidadDisplay: cantidadDisplay,
                    cantidadClass: cantidadClass,
                    imagen: producto.imagen || '',
                    devolucion: producto.devolucion || ''
                });
            }
        });

        const categoriasArray = [];
        for (let [nombre, productos] of categoriasMap.entries()) {
            if (productos.length > 0) categoriasArray.push({ nombre: nombre, productos: productos });
        }

        inventarioGeneral = categoriasArray;
        actualizarBadgeInventarioGeneral();
        mostrarInventarioGeneral();
    }

    function mostrarInventarioGeneral() {
        const container = document.getElementById('productosContainer');
        container.innerHTML = '';
        if (inventarioGeneral.length === 0) {
            container.innerHTML = `<div class="empty-state"><i class="fas fa-box-open"></i><h3>No hay productos disponibles</h3><p>No se encontraron productos en el inventario</p></div>`;
            return;
        }
        inventarioGeneral.forEach(categoria => {
            const categoryDiv = document.createElement('div');
            categoryDiv.className = 'category-separator';
            categoryDiv.innerHTML = `<strong>${escapeHTML(categoria.nombre)}</strong><span class="toggle-icon">▼</span>`;
            const productosGrid = document.createElement('div');
            productosGrid.className = 'productos-grid';
            categoria.productos.forEach(producto => {
                const cantidadClass = producto.cantidadClass === 'agotado' ? 'agotado' : (producto.cantidadClass === 'ilimitado' ? 'ilimitado' : '');
                const imgSegura = normalizarUrlImagen(producto.imagen);
                const badgeTexto = producto.cantidadClass === 'ilimitado'
                    ? 'No Medible'
                    : `${escapeHTML(producto.cantidadDisplay)} disponible${producto.cantidad !== 1 && producto.cantidad !== 0 ? 's' : ''}`;
                const productCard = document.createElement('div');
                productCard.className = 'producto-card';
                productCard.innerHTML = `
                    <div class="producto-imagen${imgSegura ? ' is-clickable' : ''}"${imgSegura ? ' title="Ver foto"' : ''}>
                        ${imgSegura ? `<img src="${escapeHTML(imgSegura)}" alt="${escapeHTML(producto.nombre)}" onerror="this.style.display='none'" loading="lazy" decoding="async">` : '<i class="fas fa-box" style="font-size: 28px; color: #ccc;"></i>'}
                    </div>
                    <div class="producto-info">
                        <h4>${escapeHTML(producto.nombre)}</h4>
                        <span class="cantidad-badge ${cantidadClass}">${badgeTexto}</span>
                    </div>`;
                if (imgSegura) {
                    const imgWrap = productCard.querySelector('.producto-imagen');
                    if (imgWrap) {
                        imgWrap.addEventListener('click', () => abrirVisorFotos([imgSegura], 0, producto.nombre));
                    }
                }
                productosGrid.appendChild(productCard);
            });
            container.appendChild(categoryDiv);
            container.appendChild(productosGrid);
            categoryDiv.addEventListener('click', function(e) {
                e.stopPropagation();
                const grid = this.nextElementSibling;
                const icon = this.querySelector('.toggle-icon');
                if (grid.style.display === 'none') { grid.style.display = 'grid'; icon.innerHTML = '▼'; this.classList.remove('collapsed'); }
                else { grid.style.display = 'none'; icon.innerHTML = '▶'; this.classList.add('collapsed'); }
            });
        });
        configurarBuscadorGeneral();
    }

    function configurarBuscadorGeneral() {
        const buscador = document.getElementById('buscadorGeneral');
        if (!buscador || buscador.dataset.bound === '1') return;
        buscador.dataset.bound = '1';
        buscador.addEventListener('input', function() {
            const termino = this.value.toLowerCase().trim();
            const categorias = document.querySelectorAll('#productosContainer > .category-separator');
            const grids = document.querySelectorAll('#productosContainer > .productos-grid');
            if (termino === '') {
                categorias.forEach(cat => {
                    cat.style.display = 'flex';
                    const icon = cat.querySelector('.toggle-icon');
                    const grid = cat.nextElementSibling;
                    if (grid && grid.classList) {
                        if (cat.classList.contains('collapsed')) { grid.style.display = 'none'; if (icon) icon.innerHTML = '▶'; }
                        else { grid.style.display = 'grid'; if (icon) icon.innerHTML = '▼'; }
                    }
                });
                grids.forEach(grid => grid.querySelectorAll('.producto-card').forEach(p => p.style.display = 'flex'));
                return;
            }
            categorias.forEach((cat, index) => {
                const grid = grids[index];
                const productos = grid.querySelectorAll('.producto-card');
                let algunaCoincidencia = false;
                productos.forEach(producto => {
                    const nombre = producto.querySelector('h4').textContent.toLowerCase();
                    if (nombre.includes(termino)) { producto.style.display = 'flex'; algunaCoincidencia = true; }
                    else producto.style.display = 'none';
                });
                if (algunaCoincidencia) { cat.style.display = 'flex'; grid.style.display = 'grid'; }
                else { cat.style.display = 'none'; grid.style.display = 'none'; }
            });
        });
    }

    // =========================================================================
    // INVENTARIO EN ÁREAS (unificado desde Inventario de Insumos)
    // =========================================================================
    function agruparInventarioAreas(listaRaw) {
        const areasMap = {};
        (listaRaw || []).forEach(item => {
            if (!item || !item.area) return;
            const areaNombre = String(item.area).trim();
            if (!areaNombre) return;
            if (!areasMap[areaNombre]) areasMap[areaNombre] = {};
            const prodNombre = String(item.producto || 'Sin nombre').trim();
            const qty = Number(item.cantidad);
            const qtyVal = Number.isNaN(qty) ? 0 : qty;
            if (!areasMap[areaNombre][prodNombre]) {
                areasMap[areaNombre][prodNombre] = {
                    nombre: prodNombre,
                    cantidad: qtyVal,
                    imagen: item.imagen || ''
                };
            } else {
                areasMap[areaNombre][prodNombre].cantidad += qtyVal;
                if (!areasMap[areaNombre][prodNombre].imagen && item.imagen) {
                    areasMap[areaNombre][prodNombre].imagen = item.imagen;
                }
            }
        });

        return Object.keys(areasMap)
            .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
            .map(area => ({
                area,
                productos: Object.values(areasMap[area]).sort((a, b) =>
                    a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })
                )
            }));
    }

    async function cargarInventarioAreas() {
        const container = document.getElementById('areasContainer');
        if (container && !inventarioAreasCargado) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><h3>Cargando inventario en áreas...</h3></div>';
        }
        const aplicarRespuesta = (response) => {
            if (!response || response.error || !Array.isArray(response.inventario)) {
                inventarioAreasError = (response && response.mensaje) || 'No se pudo cargar el inventario en áreas';
                inventarioAreasCargado = false;
                if (subSeccionInventarioActual === 'areas') mostrarInventarioAreas();
                return;
            }
            inventarioAreasError = null;
            inventarioAreas = response.inventario;
            inventarioAreasAgrupado = agruparInventarioAreas(inventarioAreas);
            inventarioAreasCargado = true;
            actualizarBadgeInventarioGeneral();
            if (subSeccionInventarioActual === 'areas') {
                mostrarInventarioAreas();
                filtrarInventarioAreas();
            }
        };

        try {
            const data = window.PibrisaCache
                ? await window.PibrisaCache.fetchJSON(URL_INVENTARIO_AREAS, {
                    cacheKey: 'inventario_insumos_consolidado',
                    ttlMs: 3 * 60 * 1000,
                    onUpdate: (fresh) => {
                        if (fresh && !fresh.error && Array.isArray(fresh.inventario)) {
                            aplicarRespuesta(fresh);
                        }
                    }
                })
                : await fetch(URL_INVENTARIO_AREAS).then(r => r.json());
            aplicarRespuesta(data);
        } catch (err) {
            console.error('Error cargando inventario en áreas:', err);
            inventarioAreasError = 'No se pudo conectar al servidor para cargar el inventario en áreas.';
            if (subSeccionInventarioActual === 'areas') mostrarInventarioAreas();
        }
    }

    function mostrarInventarioAreas() {
        const container = document.getElementById('areasContainer');
        if (!container) return;
        container.innerHTML = '';

        if (inventarioAreasError) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-exclamation-circle"></i>
                    <h3>Error al cargar el inventario en áreas</h3>
                    <p>${escapeHTML(inventarioAreasError)}</p>
                </div>`;
            return;
        }

        if (!inventarioAreasCargado) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><h3>Cargando inventario en áreas...</h3></div>';
            return;
        }

        if (inventarioAreasAgrupado.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-map-marked-alt"></i>
                    <h3>No hay productos en áreas</h3>
                    <p>No hay registros de inventario consolidado actualmente</p>
                </div>`;
            return;
        }

        inventarioAreasAgrupado.forEach(grupo => {
            const card = document.createElement('div');
            card.className = 'area-card';

            const header = document.createElement('div');
            header.className = 'area-card-header';
            header.innerHTML = `
                <div class="area-card-title"><i class="fas fa-map-marker-alt"></i> <span>${escapeHTML(grupo.area)}</span></div>
                <div class="area-card-meta">
                    <span class="area-card-count">${grupo.productos.length} ${grupo.productos.length === 1 ? 'producto' : 'productos'}</span>
                    <span class="toggle-icon">▼</span>
                </div>`;

            const body = document.createElement('div');
            body.className = 'area-card-body';

            const list = document.createElement('div');
            list.className = 'area-product-list';

            grupo.productos.forEach(prod => {
                const imgSegura = normalizarUrlImagen(prod.imagen);
                const item = document.createElement('div');
                item.className = 'area-product-item';
                const qtyLabel = `${escapeHTML(prod.cantidad)} ${prod.cantidad === 1 ? 'unidad' : 'unidades'}`;
                item.innerHTML = `
                    ${imgSegura
                        ? `<div class="area-product-img-wrap is-clickable" title="Ver foto"><img loading="lazy" decoding="async" src="${escapeHTML(imgSegura)}" alt="${escapeHTML(prod.nombre)}"></div>`
                        : '<div class="area-no-image"><i class="fas fa-box"></i></div>'}
                    <span class="area-product-name">${escapeHTML(prod.nombre)}</span>
                    <span class="area-product-qty">${qtyLabel}</span>`;

                if (imgSegura) {
                    const imgWrap = item.querySelector('.area-product-img-wrap');
                    const imgEl = imgWrap && imgWrap.querySelector('img');
                    if (imgEl) {
                        imgEl.addEventListener('error', () => {
                            imgWrap.className = 'area-no-image';
                            imgWrap.removeAttribute('title');
                            imgWrap.innerHTML = '<i class="fas fa-box"></i>';
                        }, { once: true });
                    }
                    if (imgWrap) {
                        imgWrap.addEventListener('click', () => {
                            if (imgWrap.classList.contains('is-clickable')) {
                                abrirVisorFotos([imgSegura], 0, prod.nombre + ' — ' + grupo.area);
                            }
                        });
                    }
                }
                list.appendChild(item);
            });

            body.appendChild(list);
            card.appendChild(header);
            card.appendChild(body);
            container.appendChild(card);

            header.addEventListener('click', function() {
                const isHidden = body.style.display === 'none';
                body.style.display = isHidden ? 'block' : 'none';
                header.classList.toggle('collapsed', !isHidden);
                const icon = header.querySelector('.toggle-icon');
                if (icon) icon.textContent = isHidden ? '▼' : '▶';
            });
        });

        configurarBuscadorAreas();
    }

    function configurarBuscadorAreas() {
        const buscador = document.getElementById('buscadorAreas');
        if (!buscador || buscador.dataset.bound === '1') return;
        buscador.dataset.bound = '1';
        buscador.addEventListener('input', filtrarInventarioAreas);
    }

    function filtrarInventarioAreas() {
        const buscador = document.getElementById('buscadorAreas');
        const container = document.getElementById('areasContainer');
        if (!buscador || !container) return;
        const termino = buscador.value.toLowerCase().trim();
        const cards = container.querySelectorAll('.area-card');
        let hasResults = false;

        cards.forEach(card => {
            const header = card.querySelector('.area-card-header');
            const body = card.querySelector('.area-card-body');
            const areaNombre = (card.querySelector('.area-card-title')?.textContent || '').toLowerCase();
            const items = card.querySelectorAll('.area-product-item');

            if (termino === '') {
                card.style.display = '';
                items.forEach(it => { it.style.display = 'flex'; });
                if (header && body) {
                    const collapsed = header.classList.contains('collapsed');
                    body.style.display = collapsed ? 'none' : 'block';
                    const icon = header.querySelector('.toggle-icon');
                    if (icon) icon.textContent = collapsed ? '▶' : '▼';
                }
                hasResults = true;
                return;
            }

            const areaMatch = areaNombre.includes(termino);
            let prodMatch = false;
            items.forEach(it => {
                const pName = (it.querySelector('.area-product-name')?.textContent || '').toLowerCase();
                if (areaMatch || pName.includes(termino)) {
                    it.style.display = 'flex';
                    prodMatch = true;
                } else {
                    it.style.display = 'none';
                }
            });

            if (areaMatch || prodMatch) {
                card.style.display = '';
                if (body) body.style.display = 'block';
                hasResults = true;
            } else {
                card.style.display = 'none';
            }
        });

        let noResEl = container.querySelector('.area-no-results');
        if (!hasResults && cards.length > 0) {
            if (!noResEl) {
                noResEl = document.createElement('div');
                noResEl.className = 'area-no-results';
                noResEl.textContent = 'No se encontraron resultados';
                container.appendChild(noResEl);
            }
        } else if (noResEl) {
            noResEl.remove();
        }
    }

    // =========================================================================
    // MÁQUINAS
    // =========================================================================
    function cargarInventarioMaquinas() {
        return new Promise((resolve, reject) => {
            $.get(URL_MAQUINAS, function(data) {
                if (data.error) {
                    Swal.fire('Error', 'No se pudo cargar el inventario de máquinas: ' + data.mensaje, 'error');
                    reject(data.error);
                    return;
                }
                inventarioMaquinas = data.categorias || [];
                if (!historialMantDesdeScriptCompleto) {
                    historialMantenimiento = data.historial || [];
                    actualizarSelectoresMantenimiento();
                }
                document.getElementById('totalMaquinas').innerText = data.total || 0;
                mostrarInventarioMaquinas();
                resolve();
            }).fail(function() {
                Swal.fire('Error', 'No se pudo conectar al servidor para inventario de máquinas', 'error');
                reject();
            });
        });
    }

    function mostrarInventarioMaquinas() {
        const container = document.getElementById('maquinasContainer');
        container.innerHTML = '';
        if (inventarioMaquinas.length === 0) {
            container.innerHTML = `<div class="empty-state"><i class="fas fa-tools"></i><h3>No hay máquinas disponibles</h3><p>No se encontraron máquinas en el inventario</p></div>`;
            return;
        }
        inventarioMaquinas.forEach(categoria => {
            const categoryDiv = document.createElement('div');
            categoryDiv.className = 'category-separator';
            categoryDiv.innerHTML = `<strong>${escapeHTML(categoria.nombre)}</strong><span class="toggle-icon">▼</span>`;
            const productosGrid = document.createElement('div');
            productosGrid.className = 'productos-grid';
            categoria.maquinas.forEach(maquina => {
                let estadoClass = 'estado-sin';
                if (maquina.estado === 'Funcional') estadoClass = 'estado-funcional';
                else if (maquina.estado === 'Mantenimiento') estadoClass = 'estado-mantenimiento';
                else if (maquina.estado === 'Fuera de servicio') estadoClass = 'estado-fuera';
                const imgSegura = normalizarUrlImagen(maquina.imagen);
                const productCard = document.createElement('div');
                productCard.className = 'producto-card';
                productCard.innerHTML = `
                    <div class="producto-imagen${imgSegura ? ' is-clickable' : ''}"${imgSegura ? ' title="Ver foto"' : ''}>
                        ${imgSegura ? `<img src="${escapeHTML(imgSegura)}" alt="${escapeHTML(maquina.nombre)}" onerror="this.style.display='none'" loading="lazy" decoding="async">` : '<i class="fas fa-tools" style="font-size: 28px; color: #ccc;"></i>'}
                    </div>
                    <div class="producto-info">
                        <h4>${escapeHTML(maquina.nombre)}</h4>
                        <span class="estado-badge ${estadoClass}">${escapeHTML(maquina.estado)}</span>
                    </div>`;
                if (imgSegura) {
                    const imgWrap = productCard.querySelector('.producto-imagen');
                    if (imgWrap) {
                        imgWrap.addEventListener('click', () => abrirVisorFotos([imgSegura], 0, maquina.nombre));
                    }
                }
                productosGrid.appendChild(productCard);
            });
            container.appendChild(categoryDiv);
            container.appendChild(productosGrid);
            categoryDiv.addEventListener('click', function(e) {
                e.stopPropagation();
                const grid = this.nextElementSibling;
                const icon = this.querySelector('.toggle-icon');
                if (grid.style.display === 'none') { grid.style.display = 'grid'; icon.innerHTML = '▼'; this.classList.remove('collapsed'); }
                else { grid.style.display = 'none'; icon.innerHTML = '▶'; this.classList.add('collapsed'); }
            });
        });
        configurarBuscadorMaquinas();
    }

    function configurarBuscadorMaquinas() {
        const buscador = document.getElementById('buscadorMaquinas');
        if (!buscador || buscador.dataset.bound === '1') return;
        buscador.dataset.bound = '1';
        buscador.addEventListener('input', function() {
            const termino = this.value.toLowerCase().trim();
            const categorias = document.querySelectorAll('#maquinasContainer > .category-separator');
            const grids = document.querySelectorAll('#maquinasContainer > .productos-grid');
            if (termino === '') {
                categorias.forEach(cat => {
                    cat.style.display = 'flex';
                    const icon = cat.querySelector('.toggle-icon');
                    const grid = cat.nextElementSibling;
                    if (grid && grid.classList) {
                        if (cat.classList.contains('collapsed')) { grid.style.display = 'none'; if (icon) icon.innerHTML = '▶'; }
                        else { grid.style.display = 'grid'; if (icon) icon.innerHTML = '▼'; }
                    }
                });
                grids.forEach(grid => grid.querySelectorAll('.producto-card').forEach(p => p.style.display = 'flex'));
                return;
            }
            categorias.forEach((cat, index) => {
                const grid = grids[index];
                const productos = grid.querySelectorAll('.producto-card');
                let algunaCoincidencia = false;
                productos.forEach(producto => {
                    const nombre = producto.querySelector('h4').textContent.toLowerCase();
                    if (nombre.includes(termino)) { producto.style.display = 'flex'; algunaCoincidencia = true; }
                    else producto.style.display = 'none';
                });
                if (algunaCoincidencia) { cat.style.display = 'flex'; grid.style.display = 'grid'; }
                else { cat.style.display = 'none'; grid.style.display = 'none'; }
            });
        });
    }

    function parseFechaHist(fechaStr) {
        if (!fechaStr) return null;
        if (fechaStr instanceof Date && !isNaN(fechaStr.getTime())) return fechaStr;
        const s = String(fechaStr).trim();
        let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (m) return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
        m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (m) return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
        const d = new Date(s);
        if (!isNaN(d.getTime())) return d;
        return null;
    }

    function extraerFotosRegistro(reg) {
        if (!reg) return [];
        const raw = Array.isArray(reg.imagenesUrls)
            ? reg.imagenesUrls
            : (Array.isArray(reg.fotos) ? reg.fotos : (typeof reg.imagenesUrls === 'string' && reg.imagenesUrls.trim() ? reg.imagenesUrls.split(/[\n,;]+/) : []));
        return raw.map(normalizarUrlImagen).filter(Boolean);
    }

    function actualizarSelectoresMantenimiento() {
        const selAnio = document.getElementById('filtroAnioMant');
        const selMes = document.getElementById('filtroMesMant');
        if (!selAnio || !selMes) return;
        const currentAnio = selAnio.value;
        const currentMes = selMes.value;
        const añosSet = new Set();
        historialMantenimiento.forEach(h => {
            const f = parseFechaHist(h.fecha);
            if (f) añosSet.add(f.getFullYear());
        });
        const años = Array.from(añosSet).sort((a, b) => b - a);
        selAnio.innerHTML = '<option value="todos">Año</option>';
        años.forEach(a => {
            const o = document.createElement('option'); o.value = a; o.textContent = a; selAnio.appendChild(o);
        });
        if (currentAnio && años.includes(parseInt(currentAnio, 10))) selAnio.value = currentAnio;

        const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
        selMes.innerHTML = '<option value="todos">Mes</option>';
        meses.forEach((m, i) => {
            const o = document.createElement('option'); o.value = String(i + 1).padStart(2, '0'); o.textContent = m; selMes.appendChild(o);
        });
        selMes.value = currentMes || 'todos';
    }

    function aplicarFiltrosMantenimiento() {
        const mes = document.getElementById('filtroMesMant').value;
        const anio = document.getElementById('filtroAnioMant').value;
        const tipo = document.getElementById('filtroTipoMant').value;
        const texto = document.getElementById('filtroTextoMant').value.toLowerCase().trim();
        let filtrados = [...historialMantenimiento];
        filtrados = filtrados.filter(h => {
            const f = parseFechaHist(h.fecha);
            const hMes = f ? String(f.getMonth() + 1).padStart(2, '0') : '';
            const hAnio = f ? String(f.getFullYear()) : '';
            if (mes !== 'todos' && hMes !== mes) return false;
            if (anio !== 'todos' && hAnio !== String(anio)) return false;
            if (tipo === 'preventivo' && !h.preventivo) return false;
            if (tipo === 'correctivo' && !h.correctivo) return false;
            if (texto) {
                const blob = ((h.maquina||'') + ' ' + (h.responsable||'') + ' ' + (h.observaciones||'') + ' ' + (h.preventivo||'') + ' ' + (h.correctivo||'')).toLowerCase();
                if (!blob.includes(texto)) return false;
            }
            return true;
        });
        filtrados.sort((a, b) => {
            const fa = parseFechaHist(a.fecha);
            const fb = parseFechaHist(b.fecha);
            if (!fa) return 1;
            if (!fb) return -1;
            return fb - fa;
        });
        historialMantFiltrado = filtrados;
        mostrarTablaMantenimiento(filtrados);
    }

    function mostrarTablaMantenimiento(datos) {
        const tbody = document.querySelector("#tablaHistorialMant tbody");
        if (!tbody) return;
        tbody.innerHTML = "";
        if (datos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="padding:30px; color:#999;"><i class="fas fa-inbox" style="font-size:2rem; display:block; margin-bottom:10px; color:#ccc;"></i>No hay registros de mantenimiento con los filtros seleccionados</td></tr>`;
            document.getElementById('totalRegistrosMant').textContent = '0';
            return;
        }
        datos.forEach((h, idx) => {
            let fechaStr = h.fechaTexto && h.fechaTexto !== '' ? h.fechaTexto : (h.fecha || '-');
            if (fechaStr !== '-' && /^\d{4}-\d{2}-\d{2}T/.test(String(fechaStr))) {
                const f = parseFechaHist(fechaStr);
                if (f) {
                    const dia = String(f.getDate()).padStart(2, '0');
                    const mes = String(f.getMonth() + 1).padStart(2, '0');
                    const anio = f.getFullYear();
                    fechaStr = `${dia}/${mes}/${anio}`;
                }
            }
            const preventivoBadge = h.preventivo ? '<span class="badg-mant-preventivo">SÍ</span>' : '<span class="badg-mant-na">—</span>';
            const correctivoBadge = h.correctivo ? '<span class="badg-mant-correctivo">SÍ</span>' : '<span class="badg-mant-na">—</span>';
            const fotos = extraerFotosRegistro(h);
            const tieneFotos = fotos.length > 0;
            const badgeFotos = tieneFotos
                ? `<span class="badge-fotos-count" title="Ver ${fotos.length} foto${fotos.length === 1 ? '' : 's'}"><i class="fas fa-camera"></i> ${fotos.length}</span>`
                : '';

            const tr = document.createElement('tr');
            if (tieneFotos) {
                tr.classList.add('falla-fila-clickeable');
                tr.setAttribute('data-hist-idx', idx);
                tr.title = 'Clic para ver las fotos del mantenimiento';
                tr.addEventListener('click', function() {
                    const i = parseInt(this.getAttribute('data-hist-idx'), 10);
                    const reg = historialMantFiltrado[i];
                    const urls = extraerFotosRegistro(reg);
                    if (urls.length > 0) {
                        abrirVisorFotos(urls, 0, 'Mantenimiento — ' + (reg.maquina || 'Equipo'));
                    }
                });
            }
            tr.innerHTML = `
                <td style="text-align:center;">${escapeHTML(fechaStr)}</td>
                <td style="text-align:center;">${escapeHTML(h.responsable || '-')}</td>
                <td style="text-align:center; font-weight:bold;">${escapeHTML(h.maquina || '-')}${badgeFotos}</td>
                <td style="text-align:center;">${preventivoBadge}</td>
                <td style="text-align:center;">${correctivoBadge}</td>
                <td style="text-align:left; font-size:0.85rem;">${escapeHTML(h.observaciones || '-')}</td>
            `;
            tbody.appendChild(tr);
        });
        document.getElementById('totalRegistrosMant').textContent = datos.length;
    }

    // =========================================================================
    // HISTORIAL DE MANTENIMIENTO CON FOTOS Y FALLAS (mismo origen que Revisión & Mantenimiento)
    // =========================================================================
    function construirMaquinasDesdeRows(rows) {
        const categorias = [];
        let currentCat = null;
        let total = 0;
        (rows || []).forEach(row => {
            const colA = (row.colA || '').trim();
            if (colA.indexOf('-') === 0) {
                currentCat = { nombre: colA.substring(1).trim(), maquinas: [] };
                categorias.push(currentCat);
                return;
            }
            if (currentCat && colA) {
                let estado = 'Sin estado';
                const b = (row.funcional || '').toLowerCase();
                const c = (row.mantenimiento || '').toLowerCase();
                const d = (row.fueraServicio || '').toLowerCase();
                const esX = v => v === 'x' || v === '✗' || v === '✓';
                if (esX(b)) estado = 'Funcional';
                else if (esX(c)) estado = 'Mantenimiento';
                else if (esX(d)) estado = 'Fuera de servicio';
                currentCat.maquinas.push({
                    nombre: colA,
                    estado: estado,
                    imagen: row.imagen || ''
                });
                total++;
            }
        });
        return { categorias: categorias.filter(c => c.maquinas.length > 0), total };
    }

    async function cargarFallas() {
        const aplicarDatosMantYFallas = (data) => {
            if (data && data.success) {
                if (Array.isArray(data.historial)) {
                    historialMantenimiento = data.historial;
                    historialMantDesdeScriptCompleto = true;
                    actualizarSelectoresMantenimiento();
                    if (document.getElementById('maquinas-historial')?.style.display === 'block') {
                        aplicarFiltrosMantenimiento();
                    }
                }
                if (Array.isArray(data.fallas)) {
                    fallasActuales = data.fallas;
                } else {
                    fallasActuales = [];
                }
                if (inventarioMaquinas.length === 0 && Array.isArray(data.rows) && data.rows.length > 0) {
                    const parsed = construirMaquinasDesdeRows(data.rows);
                    if (parsed.categorias.length > 0) {
                        inventarioMaquinas = parsed.categorias;
                        document.getElementById('totalMaquinas').innerText = parsed.total;
                        mostrarInventarioMaquinas();
                    }
                }
            } else {
                fallasActuales = [];
            }
            llenarFiltroCategoriasFallas();
            aplicarFiltrosFallas();
        };

        try {
            const data = window.PibrisaCache
                ? await window.PibrisaCache.fetchJSON(URL_MAQUINAS_MANT + '?t=' + Date.now(), {
                    cacheKey: 'inv_maquinas_mant_fallas',
                    ttlMs: 3 * 60 * 1000,
                    onUpdate: aplicarDatosMantYFallas
                })
                : await fetch(URL_MAQUINAS_MANT + '?t=' + Date.now()).then(r => r.json());
            aplicarDatosMantYFallas(data);
        } catch (err) {
            console.error('Error cargando historial y fallas de máquinas:', err);
            aplicarDatosMantYFallas(null);
        }
    }

    function llenarFiltroCategoriasFallas() {
        const sel = document.getElementById('filtroCategoriaFallas');
        if (!sel) return;
        const catsSet = new Set();
        fallasActuales.forEach(f => { if (f.categoria) catsSet.add(f.categoria); });
        const cats = Array.from(catsSet).sort();
        const current = sel.value;
        sel.innerHTML = '<option value="todos">Toda categoría</option>';
        cats.forEach(c => {
            const o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o);
        });
        if (current && cats.includes(current)) sel.value = current;
    }

    function normalizarFechaFalla(f) {
        if (!f) return { fecha: '', hora: '' };
        if (f instanceof Date) {
            const y = f.getFullYear();
            const m = String(f.getMonth() + 1).padStart(2, '0');
            const d = String(f.getDate()).padStart(2, '0');
            const hh = String(f.getHours()).padStart(2, '0');
            const mm = String(f.getMinutes()).padStart(2, '0');
            return { fecha: `${y}-${m}-${d}`, hora: `${hh}:${mm}` };
        }
        const s = String(f).trim();
        let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return { fecha: `${m[1]}-${m[2]}-${m[3]}`, hora: '' };
        m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (m) {
            const dd = String(m[1]).padStart(2, '0');
            const mo = String(m[2]).padStart(2, '0');
            return { fecha: `${m[3]}-${mo}-${dd}`, hora: '' };
        }
        const d = new Date(s);
        if (!isNaN(d.getTime())) {
            const y = d.getFullYear();
            const mo = String(d.getMonth() + 1).padStart(2, '0');
            const da = String(d.getDate()).padStart(2, '0');
            const hh = String(d.getHours()).padStart(2, '0');
            const mi = String(d.getMinutes()).padStart(2, '0');
            return { fecha: `${y}-${mo}-${da}`, hora: `${hh}:${mi}` };
        }
        return { fecha: s, hora: '' };
    }

    function aplicarFiltrosFallas() {
        const textoEl = document.getElementById('filtroTextoFallas');
        const catEl = document.getElementById('filtroCategoriaFallas');
        const texto = (textoEl ? textoEl.value : '').toLowerCase().trim();
        const categoria = catEl ? catEl.value : 'todos';

        let filtradas = fallasActuales.filter(f => {
            if (categoria && categoria !== 'todos' && f.categoria !== categoria) return false;
            if (texto) {
                const blob = ((f.equipo||'') + ' ' + (f.falla||'') + ' ' + (f.descripcion||'') + ' ' + (f.reportadoPor||'') + ' ' + (f.area||'')).toLowerCase();
                if (!blob.includes(texto)) return false;
            }
            return true;
        });

        filtradas.sort((a, b) => {
            const fa = parseFechaHist(a.fecha);
            const fb = parseFechaHist(b.fecha);
            if (!fa) return 1;
            if (!fb) return -1;
            return fb - fa;
        });

        fallasFiltradas = filtradas;
        mostrarTablaFallas(filtradas);
    }

    function mostrarTablaFallas(datos) {
        const tbody = document.querySelector("#tablaHistorialFallas tbody");
        if (!tbody) return;
        tbody.innerHTML = '';

        if (datos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="padding:30px; color:#999; text-align:center;"><i class="fas fa-inbox" style="font-size:2rem; display:block; margin-bottom:10px; color:#ccc;"></i>No hay fallas con los filtros seleccionados</td></tr>`;
            document.getElementById('totalRegistrosFallas').textContent = '0';
            return;
        }

        datos.forEach((f, idx) => {
            const infoFecha = normalizarFechaFalla(f.fecha);
            const horaMostrar = f.hora || infoFecha.hora || '';
            const fotos = extraerFotosRegistro(f);
            const tieneFotos = fotos.length > 0;
            const badgeFotos = tieneFotos
                ? `<span class="badge-fotos-count" title="Ver ${fotos.length} foto${fotos.length === 1 ? '' : 's'}"><i class="fas fa-camera"></i> ${fotos.length}</span>`
                : '';

            const tr = document.createElement('tr');
            if (tieneFotos) {
                tr.classList.add('falla-fila-clickeable');
                tr.setAttribute('data-falla-idx', idx);
                tr.title = 'Clic para ver las fotos de la falla';
                tr.addEventListener('click', function() {
                    const i = parseInt(this.getAttribute('data-falla-idx'), 10);
                    const falla = fallasFiltradas[i];
                    const urls = extraerFotosRegistro(falla);
                    if (urls.length > 0) {
                        abrirVisorFotos(urls, 0, 'Falla — ' + (falla.equipo || 'Equipo'));
                    }
                });
            }

            tr.innerHTML = `
                <td style="text-align:center; white-space:nowrap;">
                    ${escapeHTML(infoFecha.fecha || '-')}<br><small style="color:#7f8c8d;">${escapeHTML(horaMostrar)}</small>
                </td>
                <td style="text-align:center; font-weight:bold;">${escapeHTML(f.equipo || '-')}</td>
                <td class="fallas-falla-titulo">${escapeHTML(f.falla || '-')}${badgeFotos}</td>
                <td class="fallas-descripcion">${escapeHTML(f.descripcion || '-')}</td>
                <td style="text-align:center;">${escapeHTML(f.reportadoPor || '-')}</td>
                <td style="text-align:center;">${escapeHTML(f.area || '-')}</td>
            `;
            tbody.appendChild(tr);
        });

        document.getElementById('totalRegistrosFallas').textContent = datos.length;
    }

    // =========================================================================
    // VISOR DE FOTOS UNIFICADO (PibrisaUI.openPhotoViewer)
    // =========================================================================
    function abrirVisorFotos(urls, startIndex, titulo) {
        if (!Array.isArray(urls) || urls.length === 0) return;
        if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function') {
            window.PibrisaUI.openPhotoViewer(urls, startIndex || 0, titulo || 'Vista Previa de Foto');
        }
    }

    // =========================================================================
    // QUÍMICOS
    // =========================================================================
    async function cargarInventarioQuimicos() {
        try {
            const data = window.PibrisaCache
                ? await window.PibrisaCache.fetchJSON(URL_QUIMICOS_INVENTARIO, {
                    cacheKey: 'inv_quimicos',
                    ttlMs: 3 * 60 * 1000,
                    onUpdate: (fresh) => {
                        if (fresh && Array.isArray(fresh.inventario)) quimicosInventario = fresh.inventario;
                    }
                })
                : await fetch(URL_QUIMICOS_INVENTARIO).then(r => r.json());
            quimicosInventario = (data && data.inventario) || [];
            await cargarMovimientosQuimicos();
        } catch (error) {
            console.error('Error cargando químicos:', error);
            Swal.fire('Error', 'No se pudo cargar el inventario de químicos', 'error');
            throw error;
        }
    }

    async function cargarMovimientosQuimicos() {
        try {
            const getCached = (url, key, onUpd) => window.PibrisaCache
                ? window.PibrisaCache.fetchJSON(url, { cacheKey: key, ttlMs: 3 * 60 * 1000, onUpdate: onUpd })
                : fetch(url).then(r => r.json());
            const [entradas, salidas] = await Promise.all([
                getCached(URL_QUIMICOS_ENTRADAS, 'inv_quim_entradas', (fresh) => {
                    if (Array.isArray(fresh)) {
                        historialEntradas = fresh.map(e => [...e, 'entrada']);
                        actualizarSelectAnios();
                    }
                }),
                getCached(URL_QUIMICOS_SALIDAS, 'inv_quim_salidas', (fresh) => {
                    if (Array.isArray(fresh)) {
                        historialSalidas = fresh.map(s => [...s, 'salida']);
                        actualizarSelectAnios();
                    }
                })
            ]);
            historialEntradas = (entradas || []).map(e => [...e, 'entrada']);
            historialSalidas = (salidas || []).map(s => [...s, 'salida']);
            actualizarSelectAnios();
        } catch (error) {
            console.error('Error cargando movimientos:', error);
        }
    }

    function actualizarSelectAnios() {
        const selectAnio = document.getElementById('filtroAnioHistorial');
        if (!selectAnio) return;
        const añosSet = new Set();
        [...historialEntradas, ...historialSalidas].forEach(item => {
            const fecha = new Date(item[0]);
            if (!isNaN(fecha.getTime())) añosSet.add(fecha.getFullYear());
        });
        const años = Array.from(añosSet).sort((a, b) => b - a);
        selectAnio.innerHTML = '<option value="todos">Año</option>';
        años.forEach(año => {
            const option = document.createElement('option');
            option.value = año; option.textContent = año;
            selectAnio.appendChild(option);
        });
        if (años.length === 0) {
            const añoActual = new Date().getFullYear();
            const option = document.createElement('option');
            option.value = añoActual; option.textContent = añoActual;
            selectAnio.appendChild(option);
        }
    }

    function mostrarInventarioQuimicos(datos) {
        const container = document.getElementById('quimicosContainer');
        const hoy = new Date();
        let totalUnidades = 0;
        if (!datos || datos.length === 0) {
            container.innerHTML = `<div class="empty-state"><i class="fas fa-flask"></i><h3>No hay productos químicos</h3><p>No se encontraron productos en el inventario de químicos</p></div>`;
            document.getElementById('totalQuimicos').textContent = '0';
            return;
        }
        const datosOrdenados = [...datos].sort((a, b) => new Date(a[1]) - new Date(b[1]));
        let html = `<div class="quimicos-container">
            <div class="quimicos-header">
                <h3><i class="fas fa-chart-line"></i> Inventario por Lote</h3>
                <div class="stats-badge" style="background: #f39c12; color: #333;"><i class="fas fa-calendar-alt"></i> Ordenado por vencimiento</div>
            </div>
            <div class="quimicos-table-container">
                <table class="quimicos-table" id="tablaQuimicos">
                    <thead><tr><th>Producto</th><th>Fecha de Vencimiento</th><th>Cantidad</th><th>Estado</th></tr></thead>
                    <tbody>`;
        datosOrdenados.forEach(fila => {
            const [producto, vencimiento, cantidad] = fila;
            const cantidadNum = parseInt(cantidad) || 0;
            totalUnidades += cantidadNum;
            const fechaVen = new Date(vencimiento);
            const dia = String(fechaVen.getDate()).padStart(2, '0');
            const mes = String(fechaVen.getMonth() + 1).padStart(2, '0');
            const anio = fechaVen.getFullYear();
            const fechaStr = `${dia}/${mes}/${anio}`;
            const diffDias = (fechaVen - hoy) / (1000 * 60 * 60 * 24);
            let estado = '', clase = '';
            if (diffDias < 0) { estado = '<span class="badg-quimico-salida"><i class="fas fa-exclamation-circle"></i> VENCIDO</span>'; clase = 'vencimiento-expirado'; }
            else if (diffDias <= 60) { estado = `<span class="badg-quimico-entrada" style="background: #f39c12; color: #333;"><i class="fas fa-clock"></i> Por vencer (${Math.round(diffDias)} días)</span>`; clase = 'vencimiento-cercano'; }
            else { estado = '<span class="badg-quimico-entrada"><i class="fas fa-check-circle"></i> Vigente</span>'; }
            html += `<tr class="${clase}"><td style="text-align: center; font-weight: bold;">${escapeHTML(producto)}</td><td style="text-align: center;">${fechaStr}</td><td style="text-align: center; font-weight: bold;">${cantidadNum}</td><td style="text-align: center;">${estado}</td></tr>`;
        });
        html += `</tbody></table></div></div>`;
        container.innerHTML = html;
        document.getElementById('totalQuimicos').textContent = totalUnidades;
        configurarBuscadorQuimicos();
    }

    function configurarBuscadorQuimicos() {
        const buscador = document.getElementById('buscadorQuimicos');
        if (buscador) {
            buscador.addEventListener('input', function() {
                const termino = this.value.toLowerCase().trim();
                const tabla = document.getElementById('tablaQuimicos');
                if (!tabla) return;
                tabla.querySelectorAll('tbody tr').forEach(fila => {
                    const producto = fila.cells[0].textContent.toLowerCase();
                    fila.style.display = (termino === '' || producto.includes(termino)) ? '' : 'none';
                });
            });
        }
    }

    async function cargarHistorialQuimicos() {
        showLoading();
        try {
            if (historialEntradas.length === 0 && historialSalidas.length === 0) {
                await cargarMovimientosQuimicos();
            }
            aplicarFiltrosHistorial();
        } catch (error) {
            console.error('Error cargando historial:', error);
            Swal.fire('Error', 'No se pudo cargar el historial', 'error');
        } finally {
            hideLoading();
        }
    }

    function aplicarFiltrosHistorial() {
        const tipo = document.getElementById('filtroTipoHistorial').value;
        const mes = document.getElementById('filtroMesHistorial').value;
        const anio = document.getElementById('filtroAnioHistorial').value;
        const producto = document.getElementById('filtroProductoHistorial').value.toLowerCase();
        let todos = [...historialEntradas, ...historialSalidas];
        todos = todos.filter(item => {
            const fecha = new Date(item[0]);
            const itemMes = String(fecha.getMonth() + 1).padStart(2, '0');
            const itemAnio = fecha.getFullYear().toString();
            if (tipo !== 'todos' && item[4] !== tipo) return false;
            if (mes !== 'todos' && itemMes !== mes) return false;
            if (anio !== 'todos' && itemAnio !== anio) return false;
            if (producto && !item[1].toLowerCase().includes(producto)) return false;
            return true;
        });
        todos.sort((a, b) => new Date(b[0]) - new Date(a[0]));
        mostrarTablaHistorial(todos);
    }

    function mostrarTablaHistorial(datos) {
        const tbody = document.querySelector("#tablaHistorialQuimicos tbody");
        if (!tbody) return;
        tbody.innerHTML = "";
        let totalUnidades = 0;
        datos.forEach(item => {
            const [fecha, producto, vencimiento, cantidad, tipo] = item;
            const cantidadNum = parseInt(cantidad) || 0;
            totalUnidades += cantidadNum;
            const badge = tipo === 'entrada' ? '<span class="badg-quimico-entrada">ENTRADA</span>' : '<span class="badg-quimico-salida">SALIDA</span>';
            const fechaObj = new Date(fecha);
            const fechaFormateada = isNaN(fechaObj.getTime()) ? fecha : fechaObj.toLocaleDateString('es-MX').split('/').map(p => p.padStart(2, '0')).join('/');
            let vencimientoFormateado = '-';
            if (vencimiento) {
                const venObj = new Date(vencimiento);
                if (!isNaN(venObj.getTime())) {
                    const dia = String(venObj.getDate()).padStart(2, '0');
                    const mes = String(venObj.getMonth() + 1).padStart(2, '0');
                    const anio = venObj.getFullYear();
                    vencimientoFormateado = `${dia}/${mes}/${anio}`;
                }
            }
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="text-align: center;">${fechaFormateada}</td>
                <td style="text-align: center;">${badge}</td>
                <td style="text-align: center; font-weight: bold;">${escapeHTML(producto)}</td>
                <td style="text-align: center;">${vencimientoFormateado}</td>
                <td style="text-align: center; font-weight: bold;">${cantidadNum}</td>
            `;
            tbody.appendChild(tr);
        });
        document.getElementById('totalCantidadHistorial').textContent = totalUnidades;
    }

    // =========================================================================
    // EPP
    // =========================================================================
    function cargarInventarioEPP() {
        return new Promise((resolve, reject) => {
            $.get(URL_INVENTARIO_EPP, function(data) {
                if (data.error || data.success === false) {
                    Swal.fire('Error', 'No se pudo cargar EPP: ' + (data.mensaje || data.error || ''), 'error');
                    reject(data.error);
                    return;
                }
                procesarInventarioEPP(data.productosEPP || []);

                const historialRaw = data.historialEPP || [];
                historialEPP = historialRaw.filter(h => {
                    const colab = (h.colaborador || '').trim().toLowerCase();
                    const id = (h.id || '').trim();
                    if (!colab) return false;
                    if (colab === 'colaborador' || colab === 'nombre') return false;
                    if (id.toLowerCase() === 'id') return false;
                    return true;
                });

                actualizarFiltrosEPP();
                mostrarInventarioEPP();
                resolve();
            }).fail(function() {
                Swal.fire('Error', 'No se pudo conectar al servidor para inventario EPP', 'error');
                reject();
            });
        });
    }

    function procesarInventarioEPP(productosRaw) {
        const categoriasMap = new Map();
        let currentCategory = null;

        productosRaw.forEach(producto => {
            if (producto.nombre && producto.nombre.startsWith("-")) {
                currentCategory = producto.nombre.substring(1).trim();
                if (!categoriasMap.has(currentCategory)) categoriasMap.set(currentCategory, []);
                return;
            }
            if (currentCategory && categoriasMap.has(currentCategory)) {
                let cantidad = producto.cantidad;
                let cantidadDisplay = cantidad;
                let cantidadClass = '';
                if (cantidad === '-') { cantidadDisplay = 'No Medible'; cantidadClass = 'ilimitado'; }
                else if (cantidad === 0 || cantidad === '0') { cantidadDisplay = '0'; cantidadClass = 'agotado'; }
                else if (!cantidad && cantidad !== 0) { return; }
                else { cantidadDisplay = cantidad; cantidadClass = ''; }

                categoriasMap.get(currentCategory).push({
                    id: producto.id || Date.now(),
                    nombre: producto.nombre || 'Sin nombre',
                    cantidad: cantidad,
                    cantidadDisplay: cantidadDisplay,
                    cantidadClass: cantidadClass,
                    imagen: producto.imagen || '',
                    devolucion: producto.devolucion || ''
                });
            }
        });

        const categoriasArray = [];
        for (let [nombre, productos] of categoriasMap.entries()) {
            if (productos.length > 0) categoriasArray.push({ nombre: nombre, productos: productos });
        }
        productosEPP = categoriasArray;

        imagenesPorNombreEPP.clear();
        categoriasArray.forEach(cat => {
            cat.productos.forEach(p => {
                if (!imagenesPorNombreEPP.has(p.nombre)) {
                    imagenesPorNombreEPP.set(p.nombre, p.imagen || '');
                }
            });
        });

        const totalProductos = categoriasArray.reduce((sum, cat) => sum + cat.productos.length, 0);
        document.getElementById('totalProductosEPP').innerText = totalProductos;
    }

    function mostrarInventarioEPP() {
        const container = document.getElementById('productosEPPContainer');
        container.innerHTML = '';
        if (productosEPP.length === 0) {
            container.innerHTML = `<div class="empty-state"><i class="fas fa-first-aid"></i><h3>No hay productos EPP</h3><p>No se encontraron productos en el inventario EPP + Botiquín</p></div>`;
            return;
        }
        productosEPP.forEach(categoria => {
            const categoryDiv = document.createElement('div');
            categoryDiv.className = 'category-separator';
            categoryDiv.innerHTML = `<strong>${escapeHTML(categoria.nombre)}</strong><span class="toggle-icon">▼</span>`;
            const productosGrid = document.createElement('div');
            productosGrid.className = 'productos-grid';
            categoria.productos.forEach(producto => {
                const cantidadClass = producto.cantidadClass === 'agotado' ? 'agotado' : (producto.cantidadClass === 'ilimitado' ? 'ilimitado' : '');
                const imgSegura = normalizarUrlImagen(producto.imagen);
                const badgeTexto = producto.cantidadClass === 'ilimitado'
                    ? 'No Medible'
                    : `${escapeHTML(producto.cantidadDisplay)} disponible${producto.cantidad !== 1 && producto.cantidad !== 0 ? 's' : ''}`;
                const productCard = document.createElement('div');
                productCard.className = 'producto-card';
                productCard.innerHTML = `
                    <div class="producto-imagen${imgSegura ? ' is-clickable' : ''}"${imgSegura ? ' title="Ver foto"' : ''}>
                        ${imgSegura ? `<img src="${escapeHTML(imgSegura)}" alt="${escapeHTML(producto.nombre)}" onerror="this.style.display='none'" loading="lazy" decoding="async">` : '<i class="fas fa-first-aid" style="font-size: 28px; color: #ccc;"></i>'}
                    </div>
                    <div class="producto-info">
                        <h4>${escapeHTML(producto.nombre)}</h4>
                        <span class="cantidad-badge ${cantidadClass}">${badgeTexto}</span>
                    </div>`;
                if (imgSegura) {
                    const imgWrap = productCard.querySelector('.producto-imagen');
                    if (imgWrap) {
                        imgWrap.addEventListener('click', () => abrirVisorFotos([imgSegura], 0, producto.nombre));
                    }
                }
                productosGrid.appendChild(productCard);
            });
            container.appendChild(categoryDiv);
            container.appendChild(productosGrid);
            categoryDiv.addEventListener('click', function(e) {
                e.stopPropagation();
                const grid = this.nextElementSibling;
                const icon = this.querySelector('.toggle-icon');
                if (grid.style.display === 'none') { grid.style.display = 'grid'; icon.innerHTML = '▼'; this.classList.remove('collapsed'); }
                else { grid.style.display = 'none'; icon.innerHTML = '▶'; this.classList.add('collapsed'); }
            });
        });
        configurarBuscadorEPP();
    }

    function configurarBuscadorEPP() {
        const buscador = document.getElementById('buscadorEPP');
        if (!buscador) return;
        const nuevo = buscador.cloneNode(true);
        buscador.replaceWith(nuevo);
        const input = document.getElementById('buscadorEPP');
        input.addEventListener('input', function() {
            const termino = this.value.toLowerCase().trim();
            const categorias = document.querySelectorAll('#productosEPPContainer > .category-separator');
            const grids = document.querySelectorAll('#productosEPPContainer > .productos-grid');
            if (termino === '') {
                categorias.forEach(cat => {
                    cat.style.display = 'flex';
                    const icon = cat.querySelector('.toggle-icon');
                    const grid = cat.nextElementSibling;
                    if (grid && grid.classList) {
                        if (cat.classList.contains('collapsed')) { grid.style.display = 'none'; if (icon) icon.innerHTML = '▶'; }
                        else { grid.style.display = 'grid'; if (icon) icon.innerHTML = '▼'; }
                    }
                });
                grids.forEach(grid => grid.querySelectorAll('.producto-card').forEach(p => p.style.display = 'flex'));
                return;
            }
            categorias.forEach((cat, index) => {
                const grid = grids[index];
                const productos = grid.querySelectorAll('.producto-card');
                let algunaCoincidencia = false;
                productos.forEach(producto => {
                    const nombre = producto.querySelector('h4').textContent.toLowerCase();
                    if (nombre.includes(termino)) { producto.style.display = 'flex'; algunaCoincidencia = true; }
                    else producto.style.display = 'none';
                });
                if (algunaCoincidencia) { cat.style.display = 'flex'; grid.style.display = 'grid'; }
                else { cat.style.display = 'none'; grid.style.display = 'none'; }
            });
        });
    }

    function actualizarFiltrosEPP() {
        const selMes = document.getElementById('filtroMesEPP');
        const selAnio = document.getElementById('filtroAnioEPP');
        const selColab = document.getElementById('filtroColaboradorEPP');
        if (!selMes || !selAnio || !selColab) return;

        const añosSet = new Set();
        historialEPP.forEach(h => {
            const partes = (h.fecha || '').split('/');
            if (partes.length === 3) {
                const anio = parseInt(partes[2]);
                if (!isNaN(anio)) añosSet.add(anio);
            }
        });
        const años = Array.from(añosSet).sort((a, b) => b - a);
        selAnio.innerHTML = '<option value="todos">Año</option>';
        años.forEach(a => {
            const o = document.createElement('option'); o.value = a; o.textContent = a; selAnio.appendChild(o);
        });

        const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
        selMes.innerHTML = '<option value="todos">Mes</option>';
        meses.forEach((m, i) => {
            const o = document.createElement('option'); o.value = String(i + 1).padStart(2, '0'); o.textContent = m; selMes.appendChild(o);
        });

        const colabsSet = new Set();
        historialEPP.forEach(h => { if (h.colaborador) colabsSet.add(h.colaborador); });
        const colabs = Array.from(colabsSet).sort((a, b) => a.localeCompare(b));
        selColab.innerHTML = '<option value="todos">Colaborador</option>';
        colabs.forEach(c => {
            const o = document.createElement('option'); o.value = c; o.textContent = c; selColab.appendChild(o);
        });
    }

    function aplicarFiltrosEPP() {
        const mes = document.getElementById('filtroMesEPP').value;
        const anio = document.getElementById('filtroAnioEPP').value;
        const colab = document.getElementById('filtroColaboradorEPP').value;
        const texto = document.getElementById('filtroTextoEPP').value.toLowerCase().trim();

        let filtrados = [...historialEPP];
        filtrados = filtrados.filter(h => {
            const partes = (h.fecha || '').split('/');
            const hMes = partes.length === 3 ? partes[1].padStart(2, '0') : '';
            const hAnio = partes.length === 3 ? partes[2] : '';
            if (mes !== 'todos' && hMes !== mes) return false;
            if (anio !== 'todos' && hAnio !== String(anio)) return false;
            if (colab !== 'todos' && h.colaborador !== colab) return false;
            if (texto) {
                const blob = ((h.colaborador || '') + ' ' + (h.productos || []).map(p => p.producto).join(' ')).toLowerCase();
                if (!blob.includes(texto)) return false;
            }
            return true;
        });
        filtrados.sort((a, b) => parseFechaLocal(b) - parseFechaLocal(a));
        historialEPPFiltrado = filtrados;
        mostrarTablaEPP(filtrados);
    }

    function parseFechaLocal(h) {
        const partes = (h.fecha || '').split('/');
        if (partes.length === 3) {
            const dia = parseInt(partes[0]);
            const mes = parseInt(partes[1]) - 1;
            const anio = parseInt(partes[2]);
            return new Date(anio, mes, dia).getTime();
        }
        return 0;
    }

    function mostrarTablaEPP(datos) {
        const tbody = document.querySelector("#tablaHistorialEPP tbody");
        if (!tbody) return;
        tbody.innerHTML = '';

        if (datos.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="padding:30px; color:#999; text-align:center;"><i class="fas fa-inbox" style="font-size:2rem; display:block; margin-bottom:10px; color:#ccc;"></i>No hay requisiciones EPP con los filtros seleccionados</td></tr>`;
            document.getElementById('totalRegistrosEPP').textContent = '0';
            return;
        }

        datos.forEach((h, idx) => {
            const rowKey = 'row-' + idx;

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="text-align:center;">${escapeHTML(h.fecha || '-')}</td>
                <td style="text-align:center; font-weight:bold;">${escapeHTML(h.colaborador || '-')}</td>
                <td style="text-align:center;"><span class="badge-total-epp">${h.totalProductos || 0} prod.</span></td>
                <td style="text-align:center;"><span class="badge-total-epp">${h.totalUnidades || 0} u.</span></td>
                <td style="text-align:center;"><button class="btn-ver-detalle" onclick="toggleDetalleEPP('${rowKey}')"><i class="fas fa-eye"></i> Ver</button></td>
            `;
            tbody.appendChild(tr);

            const trDetalle = document.createElement('tr');
            trDetalle.className = 'fila-detalle-epp';
            trDetalle.id = 'detalle-epp-' + rowKey;
            trDetalle.style.display = filasExpandidasEPP.has(rowKey) ? '' : 'none';

            let detalleHTML = '';
            if (h.productos && h.productos.length > 0) {
                detalleHTML = `<div class="detalle-productos-epp">`;
                h.productos.forEach(p => {
                    const imgUrl = imagenesPorNombreEPP.get(p.producto) || '';
                    const imgHTML = imgUrl
                        ? `<img loading="lazy" decoding="async" src="${imgUrl}" alt="" class="prod-img-mini" onerror="this.replaceWith(document.createRange().createContextualFragment('<div class=\\'prod-img-placeholder\\'><i class=\\'fas fa-box\\'></i></div>'))">`
                        : `<div class="prod-img-placeholder"><i class="fas fa-box"></i></div>`;
                    detalleHTML += `
                        <div class="detalle-producto-item">
                            <div class="prod-info-mini">
                                ${imgHTML}
                                <span class="prod-nombre-mini">${escapeHTML(p.producto)}</span>
                            </div>
                            <strong>× ${p.cantidad}</strong>
                        </div>
                    `;
                });
                detalleHTML += `</div>`;
            } else {
                detalleHTML = `<div style="text-align:center; color:#999; padding:10px;">Sin productos registrados</div>`;
            }

            trDetalle.innerHTML = `<td colspan="5">${detalleHTML}</td>`;
            tbody.appendChild(trDetalle);
        });

        document.getElementById('totalRegistrosEPP').textContent = datos.length;
    }

    function toggleDetalleEPP(rowKey) {
        const filaId = 'detalle-epp-' + rowKey;
        const fila = document.getElementById(filaId);
        if (!fila) return;
        if (fila.style.display === 'none') {
            fila.style.display = '';
            filasExpandidasEPP.add(rowKey);
        } else {
            fila.style.display = 'none';
            filasExpandidasEPP.delete(rowKey);
        }
    }

    // =========================================================================
    // PDFs (sin cambios)
    // =========================================================================
    function cargarImagenComoDataURL(url) {
        return new Promise((resolve, reject) => {
            if (url.startsWith('data:')) { resolve(url); return; }
            const existente = document.querySelector(`img[src="${CSS.escape(url)}"]`);
            if (existente && existente.complete && existente.naturalWidth > 0) {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = existente.naturalWidth;
                    canvas.height = existente.naturalHeight;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(existente, 0, 0);
                    resolve(canvas.toDataURL('image/png'));
                    return;
                } catch (e) { /* cae al fetch */ }
            }
            fetch(url, { mode: 'cors' })
                .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
                .then(blob => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const img = new Image();
                        img.onload = () => {
                            try {
                                const canvas = document.createElement('canvas');
                                canvas.width = img.naturalWidth;
                                canvas.height = img.naturalHeight;
                                const ctx = canvas.getContext('2d');
                                ctx.fillStyle = '#FFFFFF';
                                ctx.fillRect(0, 0, canvas.width, canvas.height);
                                ctx.drawImage(img, 0, 0);
                                resolve(canvas.toDataURL('image/png'));
                            } catch (e) { reject(e); }
                        };
                        img.onerror = () => reject(new Error('No se pudo decodificar imagen'));
                        img.src = reader.result;
                    };
                    reader.onerror = () => reject(new Error('Error leyendo blob'));
                    reader.readAsDataURL(blob);
                })
                .catch(err => reject(err));
        });
    }

    async function descargarPDFGeneral() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (inventarioGeneral.length === 0) { Swal.fire('Sin datos', 'No hay productos para exportar', 'info'); return; }
        const categoriasFiltradas = inventarioGeneral
            .map(cat => ({ nombre: cat.nombre, productos: cat.productos.filter(p => p.cantidadClass !== 'ilimitado') }))
            .filter(cat => cat.productos.length > 0);
        if (categoriasFiltradas.length === 0) { Swal.fire('Sin datos', 'No hay productos para exportar (solo hay productos no medibles)', 'info'); return; }
        showLoading();
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(44, 62, 80); doc.rect(0, 0, pageWidth, 25, 'F');
            doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
            doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
            doc.setFontSize(11); doc.setFont('helvetica', 'normal');
            doc.text('Inventario General', pageWidth / 2, 20, { align: 'center' });
            doc.setTextColor(100, 100, 100); doc.setFontSize(9);
            const fechaStr = new Date().toLocaleString('es-MX');
            doc.text(`Generado: ${fechaStr}`, pageWidth - 14, 32, { align: 'right' });
            let startY = 38;
            const imagenesCache = {};
            const tareasCarga = [];
            categoriasFiltradas.forEach(cat => {
                cat.productos.forEach(p => {
                    if (p.imagen && !(p.imagen in imagenesCache)) {
                        imagenesCache[p.imagen] = null;
                        tareasCarga.push(cargarImagenComoDataURL(p.imagen).then(d => { imagenesCache[p.imagen] = d; }).catch(() => { imagenesCache[p.imagen] = null; }));
                    }
                });
            });
            await Promise.all(tareasCarga);
            for (const categoria of categoriasFiltradas) {
                if (startY > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); startY = 20; }
                doc.setFillColor(52, 152, 219);
                doc.rect(14, startY, pageWidth - 28, 8, 'F');
                doc.setTextColor(255, 255, 255); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
                doc.text(categoria.nombre, 16, startY + 5.5);
                startY += 10;
                const body = categoria.productos.map(p => ['', p.nombre, String(p.cantidadDisplay)]);
                doc.autoTable({
                    startY: startY,
                    head: [['Imagen', 'Producto', 'Cantidad']],
                    body: body,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 2.5, minCellHeight: 14 },
                    headStyles: { fillColor: [44, 62, 80], textColor: 255, fontStyle: 'bold' },
                    alternateRowStyles: { fillColor: [245, 247, 250] },
                    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 35, halign: 'center' } },
                    margin: { left: 14, right: 14 },
                    didDrawCell: function (data) {
                        if (data.section !== 'body' || data.column.index !== 0) return;
                        const nombreProducto = data.row.raw[1];
                        const producto = categoria.productos.find(p => p.nombre === nombreProducto);
                        if (!producto || !producto.imagen || !imagenesCache[producto.imagen]) return;
                        try {
                            const imgData = imagenesCache[producto.imagen];
                            const cell = data.cell;
                            const padding = 1.5;
                            const maxW = cell.width - padding * 2;
                            const maxH = cell.height - padding * 2;
                            const imgProps = doc.getImageProperties(imgData);
                            const ratio = imgProps.width / imgProps.height;
                            let drawW = maxW, drawH = drawW / ratio;
                            if (drawH > maxH) { drawH = maxH; drawW = drawH * ratio; }
                            const x = cell.x + (cell.width - drawW) / 2;
                            const y = cell.y + (cell.height - drawH) / 2;
                            doc.addImage(imgData, 'PNG', x, y, drawW, drawH);
                        } catch (e) { /* silencioso */ }
                    },
                    didDrawPage: function () {
                        const pageCount = doc.internal.getNumberOfPages();
                        doc.setFontSize(8); doc.setTextColor(150);
                        doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
                    }
                });
                startY = doc.lastAutoTable.finalY + 8;
            }
            doc.save(`Inventario_General_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generando PDF:', error);
            Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
        } finally { hideLoading(); }
    }

    async function descargarPDFAreas() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (!inventarioAreasCargado || inventarioAreasAgrupado.length === 0) {
            Swal.fire('Sin datos', 'No hay inventario en áreas para exportar', 'info');
            return;
        }
        showLoading();
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(44, 62, 80); doc.rect(0, 0, pageWidth, 25, 'F');
            doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
            doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
            doc.setFontSize(11); doc.setFont('helvetica', 'normal');
            doc.text('Inventario General — En Áreas', pageWidth / 2, 20, { align: 'center' });
            doc.setTextColor(100, 100, 100); doc.setFontSize(9);
            doc.text(`Generado: ${new Date().toLocaleString('es-MX')}`, pageWidth - 14, 32, { align: 'right' });
            let startY = 38;
            const imagenesCache = {};
            const tareasCarga = [];
            inventarioAreasAgrupado.forEach(grupo => {
                grupo.productos.forEach(p => {
                    const u = normalizarUrlImagen(p.imagen);
                    if (u && !(u in imagenesCache)) {
                        imagenesCache[u] = null;
                        tareasCarga.push(cargarImagenComoDataURL(u).then(d => { imagenesCache[u] = d; }).catch(() => { imagenesCache[u] = null; }));
                    }
                });
            });
            await Promise.all(tareasCarga);
            for (const grupo of inventarioAreasAgrupado) {
                if (startY > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); startY = 20; }
                doc.setFillColor(52, 152, 219);
                doc.rect(14, startY, pageWidth - 28, 8, 'F');
                doc.setTextColor(255, 255, 255); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
                doc.text(grupo.area, 16, startY + 5.5);
                startY += 10;
                const body = grupo.productos.map(p => ['', p.nombre, `${p.cantidad} ${p.cantidad === 1 ? 'unidad' : 'unidades'}`]);
                doc.autoTable({
                    startY: startY,
                    head: [['Imagen', 'Producto', 'Cantidad']],
                    body: body,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 2.5, minCellHeight: 14 },
                    headStyles: { fillColor: [44, 62, 80], textColor: 255, fontStyle: 'bold' },
                    alternateRowStyles: { fillColor: [245, 247, 250] },
                    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 38, halign: 'center' } },
                    margin: { left: 14, right: 14 },
                    didDrawCell: function (data) {
                        if (data.section !== 'body' || data.column.index !== 0) return;
                        const prod = grupo.productos[data.row.index];
                        const u = prod ? normalizarUrlImagen(prod.imagen) : '';
                        if (!u || !imagenesCache[u]) return;
                        try {
                            const imgData = imagenesCache[u];
                            const cell = data.cell;
                            const padding = 1.5;
                            const maxW = cell.width - padding * 2;
                            const maxH = cell.height - padding * 2;
                            const imgProps = doc.getImageProperties(imgData);
                            const ratio = imgProps.width / imgProps.height;
                            let drawW = maxW, drawH = drawW / ratio;
                            if (drawH > maxH) { drawH = maxH; drawW = drawH * ratio; }
                            doc.addImage(imgData, 'PNG', cell.x + (cell.width - drawW) / 2, cell.y + (cell.height - drawH) / 2, drawW, drawH);
                        } catch (e) {}
                    },
                    didDrawPage: function () {
                        const pageCount = doc.internal.getNumberOfPages();
                        doc.setFontSize(8); doc.setTextColor(150);
                        doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
                    }
                });
                startY = doc.lastAutoTable.finalY + 8;
            }
            doc.save(`Inventario_En_Areas_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generando PDF de áreas:', error);
            Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
        } finally { hideLoading(); }
    }

    async function descargarPDFMaquinas() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (inventarioMaquinas.length === 0) { Swal.fire('Sin datos', 'No hay máquinas para exportar', 'info'); return; }
        showLoading();
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(22, 160, 133); doc.rect(0, 0, pageWidth, 25, 'F');
            doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
            doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
            doc.setFontSize(11); doc.setFont('helvetica', 'normal');
            doc.text('Inventario de Máquinas', pageWidth / 2, 20, { align: 'center' });
            doc.setTextColor(100, 100, 100); doc.setFontSize(9);
            const fechaStr = new Date().toLocaleString('es-MX');
            doc.text(`Generado: ${fechaStr}`, pageWidth - 14, 32, { align: 'right' });
            let startY = 38;
            const imagenesCache = {};
            const tareasCarga = [];
            inventarioMaquinas.forEach(cat => {
                cat.maquinas.forEach(m => {
                    if (m.imagen && !(m.imagen in imagenesCache)) {
                        imagenesCache[m.imagen] = null;
                        tareasCarga.push(cargarImagenComoDataURL(m.imagen).then(d => { imagenesCache[m.imagen] = d; }).catch(() => { imagenesCache[m.imagen] = null; }));
                    }
                });
            });
            await Promise.all(tareasCarga);
            for (const categoria of inventarioMaquinas) {
                if (startY > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); startY = 20; }
                doc.setFillColor(26, 188, 156);
                doc.rect(14, startY, pageWidth - 28, 8, 'F');
                doc.setTextColor(255, 255, 255); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
                doc.text(categoria.nombre, 16, startY + 5.5);
                startY += 10;
                const body = categoria.maquinas.map(m => ['', m.nombre, m.estado]);
                doc.autoTable({
                    startY: startY,
                    head: [['Imagen', 'Máquina', 'Estado']],
                    body: body,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 2.5, minCellHeight: 14 },
                    headStyles: { fillColor: [22, 160, 133], textColor: 255, fontStyle: 'bold' },
                    alternateRowStyles: { fillColor: [235, 250, 246] },
                    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 40, halign: 'center' } },
                    margin: { left: 14, right: 14 },
                    didDrawCell: function (data) {
                        if (data.section !== 'body' || data.column.index !== 0) return;
                        const nombreMaquina = data.row.raw[1];
                        const maquina = categoria.maquinas.find(m => m.nombre === nombreMaquina);
                        if (!maquina || !maquina.imagen || !imagenesCache[maquina.imagen]) return;
                        try {
                            const imgData = imagenesCache[maquina.imagen];
                            const cell = data.cell;
                            const padding = 1.5;
                            const maxW = cell.width - padding * 2;
                            const maxH = cell.height - padding * 2;
                            const imgProps = doc.getImageProperties(imgData);
                            const ratio = imgProps.width / imgProps.height;
                            let drawW = maxW, drawH = drawW / ratio;
                            if (drawH > maxH) { drawH = maxH; drawW = drawH * ratio; }
                            const x = cell.x + (cell.width - drawW) / 2;
                            const y = cell.y + (cell.height - drawH) / 2;
                            doc.addImage(imgData, 'PNG', x, y, drawW, drawH);
                        } catch (e) { /* silencioso */ }
                    },
                    didParseCell: function (data) {
                        if (data.section === 'body' && data.column.index === 2) {
                            const est = data.cell.raw;
                            if (est === 'Funcional') { data.cell.styles.textColor = [46, 204, 113]; data.cell.styles.fontStyle = 'bold'; }
                            else if (est === 'Mantenimiento') { data.cell.styles.textColor = [243, 156, 18]; data.cell.styles.fontStyle = 'bold'; }
                            else if (est === 'Fuera de servicio') { data.cell.styles.textColor = [231, 76, 60]; data.cell.styles.fontStyle = 'bold'; }
                        }
                    },
                    didDrawPage: function () {
                        const pageCount = doc.internal.getNumberOfPages();
                        doc.setFontSize(8); doc.setTextColor(150);
                        doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
                    }
                });
                startY = doc.lastAutoTable.finalY + 8;
            }
            doc.save(`Inventario_Maquinas_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generando PDF:', error);
            Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
        } finally { hideLoading(); }
    }

    function descargarPDFQuimicos() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (!quimicosInventario || quimicosInventario.length === 0) { Swal.fire('Sin datos', 'No hay productos químicos para exportar', 'info'); return; }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const pageWidth = doc.internal.pageSize.getWidth();
        const hoy = new Date();
        doc.setFillColor(230, 126, 34); doc.rect(0, 0, pageWidth, 25, 'F');
        doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
        doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
        doc.setFontSize(11); doc.setFont('helvetica', 'normal');
        doc.text('Químicos & Aromas', pageWidth / 2, 20, { align: 'center' });
        doc.setTextColor(100, 100, 100); doc.setFontSize(9);
        const fechaStr = new Date().toLocaleString('es-MX');
        doc.text(`Generado: ${fechaStr}`, pageWidth - 14, 32, { align: 'right' });
        const datosOrdenados = [...quimicosInventario].sort((a, b) => new Date(a[1]) - new Date(b[1]));
        const body = datosOrdenados.map(fila => {
            const [producto, vencimiento, cantidad] = fila;
            const fechaVen = new Date(vencimiento);
            const dia = String(fechaVen.getDate()).padStart(2, '0');
            const mes = String(fechaVen.getMonth() + 1).padStart(2, '0');
            const anio = fechaVen.getFullYear();
            const fechaVencStr = `${dia}/${mes}/${anio}`;
            const diffDias = (fechaVen - hoy) / (1000 * 60 * 60 * 24);
            let estado = 'Vigente';
            if (diffDias < 0) estado = 'VENCIDO';
            else if (diffDias <= 60) estado = `Por vencer (${Math.round(diffDias)} d)`;
            return [producto, fechaVencStr, String(cantidad), estado];
        });
        doc.autoTable({
            startY: 38,
            head: [['Producto', 'Vencimiento', 'Cantidad', 'Estado']],
            body: body,
            theme: 'grid',
            styles: { fontSize: 9, cellPadding: 2.5 },
            headStyles: { fillColor: [230, 126, 34], textColor: 255, fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [254, 249, 230] },
            columnStyles: { 0: { cellWidth: 'auto' }, 1: { cellWidth: 30, halign: 'center' }, 2: { cellWidth: 25, halign: 'center' }, 3: { cellWidth: 40, halign: 'center' } },
            margin: { left: 14, right: 14 },
            didParseCell: function (data) {
                if (data.section === 'body' && data.column.index === 3) {
                    const estado = data.cell.raw;
                    if (estado === 'VENCIDO') { data.cell.styles.textColor = [231, 76, 60]; data.cell.styles.fontStyle = 'bold'; }
                    else if (estado.startsWith('Por vencer')) { data.cell.styles.textColor = [243, 156, 18]; data.cell.styles.fontStyle = 'bold'; }
                    else { data.cell.styles.textColor = [46, 204, 113]; }
                }
            },
            didDrawPage: function () {
                const pageCount = doc.internal.getNumberOfPages();
                doc.setFontSize(8); doc.setTextColor(150);
                doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
            }
        });
        doc.save(`Quimicos_Aromas_${new Date().toISOString().split('T')[0]}.pdf`);
    }

    async function descargarPDFEPP() {
        if (typeof window.jspdf === 'undefined') { Swal.fire('Error', 'La librería PDF no está cargada', 'error'); return; }
        if (productosEPP.length === 0) { Swal.fire('Sin datos', 'No hay productos EPP para exportar', 'info'); return; }
        const categoriasFiltradas = productosEPP
            .map(cat => ({ nombre: cat.nombre, productos: cat.productos.filter(p => p.cantidadClass !== 'ilimitado') }))
            .filter(cat => cat.productos.length > 0);
        if (categoriasFiltradas.length === 0) { Swal.fire('Sin datos', 'No hay productos para exportar (solo hay productos no medibles)', 'info'); return; }
        showLoading();
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            doc.setFillColor(108, 52, 131); doc.rect(0, 0, pageWidth, 25, 'F');
            doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont('helvetica', 'bold');
            doc.text('Pisos Brillantes', pageWidth / 2, 12, { align: 'center' });
            doc.setFontSize(11); doc.setFont('helvetica', 'normal');
            doc.text('Inventario EPP + Botiquín', pageWidth / 2, 20, { align: 'center' });
            doc.setTextColor(100, 100, 100); doc.setFontSize(9);
            const fechaStr = new Date().toLocaleString('es-MX');
            doc.text(`Generado: ${fechaStr}`, pageWidth - 14, 32, { align: 'right' });
            let startY = 38;
            const imagenesCache = {};
            const tareasCarga = [];
            categoriasFiltradas.forEach(cat => {
                cat.productos.forEach(p => {
                    if (p.imagen && !(p.imagen in imagenesCache)) {
                        imagenesCache[p.imagen] = null;
                        tareasCarga.push(cargarImagenComoDataURL(p.imagen).then(d => { imagenesCache[p.imagen] = d; }).catch(() => { imagenesCache[p.imagen] = null; }));
                    }
                });
            });
            await Promise.all(tareasCarga);
            for (const categoria of categoriasFiltradas) {
                if (startY > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); startY = 20; }
                doc.setFillColor(155, 89, 182);
                doc.rect(14, startY, pageWidth - 28, 8, 'F');
                doc.setTextColor(255, 255, 255); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
                doc.text(categoria.nombre, 16, startY + 5.5);
                startY += 10;
                const body = categoria.productos.map(p => ['', p.nombre, String(p.cantidadDisplay)]);
                doc.autoTable({
                    startY: startY,
                    head: [['Imagen', 'Producto', 'Cantidad']],
                    body: body,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 2.5, minCellHeight: 14 },
                    headStyles: { fillColor: [108, 52, 131], textColor: 255, fontStyle: 'bold' },
                    alternateRowStyles: { fillColor: [244, 236, 247] },
                    columnStyles: { 0: { cellWidth: 16, halign: 'center' }, 1: { cellWidth: 'auto' }, 2: { cellWidth: 35, halign: 'center' } },
                    margin: { left: 14, right: 14 },
                    didDrawCell: function (data) {
                        if (data.section !== 'body' || data.column.index !== 0) return;
                        const nombreProducto = data.row.raw[1];
                        const producto = categoria.productos.find(p => p.nombre === nombreProducto);
                        if (!producto || !producto.imagen || !imagenesCache[producto.imagen]) return;
                        try {
                            const imgData = imagenesCache[producto.imagen];
                            const cell = data.cell;
                            const padding = 1.5;
                            const maxW = cell.width - padding * 2;
                            const maxH = cell.height - padding * 2;
                            const imgProps = doc.getImageProperties(imgData);
                            const ratio = imgProps.width / imgProps.height;
                            let drawW = maxW, drawH = drawW / ratio;
                            if (drawH > maxH) { drawH = maxH; drawW = drawH * ratio; }
                            const x = cell.x + (cell.width - drawW) / 2;
                            const y = cell.y + (cell.height - drawH) / 2;
                            doc.addImage(imgData, 'PNG', x, y, drawW, drawH);
                        } catch (e) { /* silencioso */ }
                    },
                    didDrawPage: function () {
                        const pageCount = doc.internal.getNumberOfPages();
                        doc.setFontSize(8); doc.setTextColor(150);
                        doc.text(`Página ${doc.internal.getCurrentPageInfo().pageNumber} de ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
                    }
                });
                startY = doc.lastAutoTable.finalY + 8;
            }
            doc.save(`Inventario_EPP_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error('Error generando PDF EPP:', error);
            Swal.fire('Error', 'No se pudo generar el PDF: ' + error.message, 'error');
        } finally { hideLoading(); }
    }

    // =========================================================================
    // HELPERS
    // =========================================================================
    function escapeHTML(str) {
        if (!str) return '';
        return String(str).replace(/[&<>"']/g, function(m) {
            if (m === '&') return '&amp;';
            if (m === '<') return '&lt;';
            if (m === '>') return '&gt;';
            if (m === '"') return '&quot;';
            if (m === "'") return '&#39;';
            return m;
        });
    }
    function escapeAttr(s) {
        if (!s) return '';
        return String(s).replace(/['"\\]/g, '\\$&');
    }

    function showLoading() {
        document.getElementById('loadingMessage').innerHTML = '<p>Por favor espera un momento...</p>';
        document.getElementById('overlay').style.display = 'flex';
    }
    function hideLoading() {
        document.getElementById('overlay').style.display = 'none';
    }

    // =========================================================================
    // INICIALIZACIÓN
    // =========================================================================
    $(document).ready(async function() {
        showLoading();
        try {
            await Promise.allSettled([
                cargarInventarioGeneral(),
                cargarInventarioAreas(),
                cargarInventarioEPP(),
                cargarInventarioMaquinas(),
                cargarInventarioQuimicos(),
                cargarFallas()
            ]);

            const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
            const selMes = document.getElementById('filtroMesHistorial');
            if (selMes) {
                selMes.innerHTML = '<option value="todos">Mes</option>';
                meses.forEach((m, i) => {
                    const option = document.createElement('option');
                    option.value = String(i + 1).padStart(2, '0');
                    option.textContent = m;
                    selMes.appendChild(option);
                });
            }

            ['filtroTipoHistorial', 'filtroMesHistorial', 'filtroAnioHistorial', 'filtroProductoHistorial'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', aplicarFiltrosHistorial);
            });

            ['filtroMesMant', 'filtroAnioMant', 'filtroTipoMant', 'filtroTextoMant'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', aplicarFiltrosMantenimiento);
            });

            ['filtroMesEPP', 'filtroAnioEPP', 'filtroColaboradorEPP', 'filtroTextoEPP'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', aplicarFiltrosEPP);
            });

            // Listeners de filtros de fallas (idénticos a Revisión & Mantenimiento de Máquinas)
            ['filtroCategoriaFallas', 'filtroTextoFallas'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', aplicarFiltrosFallas);
            });

            // Abrir pestaña/subpestaña directa si viene por parámetro (?tab=areas / ?seccion=...)
            try {
                const params = new URLSearchParams(window.location.search);
                const tabParam = (params.get('tab') || '').toLowerCase();
                const seccionParam = (params.get('seccion') || '').toLowerCase();
                if (['inventario', 'epp', 'maquinas', 'quimicos'].includes(seccionParam)) {
                    cambiarSeccion(seccionParam);
                }
                if (tabParam === 'areas') {
                    cambiarSeccion('inventario');
                    cambiarSubSeccionInventario('areas');
                } else if (tabParam === 'fallas') {
                    cambiarSeccion('maquinas');
                    cambiarSubSeccionMaquinas('fallas');
                } else if (tabParam === 'mantenimiento') {
                    cambiarSeccion('maquinas');
                    cambiarSubSeccionMaquinas('historial');
                }
            } catch {}

        } catch (error) {
            console.error('Error al cargar los datos:', error);
        } finally {
            hideLoading();
        }
    });
