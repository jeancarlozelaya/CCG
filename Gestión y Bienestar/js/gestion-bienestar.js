        document.addEventListener('contextmenu', e => e.preventDefault());

        function getCurrentDateInHonduras() {
            return window.PibrisaDate.now();
        }

        function _pbEsc(val) {
            return window.PibrisaSec
                ? window.PibrisaSec.escapeHtml(val)
                : String(val == null ? '' : val).replace(/[&<>"'`]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[ch]));
        }

        function _pbSafeUrl(val) {
            return window.PibrisaSec
                ? window.PibrisaSec.safeUrl(val)
                : (/^(https?:|\.?\.?\/|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(String(val || '').trim()) ? String(val).trim() : '');
        }

        const SUGERENCIA_SCRIPT_URL = window.PIBRISA_ENDPOINTS.BUZON_SUGERENCIAS;
        const PERMISO_SCRIPT_URL = window.PIBRISA_ENDPOINTS.GESTION_PERMISOS;
        const BIRTHDAY_SCRIPT_URL = window.PIBRISA_ENDPOINTS.EMPLEADOS_OBTENER;
        const ENCUESTA_SCRIPT_URL = window.PIBRISA_ENDPOINTS.ENCUESTA_BIENESTAR;        
        const CARNET_SCRIPT_URL = window.PIBRISA_ENDPOINTS.SOLICITUD_CARNETS;

        // ==================== SESIÓN GUARDADA ====================
        const DB_AUTH_NAME = "PibrisaAuthDB";
        const DB_AUTH_VERSION = 1;
        const STORE_AUTH = "sesion";
        const SESSION_KEY = "colaborador_activo";
        const FALLBACK_LS_KEY = "pibrisa_sesion_guardada";
        const ACTIVOS_CACHE_KEY = "pibrisa_activos_cache";

        let usuarioSesion = null;
        let modoEspecialActivo = false;

        function esIdentidadMaestra(val) {
            return window.PibrisaAuth.isMasterIdentity(val);
        }

        function esSesionEspecial(sesion) {
            return window.PibrisaAuth.isMasterSession(sesion);
        }

        const obtenerSesionAuth = () => window.PibrisaAuth.obtenerSesion();

        // ==================== COLABORADORES Y CACHÉ LOCAL ====================
        let nombresColaboradores = [];
        let nombresColaboradoresCompletos = [];
        let datosActivosGlobal = null;
        let cargaActivosPromesa = null;

        function sincronizarListasColaboradores(activos) {
            datosActivosGlobal = activos || [];
            nombresColaboradoresCompletos = datosActivosGlobal;
            nombresColaboradores = datosActivosGlobal.map(p => p.nombre).filter(n => n);
        }

        async function cargarDatosActivos(forzar = false) {
            if (!forzar && Array.isArray(datosActivosGlobal) && datosActivosGlobal.length > 0) {
                return datosActivosGlobal;
            }

            if (!forzar) {
                try {
                    const rawCache = localStorage.getItem(ACTIVOS_CACHE_KEY);
                    if (rawCache) {
                        const cache = JSON.parse(rawCache);
                        if (cache && Array.isArray(cache.activos) && cache.activos.length > 0) {
                            sincronizarListasColaboradores(cache.activos);
                            return datosActivosGlobal;
                        }
                    }
                } catch (e) {}
            }

            if (cargaActivosPromesa) return cargaActivosPromesa;

            const hoyStr = getCurrentDateInHonduras().format('YYYY-MM-DD');

            cargaActivosPromesa = (async () => {
                try {
                    const response = await fetch(BIRTHDAY_SCRIPT_URL + "?seccion=activos&t=" + Date.now());
                    const data = await response.json();
                    if (data.error) throw new Error(data.error);
                    const activos = data.activos || [];
                    sincronizarListasColaboradores(activos);

                    try {
                        localStorage.setItem(ACTIVOS_CACHE_KEY, JSON.stringify({
                            fecha: hoyStr,
                            timestamp: Date.now(),
                            activos: activos
                        }));
                    } catch (e) {}

                    return activos;
                } finally {
                    cargaActivosPromesa = null;
                }
            })();

            return cargaActivosPromesa;
        }

        async function asegurarListaParaAutocomplete(inputSelector) {
            const $input = $(inputSelector);
            if (nombresColaboradores.length === 0) {
                const placeholderOrig = $input.attr('placeholder') || '';
                $input.attr('placeholder', 'Cargando colaboradores...');
                try {
                    await cargarDatosActivos();
                } catch (e) {
                    console.error(e);
                    Swal.fire('Error', 'No se pudieron cargar los colaboradores', 'error');
                } finally {
                    $input.attr('placeholder', placeholderOrig);
                }
            }
        }

        function setColaboradorPorDefectoCampo(tipo) {
            const inputEl = document.getElementById(`${tipo}-nombre`);
            const idEl = document.getElementById(`${tipo}-identidad`);
            const btnCambiar = document.getElementById(`btn-cambiar-${tipo}`);

            if (!inputEl || !idEl) return;

            if (usuarioSesion && usuarioSesion.nombre && usuarioSesion.identidad) {
                inputEl.value = usuarioSesion.nombre;
                idEl.value = usuarioSesion.identidad;
                inputEl.disabled = false;
                inputEl.readOnly = true;
                inputEl.classList.add('colab-locked');

                if ($("#" + `${tipo}-nombre`).data("ui-autocomplete")) {
                    $("#" + `${tipo}-nombre`).autocomplete("destroy");
                }

                if (btnCambiar) {
                    btnCambiar.style.display = 'inline-flex';
                    btnCambiar.classList.remove('restore');
                    btnCambiar.innerHTML = '<i class="fas fa-exchange-alt"></i> Cambiar';
                    btnCambiar.dataset.modo = 'cambiar';
                }
            } else {
                inputEl.value = '';
                idEl.value = '';
                inputEl.disabled = false;
                inputEl.readOnly = false;
                inputEl.classList.remove('colab-locked');
                if (btnCambiar) btnCambiar.style.display = 'none';
                activarAutocompleteCampo(tipo);
            }
        }

        async function cambiarColaboradorCampo(tipo) {
            const inputEl = document.getElementById(`${tipo}-nombre`);
            const idEl = document.getElementById(`${tipo}-identidad`);
            const btnCambiar = document.getElementById(`btn-cambiar-${tipo}`);

            if (!inputEl || !idEl || !btnCambiar) return;

            if (btnCambiar.dataset.modo === 'restaurar' && usuarioSesion) {
                setColaboradorPorDefectoCampo(tipo);
                if (tipo === 'carnet') habilitarCamposCarnet();
                if (tipo === 'encuesta') {
                    habilitarEncuesta();
                    guardarProgresoEncuesta();
                }
                return;
            }

            inputEl.readOnly = false;
            inputEl.disabled = false;
            inputEl.classList.remove('colab-locked');
            inputEl.value = '';
            idEl.value = '';

            btnCambiar.classList.add('restore');
            btnCambiar.innerHTML = '<i class="fas fa-user-check"></i> Mi nombre';
            btnCambiar.dataset.modo = 'restaurar';

            if (tipo === 'carnet') bloquearCamposCarnet(true);
            if (tipo === 'encuesta') bloquearCamposExceptoNombre(true);

            inputEl.focus();
            await activarAutocompleteCampo(tipo);
        }

        async function activarAutocompleteCampo(tipo) {
            const selector = `#${tipo}-nombre`;
            await asegurarListaParaAutocomplete(selector);

            const $input = $(selector);
            if ($input.data("ui-autocomplete")) {
                $input.autocomplete("destroy");
            }

            $input.autocomplete({
                source: nombresColaboradores,
                minLength: 1,
                autoFocus: true,
                delay: 100,
                select: function(event, ui) {
                    const colaborador = nombresColaboradoresCompletos.find(c => c.nombre === ui.item.value);
                    if (colaborador) {
                        document.getElementById(`${tipo}-identidad`).value = colaborador.identidad || '';
                        if (tipo === 'carnet') habilitarCamposCarnet();
                        if (tipo === 'encuesta') {
                            habilitarEncuesta();
                            guardarProgresoEncuesta();
                        }
                    }
                },
                change: function(event, ui) {
                    const valor = $(this).val().trim();
                    if (!valor) {
                        document.getElementById(`${tipo}-identidad`).value = '';
                        if (tipo === 'carnet') bloquearCamposCarnet(true);
                        if (tipo === 'encuesta') bloquearCamposExceptoNombre(true);
                        return;
                    }
                    const colaborador = nombresColaboradoresCompletos.find(c => c.nombre.toLowerCase() === valor.toLowerCase());
                    if (colaborador) {
                        $(this).val(colaborador.nombre);
                        document.getElementById(`${tipo}-identidad`).value = colaborador.identidad || '';
                        if (tipo === 'carnet') habilitarCamposCarnet();
                        if (tipo === 'encuesta') {
                            habilitarEncuesta();
                            guardarProgresoEncuesta();
                        }
                    } else {
                        $(this).val('');
                        document.getElementById(`${tipo}-identidad`).value = '';
                        if (tipo === 'carnet') bloquearCamposCarnet(true);
                        if (tipo === 'encuesta') bloquearCamposExceptoNombre(true);
                    }
                }
            });
        }

        function generarCodigo() {
            const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
            let codigo = '';
            for (let i = 0; i < 5; i++) {
                codigo += caracteres.charAt(Math.floor(Math.random() * caracteres.length));
            }
            return codigo;
        }

        // ==================== CELEBRACIÓN CUMPLEAÑOS (ESTILO ARGOS) ====================
        const MENSAJES_CUMPLE_SINGULAR = [
            (n) => `🎉 ¡Feliz cumpleaños! 🎂 Que este nuevo año de vida te acerque a cumplir todos tus sueños. Sigue adelante con valentía y determinación. ¡El futuro es tuyo! 🚀✨`,
            (n) => `🎂 ¡Muchas felicidades! 🥳 Que este día sea el comienzo de un año lleno de oportunidades, crecimiento y éxito. ¡Disfruta tu día y sigue brillando! 🌟🎊`,
            (n) => `🎈 ¡Feliz cumpleaños! 🎉 Que la felicidad, la salud y el amor te acompañen siempre. Nunca dejes de soñar en grande y luchar por lo que quieres. 🚀🥂`,
            (n) => `🎁 ¡Felicidades! 🎂 Hoy celebramos tu vida y todo lo increíble que eres. Que sigas conquistando metas y viviendo momentos inolvidables. 🎊🥳`,
            (n) => `🎊 ¡Que viva el cumpleañero! 🥳 Que este año traiga nuevas aventuras, aprendizajes y muchas victorias. Confía en ti mismo y sigue adelante. 🎂🔥`,
            (n) => `🌟 ¡Feliz vuelta al sol! 🎂 Que cada mañana de este nuevo año te regale motivos para sonreír, energía para avanzar y bendiciones sin medida. 🎈✨`,
            (n) => `🥳 ¡Hoy es tu gran día! 🎉 Gracias por aportar tu esfuerzo, tu alegría y tu talento cada día. ¡Que celebres rodeado de quienes más quieres! 🎂💛`,
            (n) => `🎂 ¡Muchísimas felicidades! 🎁 Que este nuevo capítulo venga cargado de paz, prosperidad y metas cumplidas. ¡Disfruta cada instante al máximo! 🌟🥂`,
            (n) => `🎉 ¡A celebrar en grande! 🥳 Te deseamos un cumpleaños inolvidable, lleno de abrazos sinceros, risas contagiosas y sueños hechos realidad. 🎈🎂`,
            (n) => `✨ ¡Feliz cumpleaños! 🎊 Que la vida te premie con salud abundante, proyectos exitosos y momentos que llenen tu corazón de alegría. 🎁🌟`,
            (n) => `🎈 ¡Hoy brindamos por ti! 🥂 Que nunca te falten motivos para agradecer, fuerzas para superar retos y sueños nuevos por conquistar. ¡Felicidades! 🎂🚀`,
            (n) => `🎁 ¡Un año más de luz y logros! 🌟 Que este día especial esté lleno de sorpresas bonitas, cariño genuino y mucha felicidad. ¡Feliz cumpleaños! 🥳🎉`,
            (n) => `🎂 ¡Que tengas un día espectacular! 🎊 Te deseamos un año lleno de puertas abiertas, nuevas alegrías y éxitos bien merecidos. ¡Sigue brillando! ✨🔥`,
            (n) => `🥳 ¡Feliz cumpleaños! 🎈 Que cada paso que des en este nuevo año te acerque más a tus anhelos y te llene de orgullo y satisfacción. 🎂💫`,
            (n) => `🌟 ¡Celebramos tu vida hoy! 🎉 Que el entusiasmo, la buena salud y las grandes bendiciones te acompañen en cada día de esta nueva etapa. 🎁🥂`,
            (n) => `🎊 ¡Muchas bendiciones en tu cumpleaños! 🎂 Que nunca falten la alegría en tu hogar, el éxito en tus proyectos y la paz en tu corazón. 🎈✨`,
            (n) => `🚀 ¡Feliz cumpleaños! 🥳 Eres una persona valiosa y hoy te deseamos un año extraordinario lleno de aprendizajes, triunfos y felicidad. 🎂🌟`,
            (n) => `🎈 ¡Que sea un cumpleaños mágico! 🎁 Disfruta tu día con alegría, celebra todo lo que has logrado y prepárate para lo mejor que está por venir. 🎉✨`,
            (n) => `🎂 ¡Felicidades en tu día! 🌟 Que este nuevo año te sorprenda con buenas noticias, momentos memorables y razones de sobra para sonreír. 🥳🥂`,
            (n) => `🎉 ¡Feliz cumpleaños y mil éxitos más! 🎊 Que cada deseo que pidas al soplar las velas se convierta en una hermosa realidad. ¡A disfrutar! 🎂🔥`
        ];

        const MENSAJES_CUMPLE_PLURAL = [
            (nombres) => `🎉 ¡Hoy celebramos a nuestros cumpleañeros! 🎂 Que este nuevo año de vida les acerque a cumplir todos sus sueños y metas. ¡El futuro es suyo! 🚀✨`,
            (nombres) => `🥳 ¡Muchas felicidades! 🎂 Que este día sea el comienzo de un año lleno de oportunidades, crecimiento, salud y éxito. ¡Sigan brillando! 🌟🎊`,
            (nombres) => `🎈 ¡Feliz cumpleaños! 🎉 Que la alegría y las bendiciones les acompañen siempre en cada paso y logro. ¡A celebrar en grande! 🚀🥂`,
            (nombres) => `🎁 ¡Doble alegría hoy en nuestro equipo! 🎂 Les deseamos un año maravilloso repleto de salud, unión, risas y grandes victorias. 🥳✨`,
            (nombres) => `🌟 ¡Feliz vuelta al sol a nuestros cumpleañeros! 🎉 Que cada día de este nuevo año les regale motivos para sonreír y crecer sin límites. 🎈🎂`,
            (nombres) => `🎊 ¡Hoy la fiesta es por ustedes! 🥳 Gracias por su dedicación y buena energía. ¡Que disfruten un día inolvidable rodeados de cariño! 🎂💛`,
            (nombres) => `🎂 ¡Muchísimas felicidades a todos los cumpleañeros de hoy! 🎁 Que este nuevo capítulo les traiga paz, prosperidad y metas cumplidas. 🌟🥂`,
            (nombres) => `🎉 ¡A celebrar juntos en grande! 🥳 Les deseamos un cumpleaños espectacular, lleno de abrazos sinceros y sueños hechos realidad. 🎈✨`,
            (nombres) => `✨ ¡Feliz cumpleaños! 🎊 Que la vida les premie con salud abundante, proyectos exitosos y momentos que llenen sus corazones de alegría. 🎁🌟`,
            (nombres) => `🎈 ¡Hoy brindamos por nuestros cumpleañeros! 🥂 Que nunca les falten motivos para agradecer, fuerzas para avanzar y metas por conquistar. 🎂🚀`,
            (nombres) => `🎁 ¡Un año más de luz y logros para celebrar! 🌟 Que este día especial esté lleno de sorpresas bonitas, cariño genuino y mucha felicidad. 🥳🎉`,
            (nombres) => `🎂 ¡Que tengan un día verdaderamente espectacular! 🎊 Les deseamos un año de puertas abiertas, nuevas alegrías y éxitos bien merecidos. ✨🔥`,
            (nombres) => `🥳 ¡Feliz cumpleaños a quienes hoy celebran la vida! 🎈 Que cada paso en este nuevo año les acerque a sus mayores anhelos. 🎂💫`,
            (nombres) => `🌟 ¡Hoy celebramos con mucha alegría! 🎉 Que el entusiasmo, la buena salud y las bendiciones les acompañen en cada día de esta nueva etapa. 🎁🥂`,
            (nombres) => `🎊 ¡Muchas bendiciones en su cumpleaños! 🎂 Que nunca falten la alegría en sus hogares, el éxito en sus proyectos y la paz en sus corazones. 🎈✨`,
            (nombres) => `🚀 ¡Feliz cumpleaños, equipo! 🥳 Su esfuerzo y entusiasmo hacen la diferencia cada día. ¡Les deseamos un año extraordinario lleno de triunfos! 🎂🌟`,
            (nombres) => `🎈 ¡Que sea un cumpleaños inolvidable para cada uno! 🎁 Disfruten su día con alegría y prepárense para las cosas buenas que vienen en camino. 🎉✨`,
            (nombres) => `🎂 ¡Felicidades en su gran día! 🌟 Que este nuevo año les sorprenda con excelentes noticias, momentos memorables y sonrisas infinitas. 🥳🥂`,
            (nombres) => `🎉 ¡Que viva la alegría de cumplir un año más! 🎊 Que cada deseo que pidan hoy se transforme en logros, salud y felicidad compartida. 🎂🔥`,
            (nombres) => `🥳 ¡Celebración especial hoy! 🎁 Les enviamos un enorme abrazo y los mejores deseos para que este nuevo año sea el mejor de todos. 🌟🎈`
        ];

        let cumpleañerosHoyLista = [];
        let confettiInterval = null;
        let fuegosArtificialesInterval = null;
        let audioCumple = new Audio('cumpleaños.mp3');
        audioCumple.preload = 'none';

        function parseFechaNacimientoHonduras(fechaStr) {
            return window.PibrisaDate.parseFechaNacimiento(fechaStr);
        }

        function formatearListaNombres(nombres) {
            if (nombres.length === 0) return '';
            if (nombres.length === 1) return nombres[0];
            if (nombres.length === 2) return `${nombres[0]} y ${nombres[1]}`;
            return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
        }

        function prepararContenidoCelebracion(cumples) {
            const bodyEl = document.getElementById('celebration-body');
            const msgEl = document.getElementById('mensajeCumple');
            bodyEl.innerHTML = '';

            if (cumples.length === 1) {
                const c = cumples[0];
                const fotoSegura = _pbSafeUrl(c.fotoUrl);
                const nombreSeguro = _pbEsc(c.nombre);
                const fotoHtml = fotoSegura
                    ? `<img loading="lazy" decoding="async" class="celebration-single-foto" src="${_pbEsc(fotoSegura)}" alt="${nombreSeguro}" onerror="this.outerHTML='<div class=\\'celebration-single-avatar\\'><i class=\\'fas fa-user\\'></i></div>'">`
                    : `<div class="celebration-single-avatar"><i class="fas fa-user"></i></div>`;

                bodyEl.innerHTML = `
                    <div class="celebration-titulo">🎂 ¡Feliz Cumpleaños! 🎉</div>
                    ${fotoHtml}
                    <div style="color:#fff; font-size:1.25rem; font-weight:700; text-shadow:0 2px 8px rgba(0,0,0,0.7);">${nombreSeguro}</div>
                `;

                const fnMsg = MENSAJES_CUMPLE_SINGULAR[Math.floor(Math.random() * MENSAJES_CUMPLE_SINGULAR.length)];
                msgEl.textContent = fnMsg(c.nombre);
            } else {
                const cardsHtml = cumples.map((c, idx) => {
                    const fotoSegura = _pbSafeUrl(c.fotoUrl);
                    const nombreSeguro = _pbEsc(c.nombre);
                    const imgHtml = fotoSegura
                        ? `<img loading="lazy" decoding="async" src="${_pbEsc(fotoSegura)}" alt="${nombreSeguro}" onerror="this.outerHTML='<div class=\\'avatar-fallback\\'><i class=\\'fas fa-user\\'></i></div>'">`
                        : `<div class="avatar-fallback"><i class="fas fa-user"></i></div>`;

                    return `
                        <div class="celebration-person-card" style="animation-delay: ${idx * 0.16}s;">
                            <div class="avatar-ring">
                                ${imgHtml}
                                <span class="cake-mini">🎂</span>
                            </div>
                            <div class="person-name">${nombreSeguro}</div>
                        </div>
                    `;
                }).join('');

                bodyEl.innerHTML = `
                    <div class="celebration-titulo">🎉 ¡Hoy celebramos a nuestros cumpleañeros! 🎂</div>
                    <div class="celebration-multi-grid">${cardsHtml}</div>
                `;

                const nombresTxt = formatearListaNombres(cumples.map(c => c.nombre));
                const fnMsg = MENSAJES_CUMPLE_PLURAL[Math.floor(Math.random() * MENSAJES_CUMPLE_PLURAL.length)];
                msgEl.textContent = fnMsg(nombresTxt);
            }
        }

        async function verificarCumpleañosHoyAlCargar() {
            try {
                const activos = await cargarDatosActivos();
                const hoy = getCurrentDateInHonduras();
                const diaHoy = hoy.date();
                const mesHoy = hoy.month();
                const fechaHoyFormateada = hoy.format('DD/MM/YYYY');

                cumpleañerosHoyLista = activos.filter(persona => {
                    const fn = parseFechaNacimientoHonduras(persona.fechaNacimiento);
                    return fn && fn.date() === diaHoy && fn.month() === mesHoy;
                });

                if (cumpleañerosHoyLista.length === 0) return;

                const ultimaFechaMostrada = localStorage.getItem('ultimaFechaCumpleGestion');
                if (ultimaFechaMostrada !== fechaHoyFormateada) {
                    localStorage.removeItem('cumpleañosHoyVistoGestion');
                    localStorage.setItem('ultimaFechaCumpleGestion', fechaHoyFormateada);
                }

                prepararContenidoCelebracion(cumpleañerosHoyLista);

                const params = new URLSearchParams(window.location.search);
                const vieneDeRegaloIndex = params.get('cumple') === '1';

                if (vieneDeRegaloIndex) {
                    try {
                        params.delete('cumple');
                        const nuevaUrl = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
                        window.history.replaceState({}, '', nuevaUrl);
                    } catch (e) {}
                }

                if (vieneDeRegaloIndex || !localStorage.getItem('cumpleañosHoyVistoGestion')) {
                    mostrarRegalo();
                } else {
                    mostrarBotonCumpleFlotante();
                }
            } catch (e) {
                console.error('Error verificando cumpleaños de hoy:', e);
            }
        }

        function mostrarRegalo() {
            const regalo = document.getElementById('pantallaRegalo');
            if (regalo) regalo.style.display = 'flex';
        }

        function abrirRegalo() {
            const regalo = document.getElementById('pantallaRegalo');
            if (regalo) regalo.style.display = 'none';
            abrirModalCelebracion();
        }

        function abrirCelebracionDesdeBoton() {
            prepararContenidoCelebracion(cumpleañerosHoyLista);
            abrirModalCelebracion();
        }

        function abrirModalCelebracion() {
            const modal = document.getElementById('birthdayCelebrationModal');
            modal.classList.add('active');
            ocultarBotonCumpleFlotante();
            localStorage.setItem('cumpleañosHoyVistoGestion', 'true');
            lanzarConfeti();
            fuegosArtificiales();
            reproducirAudioCumple();
        }

        function cerrarModalCelebracion() {
            const modal = document.getElementById('birthdayCelebrationModal');
            modal.classList.remove('active');
            detenerEfectosCumple();
            detenerAudioCumple();
            mostrarBotonCumpleFlotante();
        }

        function mostrarBotonCumpleFlotante() {
            const boton = document.getElementById('botonCumple');
            if (boton && cumpleañerosHoyLista.length > 0) {
                boton.style.display = 'flex';
            }
        }

        function ocultarBotonCumpleFlotante() {
            const boton = document.getElementById('botonCumple');
            if (boton) boton.style.display = 'none';
        }

        function lanzarConfeti() {
            detenerEfectosCumple();
            confetti({
                particleCount: 110,
                spread: 150,
                origin: { y: 0.6, x: 0.5 },
                zIndex: 2600
            });
            confettiInterval = setInterval(() => {
                confetti({
                    particleCount: 90,
                    spread: 160,
                    origin: { y: 0.6, x: 0.5 },
                    zIndex: 2600
                });
            }, 1100);
        }

        function fuegosArtificiales() {
            fuegosArtificialesInterval = setInterval(() => {
                confetti({
                    particleCount: 90,
                    spread: 90,
                    angle: 90,
                    origin: { x: Math.random(), y: Math.random() * 0.7 },
                    colors: ['#FF0000', '#FFFF00', '#00FF00', '#00BFFF', '#FF6B6B'],
                    shapes: ['circle', 'square'],
                    scalar: 1.4,
                    zIndex: 2600
                });
            }, 1100);
        }

        function detenerEfectosCumple() {
            if (confettiInterval) {
                clearInterval(confettiInterval);
                confettiInterval = null;
            }
            if (fuegosArtificialesInterval) {
                clearInterval(fuegosArtificialesInterval);
                fuegosArtificialesInterval = null;
            }
        }

        function reproducirAudioCumple() {
            try {
                audioCumple.currentTime = 0;
                audioCumple.play().catch(err => console.error('Error al reproducir audio:', err));
            } catch (e) {}
        }

        function detenerAudioCumple() {
            try {
                audioCumple.pause();
                audioCumple.currentTime = 0;
            } catch (e) {}
        }

        // ==================== BUZÓN DE SUGERENCIAS ====================
        function mostrarBuzon() {
            document.getElementById('suggestion-modal').classList.add('active');
            document.getElementById('sugerencia-mensaje').value = '';
            setColaboradorPorDefectoCampo('sugerencia');
        }

        function cerrarBuzon() {
            document.getElementById('suggestion-modal').classList.remove('active');
            const input = $("#sugerencia-nombre");
            if (input.data("ui-autocomplete")) {
                input.autocomplete("destroy");
            }
        }

        document.getElementById('suggestion-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const nombre = document.getElementById('sugerencia-nombre').value.trim();
            const identidad = document.getElementById('sugerencia-identidad').value.trim();
            const mensaje = document.getElementById('sugerencia-mensaje').value.trim();
            
            if (!nombre || !identidad) return Swal.fire('Error', 'Por favor selecciona un colaborador válido', 'error');
            if (!mensaje) return Swal.fire('Error', 'Por favor escribe tu sugerencia', 'error');
            if (mensaje.length < 5) return Swal.fire('Error', 'El mensaje debe tener al menos 5 caracteres', 'error');
            
            const fechaFormateada = getCurrentDateInHonduras().format('YYYY-MM-DD HH:mm:ss');
            
            document.getElementById('overlay').style.display = 'flex';
            
            try {
                await fetch(SUGERENCIA_SCRIPT_URL, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        accion: 'sugerencia',
                        fecha: fechaFormateada,
                        nombre: nombre,
                        identidad: identidad,
                        mensaje: mensaje
                    })
                });
                
                document.getElementById('overlay').style.display = 'none';
                
                Swal.fire({
                    icon: 'success',
                    title: '¡Sugerencia enviada!',
                    text: 'Gracias por tu aporte, lo revisaremos pronto.',
                    confirmButtonColor: '#2C73D2'
                });
                
                cerrarBuzon();
                
            } catch (error) {
                document.getElementById('overlay').style.display = 'none';
                console.error('Error al enviar sugerencia:', error);
                Swal.fire('Error', 'No se pudo enviar la sugerencia. Intenta de nuevo.', 'error');
            }
        });

        // ==================== GESTIÓN DE PERMISOS ====================
        document.getElementById('permission-tipo')?.addEventListener('change', function() {
            const tipo = this.value;
            document.getElementById('campo-dias').style.display = tipo === 'dias' ? 'flex' : 'none';
            document.getElementById('campo-horas').style.display = tipo === 'horas' ? 'flex' : 'none';
        });

        function mostrarOpcionesPermiso() { document.getElementById('opciones-permiso-modal').classList.add('active'); }
        function cerrarOpcionesPermiso() { document.getElementById('opciones-permiso-modal').classList.remove('active'); }
        
        const canvasPermiso = document.getElementById("firmaCanvasPermiso");
        let padPermiso = null;

        function ensurePadPermiso() {
            if (!padPermiso && canvasPermiso && window.PibrisaSignature) {
                padPermiso = window.PibrisaSignature.create(canvasPermiso, {
                    title: 'Firma del Solicitante',
                    required: true,
                    containerId: 'firmaContainerPermiso',
                    eraserButtonId: 'toggleEraserPermiso',
                    undoButtonId: 'undoPermiso',
                    redoButtonId: 'redoPermiso',
                    clearButtonId: 'clearSignaturePermiso'
                });
            }
            return padPermiso;
        }

        function initializeCanvasPermiso() {
            const pad = ensurePadPermiso();
            if (pad) {
                pad.resize(false);
                pad.clear(true);
            }
        }

        function clearSignaturePermiso() {
            const pad = ensurePadPermiso();
            if (pad) pad.clear(false);
        }

        function verificarFirmaPermiso() {
            const pad = ensurePadPermiso();
            if (pad) pad.syncStatus(true);
        }

        function isCanvasBlankPermiso(cnv) {
            return window.PibrisaSignature ? window.PibrisaSignature.isBlank(cnv || canvasPermiso) : true;
        }

        function setupSignatureEventsPermiso() {
            ensurePadPermiso();
        }

        function mostrarSolicitarPermiso() {
            document.getElementById('solicitar-permiso-modal').classList.add('active');
            document.getElementById('permission-form').reset();
            archivosSeleccionados = [];
            if (typeof renderFotosPermiso === 'function') renderFotosPermiso();
            else document.getElementById('preview-container').innerHTML = '';
            document.getElementById('permission-fecha').value = getCurrentDateInHonduras().format('YYYY-MM-DD');
            document.getElementById('campo-dias').style.display = 'none';
            document.getElementById('campo-horas').style.display = 'none';
            
            setColaboradorPorDefectoCampo('permission');

            setTimeout(() => {
                initializeCanvasPermiso();
                setupSignatureEventsPermiso();
                verificarFirmaPermiso();
            }, 300);
        }

        function cerrarSolicitarPermiso() {
            document.getElementById('solicitar-permiso-modal').classList.remove('active');
            const input = $("#permission-nombre");
            if (input.data("ui-autocomplete")) {
                input.autocomplete("destroy");
            }
        }
        
        function mostrarConsultarPermiso() {
            document.getElementById('consultar-permiso-modal').classList.add('active');
            document.getElementById('consulta-codigo').value = '';
            document.getElementById('resultado-consulta').innerHTML = '';
            renderizarHistorialPermisos();
        }

        function cerrarConsultarPermiso() { document.getElementById('consultar-permiso-modal').classList.remove('active'); }

        let archivosSeleccionados = [];

        function sincronizarInputPermiso() {
            const input = document.getElementById('permission-fotos');
            if (!input) return;
            try {
                const dt = new DataTransfer();
                archivosSeleccionados.forEach(f => dt.items.add(f));
                input.files = dt.files;
            } catch (_) {}
        }

        function renderFotosPermiso() {
            const preview = document.getElementById('preview-container');
            if (!preview) return;
            preview.innerHTML = '';
            sincronizarInputPermiso();
            if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
                window.PibrisaUI.syncEvidenceBlock('bloque-fotos-permiso', archivosSeleccionados.length);
            }
            archivosSeleccionados.forEach((file) => {
                const container = document.createElement('div');
                container.className = 'pb-evidencia-thumb preview-image-container';
                const img = document.createElement('img');
                img.className = 'preview-image';
                img.alt = file.name || 'Evidencia';
                img.addEventListener('click', () => {
                    const imgs = Array.from(preview.querySelectorAll('img.preview-image')).map(el => el.src).filter(Boolean);
                    const cur = Math.max(0, imgs.indexOf(img.src));
                    if (window.PibrisaUI && imgs.length) {
                        window.PibrisaUI.openPhotoViewer(imgs, cur, 'Evidencia del Permiso', { icon: 'fas fa-images', normalize: false, useNativeOverlay: true });
                    }
                });
                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'pb-thumb-remove remove-btn';
                removeBtn.title = 'Quitar foto';
                removeBtn.innerHTML = '<i class="fas fa-times"></i>';
                removeBtn.onclick = (ev) => {
                    ev.stopPropagation();
                    const pos = archivosSeleccionados.indexOf(file);
                    if (pos !== -1) archivosSeleccionados.splice(pos, 1);
                    renderFotosPermiso();
                };
                container.appendChild(img);
                container.appendChild(removeBtn);
                preview.appendChild(container);
                const reader = new FileReader();
                reader.onload = ev => { img.src = ev.target.result; };
                reader.readAsDataURL(file);
            });
        }

        function agregarArchivosPermiso(fileList) {
            const nuevos = Array.from(fileList || []).filter(f => !f.type || f.type.startsWith('image/'));
            if (!nuevos.length) return;
            archivosSeleccionados.push(...nuevos);
            renderFotosPermiso();
        }

        document.getElementById('permission-fotos')?.addEventListener('change', function(e) {
            agregarArchivosPermiso(e.target.files);
        });
        if (window.PibrisaUI && typeof window.PibrisaUI.bindEvidenceDropzone === 'function') {
            window.PibrisaUI.bindEvidenceDropzone(
                'bloque-fotos-permiso',
                (files) => agregarArchivosPermiso(files),
                () => document.getElementById('permission-fotos')?.click()
            );
        }

        async function subirImagenesALDrive(codigo) {
            const urls = [];
            for (const file of archivosSeleccionados) {
                try {
                    const base64Data = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(reader.result.split(',')[1]);
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });
                    
                    const response = await fetch(PERMISO_SCRIPT_URL, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                        body: new URLSearchParams({
                            accion: 'upload',
                            codigo: codigo,
                            archivo: base64Data,
                            nombre: file.name
                        })
                    });
                    
                    const result = await response.json();
                    if (result.success && result.url) urls.push(result.url);
                } catch (error) {
                    console.error('Error subiendo archivo:', error);
                }
            }
            return urls;
        }

        async function subirFirmaPermiso(codigo, firmaDataUrl) {
            try {
                const firmaBase64 = firmaDataUrl.split(',')[1];
                const response = await fetch(PERMISO_SCRIPT_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        accion: 'uploadFirma',
                        codigo: codigo,
                        archivo: firmaBase64,
                        nombre: `firma_${codigo}.png`
                    })
                });
                const result = await response.json();
                if (result.success && result.url) return result.url;
                return '';
            } catch (error) {
                console.error('Error al subir firma:', error);
                return '';
            }
        }

        document.getElementById('permission-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const nombre = document.getElementById('permission-nombre').value.trim();
            const telefono = document.getElementById('permission-telefono').value.trim();
            const fecha = document.getElementById('permission-fecha').value;
            const tipo = document.getElementById('permission-tipo').value;
            const motivo = document.getElementById('permission-motivo').value.trim();
            
            if (isCanvasBlankPermiso(canvasPermiso)) return Swal.fire('Error', 'La firma del solicitante es obligatoria', 'error');
            
            let identidad = document.getElementById('permission-identidad').value.trim();
            if (!identidad) {
                const colaborador = nombresColaboradoresCompletos.find(c => c.nombre === nombre);
                identidad = colaborador ? colaborador.identidad : '';
            }
            
            if (!nombre) return Swal.fire('Error', 'Selecciona tu nombre', 'error');
            if (!identidad) return Swal.fire('Error', 'No se pudo obtener tu identidad. Selecciona un nombre válido de la lista.', 'error');
            if (!telefono || !/^\d{8}$/.test(telefono)) return Swal.fire('Error', 'Ingresa 8 dígitos válidos', 'error');
            if (!fecha) return Swal.fire('Error', 'Selecciona la fecha', 'error');
            if (!tipo) return Swal.fire('Error', 'Selecciona el tipo de permiso', 'error');
            if (!motivo) return Swal.fire('Error', 'Describe el motivo', 'error');
            
            let cantidadDias = '';
            let horasPermiso = '';
            
            if (tipo === 'dias') {
                cantidadDias = document.getElementById('permission-dias').value;
                if (!cantidadDias) return Swal.fire('Error', 'Ingresa la cantidad de días', 'error');
            } else if (tipo === 'horas') {
                const horaInicio = document.getElementById('permission-hora-inicio').value;
                const horaFin = document.getElementById('permission-hora-fin').value;
                if (!horaInicio || !horaFin) return Swal.fire('Error', 'Ingresa el horario del permiso', 'error');
                const convertirHora = (h) => {
                    let [hh, mm] = h.split(':');
                    let periodo = hh >= 12 ? 'PM' : 'AM';
                    let hh12 = hh % 12 || 12;
                    return `${hh12}:${mm} ${periodo}`;
                };
                horasPermiso = `${convertirHora(horaInicio)} - ${convertirHora(horaFin)}`;
            }
            
            const codigo = generarCodigo();
            document.getElementById('overlay').style.display = 'flex';
            
            try {
                const firmaDataUrl = canvasPermiso.toDataURL("image/png");
                let firmaUrl = '';
                if (firmaDataUrl) firmaUrl = await subirFirmaPermiso(codigo, firmaDataUrl);
                
                let fotosUrls = [];
                if (archivosSeleccionados.length > 0) fotosUrls = await subirImagenesALDrive(codigo);
                
                await fetch(PERMISO_SCRIPT_URL, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        accion: 'permiso',
                        codigo: codigo,
                        fechaSolicitud: getCurrentDateInHonduras().format('YYYY-MM-DD HH:mm:ss'),
                        fechaPermiso: fecha,
                        tipoPermiso: tipo,
                        cantidadDias: cantidadDias,
                        horasPermiso: horasPermiso,
                        colaborador: nombre,
                        identidad: identidad,
                        telefono: telefono,
                        motivo: motivo,
                        fotos: fotosUrls.join(';'),
                        estado: 'Pendiente',
                        firma: firmaUrl
                    })
                });
                
                document.getElementById('overlay').style.display = 'none';
                
                guardarPermisoEnHistorial({
                    codigo: codigo,
                    fechaSolicitud: getCurrentDateInHonduras().format('YYYY-MM-DD HH:mm:ss'),
                    fechaPermiso: fecha,
                    colaborador: nombre,
                    estado: 'Pendiente',
                    tipoPermiso: tipo,
                    cantidadDias: cantidadDias,
                    horasPermiso: horasPermiso,
                    motivo: motivo
                });
                
                Swal.fire({ 
                    icon: 'success', 
                    title: '¡Solicitud enviada!', 
                    html: `Tu código: <strong style="font-size:1.5em">${codigo}</strong><br>Guárdalo para consultar el estado`,
                    confirmButtonColor: '#2C73D2'
                });
                cerrarSolicitarPermiso();
                
            } catch (error) {
                document.getElementById('overlay').style.display = 'none';
                console.error('Error:', error);
                Swal.fire('Error', 'No se pudo enviar la solicitud: ' + error.message, 'error');
            }
        });

        function formatearFechaParaMostrar(fechaStr) {
            if (!fechaStr) return '';
            let fechaLimpia = fechaStr.replace('T', ' ').replace('Z', '');
            let fecha = new Date(fechaLimpia);
            if (!isNaN(fecha.getTime())) {
                let dia = fecha.getDate().toString().padStart(2, '0');
                let mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
                let anio = fecha.getFullYear();
                return `${dia}/${mes}/${anio}`;
            }
            return fechaStr;
        }

        async function buscarMiPermiso() {
            const codigo = document.getElementById('consulta-codigo').value.trim().toUpperCase();
            if (!codigo) return Swal.fire('Error', 'Ingresa el código', 'error');
            
            document.getElementById('overlay').style.display = 'flex';
            try {
                const response = await fetch(PERMISO_SCRIPT_URL + "?accion=consultar&codigo=" + codigo + "&t=" + Date.now());
                const data = await response.json();
                document.getElementById('overlay').style.display = 'none';
                
                const container = document.getElementById('resultado-consulta');
                if (data.success && data.solicitud) {
                    const s = data.solicitud;
                    let estadoClass = s.estado === 'Pendiente' ? 'estado-pendiente' : (s.estado === 'Aprobado' ? 'estado-aprobado' : 'estado-cancelado');
                    
                    let fotosHtml = '';
                    if (s.fotos && s.fotos.trim()) {
                        const links = s.fotos.split(';').map(f => _pbSafeUrl(f)).filter(Boolean);
                        if (links.length) {
                            const linksEnc = _pbEsc(JSON.stringify(links));
                            fotosHtml = `<div class="fotos-grid" data-pb-gallery="${linksEnc}">${links.map((f, idx) => `<a href="${_pbEsc(f)}" onclick="event.preventDefault(); window._pbAbrirGaleriaBienestar(this, ${idx}, 'Evidencia del Permiso');" title="Ver foto ${idx + 1}"><img src="${_pbEsc(f)}" alt="Evidencia ${idx + 1}" style="cursor: zoom-in;" loading="lazy" decoding="async"></a>`).join('')}</div>`;
                        }
                    }
                    
                    let detallePermiso = s.tipoPermiso === 'dias' ? `${s.cantidadDias} día(s)` : s.horasPermiso;
                    let fechaSolicitudFormateada = formatearFechaParaMostrar(s.fechaSolicitud);
                    let fechaPermisoFormateada = formatearFechaParaMostrar(s.fechaPermiso);

                    let motivoRechazoHtml = '';
                    if (s.estado === 'Rechazado' && s.motivoRechazo && String(s.motivoRechazo).trim()) {
                        const motivoSeguro = String(s.motivoRechazo)
                            .replace(/&/g, '&amp;')
                            .replace(/</g, '&lt;')
                            .replace(/>/g, '&gt;')
                            .replace(/\n/g, '<br>');
                        motivoRechazoHtml = `
                            <div class="rechazo-box">
                                <span class="label"><i class="fas fa-ban"></i> Motivo del rechazo</span>
                                <span class="valor">${motivoSeguro}</span>
                            </div>
                        `;
                    }
                    
                    container.innerHTML = `
                        <div class="consulta-card-mejorada">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; padding-bottom: 15px; border-bottom: 2px solid var(--gray-200);">
                                <div>
                                    <span style="font-size: 0.8em; color: var(--gray-600); display: block;">CÓDIGO DE SOLICITUD</span>
                                    <span style="font-size: 1.8em; font-weight: 700; color: var(--primary); letter-spacing: 2px;">${_pbEsc(s.codigo)}</span>
                                </div>
                                <span class="${estadoClass}" style="font-size: 0.9em; font-weight: 600; padding: 8px 20px; border-radius: 30px; text-transform: uppercase; letter-spacing: 0.5px;">
                                    <i class="fas ${s.estado === 'Pendiente' ? 'fa-clock' : (s.estado === 'Aprobado' ? 'fa-check-circle' : 'fa-times-circle')}"></i> 
                                    ${_pbEsc(s.estado)}
                                </span>
                            </div>
                            
                            <div class="grid-2col">
                                <div class="campo">
                                    <span class="label"><i class="far fa-calendar-alt"></i> Fecha de solicitud</span>
                                    <span class="valor">${_pbEsc(fechaSolicitudFormateada)}</span>
                                </div>
                                <div class="campo">
                                    <span class="label"><i class="far fa-calendar-check"></i> Fecha del permiso</span>
                                    <span class="valor">${_pbEsc(fechaPermisoFormateada)}</span>
                                </div>
                                <div class="campo">
                                    <span class="label"><i class="fas fa-clock"></i> Tipo / Duración</span>
                                    <span class="valor">${_pbEsc(detallePermiso)}</span>
                                </div>
                                <div class="campo">
                                    <span class="label"><i class="fas fa-user"></i> Colaborador</span>
                                    <span class="valor">${_pbEsc(s.colaborador)}</span>
                                </div>
                                <div class="campo" style="grid-column: 1 / -1;">
                                    <span class="label"><i class="fas fa-phone"></i> Teléfono de contacto</span>
                                    <span class="valor">${_pbEsc(s.telefono)}</span>
                                </div>
                            </div>
                            
                            <div class="motivo-box">
                                <span class="label"><i class="fas fa-comment"></i> Motivo del permiso</span>
                                <span class="valor">${_pbEsc(s.motivo).replace(/\n/g, '<br>')}</span>
                            </div>

                            ${motivoRechazoHtml}
                            
                            ${fotosHtml ? `<div style="margin-top: 12px; margin-bottom: 12px;"><span class="label" style="font-size: 0.7em; color: var(--gray-600); display: block; text-transform: uppercase; letter-spacing: 0.5px;"><i class="fas fa-camera"></i> Evidencias adjuntas</span>${fotosHtml}</div>` : ''}
                        </div>
                    `;
                } else {
                    container.innerHTML = '<div class="consulta-card" style="background:#F8D7DA; color:#721C24; padding:15px; border-radius:10px;">No se encontró ninguna solicitud con ese código</div>';
                }
            } catch (error) {
                document.getElementById('overlay').style.display = 'none';
                console.error('Error:', error);
                Swal.fire('Error', 'No se pudo consultar la solicitud', 'error');
            }
        }

        // ==================== HISTORIAL LOCAL DE PERMISOS ====================
        const HISTORIAL_PERMISOS_KEY = 'historial_permisos';

        function guardarPermisoEnHistorial(permiso) {
            try {
                let historial = JSON.parse(localStorage.getItem(HISTORIAL_PERMISOS_KEY)) || [];
                const existe = historial.some(p => p.codigo === permiso.codigo);
                if (!existe) {
                    historial.unshift({
                        codigo: permiso.codigo,
                        fechaSolicitud: permiso.fechaSolicitud || new Date().toISOString(),
                        fechaPermiso: permiso.fechaPermiso,
                        colaborador: permiso.colaborador,
                        estado: permiso.estado || 'Pendiente',
                        tipoPermiso: permiso.tipoPermiso,
                        cantidadDias: permiso.cantidadDias || '',
                        horasPermiso: permiso.horasPermiso || '',
                        motivo: permiso.motivo || ''
                    });
                    if (historial.length > 50) historial = historial.slice(0, 50);
                    localStorage.setItem(HISTORIAL_PERMISOS_KEY, JSON.stringify(historial));
                }
            } catch (error) {
                console.error('Error guardando en historial:', error);
            }
        }

        function obtenerHistorialPermisos() {
            try {
                return JSON.parse(localStorage.getItem(HISTORIAL_PERMISOS_KEY)) || [];
            } catch (error) {
                console.error('Error obteniendo historial:', error);
                return [];
            }
        }

        function renderizarHistorialPermisos() {
            const container = document.getElementById('historial-lista');
            if (!container) return;
            
            const historial = obtenerHistorialPermisos();
            
            if (historial.length === 0) {
                container.innerHTML = `
                    <div class="historial-vacio">
                        <i class="fas fa-inbox"></i>
                        <p>No tienes solicitudes guardadas</p>
                        <small style="color: var(--gray-600);">Las solicitudes que realices se guardarán automáticamente</small>
                    </div>
                `;
                return;
            }
            
            container.innerHTML = historial.map(permiso => {
                const estadoRaw = String(permiso.estado || 'Pendiente').toLowerCase();
                const estadoClass = ['pendiente', 'aprobado', 'rechazado', 'cancelado'].includes(estadoRaw) ? estadoRaw : 'pendiente';
                const codigoSeguro = _pbEsc(permiso.codigo);
                const fechaMostrar = permiso.fechaSolicitud ? 
                    new Date(permiso.fechaSolicitud).toLocaleDateString('es-ES', {
                        day: '2-digit', month: '2-digit', year: 'numeric'
                    }) : 'Fecha no disponible';
                    
                const tipoMostrar = permiso.tipoPermiso === 'dias' ? 
                    `${permiso.cantidadDias || 0} día(s)` : 
                    (permiso.horasPermiso || 'Horas');
                
                return `
                    <div class="historial-item" data-codigo="${codigoSeguro}" onclick="consultarPermisoDelHistorial(this.dataset.codigo)">
                        <div class="historial-item-info">
                            <span class="codigo"><i class="fas fa-hashtag"></i> ${codigoSeguro}</span>
                            <span class="fecha">
                                <i class="far fa-calendar-alt"></i> ${_pbEsc(fechaMostrar)}
                                <span style="margin: 0 5px;">|</span>
                                <i class="far fa-clock"></i> ${_pbEsc(tipoMostrar)}
                            </span>
                            <span class="estado-mini ${estadoClass}">${_pbEsc(permiso.estado || 'Pendiente')}</span>
                        </div>
                        <div class="historial-flecha">
                            <i class="fas fa-chevron-right"></i>
                        </div>
                    </div>
                `;
            }).join('');
        }

        async function consultarPermisoDelHistorial(codigo) {
            document.getElementById('consulta-codigo').value = codigo;
            await buscarMiPermiso();
        }

        function limpiarHistorialPermisos() {
            Swal.fire({
                title: '¿Limpiar historial?',
                text: 'Se eliminarán todas tus solicitudes guardadas localmente',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Sí, limpiar',
                cancelButtonText: 'Cancelar'
            }).then((result) => {
                if (result.isConfirmed) {
                    localStorage.removeItem(HISTORIAL_PERMISOS_KEY);
                    renderizarHistorialPermisos();
                    Swal.fire('Historial limpiado', '', 'success');
                }
            });
        }

        // ==================== SOLICITUD DE CARNET ====================
        const canvasCarnet = document.getElementById("firmaCanvasCarnet");
        let padCarnet = null;
        let archivosCarnet = [];

        function ensurePadCarnet() {
            if (!padCarnet && canvasCarnet && window.PibrisaSignature) {
                padCarnet = window.PibrisaSignature.create(canvasCarnet, {
                    title: 'Firma del Solicitante',
                    required: true,
                    containerId: 'firmaContainerCarnet',
                    eraserButtonId: 'toggleEraserCarnet',
                    undoButtonId: 'undoCarnet',
                    redoButtonId: 'redoCarnet',
                    clearButtonId: 'clearSignatureCarnet'
                });
            }
            return padCarnet;
        }

        function initializeCanvasCarnet() {
            const pad = ensurePadCarnet();
            if (pad) {
                pad.resize(false);
                pad.clear(true);
            }
        }

        function clearSignatureCarnet() {
            const pad = ensurePadCarnet();
            if (pad) pad.clear(false);
        }

        function verificarFirmaCarnet() {
            const pad = ensurePadCarnet();
            if (pad) pad.syncStatus(true);
        }

        function isCanvasBlankCarnet(cnv) {
            return window.PibrisaSignature ? window.PibrisaSignature.isBlank(cnv || canvasCarnet) : true;
        }

        function setupSignatureEventsCarnet() {
            ensurePadCarnet();
        }

        function mostrarSolicitudCarnet() {
            document.getElementById('solicitud-carnet-modal').classList.add('active');
            document.getElementById('carnet-form').reset();
            archivosCarnet = [];
            if (typeof renderFotosCarnet === 'function') renderFotosCarnet();
            else document.getElementById('preview-container-carnet').innerHTML = '';
            
            document.getElementById('seccion-tiene-anterior').style.display = 'none';
            document.getElementById('seccion-evidencia').style.display = 'none';
            document.getElementById('seccion-info-no-carnet').style.display = 'none';
            document.querySelectorAll('.radio-group-vertical label').forEach(l => l.classList.remove('selected'));
            
            setColaboradorPorDefectoCampo('carnet');

            if (usuarioSesion && usuarioSesion.nombre && usuarioSesion.identidad) {
                habilitarCamposCarnet();
            } else {
                bloquearCamposCarnet(true);
            }

            setTimeout(() => {
                initializeCanvasCarnet();
                setupSignatureEventsCarnet();
                verificarFirmaCarnet();
                canvasCarnet._initialized = true;
            }, 300);
        }

        function cerrarSolicitudCarnet() {
            document.getElementById('solicitud-carnet-modal').classList.remove('active');
            const input = $("#carnet-nombre");
            if (input.data("ui-autocomplete")) {
                input.autocomplete("destroy");
            }
        }

        function bloquearCamposCarnet(bloquear) {
            document.getElementById('carnet-tiempo').disabled = bloquear;
            document.querySelectorAll('input[name="carnet_tenia"]').forEach(r => r.disabled = bloquear);
            document.querySelectorAll('input[name="carnet_tiene_anterior"]').forEach(r => r.disabled = bloquear);
            
            document.getElementById('carnet-enviar-btn').disabled = bloquear;
            
            const pad = ensurePadCarnet();
            if (pad) pad.setDisabled(bloquear);
        }

        function habilitarCamposCarnet() {
            document.getElementById('carnet-tiempo').disabled = false;
            document.querySelectorAll('input[name="carnet_tenia"]').forEach(r => r.disabled = false);
            document.getElementById('carnet-enviar-btn').disabled = false;
            
            const pad = ensurePadCarnet();
            if (pad) pad.setDisabled(false);
            
            if (!canvasCarnet._initialized) {
                setTimeout(() => {
                    initializeCanvasCarnet();
                    setupSignatureEventsCarnet();
                    verificarFirmaCarnet();
                    canvasCarnet._initialized = true;
                }, 300);
            }
        }

        document.querySelectorAll('input[name="carnet_tenia"]').forEach(radio => {
            radio.addEventListener('change', function() {
                document.querySelectorAll('#label-tenia-si, #label-tenia-no').forEach(l => l.classList.remove('selected'));
                this.parentElement.classList.add('selected');
                
                const seccionTieneAnterior = document.getElementById('seccion-tiene-anterior');
                const seccionEvidencia = document.getElementById('seccion-evidencia');
                const seccionInfoNoCarnet = document.getElementById('seccion-info-no-carnet');
                
                if (this.value === 'Sí') {
                    seccionTieneAnterior.style.display = 'block';
                    document.querySelectorAll('input[name="carnet_tiene_anterior"]').forEach(r => r.disabled = false);
                    seccionInfoNoCarnet.style.display = 'none';
                    
                    seccionEvidencia.style.display = 'none';
                    document.querySelectorAll('input[name="carnet_tiene_anterior"]').forEach(r => r.checked = false);
                    document.querySelectorAll('#label-tiene-si, #label-tiene-no').forEach(l => l.classList.remove('selected'));
                } else {
                    seccionTieneAnterior.style.display = 'none';
                    seccionEvidencia.style.display = 'none';
                    seccionInfoNoCarnet.style.display = 'block';
                    
                    document.querySelectorAll('input[name="carnet_tiene_anterior"]').forEach(r => { r.checked = false; r.disabled = true; });
                    document.querySelectorAll('#label-tiene-si, #label-tiene-no').forEach(l => l.classList.remove('selected'));
                    archivosCarnet = [];
                    if (typeof renderFotosCarnet === 'function') renderFotosCarnet();
                    else document.getElementById('preview-container-carnet').innerHTML = '';
                }
            });
        });

        document.querySelectorAll('input[name="carnet_tiene_anterior"]').forEach(radio => {
            radio.addEventListener('change', function() {
                document.querySelectorAll('#label-tiene-si, #label-tiene-no').forEach(l => l.classList.remove('selected'));
                this.parentElement.classList.add('selected');
                
                const seccionEvidencia = document.getElementById('seccion-evidencia');
                
                if (this.value === 'Sí') {
                    seccionEvidencia.style.display = 'block';
                } else {
                    seccionEvidencia.style.display = 'none';
                    archivosCarnet = [];
                    if (typeof renderFotosCarnet === 'function') renderFotosCarnet();
                    else document.getElementById('preview-container-carnet').innerHTML = '';
                }
            });
        });

        function sincronizarInputCarnet() {
            const input = document.getElementById('carnet-fotos');
            if (!input) return;
            try {
                const dt = new DataTransfer();
                archivosCarnet.forEach(f => dt.items.add(f));
                input.files = dt.files;
            } catch (_) {}
        }

        function renderFotosCarnet() {
            const preview = document.getElementById('preview-container-carnet');
            if (!preview) return;
            preview.innerHTML = '';
            sincronizarInputCarnet();
            if (window.PibrisaUI && typeof window.PibrisaUI.syncEvidenceBlock === 'function') {
                window.PibrisaUI.syncEvidenceBlock('bloque-fotos-carnet', archivosCarnet.length);
            }
            archivosCarnet.forEach((file) => {
                const container = document.createElement('div');
                container.className = 'pb-evidencia-thumb preview-image-container';
                const img = document.createElement('img');
                img.className = 'preview-image';
                img.alt = file.name || 'Evidencia del carnet';
                img.addEventListener('click', () => {
                    const imgs = Array.from(preview.querySelectorAll('img.preview-image')).map(el => el.src).filter(Boolean);
                    const cur = Math.max(0, imgs.indexOf(img.src));
                    if (window.PibrisaUI && imgs.length) {
                        window.PibrisaUI.openPhotoViewer(imgs, cur, 'Evidencia del Carnet', { icon: 'fas fa-id-card', normalize: false, useNativeOverlay: true });
                    }
                });
                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'pb-thumb-remove remove-btn';
                removeBtn.title = 'Quitar foto';
                removeBtn.innerHTML = '<i class="fas fa-times"></i>';
                removeBtn.onclick = (ev) => {
                    ev.stopPropagation();
                    const pos = archivosCarnet.indexOf(file);
                    if (pos !== -1) archivosCarnet.splice(pos, 1);
                    renderFotosCarnet();
                };
                container.appendChild(img);
                container.appendChild(removeBtn);
                preview.appendChild(container);
                const reader = new FileReader();
                reader.onload = ev => { img.src = ev.target.result; };
                reader.readAsDataURL(file);
            });
        }

        function agregarArchivosCarnet(fileList) {
            const nuevos = Array.from(fileList || []).filter(f => !f.type || f.type.startsWith('image/'));
            if (!nuevos.length) return;
            archivosCarnet.push(...nuevos);
            renderFotosCarnet();
        }

        document.getElementById('carnet-fotos')?.addEventListener('change', function(e) {
            agregarArchivosCarnet(e.target.files);
        });
        if (window.PibrisaUI && typeof window.PibrisaUI.bindEvidenceDropzone === 'function') {
            window.PibrisaUI.bindEvidenceDropzone(
                'bloque-fotos-carnet',
                (files) => agregarArchivosCarnet(files),
                () => document.getElementById('carnet-fotos')?.click()
            );
        }

        async function subirArchivoCarnet(file, identidad, tipo) {
            try {
                const base64Data = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result.split(',')[1]);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
                
                const accionNombre = tipo === 'firma' ? 'uploadFirmaCarnet' : 'uploadCarnet';
                
                const response = await fetch(CARNET_SCRIPT_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        accion: accionNombre,
                        identidad: identidad,
                        archivo: base64Data,
                        nombre: file.name || 'evidencia.png'
                    })
                });
                
                const result = await response.json();
                if (result.success && result.url) return result.url;
                return null;
            } catch (error) {
                console.error('Error subiendo archivo carnet:', error);
                return null;
            }
        }

        async function subirFirmaCarnet(identidad, firmaDataUrl) {
            try {
                const firmaBase64 = firmaDataUrl.split(',')[1];
                const response = await fetch(CARNET_SCRIPT_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        accion: 'uploadFirmaCarnet',
                        identidad: identidad,
                        archivo: firmaBase64,
                        nombre: `firma_carnet_${identidad}.png`
                    })
                });
                const result = await response.json();
                if (result.success && result.url) return result.url;
                return '';
            } catch (error) {
                console.error('Error al subir firma carnet:', error);
                return '';
            }
        }

        document.getElementById('carnet-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const nombre = document.getElementById('carnet-nombre').value.trim();
            const identidad = document.getElementById('carnet-identidad').value.trim();
            const tiempo = document.getElementById('carnet-tiempo').value;
            const teniaCarnet = document.querySelector('input[name="carnet_tenia"]:checked')?.value || '';
            const tieneCarnetAnterior = document.querySelector('input[name="carnet_tiene_anterior"]:checked')?.value || '';
            
            if (!nombre) return Swal.fire('Error', 'Selecciona tu nombre', 'error');
            if (!identidad) return Swal.fire('Error', 'No se pudo obtener tu identidad', 'error');
            if (!tiempo) return Swal.fire('Error', 'Selecciona cuánto tiempo llevas en la organización', 'error');
            if (!teniaCarnet) return Swal.fire('Error', 'Indica si tenías carnet antes', 'error');
            
            if (teniaCarnet === 'Sí') {
                if (!tieneCarnetAnterior) return Swal.fire('Error', 'Indica si tienes el carnet anterior', 'error');
                
                if (tieneCarnetAnterior === 'Sí' && archivosCarnet.length === 0) {
                    return Swal.fire('Error', 'Debes adjuntar al menos una foto del carnet anterior', 'error');
                }
            }
            
            if (isCanvasBlankCarnet(canvasCarnet)) {
                return Swal.fire('Error', 'La firma del solicitante es obligatoria', 'error');
            }
            
            document.getElementById('overlay').style.display = 'flex';
            
            try {
                const firmaDataUrl = canvasCarnet.toDataURL("image/png");
                const firmaUrl = await subirFirmaCarnet(identidad, firmaDataUrl);
                
                let fotosUrls = [];
                if (teniaCarnet === 'Sí' && tieneCarnetAnterior === 'Sí' && archivosCarnet.length > 0) {
                    for (const file of archivosCarnet) {
                        const url = await subirArchivoCarnet(file, identidad, 'evidencia');
                        if (url) fotosUrls.push(url);
                    }
                }
                
                await fetch(CARNET_SCRIPT_URL, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        accion: 'solicitudCarnet',
                        fechaSolicitud: getCurrentDateInHonduras().format('YYYY-MM-DD HH:mm:ss'),
                        colaborador: nombre,
                        identidad: identidad,
                        tiempoOrganizacion: tiempo,
                        teniaCarnet: teniaCarnet,
                        tieneCarnetAnterior: tieneCarnetAnterior,
                        fotos: fotosUrls.join(';'),
                        firma: firmaUrl || ''
                    })
                });
                
                document.getElementById('overlay').style.display = 'none';
                
                Swal.fire({
                    icon: 'success',
                    title: '¡Solicitud enviada!',
                    text: 'Tu solicitud de carnet ha sido registrada exitosamente. Coordinación la revisará pronto.',
                    confirmButtonColor: '#2C73D2'
                });
                
                cerrarSolicitudCarnet();
                
            } catch (error) {
                document.getElementById('overlay').style.display = 'none';
                console.error('Error al enviar solicitud de carnet:', error);
                Swal.fire('Error', 'No se pudo enviar la solicitud. Intenta de nuevo.', 'error');
            }
        });

        // ==================== CUMPLEAÑEROS DEL MES ====================
        const mesesEspanol = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        let mesActual = null;
        let yearActual = null;

        function obtenerCumpleañerosPorMes(mes, year, activos) {
            return activos.filter(persona => {
                const fechaNac = parseFechaNacimientoHonduras(persona.fechaNacimiento);
                return fechaNac && fechaNac.month() === mes;
            }).map(persona => {
                const fechaNac = parseFechaNacimientoHonduras(persona.fechaNacimiento);
                return {
                    nombre: persona.nombre,
                    fechaNacimiento: persona.fechaNacimiento,
                    dia: fechaNac.date(),
                    mes: fechaNac.month(),
                    fotoUrl: persona.fotoUrl || null
                };
            }).sort((a, b) => a.dia - b.dia);
        }

        function renderizarCumpleaños(activos, mes, year) {
            const cumpleañeros = obtenerCumpleañerosPorMes(mes, year, activos);
            const nombreMes = mesesEspanol[mes];
            const container = document.getElementById('birthday-list-container');
            container.innerHTML = '';
            
            const navDiv = document.createElement('div');
            navDiv.className = 'month-navigation';
            navDiv.innerHTML = `
                <button class="month-nav-btn" id="prev-month-btn"><i class="fas fa-chevron-left"></i></button>
                <div class="current-month-display">${nombreMes} ${year}</div>
                <button class="month-nav-btn" id="next-month-btn"><i class="fas fa-chevron-right"></i></button>
                <button class="reset-month-btn" id="reset-month-btn" title="Volver al mes actual"><i class="fas fa-calendar-day"></i></button>
            `;
            container.appendChild(navDiv);
            
            if (cumpleañeros.length === 0) {
                const noBirthdaysDiv = document.createElement('div');
                noBirthdaysDiv.className = 'no-birthdays';
                noBirthdaysDiv.innerHTML = `
                    <i class="fas fa-sad-tear"></i>
                    <p>No hay cumpleañeros registrados para ${nombreMes}</p>
                `;
                container.appendChild(noBirthdaysDiv);
            } else {
                const statsDiv = document.createElement('div');
                statsDiv.className = 'birthday-stats';
                statsDiv.innerHTML = `
                    <h3>${cumpleañeros.length}</h3>
                    <p>${cumpleañeros.length === 1 ? 'cumpleañero' : 'cumpleañeros'} en ${nombreMes}</p>
                `;
                container.appendChild(statsDiv);
                
                const gridDiv = document.createElement('div');
                gridDiv.className = 'birthday-grid';
                
                cumpleañeros.forEach(persona => {
                    const card = document.createElement('div');
                    card.className = 'birthday-card';
                    
                    const fotoSegura = _pbSafeUrl(persona.fotoUrl);
                    const nombreSeguro = _pbEsc(persona.nombre);
                    const diaSeguro = _pbEsc(persona.dia);
                    let avatarHtml = '';
                    if (fotoSegura) {
                        avatarHtml = `<img loading="lazy" decoding="async" src="${_pbEsc(fotoSegura)}" alt="${nombreSeguro}" onerror="this.src=''; this.onerror=null; this.parentElement.innerHTML='<i class=\\'fas fa-user\\'></i>'">`;
                    } else {
                        avatarHtml = `<i class="fas fa-user"></i>`;
                    }
                    
                    card.innerHTML = `
                        <div class="birthday-avatar">
                            ${avatarHtml}
                        </div>
                        <div class="birthday-details">
                            <h4>${nombreSeguro}</h4>
                            <div class="birthday-date-full">
                                <i class="fas fa-calendar-alt"></i> ${diaSeguro} de ${_pbEsc(nombreMes)}
                            </div>
                        </div>
                        <div class="birthday-badge">
                            <i class="fas fa-gift"></i> ${diaSeguro}
                        </div>
                    `;
                    gridDiv.appendChild(card);
                });
                
                container.appendChild(gridDiv);
            }
            
            document.getElementById('prev-month-btn').addEventListener('click', () => cambiarMes(-1));
            document.getElementById('next-month-btn').addEventListener('click', () => cambiarMes(1));
            document.getElementById('reset-month-btn').addEventListener('click', () => resetearMes());
        }
        
        async function cambiarMes(delta) {
            let nuevoMes = mesActual + delta;
            let nuevoYear = yearActual;
            
            if (nuevoMes < 0) {
                nuevoMes = 11;
                nuevoYear--;
            } else if (nuevoMes > 11) {
                nuevoMes = 0;
                nuevoYear++;
            }
            
            mesActual = nuevoMes;
            yearActual = nuevoYear;
            
            try {
                const activos = await cargarDatosActivos();
                renderizarCumpleaños(activos, mesActual, yearActual);
            } catch (error) {
                console.error('Error al cambiar mes:', error);
            }
        }
        
        async function resetearMes() {
            const hondurasDate = getCurrentDateInHonduras();
            mesActual = hondurasDate.month();
            yearActual = hondurasDate.year();
            
            try {
                const activos = await cargarDatosActivos();
                renderizarCumpleaños(activos, mesActual, yearActual);
            } catch (error) {
                console.error('Error al resetear mes:', error);
            }
        }

        async function mostrarCumpleaños() {
            const yaEnMemoria = Array.isArray(datosActivosGlobal) && datosActivosGlobal.length > 0;
            if (!yaEnMemoria) document.getElementById('overlay').style.display = 'flex';
            try {
                const activos = await cargarDatosActivos();
                const hondurasDate = getCurrentDateInHonduras();
                mesActual = hondurasDate.month();
                yearActual = hondurasDate.year();
                renderizarCumpleaños(activos, mesActual, yearActual);
                document.getElementById('birthday-modal').classList.add('active');
            } catch (error) {
                console.error('Error cargando cumpleañeros:', error);
                Swal.fire('Error', 'No se pudo conectar con el servidor', 'error');
            } finally {
                document.getElementById('overlay').style.display = 'none';
            }
        }
        
        function cerrarCumpleaños() {
            document.getElementById('birthday-modal').classList.remove('active');
        }

        // ==================== ENCUESTA DE CLIMA LABORAL ====================
        const ENCUESTA_PROGRESO_KEY = 'encuesta_clima_progreso';
        const ENCUESTA_ENVIADA_KEY = 'encuesta_clima_enviada';

        const canvasEncuesta = document.getElementById("firmaCanvasEncuesta");
        let padEncuesta = null;

        function ensurePadEncuesta() {
            if (!padEncuesta && canvasEncuesta && window.PibrisaSignature) {
                padEncuesta = window.PibrisaSignature.create(canvasEncuesta, {
                    title: 'Firma del Responsable',
                    required: true,
                    containerId: 'firmaContainerEncuesta',
                    eraserButtonId: 'toggleEraserEncuesta',
                    undoButtonId: 'undoEncuesta',
                    redoButtonId: 'redoEncuesta',
                    clearButtonId: 'clearSignatureEncuesta',
                    onChange: () => {
                        try { guardarProgresoEncuesta(); } catch {}
                    }
                });
            }
            return padEncuesta;
        }

        function initializeCanvasEncuesta() {
            const pad = ensurePadEncuesta();
            if (pad) pad.resize(true);
        }

        function clearSignatureEncuesta(silent) {
            const pad = ensurePadEncuesta();
            if (pad) pad.clear(!!silent);
            if (!silent) {
                try { guardarProgresoEncuesta(); } catch {}
            }
        }

        function verificarFirmaEncuesta() {
            const pad = ensurePadEncuesta();
            if (pad) pad.syncStatus(true);
        }

        function isCanvasBlankEncuesta(cnv) {
            return window.PibrisaSignature ? window.PibrisaSignature.isBlank(cnv || canvasEncuesta) : true;
        }

        function setupSignatureEventsEncuesta() {
            ensurePadEncuesta();
        }

        function habilitarEncuesta() {
            const inputs = document.querySelectorAll('#encuesta-form input:not([type="hidden"]), #encuesta-form select, #encuesta-form textarea');
            inputs.forEach(input => { input.disabled = false; });
            
            const starRatings = document.querySelectorAll('.star-rating');
            starRatings.forEach(rating => {
                rating.classList.remove('disabled');
                const radios = rating.querySelectorAll('input[type="radio"]');
                radios.forEach(radio => { radio.disabled = false; });
            });
            
            document.getElementById('encuesta-enviar-btn').disabled = false;
            document.getElementById('encuesta-limpiar-btn').disabled = false;
            
            const pad = ensurePadEncuesta();
            if (pad) pad.setDisabled(false);
            
            if (!canvasEncuesta._initialized) {
                setTimeout(() => {
                    initializeCanvasEncuesta();
                    setupSignatureEventsEncuesta();
                    cargarFirmaProgresoEncuesta();
                    canvasEncuesta._initialized = true;
                }, 300);
            }
        }

        function bloquearCamposExceptoNombre(bloquear) {
            const inputs = document.querySelectorAll('#encuesta-form input:not([type="hidden"]):not(#encuesta-nombre), #encuesta-form select, #encuesta-form textarea');
            inputs.forEach(input => { input.disabled = bloquear; });
            
            const starRatings = document.querySelectorAll('.star-rating');
            starRatings.forEach(rating => {
                if (bloquear) {
                    rating.classList.add('disabled');
                    const radios = rating.querySelectorAll('input[type="radio"]');
                    radios.forEach(radio => { radio.disabled = true; });
                } else {
                    rating.classList.remove('disabled');
                    const radios = rating.querySelectorAll('input[type="radio"]');
                    radios.forEach(radio => { radio.disabled = false; });
                }
            });
            
            document.getElementById('encuesta-enviar-btn').disabled = bloquear;
            document.getElementById('encuesta-limpiar-btn').disabled = false;
            
            const pad = ensurePadEncuesta();
            if (pad) pad.setDisabled(bloquear);
        }

        function bloquearEncuesta(bloquear) {
            const inputs = document.querySelectorAll('#encuesta-form input:not([type="hidden"]), #encuesta-form select, #encuesta-form textarea');
            inputs.forEach(input => { input.disabled = bloquear; });
            
            const starRatings = document.querySelectorAll('.star-rating');
            starRatings.forEach(rating => {
                if (bloquear) {
                    rating.classList.add('disabled');
                    const radios = rating.querySelectorAll('input[type="radio"]');
                    radios.forEach(radio => { radio.disabled = true; });
                } else {
                    rating.classList.remove('disabled');
                    const radios = rating.querySelectorAll('input[type="radio"]');
                    radios.forEach(radio => { radio.disabled = false; });
                }
            });
            
            document.getElementById('encuesta-enviar-btn').disabled = bloquear;
            document.getElementById('encuesta-limpiar-btn').disabled = false;
            
            const pad = ensurePadEncuesta();
            if (pad) pad.setDisabled(bloquear);
        }

        function mostrarEncuesta() {
            document.getElementById('encuesta-modal').classList.add('active');
            
            const fechaHonduras = getCurrentDateInHonduras();
            document.getElementById('encuesta-fecha').value = fechaHonduras.format('YYYY-MM-DD HH:mm:ss');
            
            verificarProgresoEncuesta();
        }

        function cerrarEncuesta() {
            document.getElementById('encuesta-modal').classList.remove('active');
            const enviada = localStorage.getItem(ENCUESTA_ENVIADA_KEY) === 'true';
            if (!enviada) {
                guardarProgresoEncuesta();
            }
        }

        function verificarProgresoEncuesta() {
            const enviada = localStorage.getItem(ENCUESTA_ENVIADA_KEY) === 'true';
            const btnCambiar = document.getElementById('btn-cambiar-encuesta');
            
            if (enviada) {
                document.getElementById('encuesta-enviada-badge').style.display = 'flex';
                document.getElementById('encuesta-enviar-btn').style.display = 'none';
                document.getElementById('encuesta-reenviar-btn').style.display = 'flex';
                document.getElementById('encuesta-limpiar-btn').style.display = 'flex';
                if (btnCambiar) btnCambiar.style.display = 'none';
                cargarProgresoEncuesta();
                bloquearEncuesta(true);
                return;
            }
            
            document.getElementById('encuesta-enviar-btn').style.display = 'flex';
            document.getElementById('encuesta-reenviar-btn').style.display = 'none';
            document.getElementById('encuesta-enviada-badge').style.display = 'none';
            
            const progresoRaw = localStorage.getItem(ENCUESTA_PROGRESO_KEY);
            if (progresoRaw) {
                try {
                    const data = JSON.parse(progresoRaw);
                    if (data.nombre && data.identidad) {
                        document.getElementById('encuesta-nombre').value = data.nombre;
                        document.getElementById('encuesta-identidad').value = data.identidad;

                        if (usuarioSesion && data.identidad === usuarioSesion.identidad) {
                            setColaboradorPorDefectoCampo('encuesta');
                        } else if (usuarioSesion && btnCambiar) {
                            document.getElementById('encuesta-nombre').readOnly = false;
                            document.getElementById('encuesta-nombre').classList.remove('colab-locked');
                            btnCambiar.style.display = 'inline-flex';
                            btnCambiar.classList.add('restore');
                            btnCambiar.innerHTML = '<i class="fas fa-user-check"></i> Mi nombre';
                            btnCambiar.dataset.modo = 'restaurar';
                            activarAutocompleteCampo('encuesta');
                        } else {
                            activarAutocompleteCampo('encuesta');
                        }

                        cargarProgresoEncuesta();
                        habilitarEncuesta();
                        return;
                    }
                } catch (e) {
                    console.error('Error al verificar progreso:', e);
                }
            }
            
            if (usuarioSesion && usuarioSesion.nombre && usuarioSesion.identidad) {
                setColaboradorPorDefectoCampo('encuesta');
                habilitarEncuesta();
            } else {
                setColaboradorPorDefectoCampo('encuesta');
                bloquearCamposExceptoNombre(true);
                document.getElementById('encuesta-nombre').disabled = false;
            }
        }

        function cargarFirmaProgresoEncuesta() {
            try {
                const progreso = JSON.parse(localStorage.getItem(ENCUESTA_PROGRESO_KEY));
                const pad = ensurePadEncuesta();
                if (pad && progreso && progreso.firma) {
                    pad.loadDataURL(progreso.firma, true);
                } else {
                    verificarFirmaEncuesta();
                }
            } catch (e) {}
        }

        function cargarProgresoEncuesta() {
            try {
                const progreso = JSON.parse(localStorage.getItem(ENCUESTA_PROGRESO_KEY));
                if (!progreso) return;
                
                if (progreso.nombre) document.getElementById('encuesta-nombre').value = progreso.nombre;
                if (progreso.identidad) document.getElementById('encuesta-identidad').value = progreso.identidad;

                ['pregunta_tiempo', 'pregunta_area'].forEach(id => {
                    if (progreso[id]) document.getElementById(id).value = progreso[id];
                });
                
                const radioGroups = [
                    'clima_1', 'clima_2', 'clima_3', 'clima_4', 'clima_5', 'clima_6',
                    'super_1', 'super_2', 'super_3', 'super_4', 'super_5', 'super_6', 'super_7', 'super_8',
                    'coord_1', 'coord_2', 'coord_3', 'coord_4',
                    'respeto_1', 'respeto_2', 'respeto_3', 'respeto_4'
                ];
                radioGroups.forEach(name => {
                    if (progreso[name]) {
                        const radio = document.querySelector(`input[name="${name}"][value="${progreso[name]}"]`);
                        if (radio) radio.checked = true;
                    }
                });
                
                ['pregunta_mejorar', 'pregunta_maltrato', 'pregunta_gusta_cambiar'].forEach(id => {
                    if (progreso[id]) document.getElementById(id).value = progreso[id];
                });
                
                if (canvasEncuesta._initialized) {
                    cargarFirmaProgresoEncuesta();
                }
            } catch (error) {
                console.error('Error cargando progreso de encuesta:', error);
            }
        }

        function guardarProgresoEncuesta() {
            try {
                if (localStorage.getItem(ENCUESTA_ENVIADA_KEY) === 'true') return;
                
                const progreso = {
                    nombre: document.getElementById('encuesta-nombre').value,
                    identidad: document.getElementById('encuesta-identidad').value,
                    pregunta_tiempo: document.getElementById('pregunta_tiempo').value,
                    pregunta_area: document.getElementById('pregunta_area').value,
                    pregunta_mejorar: document.getElementById('pregunta_mejorar').value,
                    pregunta_maltrato: document.getElementById('pregunta_maltrato').value,
                    pregunta_gusta_cambiar: document.getElementById('pregunta_gusta_cambiar').value,
                    firma: (canvasEncuesta._initialized && !isCanvasBlankEncuesta(canvasEncuesta)) ? canvasEncuesta.toDataURL('image/png') : ''
                };
                
                const radioGroups = [
                    'clima_1', 'clima_2', 'clima_3', 'clima_4', 'clima_5', 'clima_6',
                    'super_1', 'super_2', 'super_3', 'super_4', 'super_5', 'super_6', 'super_7', 'super_8',
                    'coord_1', 'coord_2', 'coord_3', 'coord_4',
                    'respeto_1', 'respeto_2', 'respeto_3', 'respeto_4'
                ];
                radioGroups.forEach(name => {
                    const checked = document.querySelector(`input[name="${name}"]:checked`);
                    if (checked) progreso[name] = checked.value;
                });
                
                localStorage.setItem(ENCUESTA_PROGRESO_KEY, JSON.stringify(progreso));
            } catch (error) {
                console.error('Error guardando progreso de encuesta:', error);
            }
        }

        document.addEventListener('DOMContentLoaded', async function() {
            document.querySelectorAll('#encuesta-form input, #encuesta-form select, #encuesta-form textarea').forEach(element => {
                element.addEventListener('change', function() {
                    if (localStorage.getItem(ENCUESTA_ENVIADA_KEY) !== 'true') guardarProgresoEncuesta();
                });
                element.addEventListener('input', function() {
                    if (localStorage.getItem(ENCUESTA_ENVIADA_KEY) !== 'true') guardarProgresoEncuesta();
                });
            });

            const sesion = await obtenerSesionAuth();
            if (sesion && sesion.identidad && sesion.sessionToken) {
                modoEspecialActivo = esSesionEspecial(sesion);
                if (!modoEspecialActivo && sesion.nombre) {
                    usuarioSesion = {
                        nombre: sesion.nombre,
                        identidad: sesion.identidad
                    };
                }
            }

            verificarCumpleañosHoyAlCargar();
        });

        function limpiarEncuesta() {
            Swal.fire({
                title: '¿Limpiar formulario?',
                text: 'Se eliminarán todas tus respuestas actuales y se reiniciará el formulario',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Sí, limpiar',
                cancelButtonText: 'Cancelar'
            }).then((result) => {
                if (result.isConfirmed) {
                    localStorage.removeItem(ENCUESTA_ENVIADA_KEY);
                    localStorage.removeItem(ENCUESTA_PROGRESO_KEY);
                    
                    document.getElementById('encuesta-form').reset();
                    if (canvasEncuesta._initialized) clearSignatureEncuesta(true);
                    
                    document.getElementById('encuesta-enviar-btn').style.display = 'flex';
                    document.getElementById('encuesta-reenviar-btn').style.display = 'none';
                    document.getElementById('encuesta-enviada-badge').style.display = 'none';
                    
                    if (usuarioSesion && usuarioSesion.nombre && usuarioSesion.identidad) {
                        setColaboradorPorDefectoCampo('encuesta');
                        habilitarEncuesta();
                    } else {
                        setColaboradorPorDefectoCampo('encuesta');
                        bloquearCamposExceptoNombre(true);
                        document.getElementById('encuesta-nombre').disabled = false;
                    }
                    
                    Swal.fire('Formulario limpiado', 'Puedes volver a llenar la encuesta', 'success');
                }
            });
        }

        async function subirFirmaEncuesta(codigo, firmaDataUrl) {
            try {
                const firmaBase64 = firmaDataUrl.split(',')[1];
                const response = await fetch(ENCUESTA_SCRIPT_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        accion: 'uploadFirmaEncuesta',
                        codigo: codigo,
                        archivo: firmaBase64,
                        nombre: `firma_encuesta_${codigo}.png`
                    })
                });
                const result = await response.json();
                if (result.success && result.url) return result.url;
                return null;
            } catch (error) {
                console.error('Error al subir firma:', error);
                return null;
            }
        }

        function reenviarEncuesta() {
            Swal.fire({
                title: '¿Reenviar encuesta?',
                text: 'Esto enviará nuevamente los datos de la encuesta al servidor',
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#2C73D2',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Sí, reenviar',
                cancelButtonText: 'Cancelar'
            }).then(async (result) => {
                if (result.isConfirmed) {
                    document.getElementById('overlay').style.display = 'flex';
                    try {
                        const progreso = JSON.parse(localStorage.getItem(ENCUESTA_PROGRESO_KEY));
                        if (!progreso) {
                            document.getElementById('overlay').style.display = 'none';
                            Swal.fire('Error', 'No hay datos guardados para reenviar', 'error');
                            return;
                        }
                        
                        const respuestas = {
                            accion: 'encuesta',
                            fecha: document.getElementById('encuesta-fecha').value || getCurrentDateInHonduras().format('YYYY-MM-DD HH:mm:ss'),
                            nombre: progreso.nombre || '',
                            identidad: progreso.identidad || '',
                            tiempo: progreso.pregunta_tiempo || '',
                            area: progreso.pregunta_area || '',
                            mejorar: progreso.pregunta_mejorar || '',
                            maltrato: progreso.pregunta_maltrato || '',
                            gusta_cambiar: progreso.pregunta_gusta_cambiar || ''
                        };
                        
                        const radioGroups = [
                            'clima_1', 'clima_2', 'clima_3', 'clima_4', 'clima_5', 'clima_6',
                            'super_1', 'super_2', 'super_3', 'super_4', 'super_5', 'super_6', 'super_7', 'super_8',
                            'coord_1', 'coord_2', 'coord_3', 'coord_4',
                            'respeto_1', 'respeto_2', 'respeto_3', 'respeto_4'
                        ];
                        radioGroups.forEach(name => {
                            respuestas[name] = progreso[name] || '';
                        });
                        
                        if (progreso.firma) {
                            const codigo = generarCodigo();
                            const firmaUrl = await subirFirmaEncuesta(codigo, progreso.firma);
                            if (firmaUrl) respuestas.firma = firmaUrl;
                        }
                        
                        await fetch(ENCUESTA_SCRIPT_URL, {
                            method: 'POST',
                            mode: 'no-cors',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(respuestas)
                        });
                        
                        document.getElementById('overlay').style.display = 'none';
                        Swal.fire({
                            icon: 'success',
                            title: '¡Encuesta reenviada!',
                            text: 'Los datos han sido enviados nuevamente al servidor.',
                            confirmButtonColor: '#2C73D2'
                        });
                    } catch (error) {
                        document.getElementById('overlay').style.display = 'none';
                        console.error('Error al reenviar encuesta:', error);
                        Swal.fire('Error', 'No se pudo reenviar la encuesta. Intenta de nuevo.', 'error');
                    }
                }
            });
        }

        document.getElementById('encuesta-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            if (localStorage.getItem(ENCUESTA_ENVIADA_KEY) === 'true') {
                Swal.fire('Información', 'Esta encuesta ya fue enviada anteriormente', 'info');
                return;
            }
            
            const nombre = document.getElementById('encuesta-nombre').value.trim();
            const identidad = document.getElementById('encuesta-identidad').value.trim();
            
            if (!nombre) return Swal.fire('Error', 'Selecciona tu nombre', 'error');
            if (!identidad) return Swal.fire('Error', 'No se pudo obtener tu identidad', 'error');
            if (isCanvasBlankEncuesta(canvasEncuesta)) return Swal.fire('Error', 'La firma del responsable es obligatoria', 'error');
            
            const tiempo = document.getElementById('pregunta_tiempo').value;
            const area = document.getElementById('pregunta_area').value;
            
            if (!tiempo) return Swal.fire('Error', 'Selecciona cuánto tiempo llevas en la organización', 'error');
            if (!area) return Swal.fire('Error', 'Selecciona tu área de trabajo', 'error');
            
            const radioGroups = [
                'clima_1', 'clima_2', 'clima_3', 'clima_4', 'clima_5', 'clima_6',
                'super_1', 'super_2', 'super_3', 'super_4', 'super_5', 'super_6', 'super_7', 'super_8',
                'coord_1', 'coord_2', 'coord_3', 'coord_4',
                'respeto_1', 'respeto_2', 'respeto_3', 'respeto_4'
            ];
            
            let todasSeleccionadas = true;
            radioGroups.forEach(name => {
                const checked = document.querySelector(`input[name="${name}"]:checked`);
                if (!checked) todasSeleccionadas = false;
            });
            
            if (!todasSeleccionadas) return Swal.fire('Error', 'Por favor responde todas las preguntas con estrellas', 'error');
            
            const mejorar = document.getElementById('pregunta_mejorar').value.trim();
            const maltrato = document.getElementById('pregunta_maltrato').value.trim();
            const gustaCambiar = document.getElementById('pregunta_gusta_cambiar').value.trim();
            
            if (!mejorar || mejorar.length < 3) return Swal.fire('Error', 'Por favor responde la pregunta sobre qué mejorar', 'error');
            if (!maltrato || maltrato.length < 3) return Swal.fire('Error', 'Por favor responde la pregunta sobre maltrato', 'error');
            if (!gustaCambiar || gustaCambiar.length < 3) return Swal.fire('Error', 'Por favor responde la pregunta sobre qué te gusta y cambiarías', 'error');
            
            const respuestas = {
                accion: 'encuesta',
                fecha: document.getElementById('encuesta-fecha').value,
                nombre: nombre,
                identidad: identidad,
                tiempo: tiempo,
                area: area
            };
            
            radioGroups.forEach(name => {
                const checked = document.querySelector(`input[name="${name}"]:checked`);
                respuestas[name] = checked ? checked.value : '';
            });
            
            respuestas.mejorar = mejorar;
            respuestas.maltrato = maltrato;
            respuestas.gusta_cambiar = gustaCambiar;
            
            const firmaDataUrl = canvasEncuesta.toDataURL("image/png");
            const codigo = generarCodigo();
            
            document.getElementById('overlay').style.display = 'flex';
            
            try {
                guardarProgresoEncuesta();
                const firmaUrl = await subirFirmaEncuesta(codigo, firmaDataUrl);
                if (firmaUrl) respuestas.firma = firmaUrl;
                
                await fetch(ENCUESTA_SCRIPT_URL, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(respuestas)
                });
                
                document.getElementById('overlay').style.display = 'none';
                
                localStorage.setItem(ENCUESTA_ENVIADA_KEY, 'true');
                
                document.getElementById('encuesta-enviada-badge').style.display = 'flex';
                document.getElementById('encuesta-enviar-btn').style.display = 'none';
                document.getElementById('encuesta-reenviar-btn').style.display = 'flex';
                const btnCambiar = document.getElementById('btn-cambiar-encuesta');
                if (btnCambiar) btnCambiar.style.display = 'none';
                
                bloquearEncuesta(true);
                
                Swal.fire({
                    icon: 'success',
                    title: '¡Encuesta enviada!',
                    text: 'Gracias por tu participación, tus respuestas nos ayudarán a mejorar.',
                    confirmButtonColor: '#2C73D2'
                });
            } catch (error) {
                document.getElementById('overlay').style.display = 'none';
                console.error('Error al enviar encuesta:', error);
                Swal.fire('Error', 'No se pudo enviar la encuesta. Intenta de nuevo.', 'error');
            }
        });


        window._pbAbrirGaleriaBienestar = function(anchorEl, idx, titulo) {
            try {
                const grid = anchorEl && anchorEl.closest ? anchorEl.closest('[data-pb-gallery]') : null;
                const list = grid ? JSON.parse(grid.getAttribute('data-pb-gallery') || '[]') : (anchorEl ? [anchorEl.href] : []);
                if (window.PibrisaUI && typeof window.PibrisaUI.openPhotoViewer === 'function' && list.length > 0) {
                    window.PibrisaUI.openPhotoViewer(list, idx || 0, titulo || 'Evidencia Fotográfica', { icon: 'fas fa-images', useNativeOverlay: true });
                }
            } catch {}
        };
