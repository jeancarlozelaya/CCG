        // ==================== DEFINICIÓN EXACTA DEL LIBRO "REVISIÓN DE BITÁCORAS" ====================
        const COLUMNAS_EDIFICIOS = [
            { col: 'C', nombre: 'Baños Comunes',       headerHtml: 'Baños<br>Comunes' },
            { col: 'D', nombre: 'Profundo Baños',      headerHtml: 'Profundo<br>Baños' },
            { col: 'E', nombre: 'Baños Privados',      headerHtml: 'Baños<br>Privados' },
            { col: 'F', nombre: 'Oficinas',            headerHtml: 'Oficinas' },
            { col: 'G', nombre: 'Sala de Juntas',      headerHtml: 'Sala de<br>Juntas' },
            { col: 'H', nombre: 'Aspirado',            headerHtml: 'Aspirado' },
            { col: 'I', nombre: 'Atención al Público', headerHtml: 'Atención<br>al Público' }
        ];

        const ESTRUCTURA_HOJAS = {
            'CBA': {
                tipo: 'matriz',
                nombre: 'CBA',
                filas: [
                    { nivel: 'Mezanine', filaExcel: 2, noAplica: ['D', 'E', 'F', 'G', 'H'] },
                    { nivel: '0',        filaExcel: 3, noAplica: ['E', 'G', 'H'] },
                    { nivel: '1',        filaExcel: 4, noAplica: ['E', 'G', 'I'] },
                    { nivel: '2',        filaExcel: 5, noAplica: ['G', 'I'] },
                    { nivel: '3',        filaExcel: 6, noAplica: ['G', 'I'] },
                    { nivel: '4',        filaExcel: 7, noAplica: ['E', 'G', 'I'] },
                    { nivel: '5',        filaExcel: 8, noAplica: ['E', 'G', 'I'] }
                ]
            },
            'CBB': {
                tipo: 'matriz',
                nombre: 'CBB',
                filas: [
                    { nivel: '0',  filaExcel: 2,  noAplica: ['E', 'G'] },
                    { nivel: 'IP', filaExcel: 3,  noAplica: ['D', 'E', 'F', 'G', 'H', 'I'] },
                    { nivel: '1',  filaExcel: 4,  noAplica: ['G', 'I'] },
                    { nivel: '2',  filaExcel: 5,  noAplica: ['G', 'I'] },
                    { nivel: '3',  filaExcel: 6,  noAplica: ['G', 'I'] },
                    { nivel: '4',  filaExcel: 7,  noAplica: ['G', 'I'] },
                    { nivel: '5',  filaExcel: 8,  noAplica: ['I'] },
                    { nivel: '6',  filaExcel: 9,  noAplica: ['G', 'I'] },
                    { nivel: '7',  filaExcel: 10, noAplica: ['G', 'I'] }
                ]
            },
            'CBC': {
                tipo: 'matriz',
                nombre: 'CBC',
                filas: [
                    { nivel: '0',          filaExcel: 2,  noAplica: ['E', 'G'] },
                    { nivel: 'Extranj.',   filaExcel: 3,  noAplica: ['D', 'E', 'F', 'G', 'H', 'I'] },
                    { nivel: 'Periodismo', filaExcel: 4,  noAplica: ['C', 'D', 'F', 'G', 'H', 'I'] },
                    { nivel: '1',          filaExcel: 5,  noAplica: ['E', 'G', 'I'] },
                    { nivel: '2',          filaExcel: 6,  noAplica: ['E', 'G', 'I'] },
                    { nivel: '3',          filaExcel: 7,  noAplica: ['G', 'I'] },
                    { nivel: '4',          filaExcel: 8,  noAplica: ['G', 'I'] },
                    { nivel: '5',          filaExcel: 9,  noAplica: ['G', 'I'] },
                    { nivel: '6',          filaExcel: 10, noAplica: ['G', 'I'] },
                    { nivel: '7',          filaExcel: 11, noAplica: ['I'] }
                ]
            },
            'Torre #1': {
                tipo: 'matriz',
                nombre: 'Torre #1',
                filas: [
                    { nivel: '0',  filaExcel: 2,  noAplica: ['E', 'F', 'G', 'H'] },
                    { nivel: '1',  filaExcel: 3,  noAplica: ['G', 'I'] },
                    { nivel: '2',  filaExcel: 4,  noAplica: ['E', 'G', 'I'] },
                    { nivel: '3',  filaExcel: 5,  noAplica: ['E', 'G', 'I'] },
                    { nivel: '4',  filaExcel: 6,  noAplica: ['E', 'I'] },
                    { nivel: '5',  filaExcel: 7,  noAplica: ['G', 'I'] },
                    { nivel: '6',  filaExcel: 8,  noAplica: ['G', 'I'] },
                    { nivel: '7',  filaExcel: 9,  noAplica: ['G', 'I'] },
                    { nivel: '8',  filaExcel: 10, noAplica: ['G', 'I'] },
                    { nivel: '9',  filaExcel: 11, noAplica: ['G', 'I'] },
                    { nivel: '10', filaExcel: 12, noAplica: ['I'] },
                    { nivel: '11', filaExcel: 13, noAplica: ['G', 'I'] },
                    { nivel: '12', filaExcel: 14, noAplica: ['G', 'I'] },
                    { nivel: '13', filaExcel: 15, noAplica: ['I'] },
                    { nivel: '14', filaExcel: 16, noAplica: ['G', 'I'] },
                    { nivel: '15', filaExcel: 17, noAplica: ['E', 'G', 'I'] },
                    { nivel: '16', filaExcel: 18, noAplica: ['G', 'I'] },
                    { nivel: '17', filaExcel: 19, noAplica: ['G', 'I'] },
                    { nivel: '18', filaExcel: 20, noAplica: ['I'] },
                    { nivel: '19', filaExcel: 21, noAplica: ['G', 'I'] },
                    { nivel: '20', filaExcel: 22, noAplica: ['E', 'G', 'I'] },
                    { nivel: '21', filaExcel: 23, noAplica: ['G', 'I'] },
                    { nivel: '22', filaExcel: 24, noAplica: ['G', 'I'] },
                    { nivel: '23', filaExcel: 25, noAplica: ['E', 'I'] }
                ]
            },
            'Torre #2': {
                tipo: 'matriz',
                nombre: 'Torre #2',
                filas: [
                    { nivel: '0',  filaExcel: 2,  noAplica: ['E', 'F', 'G', 'H'] },
                    { nivel: '1',  filaExcel: 3,  noAplica: ['G', 'I'] },
                    { nivel: '2',  filaExcel: 4,  noAplica: ['G', 'I'] },
                    { nivel: '3',  filaExcel: 5,  noAplica: ['G', 'I'] },
                    { nivel: '4',  filaExcel: 6,  noAplica: ['G', 'I'] },
                    { nivel: '5',  filaExcel: 7,  noAplica: ['E', 'G', 'I'] },
                    { nivel: '6',  filaExcel: 8,  noAplica: ['E', 'G', 'I'] },
                    { nivel: '7',  filaExcel: 9,  noAplica: ['G', 'I'] },
                    { nivel: '8',  filaExcel: 10, noAplica: ['G', 'I'] },
                    { nivel: '9',  filaExcel: 11, noAplica: ['G', 'I'] },
                    { nivel: '10', filaExcel: 12, noAplica: ['G', 'I'] },
                    { nivel: '11', filaExcel: 13, noAplica: ['G', 'I'] },
                    { nivel: '12', filaExcel: 14, noAplica: ['I'] },
                    { nivel: '13', filaExcel: 15, noAplica: ['G', 'I'] },
                    { nivel: '14', filaExcel: 16, noAplica: ['G', 'I'] },
                    { nivel: '15', filaExcel: 17, noAplica: ['G', 'I'] },
                    { nivel: '16', filaExcel: 18, noAplica: ['G', 'I'] },
                    { nivel: '17', filaExcel: 19, noAplica: ['G', 'I'] },
                    { nivel: '18', filaExcel: 20, noAplica: ['E', 'G', 'I'] },
                    { nivel: '19', filaExcel: 21, noAplica: ['G', 'I'] },
                    { nivel: '20', filaExcel: 22, noAplica: ['G', 'I'] },
                    { nivel: '21', filaExcel: 23, noAplica: ['G', 'I'] },
                    { nivel: '22', filaExcel: 24, noAplica: ['G', 'I'] },
                    { nivel: '23', filaExcel: 25, noAplica: ['G', 'I'] },
                    { nivel: '24', filaExcel: 26, noAplica: ['G', 'I'] }
                ]
            },
            'Sótanos': {
                tipo: 'grupos',
                nombre: 'Sótanos',
                grupos: [
                    {
                        titulo: 'Sótano #0',
                        subitems: [
                            { etiqueta: 'Baño B', repasoCol: 'B', profundoCol: 'C' },
                            { etiqueta: 'Baño D', repasoCol: 'D', profundoCol: 'E' }
                        ]
                    },
                    {
                        titulo: 'Sótano #1',
                        subitems: [
                            { etiqueta: 'Baño A', repasoCol: 'G', profundoCol: 'H' },
                            { etiqueta: 'Baño C', repasoCol: 'I', profundoCol: 'J' },
                            { etiqueta: 'Baño H', repasoCol: 'K', profundoCol: 'L' }
                        ]
                    },
                    {
                        titulo: 'Sótano #2',
                        subitems: [
                            { etiqueta: 'Baño C', repasoCol: 'N', profundoCol: 'O' },
                            { etiqueta: 'Baño H', repasoCol: 'P', profundoCol: 'Q' }
                        ]
                    },
                    {
                        titulo: 'Sótano #3',
                        subitems: [
                            { etiqueta: 'Baño C', repasoCol: 'S', profundoCol: 'T' },
                            { etiqueta: 'Baño H', repasoCol: 'U', profundoCol: 'V' }
                        ]
                    },
                    {
                        titulo: 'Sótano #4',
                        subitems: [
                            { etiqueta: 'Baño C', repasoCol: 'X', profundoCol: 'Y' }
                        ]
                    }
                ]
            },
            'Elevadores': {
                tipo: 'grupos',
                nombre: 'Elevadores',
                grupos: [
                    { titulo: 'L1 - L10',  subitems: [{ etiqueta: 'Estado', repasoCol: 'B', profundoCol: 'C' }] },
                    { titulo: 'L11 - L20', subitems: [{ etiqueta: 'Estado', repasoCol: 'E', profundoCol: 'F' }] },
                    { titulo: 'L21 - L24', subitems: [{ etiqueta: 'Estado', repasoCol: 'H', profundoCol: 'I' }] },
                    { titulo: 'L25 - L30', subitems: [{ etiqueta: 'Estado', repasoCol: 'K', profundoCol: 'L' }] },
                    { titulo: 'L31 - L35', subitems: [{ etiqueta: 'Estado', repasoCol: 'N', profundoCol: 'O' }] },
                    { titulo: 'L40 - L42', subitems: [{ etiqueta: 'Estado', repasoCol: 'Q', profundoCol: 'R' }] },
                    { titulo: 'L43 - L45', subitems: [{ etiqueta: 'Estado', repasoCol: 'T', profundoCol: 'U' }] },
                    { titulo: 'L46',       subitems: [{ etiqueta: 'Estado', repasoCol: 'W', profundoCol: 'X' }] },
                    { titulo: 'L47',       subitems: [{ etiqueta: 'Estado', repasoCol: 'Z', profundoCol: 'AA' }] }
                ]
            },
            'Plazas & Exteriores': {
                tipo: 'items_simples',
                nombre: 'Plazas & Exteriores',
                items: [
                    { col: 'B', nombre: 'Plazas', icono: 'fa-tree' },
                    { col: 'C', nombre: 'Exteriores', icono: 'fa-road' }
                ]
            }
        };

        const ORDEN_HOJAS = [
            'CBA', 'CBB', 'CBC', 'Torre #1', 'Torre #2',
            'Sótanos', 'Elevadores', 'Plazas & Exteriores'
        ];

        // ==================== MOTOR INDEXEDDB PARA BITÁCORAS ====================
        const BITACORA_DB_NAME = 'PisosBrillantesBitacorasDB';
        const BITACORA_DB_VERSION = 1;
        const STORE_SEMANAS = 'semanas';
        const STORE_META = 'meta';

        const BITACORA_DB = {
            _promise: null,
            abrir() {
                if (this._promise) return this._promise;
                this._promise = new Promise((resolve, reject) => {
                    const req = indexedDB.open(BITACORA_DB_NAME, BITACORA_DB_VERSION);
                    req.onupgradeneeded = (e) => {
                        const db = e.target.result;
                        if (!db.objectStoreNames.contains(STORE_SEMANAS)) {
                            db.createObjectStore(STORE_SEMANAS, { keyPath: 'semana' });
                        }
                        if (!db.objectStoreNames.contains(STORE_META)) {
                            db.createObjectStore(STORE_META, { keyPath: 'clave' });
                        }
                    };
                    req.onsuccess = (e) => resolve(e.target.result);
                    req.onerror = (e) => reject(e.target.error);
                });
                return this._promise;
            },

            async obtenerTodasSemanas() {
                const db = await this.abrir();
                return new Promise((resolve, reject) => {
                    const tx = db.transaction([STORE_SEMANAS], 'readonly');
                    const req = tx.objectStore(STORE_SEMANAS).getAll();
                    req.onsuccess = () => {
                        const lista = (req.result || []).sort((a, b) => Number(a.semana) - Number(b.semana));
                        resolve(lista);
                    };
                    req.onerror = () => reject(req.error);
                });
            },

            async guardarSemana(regSemana) {
                const db = await this.abrir();
                return new Promise((resolve, reject) => {
                    const tx = db.transaction([STORE_SEMANAS], 'readwrite');
                    const req = tx.objectStore(STORE_SEMANAS).put(regSemana);
                    req.onsuccess = () => resolve(regSemana);
                    req.onerror = () => reject(req.error);
                });
            },

            async eliminarSemana(numSemana) {
                const db = await this.abrir();
                return new Promise((resolve, reject) => {
                    const tx = db.transaction([STORE_SEMANAS], 'readwrite');
                    const req = tx.objectStore(STORE_SEMANAS).delete(Number(numSemana));
                    req.onsuccess = () => resolve();
                    req.onerror = () => reject(req.error);
                });
            },

            async guardarMeta(clave, valor) {
                const db = await this.abrir();
                return new Promise((resolve, reject) => {
                    const tx = db.transaction([STORE_META], 'readwrite');
                    const req = tx.objectStore(STORE_META).put({ clave, valor });
                    req.onsuccess = () => resolve();
                    req.onerror = () => reject(req.error);
                });
            },

            async obtenerMeta(clave) {
                const db = await this.abrir();
                return new Promise((resolve, reject) => {
                    const tx = db.transaction([STORE_META], 'readonly');
                    const req = tx.objectStore(STORE_META).get(clave);
                    req.onsuccess = () => resolve(req.result ? req.result.valor : null);
                    req.onerror = () => reject(req.error);
                });
            }
        };

        // ==================== ESTADO DE LA APLICACIÓN ====================
        let semanasCache = [];
        let semanaActualNum = 1;
        let hojaActual = 'CBA';
        let modoVistaMatriz = window.innerWidth <= 768 ? 'tarjetas' : 'tabla';
        let vistaManualElegida = false;
        let obsTimer = null;

        document.addEventListener('DOMContentLoaded', async () => {
            actualizarOffsetHeader();
            await inicializarAplicacion();
            configurarEventos();
        });

        function actualizarOffsetHeader() {
            const headerEl = document.getElementById('pb-sticky-header');
            if (!headerEl) return;
            const h = headerEl.getBoundingClientRect().height;
            document.documentElement.style.setProperty('--pb-header-height', h + 'px');
        }

        function crearObjetoSemanaVacio(numSemana) {
            return {
                semana: Number(numSemana),
                datos: {
                    'CBA': {},
                    'CBB': {},
                    'CBC': {},
                    'Torre #1': {},
                    'Torre #2': {},
                    'Sótanos': {},
                    'Elevadores': {},
                    'Plazas & Exteriores': {}
                },
                observaciones: {},
                updatedAt: new Date().toISOString()
            };
        }

        async function inicializarAplicacion() {
            semanasCache = await BITACORA_DB.obtenerTodasSemanas();
            if (semanasCache.length === 0) {
                const sem1 = crearObjetoSemanaVacio(1);
                await BITACORA_DB.guardarSemana(sem1);
                semanasCache = [sem1];
            }

            const ultimaSem = await BITACORA_DB.obtenerMeta('ultimaSemana');
            const existeUltima = semanasCache.some(s => s.semana === Number(ultimaSem));
            semanaActualNum = existeUltima ? Number(ultimaSem) : semanasCache[semanasCache.length - 1].semana;

            const ultimaHoja = await BITACORA_DB.obtenerMeta('ultimaHoja');
            if (ultimaHoja && ESTRUCTURA_HOJAS[ultimaHoja]) {
                hojaActual = ultimaHoja;
            }

            renderSelectorSemanas();
            renderTabsHojas();
            renderHojaActual();
        }

        function obtenerSemanaActual() {
            let sem = semanasCache.find(s => s.semana === Number(semanaActualNum));
            if (!sem) {
                sem = crearObjetoSemanaVacio(semanaActualNum);
                semanasCache.push(sem);
            }
            if (!sem.datos) sem.datos = {};
            if (!sem.datos[hojaActual]) sem.datos[hojaActual] = {};
            return sem;
        }

        function obtenerClavesAplicablesHoja(nombreHoja) {
            const def = ESTRUCTURA_HOJAS[nombreHoja];
            const claves = [];
            if (def.tipo === 'matriz') {
                def.filas.forEach(f => {
                    COLUMNAS_EDIFICIOS.forEach(c => {
                        if (!f.noAplica.includes(c.col)) {
                            claves.push(`${f.nivel}|${c.col}`);
                        }
                    });
                });
            } else if (def.tipo === 'grupos') {
                def.grupos.forEach(g => {
                    g.subitems.forEach(sub => {
                        claves.push(`${g.titulo}|${sub.repasoCol}`);
                        claves.push(`${g.titulo}|${sub.profundoCol}`);
                    });
                });
            } else if (def.tipo === 'items_simples') {
                def.items.forEach(it => {
                    claves.push(`general|${it.col}`);
                });
            }
            return claves;
        }

        function calcularProgresoHoja(semObj, nombreHoja) {
            const claves = obtenerClavesAplicablesHoja(nombreHoja);
            const mapa = (semObj.datos && semObj.datos[nombreHoja]) ? semObj.datos[nombreHoja] : {};
            let revisadas = 0;
            let completas = 0;
            let faltas = 0;
            claves.forEach(k => {
                const v = mapa[k] || '';
                if (v === '✓') {
                    revisadas++;
                    completas++;
                } else if (v === '✗') {
                    revisadas++;
                    faltas++;
                }
            });
            return {
                total: claves.length,
                revisadas,
                completas,
                faltas,
                pendientes: claves.length - revisadas,
                porcentaje: claves.length > 0 ? Math.round((revisadas / claves.length) * 100) : 0
            };
        }

        async function guardarSemanaEnIndexedDB() {
            const sem = obtenerSemanaActual();
            sem.updatedAt = new Date().toISOString();
            await BITACORA_DB.guardarSemana(sem);
            actualizarResumenYBadges();
        }

        function renderSelectorSemanas() {
            const select = document.getElementById('select-semana');
            select.innerHTML = '';
            semanasCache
                .sort((a, b) => Number(a.semana) - Number(b.semana))
                .forEach(s => {
                    const opt = document.createElement('option');
                    opt.value = s.semana;
                    opt.textContent = `Semana ${s.semana}`;
                    if (Number(s.semana) === Number(semanaActualNum)) opt.selected = true;
                    select.appendChild(opt);
                });
        }

        function renderTabsHojas() {
            const bar = document.getElementById('sheet-tabs-bar');
            const sem = obtenerSemanaActual();
            bar.innerHTML = '';

            ORDEN_HOJAS.forEach(nombre => {
                const prog = calcularProgresoHoja(sem, nombre);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'sheet-tab-btn' + (hojaActual === nombre ? ' active' : '');
                btn.dataset.hoja = nombre;

                const completo = prog.total > 0 && prog.revisadas === prog.total;
                btn.innerHTML = `
                    <span>${nombre}</span>
                    <span class="tab-mini-badge ${completo ? 'complete' : ''}">${prog.revisadas}/${prog.total}</span>
                `;
                btn.addEventListener('click', async () => {
                    hojaActual = nombre;
                    await BITACORA_DB.guardarMeta('ultimaHoja', hojaActual);
                    renderTabsHojas();
                    renderHojaActual();
                });
                bar.appendChild(btn);
            });
        }

        function actualizarResumenYBadges() {
            const sem = obtenerSemanaActual();

            let totGlobal = 0;
            let revGlobal = 0;
            ORDEN_HOJAS.forEach(h => {
                const p = calcularProgresoHoja(sem, h);
                totGlobal += p.total;
                revGlobal += p.revisadas;
            });
            const pctGlobal = totGlobal > 0 ? Math.round((revGlobal / totGlobal) * 100) : 0;
            document.getElementById('resumen-global-semana').innerHTML =
                `Avance Semana ${sem.semana}: <strong>${revGlobal} / ${totGlobal}</strong> (${pctGlobal}%)`;

            const pHoja = calcularProgresoHoja(sem, hojaActual);
            document.getElementById('barra-progreso-hoja').style.width = pHoja.porcentaje + '%';
            document.getElementById('texto-progreso-hoja').textContent =
                `${pHoja.revisadas} / ${pHoja.total} revisadas (${pHoja.porcentaje}%)` +
                (pHoja.faltas > 0 ? ` · ${pHoja.faltas} falta(s)` : '');

            document.querySelectorAll('.sheet-tab-btn').forEach(btn => {
                const h = btn.dataset.hoja;
                const p = calcularProgresoHoja(sem, h);
                const badge = btn.querySelector('.tab-mini-badge');
                if (badge) {
                    badge.textContent = `${p.revisadas}/${p.total}`;
                    badge.classList.toggle('complete', p.total > 0 && p.revisadas === p.total);
                }
            });
        }

        function siguienteEstado(valorActual) {
            if (!valorActual) return '✓';
            if (valorActual === '✓') return '✗';
            return '';
        }

        function claseBotonEstado(val) {
            if (val === '✓') return 'estado-ok';
            if (val === '✗') return 'estado-fail';
            return '';
        }

        function textoBotonEstado(val, etiqueta = '') {
            if (val === '✓') return etiqueta ? `${etiqueta}: ✓` : '✓';
            if (val === '✗') return etiqueta ? `${etiqueta}: ✗` : '✗';
            return etiqueta ? `${etiqueta}: —` : '·';
        }

        function actualizarBotonVista() {
            const def = ESTRUCTURA_HOJAS[hojaActual];
            const btnVista = document.getElementById('btn-cambiar-vista');
            if (def.tipo !== 'matriz') {
                btnVista.style.display = 'none';
                return;
            }
            btnVista.style.display = 'inline-flex';
            const txt = document.getElementById('txt-cambiar-vista');
            const ico = btnVista.querySelector('i');
            if (modoVistaMatriz === 'tarjetas') {
                txt.textContent = 'Vista Tabla';
                ico.className = 'fas fa-table me-1';
            } else {
                txt.textContent = 'Vista Tarjetas';
                ico.className = 'fas fa-th-large me-1';
            }
        }

        function renderHojaActual() {
            const sem = obtenerSemanaActual();
            const def = ESTRUCTURA_HOJAS[hojaActual];
            const mapa = (sem.datos && sem.datos[hojaActual]) ? sem.datos[hojaActual] : {};
            const cont = document.getElementById('contenedor-hoja');

            document.getElementById('titulo-hoja-actual').textContent = `${def.nombre} — Semana ${sem.semana}`;
            document.getElementById('obs-hoja-nombre').textContent = def.nombre;
            document.getElementById('obs-semana-nombre').textContent = `Semana ${sem.semana}`;
            document.getElementById('observaciones-hoja').value = (sem.observaciones && sem.observaciones[hojaActual]) || '';
            actualizarBotonVista();

            if (def.tipo === 'matriz') {
                if (modoVistaMatriz === 'tarjetas') {
                    let html = `<div class="niveles-cards-grid">`;
                    def.filas.forEach(f => {
                        const colsAplicables = COLUMNAS_EDIFICIOS.filter(c => !f.noAplica.includes(c.col));
                        html += `
                            <div class="nivel-card">
                                <div class="nivel-card-header">
                                    <span><i class="fas fa-building me-2"></i>Nivel ${f.nivel}</span>
                                    <button type="button" class="btn btn-sm btn-light py-0 px-2 btn-row-check" data-nivel="${f.nivel}" title="Marcar / desmarcar nivel ✓" style="width:auto;height:24px;">
                                        <i class="fas fa-check text-success"></i>
                                    </button>
                                </div>
                                <div class="nivel-card-body">`;

                        colsAplicables.forEach(c => {
                            const key = `${f.nivel}|${c.col}`;
                            const val = mapa[key] || '';
                            html += `
                                <div class="nivel-bitacora-tile">
                                    <span class="nivel-bitacora-label" title="${c.nombre}">${c.nombre}</span>
                                    <button type="button" class="celda-btn ${claseBotonEstado(val)}" data-key="${key}">
                                        ${textoBotonEstado(val)}
                                    </button>
                                </div>`;
                        });

                        html += `</div></div>`;
                    });
                    html += `</div>`;
                    cont.innerHTML = html;
                } else {
                    let html = `
                        <div class="bitacora-table-wrap">
                            <table class="bitacora-table">
                                <thead>
                                    <tr>
                                        <th class="col-nivel-head">Nivel</th>
                                        ${COLUMNAS_EDIFICIOS.map(c => `<th title="${c.nombre}">${c.headerHtml}</th>`).join('')}
                                    </tr>
                                </thead>
                                <tbody>`;

                    def.filas.forEach(f => {
                        html += `<tr>
                            <td class="col-nivel">
                                <div class="nivel-cell-inner">
                                    <span>${f.nivel}</span>
                                    <button type="button" class="btn-row-check" data-nivel="${f.nivel}" title="Marcar / desmarcar toda la fila">
                                        <i class="fas fa-check"></i>
                                    </button>
                                </div>
                            </td>`;

                        COLUMNAS_EDIFICIOS.forEach(c => {
                            if (f.noAplica.includes(c.col)) {
                                html += `<td class="celda-no-aplica" title="No aplica">-</td>`;
                            } else {
                                const key = `${f.nivel}|${c.col}`;
                                const val = mapa[key] || '';
                                html += `
                                    <td>
                                        <button type="button"
                                                class="celda-btn ${claseBotonEstado(val)}"
                                                data-key="${key}">
                                            ${textoBotonEstado(val)}
                                        </button>
                                    </td>`;
                            }
                        });
                        html += `</tr>`;
                    });

                    html += `</tbody></table></div>`;
                    cont.innerHTML = html;
                }
            } else if (def.tipo === 'grupos') {
                let html = `<div class="grupos-grid">`;
                def.grupos.forEach(g => {
                    html += `
                        <div class="grupo-card">
                            <div class="grupo-card-header">
                                <span><i class="fas fa-layer-group me-2"></i>${g.titulo}</span>
                                <button type="button" class="btn btn-sm btn-light py-0 px-2 btn-grupo-check" data-grupo="${g.titulo}" title="Marcar grupo ✓" style="font-size:0.75rem;">
                                    <i class="fas fa-check text-success"></i>
                                </button>
                            </div>
                            <div class="grupo-card-body">`;

                    g.subitems.forEach(sub => {
                        const kRep = `${g.titulo}|${sub.repasoCol}`;
                        const kProf = `${g.titulo}|${sub.profundoCol}`;
                        const vRep = mapa[kRep] || '';
                        const vProf = mapa[kProf] || '';

                        html += `
                            <div class="subitem-row">
                                <span class="subitem-label">${sub.etiqueta}</span>
                                <div class="subitem-actions">
                                    <button type="button"
                                            class="celda-btn ${claseBotonEstado(vRep)}"
                                            data-key="${kRep}"
                                            data-etiqueta="Repaso">
                                        ${textoBotonEstado(vRep, 'Repaso')}
                                    </button>
                                    <button type="button"
                                            class="celda-btn ${claseBotonEstado(vProf)}"
                                            data-key="${kProf}"
                                            data-etiqueta="Profundo">
                                        ${textoBotonEstado(vProf, 'Profundo')}
                                    </button>
                                </div>
                            </div>`;
                    });

                    html += `</div></div>`;
                });
                html += `</div>`;
                cont.innerHTML = html;
            } else if (def.tipo === 'items_simples') {
                let html = `<div class="plazas-grid">`;
                def.items.forEach(it => {
                    const key = `general|${it.col}`;
                    const val = mapa[key] || '';
                    html += `
                        <div class="plaza-card">
                            <h6><i class="fas ${it.icono} me-2 text-primary"></i>${it.nombre}</h6>
                            <button type="button"
                                    class="celda-btn ${claseBotonEstado(val)}"
                                    data-key="${key}"
                                    data-etiqueta="${it.nombre}">
                                ${textoBotonEstado(val, it.nombre)}
                            </button>
                        </div>`;
                });
                html += `</div>`;
                cont.innerHTML = html;
            }

            actualizarResumenYBadges();
        }

        // ==================== GENERAR Y COMPARTIR PDF DE LA HOJA ACTUAL ====================
        async function generarYCompartirPDFHojaActual() {
            const sem = obtenerSemanaActual();
            const def = ESTRUCTURA_HOJAS[hojaActual];
            const mapa = (sem.datos && sem.datos[hojaActual]) ? sem.datos[hojaActual] : {};
            const prog = calcularProgresoHoja(sem, hojaActual);
            const obs = (sem.observaciones && sem.observaciones[hojaActual] || '').trim();

            const { jsPDF } = window.jspdf;
            const esLandscape = def.tipo === 'matriz';
            const doc = new jsPDF({
                orientation: esLandscape ? 'landscape' : 'portrait',
                format: 'letter',
                unit: 'mm'
            });

            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 12;

            doc.setFillColor(44, 62, 80);
            doc.rect(0, 0, pageWidth, 24, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.text('PISOS BRILLANTES — REVISIÓN DE BITÁCORAS', pageWidth / 2, 10, { align: 'center' });

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            const fechaHoy = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
            doc.text(`Hoja: ${def.nombre}   |   Semana ${sem.semana}   |   Fecha: ${fechaHoy}`, pageWidth / 2, 18, { align: 'center' });

            doc.setTextColor(44, 62, 80);
            doc.setFontSize(9.5);
            doc.setFont('helvetica', 'bold');
            doc.text(
                `Completas: ${prog.completas}   |   Faltas: ${prog.faltas}   |   Pendientes: ${prog.pendientes}   |   Avance: ${prog.revisadas}/${prog.total} (${prog.porcentaje}%)`,
                margin,
                32
            );

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(100, 100, 100);
            doc.text('Leyenda:  Verde = Completa   |   Rojo = Falta   |   Amarillo (-) = No aplica   |   Blanco (Pend.) = Sin revisar', margin, 37);

            let head = [];
            let body = [];
            const estadosCeldas = [];

            if (def.tipo === 'matriz') {
                head = [['Nivel', ...COLUMNAS_EDIFICIOS.map(c => c.nombre)]];
                def.filas.forEach(f => {
                    const filaTexto = [f.nivel];
                    const filaEstados = [''];
                    COLUMNAS_EDIFICIOS.forEach(c => {
                        if (f.noAplica.includes(c.col)) {
                            filaTexto.push('-');
                            filaEstados.push('-');
                        } else {
                            const v = mapa[`${f.nivel}|${c.col}`] || '';
                            filaTexto.push(v === '' ? 'Pend.' : '');
                            filaEstados.push(v);
                        }
                    });
                    body.push(filaTexto);
                    estadosCeldas.push(filaEstados);
                });
            } else if (def.tipo === 'grupos') {
                head = [[def.nombre === 'Sótanos' ? 'Sótano' : 'Grupo', def.nombre === 'Sótanos' ? 'Baño' : 'Área', 'Repaso', 'Profundo']];
                def.grupos.forEach(g => {
                    g.subitems.forEach(sub => {
                        const vRep = mapa[`${g.titulo}|${sub.repasoCol}`] || '';
                        const vProf = mapa[`${g.titulo}|${sub.profundoCol}`] || '';
                        body.push([
                            g.titulo,
                            sub.etiqueta,
                            vRep === '' ? 'Pend.' : '',
                            vProf === '' ? 'Pend.' : ''
                        ]);
                        estadosCeldas.push(['', '', vRep, vProf]);
                    });
                });
            } else {
                head = [['Área', 'Estado']];
                def.items.forEach(it => {
                    const v = mapa[`general|${it.col}`] || '';
                    body.push([it.nombre, v === '' ? 'Pend.' : '']);
                    estadosCeldas.push(['', v]);
                });
            }

            doc.autoTable({
                startY: 41,
                head: head,
                body: body,
                theme: 'grid',
                margin: { left: margin, right: margin },
                headStyles: {
                    fillColor: [44, 62, 80],
                    textColor: 255,
                    fontStyle: 'bold',
                    halign: 'center',
                    fontSize: esLandscape ? 8.5 : 9.5,
                    cellPadding: 2.5
                },
                styles: {
                    fontSize: esLandscape ? 8 : 9,
                    cellPadding: esLandscape ? 2 : 3,
                    halign: 'center',
                    valign: 'middle',
                    lineColor: [210, 215, 220],
                    lineWidth: 0.2,
                    textColor: [90, 95, 100]
                },
                columnStyles: def.tipo === 'matriz'
                    ? { 0: { halign: 'left', fontStyle: 'bold', fillColor: [248, 249, 250], textColor: [44, 62, 80], cellWidth: 24 } }
                    : (def.tipo === 'grupos'
                        ? { 0: { halign: 'left', fontStyle: 'bold', textColor: [44, 62, 80] }, 1: { halign: 'left', textColor: [44, 62, 80] } }
                        : { 0: { halign: 'left', fontStyle: 'bold', textColor: [44, 62, 80] } }),
                didParseCell: function(data) {
                    if (data.section !== 'body') return;
                    const est = (estadosCeldas[data.row.index] || [])[data.column.index] || '';
                    if (est === '✓') {
                        data.cell.styles.fillColor = [212, 237, 218];
                        data.cell.text = [''];
                    } else if (est === '✗') {
                        data.cell.styles.fillColor = [248, 215, 218];
                        data.cell.text = [''];
                    } else if (est === '-') {
                        data.cell.styles.fillColor = [255, 253, 231];
                        data.cell.styles.textColor = [150, 142, 80];
                        data.cell.styles.fontStyle = 'bold';
                    }
                },
                didDrawCell: function(data) {
                    if (data.section !== 'body') return;
                    const est = (estadosCeldas[data.row.index] || [])[data.column.index] || '';
                    const cx = data.cell.x + data.cell.width / 2;
                    const cy = data.cell.y + data.cell.height / 2;
                    if (est === '✓') {
                        doc.setDrawColor(21, 87, 36);
                        doc.setLineWidth(0.55);
                        doc.line(cx - 2.0, cy + 0.1, cx - 0.5, cy + 1.6);
                        doc.line(cx - 0.5, cy + 1.6, cx + 2.2, cy - 1.6);
                    } else if (est === '✗') {
                        doc.setDrawColor(114, 28, 36);
                        doc.setLineWidth(0.55);
                        doc.line(cx - 1.6, cy - 1.6, cx + 1.6, cy + 1.6);
                        doc.line(cx + 1.6, cy - 1.6, cx - 1.6, cy + 1.6);
                    }
                }
            });

            if (obs) {
                let finalY = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 50) + 8;
                if (finalY > pageHeight - 25) {
                    doc.addPage();
                    finalY = 18;
                }
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(9.5);
                doc.setTextColor(44, 62, 80);
                doc.text('Observaciones:', margin, finalY);

                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9);
                doc.setTextColor(60, 60, 60);
                const lineasObs = doc.splitTextToSize(obs, pageWidth - margin * 2);
                doc.text(lineasObs, margin, finalY + 5);
            }

            const hojaLimpia = def.nombre.replace(/[#&\s]+/g, '_');
            const nombreArchivo = `Bitacora_${hojaLimpia}_Semana_${sem.semana}.pdf`;
            const pdfBlob = doc.output('blob');
            const pdfFile = new File([pdfBlob], nombreArchivo, { type: 'application/pdf' });

            const puedeCompartir = Boolean(navigator.canShare && navigator.canShare({ files: [pdfFile] }));

            Swal.fire({
                title: 'PDF Listo',
                html: `<div style="text-align:center;">
                           <p class="mb-2">Se generó el reporte de <strong>${def.nombre} — Semana ${sem.semana}</strong>.</p>
                           <p class="small text-muted mb-3">Completas: <strong>${prog.completas}</strong> · Faltas: <strong>${prog.faltas}</strong> · Pendientes: <strong>${prog.pendientes}</strong></p>
                           <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
                               ${puedeCompartir ? `<button type="button" id="btn-pdf-share" class="btn btn-primary"><i class="fas fa-share-alt me-1"></i>Compartir</button>` : ''}
                               <button type="button" id="btn-pdf-download" class="btn btn-success"><i class="fas fa-download me-1"></i>Descargar PDF</button>
                           </div>
                       </div>`,
                icon: 'success',
                showConfirmButton: false,
                showCloseButton: true,
                didOpen: () => {
                    const shareBtn = document.getElementById('btn-pdf-share');
                    const downloadBtn = document.getElementById('btn-pdf-download');

                    if (shareBtn) {
                        shareBtn.addEventListener('click', async () => {
                            try {
                                await navigator.share({
                                    files: [pdfFile],
                                    title: `Bitácora ${def.nombre} - Semana ${sem.semana}`,
                                    text: `Revisión de bitácoras: ${def.nombre} (Semana ${sem.semana}).`
                                });
                            } catch (err) {
                                if (err && err.name !== 'AbortError') {
                                    doc.save(nombreArchivo);
                                }
                            }
                        });
                    }

                    if (downloadBtn) {
                        downloadBtn.addEventListener('click', () => {
                            doc.save(nombreArchivo);
                        });
                    }
                }
            });
        }

        function configurarEventos() {
            window.addEventListener('resize', () => {
                actualizarOffsetHeader();
                if (!vistaManualElegida) {
                    const sugerida = window.innerWidth <= 768 ? 'tarjetas' : 'tabla';
                    if (sugerida !== modoVistaMatriz) {
                        modoVistaMatriz = sugerida;
                        if (ESTRUCTURA_HOJAS[hojaActual].tipo === 'matriz') {
                            renderHojaActual();
                        }
                    }
                }
            });

            const cont = document.getElementById('contenedor-hoja');

            // Clic en cualquier celda aplicable
            cont.addEventListener('click', async (e) => {
                const btnCelda = e.target.closest('.celda-btn');
                if (btnCelda) {
                    const key = btnCelda.dataset.key;
                    const etiqueta = btnCelda.dataset.etiqueta || '';
                    const sem = obtenerSemanaActual();
                    if (!sem.datos[hojaActual]) sem.datos[hojaActual] = {};

                    const nuevo = siguienteEstado(sem.datos[hojaActual][key] || '');
                    if (nuevo) sem.datos[hojaActual][key] = nuevo;
                    else delete sem.datos[hojaActual][key];

                    btnCelda.className = `celda-btn ${claseBotonEstado(nuevo)}`;
                    btnCelda.textContent = textoBotonEstado(nuevo, etiqueta);
                    await guardarSemanaEnIndexedDB();
                    return;
                }

                // Botón rápido para marcar/desmarcar toda una fila (nivel)
                const btnRow = e.target.closest('.btn-row-check');
                if (btnRow) {
                    const nivel = btnRow.dataset.nivel;
                    const def = ESTRUCTURA_HOJAS[hojaActual];
                    const fila = def.filas.find(f => f.nivel === nivel);
                    if (!fila) return;

                    const sem = obtenerSemanaActual();
                    if (!sem.datos[hojaActual]) sem.datos[hojaActual] = {};
                    const cols = COLUMNAS_EDIFICIOS.filter(c => !fila.noAplica.includes(c.col));
                    const todasOk = cols.every(c => sem.datos[hojaActual][`${nivel}|${c.col}`] === '✓');

                    cols.forEach(c => {
                        const k = `${nivel}|${c.col}`;
                        if (todasOk) delete sem.datos[hojaActual][k];
                        else sem.datos[hojaActual][k] = '✓';
                    });

                    await guardarSemanaEnIndexedDB();
                    renderHojaActual();
                    return;
                }

                // Botón rápido para marcar/desmarcar todo un grupo (Sótanos / Elevadores)
                const btnGrupo = e.target.closest('.btn-grupo-check');
                if (btnGrupo) {
                    const tituloGrupo = btnGrupo.dataset.grupo;
                    const def = ESTRUCTURA_HOJAS[hojaActual];
                    const grupo = def.grupos.find(g => g.titulo === tituloGrupo);
                    if (!grupo) return;

                    const sem = obtenerSemanaActual();
                    if (!sem.datos[hojaActual]) sem.datos[hojaActual] = {};
                    const claves = [];
                    grupo.subitems.forEach(sub => {
                        claves.push(`${tituloGrupo}|${sub.repasoCol}`, `${tituloGrupo}|${sub.profundoCol}`);
                    });
                    const todasOk = claves.every(k => sem.datos[hojaActual][k] === '✓');

                    claves.forEach(k => {
                        if (todasOk) delete sem.datos[hojaActual][k];
                        else sem.datos[hojaActual][k] = '✓';
                    });

                    await guardarSemanaEnIndexedDB();
                    renderHojaActual();
                }
            });

            // Cambiar semana
            document.getElementById('select-semana').addEventListener('change', async function() {
                semanaActualNum = Number(this.value);
                await BITACORA_DB.guardarMeta('ultimaSemana', semanaActualNum);
                renderTabsHojas();
                renderHojaActual();
            });

            // Nueva semana
            document.getElementById('btn-nueva-semana').addEventListener('click', async () => {
                const maxSem = semanasCache.reduce((m, s) => Math.max(m, Number(s.semana)), 0);
                const sugerida = maxSem + 1;

                const { value: numInput, isConfirmed } = await Swal.fire({
                    title: 'Nueva Semana',
                    input: 'number',
                    inputLabel: 'Número de semana a crear:',
                    inputValue: sugerida,
                    inputAttributes: { min: 1, step: 1 },
                    showCancelButton: true,
                    confirmButtonText: 'Crear semana',
                    cancelButtonText: 'Cancelar',
                    inputValidator: (val) => {
                        const n = parseInt(val, 10);
                        if (!n || n < 1) return 'Ingresa un número de semana válido.';
                        if (semanasCache.some(s => Number(s.semana) === n)) return `La Semana ${n} ya existe.`;
                    }
                });

                if (!isConfirmed) return;
                const nuevaNum = parseInt(numInput, 10);
                const nueva = crearObjetoSemanaVacio(nuevaNum);
                await BITACORA_DB.guardarSemana(nueva);
                semanasCache.push(nueva);
                semanaActualNum = nuevaNum;
                await BITACORA_DB.guardarMeta('ultimaSemana', semanaActualNum);
                renderSelectorSemanas();
                renderTabsHojas();
                renderHojaActual();
            });

            // Eliminar semana actual
            document.getElementById('btn-eliminar-semana').addEventListener('click', async () => {
                if (semanasCache.length <= 1) {
                    return Swal.fire('Aviso', 'Debe permanecer al menos una semana registrada.', 'info');
                }
                const conf = await Swal.fire({
                    title: `¿Eliminar Semana ${semanaActualNum}?`,
                    text: 'Se borrarán los datos locales guardados para esta semana.',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#e74c3c',
                    confirmButtonText: 'Sí, eliminar',
                    cancelButtonText: 'Cancelar'
                });
                if (!conf.isConfirmed) return;

                await BITACORA_DB.eliminarSemana(semanaActualNum);
                semanasCache = semanasCache.filter(s => Number(s.semana) !== Number(semanaActualNum));
                semanaActualNum = semanasCache[semanasCache.length - 1].semana;
                await BITACORA_DB.guardarMeta('ultimaSemana', semanaActualNum);
                renderSelectorSemanas();
                renderTabsHojas();
                renderHojaActual();
            });

            // Cambiar entre vista Tabla y Tarjetas
            document.getElementById('btn-cambiar-vista').addEventListener('click', () => {
                vistaManualElegida = true;
                modoVistaMatriz = modoVistaMatriz === 'tabla' ? 'tarjetas' : 'tabla';
                renderHojaActual();
            });

            // Limpiar hoja actual
            document.getElementById('btn-limpiar-hoja').addEventListener('click', async () => {
                const conf = await Swal.fire({
                    title: `¿Limpiar ${hojaActual}?`,
                    text: `Se borrarán las marcas de ${hojaActual} en la Semana ${semanaActualNum}.`,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#e74c3c',
                    confirmButtonText: 'Sí, limpiar',
                    cancelButtonText: 'Cancelar'
                });
                if (!conf.isConfirmed) return;

                const sem = obtenerSemanaActual();
                sem.datos[hojaActual] = {};
                if (sem.observaciones) delete sem.observaciones[hojaActual];
                await guardarSemanaEnIndexedDB();
                renderHojaActual();
            });

            // Compartir / Descargar PDF de la hoja actual
            document.getElementById('btn-compartir-pdf').addEventListener('click', generarYCompartirPDFHojaActual);

            // Auto-guardado de observaciones con debounce
            document.getElementById('observaciones-hoja').addEventListener('input', function() {
                const texto = this.value;
                clearTimeout(obsTimer);
                obsTimer = setTimeout(async () => {
                    const sem = obtenerSemanaActual();
                    if (!sem.observaciones) sem.observaciones = {};
                    sem.observaciones[hojaActual] = texto;
                    await guardarSemanaEnIndexedDB();
                }, 300);
            });
        }
