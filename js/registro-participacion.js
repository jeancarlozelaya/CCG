// ====================================================================
// === INICIO: VARIABLES GLOBALES Y CONSTANTES ===
// ====================================================================

const SESSION_KEY = 'momentoValorSessionData'; 
const PARTICIPACION_STORAGE_KEY = 'participacionPdfsAlmacenados';
const MAX_PDFS_ALMACENADOS = 5;
const GET_SCRIPT_URL = window.PIBRISA_ENDPOINTS.PARTICIPACION_OBTENER;
const SCRIPT_URL = window.PIBRISA_ENDPOINTS.PARTICIPACION_ENVIAR;

let isDrawing = false;
let isErasing = false;
let lastX = 0;
let lastY = 0;
const canvas = document.getElementById("firmaCanvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const undoStack = [];
const redoStack = [];
const MAX_UNDO_STEPS = 25;

let generatedPdfData = null;

const ACTIVOS_CACHE_KEY = 'pibrisa_activos_cache';
let usuarioSesion = null;
let modoEspecialActivo = true;
let allColaboradores = [];
let colaboradoresMap = {};
let selectedColaboradorIndex = -1;
let filteredColaboradores = [];

function precargarColaboradoresDesdeCache() {
    try {
        const raw = localStorage.getItem(ACTIVOS_CACHE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.activos)) {
                parsed.activos.forEach(c => {
                    if (c && c.nombre) {
                        const nomUpper = String(c.nombre).trim().toUpperCase();
                        if (nomUpper && !allColaboradores.includes(nomUpper)) {
                            allColaboradores.push(nomUpper);
                        }
                        if (c.identidad && !colaboradoresMap[nomUpper]) {
                            colaboradoresMap[nomUpper] = String(c.identidad).trim();
                        }
                    }
                });
            }
        }
    } catch (e) {}
    if (usuarioSesion && usuarioSesion.nombre) {
        const nomUpper = usuarioSesion.nombre.trim().toUpperCase();
        if (!allColaboradores.includes(nomUpper)) allColaboradores.push(nomUpper);
        if (usuarioSesion.identidad) colaboradoresMap[nomUpper] = usuarioSesion.identidad;
    }
}

function aplicarColaboradorSesion() {
    const input = document.getElementById('colaborador');
    const btn = document.getElementById('btn-cambiar-colaborador');
    const hint = document.getElementById('colaborador-hint');
    if (!input) return;
    if (usuarioSesion && usuarioSesion.nombre) {
        input.value = usuarioSesion.nombre.trim().toUpperCase();
        input.readOnly = true;
        input.classList.add('colab-locked');
        if (btn) {
            btn.style.display = 'inline-flex';
            btn.dataset.modo = 'cambiar';
            btn.classList.remove('restore');
            btn.innerHTML = '<i class="fas fa-exchange-alt"></i> <span>Cambiar</span>';
        }
        if (hint) {
            hint.textContent = 'Tu nombre se cargó automáticamente. Toca "Cambiar" si registrarás a otro compañero.';
        }
        hideSuggestions();
        verificarColaboradorValido();
    } else {
        input.readOnly = false;
        input.classList.remove('colab-locked');
        if (btn) btn.style.display = 'none';
    }
}

function toggleCambiarColaborador() {
    const input = document.getElementById('colaborador');
    const btn = document.getElementById('btn-cambiar-colaborador');
    const hint = document.getElementById('colaborador-hint');
    if (!input || !btn || input.disabled) return;

    if (btn.dataset.modo === 'restaurar' && usuarioSesion) {
        aplicarColaboradorSesion();
        saveSession();
    } else {
        input.readOnly = false;
        input.classList.remove('colab-locked');
        input.value = '';
        btn.dataset.modo = 'restaurar';
        btn.classList.add('restore');
        btn.innerHTML = '<i class="fas fa-user-check"></i> <span>Mi nombre</span>';
        if (hint) {
            hint.textContent = 'Escribe el nombre del compañero y tócalo de la lista de sugerencias.';
        }
        verificarColaboradorValido();
        input.focus();
    }
}

// ====================================================================
// === INICIO: LÓGICA DE SESIÓN (AUTOGUARDADO Y RECUPERACIÓN) ===
// ====================================================================

function saveSession() {
    if (document.getElementById('colaborador').disabled) return;

    const colaboradorVal = $('#colaborador').val();
    const fechaVal = $('#fecha').val();
    const firmaData = isCanvasBlank(canvas) ? null : canvas.toDataURL();
    
    const respuestas = [];
    $("#preguntas").find(".question-container").each(function() {
        const respuestaElement = $(this).find(".question-answer-input").get(0);
        respuestas.push(respuestaElement ? respuestaElement.value : null);
    });

    const hasAnswers = respuestas.some(val => val && val.toString().trim() !== '');
    const hasSignature = !isCanvasBlank(canvas);
    
    const isDifferentColab = !!(usuarioSesion && colaboradorVal && colaboradorVal.trim().toUpperCase() !== usuarioSesion.nombre.trim().toUpperCase());
    if ((!colaboradorVal || (usuarioSesion && !isDifferentColab)) && !hasAnswers && !hasSignature) { 
         localStorage.removeItem(SESSION_KEY);
         return; 
    }
    
    const sessionData = {
        fecha: fechaVal,
        colaborador: colaboradorVal,
        respuestas: respuestas,
        firmaData: firmaData
    };
    
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
    verificarFirma();
}

function loadSession() {
    const dataString = localStorage.getItem(SESSION_KEY);
    if (!dataString) return;
    
    try {
        const data = JSON.parse(dataString);
        
        if (data.fecha) $('#fecha').val(data.fecha);
        const colabGuardado = String(data.colaborador || '').trim().toUpperCase();
        if (usuarioSesion && (!colabGuardado || colabGuardado === usuarioSesion.nombre.trim().toUpperCase())) {
            aplicarColaboradorSesion();
        } else {
            const inputCol = document.getElementById('colaborador');
            const btn = document.getElementById('btn-cambiar-colaborador');
            if (inputCol) {
                inputCol.readOnly = false;
                inputCol.classList.remove('colab-locked');
                inputCol.value = data.colaborador || '';
            }
            if (usuarioSesion && btn) {
                btn.style.display = 'inline-flex';
                btn.dataset.modo = 'restaurar';
                btn.classList.add('restore');
                btn.innerHTML = '<i class="fas fa-user-check"></i> <span>Mi nombre</span>';
            }
            verificarColaboradorValido();
        }
        
        if (data.respuestas) {
            $("#preguntas").find(".question-container").each(function(index, element) {
                const savedVal = data.respuestas[index];
                if (savedVal !== undefined && savedVal !== null) {
                    const respuestaElement = $(element).find(".question-answer-input").get(0);
                    if (respuestaElement) {
                        respuestaElement.value = savedVal;
                    }
                    // Sincronizar tarjetas de opción visual si existen
                    $(element).find(".option-card").each(function() {
                        if ($(this).attr("data-value") === savedVal) {
                            $(this).addClass("selected");
                        } else {
                            $(this).removeClass("selected");
                        }
                    });
                    checkQuestionContainer(element);
                }
            });
        }
        
        updateProgressBar();
        undoStack.length = 0;
        redoStack.length = 0;

        if (data.firmaData) {
            const img = new Image();
            img.src = data.firmaData;
            img.onload = () => {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.fillStyle = "#FFFFFF";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                updateButtonStates();
                verificarFirma();
            };
        } else {
            updateButtonStates();
            verificarFirma();
        }
        
    } catch (e) {
        console.error("Error al cargar sesión (datos corruptos):", e);
        clearSession();
    }
}

function clearSession() {
    localStorage.removeItem(SESSION_KEY); 
}

function fullFormReset() {
    if (usuarioSesion && usuarioSesion.nombre) {
        aplicarColaboradorSesion();
    } else {
        $('#colaborador').val('');
        verificarColaboradorValido();
    }
    
    $("#preguntas").find(".question-container").each(function() {
        const el = $(this).find(".question-answer-input").get(0);
        if (el) el.value = '';
        $(this).find(".options-grid").removeClass("disabled-options");
        $(this).find(".option-card").removeClass("selected eval-correct eval-wrong");
        $(this).css({ backgroundColor: '', border: '' });
        $(this).removeClass("needs-attention");
        $(this).find(".respuesta-correcta-texto").hide().html('');
        checkQuestionContainer(this);
    });
    
    updateProgressBar();
    undoStack.length = 0;
    redoStack.length = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    updateButtonStates();
    verificarFirma();
    setTodayDate();
    clearSession();
}

function resetForNewEntry() {
    generatedPdfData = null;

    $("#colaborador").prop('disabled', false);
    canvas.style.pointerEvents = 'auto';
    document.getElementById("toggleEraser").disabled = false;
    document.getElementById("undo").disabled = false;
    document.getElementById("redo").disabled = false;
    document.getElementById("clearSignature").disabled = false;

    if (isErasing) {
        isErasing = false;
        const eraserBtn = document.getElementById("toggleEraser");
        eraserBtn.classList.remove("active");
        eraserBtn.innerHTML = '<i class="fas fa-eraser"></i>';
    }

    $("#preguntas").find(".question-answer-input").prop('disabled', false);

    document.getElementById('notac').style.display = 'none';
    document.getElementById('nota').value = '';

    const btnEnviar = document.getElementById('btnEnviar');
    btnEnviar.style.pointerEvents = 'auto';
    checkTemaAndToggleSubmit(document.getElementById('tema').value);
    document.getElementById('btnNuevoRegistro').style.display = 'none';

    fullFormReset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function checkForSavedSession() {
    return new Promise((resolve) => {
        if (localStorage.getItem(SESSION_KEY)) {
            Swal.fire({
                title: 'Trabajo Pendiente',
                text: 'Detectamos un progreso no enviado. ¿Deseas recuperarlo?',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Sí, recuperar',
                cancelButtonText: 'No, empezar de cero',
                allowOutsideClick: false
            }).then((result) => {
                if (result.isConfirmed) {
                    loadSession();
                    Swal.fire('¡Listo!', 'Tu sesión ha sido restaurada.', 'success');
                    resolve();
                } else if (result.isDismissed) { 
                    Swal.fire({
                        title: '¿Estás 100% seguro?',
                        html: "Esta acción es irreversible y todo su progreso se perderá.",
                        icon: 'error',
                        showCancelButton: true,
                        confirmButtonText: 'Sí, borrar todo',
                        cancelButtonText: 'Cancelar',
                        confirmButtonColor: '#e74c3c'
                    }).then((deleteResult) => {
                        if (deleteResult.isConfirmed) {
                            clearSession();
                            fullFormReset();
                            Swal.fire('Eliminado', 'Se ha borrado el progreso anterior.', 'success');
                        } else {
                            loadSession();
                            Swal.fire('¡Restaurado!', 'Tu sesión ha sido restaurada.', 'success');
                        }
                        resolve();
                    });
                }
            });
        } else {
            resolve();
        }
    });
}

// ====================================================================
// ===== CÓDIGO PARA LA FIRMA =====
// ====================================================================

function initializeCanvas() {
    const container = canvas.parentElement;
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width > 0 ? rect.width : 400;
    canvas.height = rect.height > 0 ? rect.height : 200;
    
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    updateButtonStates();
}

function getCoordinates(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    if (e.touches && e.touches.length > 0) {
        return {
            x: (e.touches[0].clientX - rect.left) * scaleX,
            y: (e.touches[0].clientY - rect.top) * scaleY
        };
    } else if (e.offsetX !== undefined) {
        return {
            x: e.offsetX * scaleX,
            y: e.offsetY * scaleY
        };
    } else if (e.clientX !== undefined) {
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }
    return { x: 0, y: 0 };
}

function startDrawing(e) {
    e.preventDefault();
    saveToUndoStack();
    isDrawing = true;
    const { x, y } = getCoordinates(e);
    lastX = x;
    lastY = y;
    
    ctx.beginPath();
    ctx.arc(x, y, (isErasing ? 20 : 4) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isErasing ? "#FFFFFF" : "#000000";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y);
}

function draw(e) {
    if (!isDrawing) return;
    e.preventDefault();
    
    const { x, y } = getCoordinates(e);
    
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(x, y);
    ctx.strokeStyle = isErasing ? "#FFFFFF" : "#000000";
    ctx.lineWidth = isErasing ? 20 : 4;
    ctx.stroke();
    
    lastX = x;
    lastY = y;
}

function stopDrawing() {
    if (isDrawing) {
        isDrawing = false;
        setTimeout(saveSession, 300); 
        setTimeout(verificarFirma, 50);
    }
}

function saveToUndoStack() {
    if (undoStack.length >= MAX_UNDO_STEPS) {
        undoStack.shift();
    }
    undoStack.push(canvas.toDataURL());
    redoStack.length = 0;
    updateButtonStates();
}

function undo() {
    if (undoStack.length > 0) {
        redoStack.push(canvas.toDataURL());
        const lastState = undoStack.pop();
        const img = new Image();
        img.src = lastState;
        img.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            verificarFirma();
            saveSession();
        };
        updateButtonStates();
    }
}

function redo() {
    if (redoStack.length > 0) {
        undoStack.push(canvas.toDataURL());
        const lastState = redoStack.pop();
        const img = new Image();
        img.src = lastState;
        img.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            verificarFirma();
            saveSession();
        };
        updateButtonStates();
    }
}

function updateButtonStates() {
    document.getElementById("undo").style.display = undoStack.length > 0 ? "inline-flex" : "none";
    document.getElementById("redo").style.display = redoStack.length > 0 ? "inline-flex" : "none";
}

function clearSignature() {
    saveToUndoStack();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    setTimeout(() => {
        verificarFirma();
        saveSession();
    }, 100);
    
    updateButtonStates();
}

function setupSignatureEvents() {
    canvas.addEventListener("mousedown", startDrawing);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopDrawing);
    canvas.addEventListener("mouseout", stopDrawing);
    
    canvas.addEventListener("touchstart", function(e) {
        startDrawing(e);
        e.preventDefault();
    }, { passive: false });
    
    canvas.addEventListener("touchmove", function(e) {
        draw(e);
        e.preventDefault();
    }, { passive: false });
    
    canvas.addEventListener("touchend", stopDrawing);
    canvas.addEventListener("touchcancel", stopDrawing);
    
    document.getElementById("toggleEraser").addEventListener("click", function() {
        isErasing = !isErasing;
        this.classList.toggle("active");
        this.innerHTML = isErasing ? 
            '<i class="fas fa-pen"></i>' : 
            '<i class="fas fa-eraser"></i>';
    });
    
    document.getElementById("undo").addEventListener("click", undo);
    document.getElementById("redo").addEventListener("click", redo);
    document.getElementById("clearSignature").addEventListener("click", clearSignature);
    
    canvas.addEventListener("contextmenu", function(e) { e.preventDefault(); });
    canvas.style.touchAction = "none";
    canvas.style.msTouchAction = "none";
}

function isCanvasBlank(canvas) {
    try {
        const context = canvas.getContext('2d');
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixelBuffer = new Uint32Array(imageData.data.buffer);
        
        let nonWhitePixels = 0;
        for (let i = 0; i < pixelBuffer.length; i++) {
            if (pixelBuffer[i] !== 0xFFFFFFFF && pixelBuffer[i] !== 0x00000000) {
                nonWhitePixels++;
            }
        }
        return nonWhitePixels <= 100;
    } catch (error) {
        console.error('Error al verificar canvas:', error);
        return true;
    }
}

function verificarFirma() {
    const hayFirma = !isCanvasBlank(canvas);
    const firmaCard = document.getElementById('firma-card');
    const firmaPill = document.getElementById('firma-status-pill');

    if (hayFirma) {
        canvas.classList.add('signed');
        firmaCard.classList.add('valid-card');
        firmaPill.textContent = '✓ Firmado';
        firmaPill.classList.add('valid');
    } else {
        canvas.classList.remove('signed');
        firmaCard.classList.remove('valid-card');
        firmaPill.textContent = 'Pendiente';
        firmaPill.classList.remove('valid');
    }
}

// ====================================================================
// === INICIO: LÓGICA DE AUTOCOMPLETADO ===
// ====================================================================

function initAutocomplete() {
    const input = document.getElementById('colaborador');
    
    input.addEventListener('input', function(e) {
        const value = e.target.value.toUpperCase();
        filteredColaboradores = allColaboradores.filter(col => 
            col.toUpperCase().includes(value)
        );
        
        showSuggestions(filteredColaboradores);
        verificarColaboradorValido();
        saveSession();
    });
    
    input.addEventListener('keydown', function(e) {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            highlightSuggestion('down');
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            highlightSuggestion('up');
        } else if (e.key === 'Enter') {
            e.preventDefault();
            selectHighlightedSuggestion();
        } else if (e.key === 'Escape') {
            hideSuggestions();
        }
    });
    
    input.addEventListener('blur', function() {
        setTimeout(hideSuggestions, 200);
    });
    
    document.addEventListener('click', function(e) {
        const suggestionsContainer = document.getElementById('colaborador-suggestions');
        if (!input.contains(e.target) && !suggestionsContainer.contains(e.target)) {
            hideSuggestions();
        }
    });
}

function showSuggestions(suggestions) {
    const suggestionsContainer = document.getElementById('colaborador-suggestions');
    suggestionsContainer.innerHTML = '';
    
    if (suggestions.length === 0) {
        hideSuggestions();
        return;
    }
    
    suggestions.forEach((suggestion, index) => {
        const div = document.createElement('div');
        div.className = 'autocomplete-suggestion';
        div.textContent = suggestion;
        div.dataset.index = index;
        
        div.addEventListener('mousedown', function(e) {
            e.preventDefault();
            selectSuggestion(suggestion);
        });
        
        div.addEventListener('mouseover', function() {
            highlightSuggestionIndex(index);
        });
        
        suggestionsContainer.appendChild(div);
    });
    
    suggestionsContainer.style.display = 'block';
    selectedColaboradorIndex = -1;
}

function hideSuggestions() {
    const suggestionsContainer = document.getElementById('colaborador-suggestions');
    suggestionsContainer.style.display = 'none';
    selectedColaboradorIndex = -1;
}

function highlightSuggestion(direction) {
    const suggestions = document.querySelectorAll('.autocomplete-suggestion');
    if (suggestions.length === 0) return;
    
    suggestions.forEach(s => s.classList.remove('highlighted'));
    
    if (direction === 'down') {
        selectedColaboradorIndex = (selectedColaboradorIndex + 1) % suggestions.length;
    } else {
        selectedColaboradorIndex = (selectedColaboradorIndex - 1 + suggestions.length) % suggestions.length;
    }
    
    suggestions[selectedColaboradorIndex].classList.add('highlighted');
    suggestions[selectedColaboradorIndex].scrollIntoView({ block: 'nearest' });
}

function highlightSuggestionIndex(index) {
    const suggestions = document.querySelectorAll('.autocomplete-suggestion');
    suggestions.forEach(s => s.classList.remove('highlighted'));
    selectedColaboradorIndex = index;
    
    if (index >= 0 && index < suggestions.length) {
        suggestions[index].classList.add('highlighted');
    }
}

function selectHighlightedSuggestion() {
    if (selectedColaboradorIndex >= 0 && filteredColaboradores[selectedColaboradorIndex]) {
        selectSuggestion(filteredColaboradores[selectedColaboradorIndex]);
    }
}

function selectSuggestion(suggestion) {
    document.getElementById('colaborador').value = suggestion;
    hideSuggestions();
    verificarColaboradorValido();
    saveSession();
}

function verificarColaboradorValido() {
    const input = $("#colaborador");
    const card = document.getElementById('colaborador-card');
    const pill = document.getElementById('colaborador-status-pill');
    const colaborador = input.val().trim().toUpperCase();
    const esUsuarioDeSesion = !!(usuarioSesion && usuarioSesion.nombre && colaborador === usuarioSesion.nombre.trim().toUpperCase());
    const esValido = esUsuarioDeSesion || allColaboradores.includes(colaborador);
    
    card.classList.remove('valid-card', 'invalid-card');
    pill.classList.remove('valid', 'invalid');

    if (colaborador === '') {
         input.css("border-color", "#dce1e6");
         pill.textContent = 'Pendiente';
    } else if (esValido) {
        input.css("border-color", "#2ecc71");
        card.classList.add('valid-card');
        pill.textContent = '✓ Válido';
        pill.classList.add('valid');
    } else {
        input.css("border-color", "#e74c3c");
        card.classList.add('invalid-card');
        pill.textContent = 'Selecciona de la lista';
        pill.classList.add('invalid');
    }
    return esValido;
}

// ====================================================================
// === INICIO: LÓGICA DE CARGA, PREGUNTAS MODERNAS Y VALIDACIÓN ===
// ====================================================================

function checkTemaAndToggleSubmit(temaValue) {
    const btnEnviar = document.getElementById('btnEnviar');
    const isTemaInvalid = !temaValue || temaValue === "Tema no disponible" || temaValue.trim() === "";

    if (isTemaInvalid) {
        btnEnviar.disabled = true;
        btnEnviar.title = 'No se puede enviar porque el tema no está disponible.';
    } else {
        if (btnEnviar.style.pointerEvents !== 'none') {
            btnEnviar.disabled = false;
        }
        btnEnviar.title = '';
    }
}

document.addEventListener("DOMContentLoaded", async function () {
    try {
        if (window.PibrisaAuth) {
            const sesion = await window.PibrisaAuth.obtenerSesion();
            if (sesion && sesion.identidad && sesion.sessionToken) {
                modoEspecialActivo = window.PibrisaAuth.isMasterSession(sesion);
                if (!modoEspecialActivo && sesion.nombre) {
                    usuarioSesion = {
                        identidad: String(sesion.identidad).trim(),
                        nombre: String(sesion.nombre).trim()
                    };
                }
            }
        }
    } catch (e) {}
    precargarColaboradoresDesdeCache();
    initializeCanvas();
    setupSignatureEvents();
    initAutocomplete();
    aplicarColaboradorSesion();
    verificarFirma();
    setTodayDate();
    
    document.getElementById('overlay').style.display = 'flex';

    try {
        const response = await fetch(GET_SCRIPT_URL + "?modulo=participacion&t=" + Date.now(), { method: "GET" });
        if (!response.ok) throw new Error("Error al obtener los datos del script");

        const data = await response.json();
        
        if (data.colaboradores) allColaboradores = data.colaboradores;
        if (data.colaboradoresMap) colaboradoresMap = data.colaboradoresMap;
        if (usuarioSesion && usuarioSesion.nombre) {
            const nomUpper = usuarioSesion.nombre.trim().toUpperCase();
            if (!allColaboradores.includes(nomUpper)) allColaboradores.push(nomUpper);
            if (usuarioSesion.identidad && !colaboradoresMap[nomUpper]) {
                colaboradoresMap[nomUpper] = usuarioSesion.identidad;
            }
            aplicarColaboradorSesion();
        }

        document.getElementById('overlay').style.display = 'none';

        const temaInput = document.getElementById("tema");
        temaInput.value = data.tema ? data.tema : "Tema no disponible";

        checkTemaAndToggleSubmit(temaInput.value);

        generateQuestions(data.preguntas || []);
        setupQuestionContainers();
        updateProgressBar();

        await checkForSavedSession();
        
        configurarEventos();
        mostrarBotonesParticipacionPendiente();

    } catch (error) {
        document.getElementById('overlay').style.display = 'none';
        Swal.fire("Error", "Hubo un error al cargar las preguntas: " + error.message, "error");
        checkTemaAndToggleSubmit(null);
    } 
});

function setTodayDate() {
    const fechaInput = document.getElementById("fecha");
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    fechaInput.value = `${yyyy}-${mm}-${dd}`;
}

function configurarEventos() {
    $("#fecha, #tema").on("change input", function() {
         saveSession();
    });
    
    $("#preguntas").on("change input", "textarea.question-answer-input", function() {
         saveSession();
    });
}

function generateQuestions(preguntasData) {
    const preguntasContainer = document.getElementById("preguntas");
    preguntasContainer.innerHTML = "";

    const progressBar = document.getElementById("quiz-progress-bar");
    progressBar.style.display = preguntasData.length > 0 ? "block" : "none";

    const letras = ["A", "B", "C", "D", "E", "F"];

    preguntasData.forEach((pregunta, index) => {
        const preguntaDiv = document.createElement("div");
        preguntaDiv.id = `pregunta${index + 1}`;
        preguntaDiv.classList.add("question-container", "auto-save-group");

        // Encabezado de tarjeta: Número + Texto + Estado
        const headerDiv = document.createElement("div");
        headerDiv.className = "question-header";

        const titleWrap = document.createElement("div");
        titleWrap.className = "question-title-wrap";

        const numBadge = document.createElement("span");
        numBadge.className = "question-number";
        numBadge.textContent = index + 1;

        const preguntaTexto = document.createElement("label");
        preguntaTexto.className = "question-label";
        preguntaTexto.textContent = pregunta.texto;

        titleWrap.appendChild(numBadge);
        titleWrap.appendChild(preguntaTexto);

        const statusPill = document.createElement("span");
        statusPill.className = "status-pill";
        statusPill.textContent = "Pendiente";

        headerDiv.appendChild(titleWrap);
        headerDiv.appendChild(statusPill);
        preguntaDiv.appendChild(headerDiv);

        // Respuesta correcta oculta
        const respuestaCorrecta = document.createElement("input");
        respuestaCorrecta.value = pregunta.respuestaCorrecta ?? "";
        respuestaCorrecta.classList.add("respuesta-correcta");
        respuestaCorrecta.type = "hidden";
        preguntaDiv.appendChild(respuestaCorrecta);

        // TIPO 1 (Verdadero/Falso) o TIPO 2 (Opción Múltiple) -> Tarjetas clicables
        if (pregunta.tipo === 1 || pregunta.tipo === 2) {
            const hiddenAnswer = document.createElement("input");
            hiddenAnswer.type = "hidden";
            hiddenAnswer.name = `pregunta${pregunta.id}`;
            hiddenAnswer.classList.add("question-answer-input", "auto-save");
            preguntaDiv.appendChild(hiddenAnswer);

            const hint = document.createElement("span");
            hint.className = "field-hint";
            hint.textContent = pregunta.tipo === 1
                ? "Toca Verdadero o Falso para elegir tu respuesta:"
                : "Toca una de las siguientes opciones:";
            preguntaDiv.appendChild(hint);

            const optionsGrid = document.createElement("div");
            optionsGrid.className = pregunta.tipo === 1 ? "options-grid two-cols" : "options-grid";

            const opciones = pregunta.tipo === 1
                ? ["Verdadero", "Falso"]
                : (pregunta.opciones || []).filter(op => String(op).trim() !== "");

            opciones.forEach((opcion, optIdx) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "option-card";
                btn.setAttribute("data-value", opcion);

                const letterSpan = document.createElement("span");
                letterSpan.className = "option-letter";
                letterSpan.textContent = pregunta.tipo === 1
                    ? (opcion === "Verdadero" ? "✓" : "✕")
                    : (letras[optIdx] || optIdx + 1);

                const textSpan = document.createElement("span");
                textSpan.className = "option-text";
                textSpan.textContent = opcion;

                const checkIcon = document.createElement("i");
                checkIcon.className = "fas fa-check-circle option-check";

                btn.appendChild(letterSpan);
                btn.appendChild(textSpan);
                btn.appendChild(checkIcon);

                btn.addEventListener("click", function() {
                    if (optionsGrid.classList.contains("disabled-options")) return;

                    optionsGrid.querySelectorAll(".option-card").forEach(c => c.classList.remove("selected"));
                    btn.classList.add("selected");
                    hiddenAnswer.value = opcion;

                    preguntaDiv.classList.remove("needs-attention");
                    checkQuestionContainer(preguntaDiv);
                    updateProgressBar();
                    saveSession();
                });

                optionsGrid.appendChild(btn);
            });

            preguntaDiv.appendChild(optionsGrid);

        } else if (pregunta.tipo === 3) {
            const hint = document.createElement("span");
            hint.className = "field-hint";
            hint.innerHTML = '<i class="fas fa-pen"></i> Escribe tu respuesta con tus propias palabras:';
            preguntaDiv.appendChild(hint);

            const textoLibre = document.createElement("textarea");
            textoLibre.name = `pregunta${pregunta.id}`;
            textoLibre.rows = 3;
            textoLibre.placeholder = "Escribe tu respuesta aquí...";
            textoLibre.classList.add("question-answer-input", "auto-save");
            preguntaDiv.appendChild(textoLibre);
        }
        
        const respuestaCorrectaTexto = document.createElement("div");
        respuestaCorrectaTexto.className = "respuesta-correcta-texto";
        respuestaCorrectaTexto.style.display = 'none';
        preguntaDiv.appendChild(respuestaCorrectaTexto);

        preguntasContainer.appendChild(preguntaDiv);
    });
}

function checkQuestionContainer(container) {
    if (!container) return;
    const answerEl = container.querySelector('.question-answer-input');
    const statusPill = container.querySelector('.status-pill');
    const isComplete = answerEl && String(answerEl.value).trim() !== "";

    if (isComplete) {
        container.classList.remove('incomplete', 'needs-attention');
        container.classList.add('complete');
        if (statusPill) {
            statusPill.textContent = '✓ Lista';
            statusPill.classList.add('done');
        }
    } else {
        container.classList.remove('complete');
        container.classList.add('incomplete');
        if (statusPill) {
            statusPill.textContent = 'Pendiente';
            statusPill.classList.remove('done');
        }
    }
}

function updateProgressBar() {
    const containers = document.querySelectorAll('#preguntas .question-container');
    const total = containers.length;
    let respondidas = 0;

    containers.forEach(c => {
        if (c.classList.contains('complete')) respondidas++;
    });

    const pct = total > 0 ? Math.round((respondidas / total) * 100) : 0;
    const fill = document.getElementById('progress-fill');
    const text = document.getElementById('progress-text');

    if (fill) fill.style.width = `${pct}%`;
    if (text) {
        text.textContent = `${respondidas} de ${total} respondidas`;
        text.classList.toggle('all-done', total > 0 && respondidas === total);
    }
}

function setupQuestionContainers() {
    const questionContainers = document.querySelectorAll('#preguntas .question-container');
    questionContainers.forEach(container => {
        const textarea = container.querySelector('textarea.question-answer-input');
        if (textarea) {
            textarea.addEventListener('input', () => {
                checkQuestionContainer(container);
                updateProgressBar();
            });
            textarea.addEventListener('change', () => {
                checkQuestionContainer(container);
                updateProgressBar();
            });
        }
        checkQuestionContainer(container);
    });
}

function validarFormularioCompleto() {
    const colaborador = $("#colaborador").val();
    const esColaboradorValido = verificarColaboradorValido();
    
    if (colaborador === "" || !esColaboradorValido) {
        document.getElementById('colaborador-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
        Swal.fire('Datos Incompletos', 'Por favor selecciona un Colaborador válido de la lista de sugerencias.', 'warning');
        return;
    }
    
    if (isCanvasBlank(canvas)) {
        document.getElementById('firma-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
        Swal.fire('Firma Faltante', 'La firma del colaborador es obligatoria.', 'warning');
        return;
    }

    const preguntas = $("#preguntas").find(".question-container");
    let totalPreguntas = 0;
    let respuestasCompletas = 0;
    let primeraIncompleta = null;

    preguntas.each(function() {
        totalPreguntas++;
        if ($(this).hasClass('complete')) {
            respuestasCompletas++;
        } else {
            $(this).addClass('needs-attention');
            if (!primeraIncompleta) primeraIncompleta = this;
        }
    });
    
    if (respuestasCompletas !== totalPreguntas) {
        Swal.fire({
            title: 'Cuestionario Incompleto',
            html: `Hay <strong>${totalPreguntas - respuestasCompletas} de ${totalPreguntas}</strong> preguntas sin responder.<br>¿Deseas enviar el formulario de todas formas?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, enviar incompleto',
            cancelButtonText: 'No, quiero revisar',
            confirmButtonColor: '#f39c12',
            cancelButtonColor: '#6c757d',
            width: '500px'
        }).then((result) => {
            if (result.isConfirmed) {
                generarPDF();
            } else if (primeraIncompleta) {
                primeraIncompleta.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });
        return;
    }

    generarPDF();
}

function lockFormForReview(colaborador, tema, calificacion) {
    const btnEnviar = document.getElementById('btnEnviar');
    btnEnviar.disabled = true;
    btnEnviar.style.pointerEvents = 'none';
    document.getElementById('btnNuevoRegistro').style.display = 'inline-block';

    $("#colaborador").prop('disabled', true);
    const btnCambiar = document.getElementById('btn-cambiar-colaborador');
    if (btnCambiar) btnCambiar.style.display = 'none';
    
    canvas.style.pointerEvents = 'none'; 
    document.getElementById("toggleEraser").disabled = true;
    document.getElementById("undo").disabled = true;
    document.getElementById("redo").disabled = true;
    document.getElementById("clearSignature").disabled = true;
    
    $("#preguntas").find(".question-answer-input").prop('disabled', true);
    $("#preguntas").find(".options-grid").addClass("disabled-options");
    
    const notacEl = document.getElementById('notac');
    notacEl.style.borderColor = calificacion >= 70 ? 'var(--success-color)' : (calificacion >= 50 ? 'var(--warning-color)' : 'var(--accent-color)');
    document.getElementById('nota').value = `Nota: ${calificacion.toFixed(2)}%`;
    notacEl.style.display = 'block';
    document.getElementById('nota').disabled = true;

    $("#colaborador").val(colaborador);
    $("#tema").val(tema);
    
    clearSession();
}

// ====================================================================
// === INICIO: LÓGICA DE GUARDADO LOCAL Y GESTIÓN DE PENDIENTES ===
// ====================================================================

function dataUrlToBlob(dataUrl) {
    const parts = dataUrl.split(';base64,');
    const contentType = parts[0].split(':')[1];
    const raw = window.atob(parts[1]);
    const rawLength = raw.length;
    const uInt8Array = new Uint8Array(rawLength);

    for (let i = 0; i < rawLength; ++i) {
        uInt8Array[i] = raw.charCodeAt(i);
    }

    return new Blob([uInt8Array], { type: contentType });
}

async function guardarPDFEnStorage(pdfBlob, pdfData) {
    try {
        let pdfsExistentes = JSON.parse(localStorage.getItem(PARTICIPACION_STORAGE_KEY) || '[]');
        
        const nuevoPDF = {
            id: 'pdf_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            name: pdfData.name,
            colaborador: pdfData.colaborador,
            fecha: pdfData.fecha,
            timestamp: Date.now(),
            size: pdfBlob.size
        };

        try {
            const reader = new FileReader();
            nuevoPDF.data = await new Promise((resolve, reject) => {
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(pdfBlob);
            });
            nuevoPDF.error = null;
        } catch (error) {
            nuevoPDF.data = null;
            nuevoPDF.error = 'Error al convertir a DataURL.';
        }

        pdfsExistentes.unshift(nuevoPDF);

        if (pdfsExistentes.length > MAX_PDFS_ALMACENADOS) {
            pdfsExistentes.splice(MAX_PDFS_ALMACENADOS);
        }

        localStorage.setItem(PARTICIPACION_STORAGE_KEY, JSON.stringify(pdfsExistentes));
        mostrarBotonesParticipacionPendiente();
        return true;

    } catch (error) {
        console.error('❌ Error crítico al guardar PDF localmente:', error);
        return false;
    }
}

function mostrarBotonesParticipacionPendiente() {
    const pdfsAlmacenados = JSON.parse(localStorage.getItem(PARTICIPACION_STORAGE_KEY) || '[]');
    const boton = document.getElementById('participacion-pendiente-button');
    const badge = boton.querySelector('.badge');
    
    if (pdfsAlmacenados.length > 0) {
        boton.classList.add('pendiente');
        boton.style.display = 'flex';
        badge.textContent = pdfsAlmacenados.length;
        boton.title = `Tienes ${pdfsAlmacenados.length} registro(s) reciente(s)`;
    } else {
        boton.classList.remove('pendiente');
        boton.style.display = 'none';
    }
}

function mostrarTodasLasParticipaciones() {
    const pdfsAlmacenados = JSON.parse(localStorage.getItem(PARTICIPACION_STORAGE_KEY) || '[]');
    
    if (pdfsAlmacenados.length === 0) {
        Swal.fire('Información', 'No hay registros guardados localmente.', 'info');
        return;
    }
    
    let htmlContent = `
        <div style="text-align: center;">
            <p style="font-size: 1.2em; margin-bottom: 15px; color: var(--warning-color);">
                <i class="fas fa-download"></i> Registros Recientes (${pdfsAlmacenados.length})
            </p>
            <div style="max-height: 400px; overflow-y: auto; margin-bottom: 20px;">
    `;
    
    pdfsAlmacenados.forEach((pdf, index) => {
        const fechaGenerado = new Date(pdf.timestamp).toLocaleString();
        const tienePDF = pdf.data && !pdf.error;
        
        htmlContent += `
            <div style="border: 2px solid ${tienePDF ? '#2ecc71' : '#e74c3c'}; border-radius: 10px; padding: 15px; margin-bottom: 12px; text-align: left; background-color: ${tienePDF ? '#f8fff8' : '#fff8f8'};">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                    <strong style="font-size: 1.1em;">${window.PibrisaSec ? window.PibrisaSec.escapeHtml(pdf.colaborador) : pdf.colaborador}</strong>
                    <span style="font-size: 0.8em; color: #6c757d;">#${index + 1}</span>
                </div>
                
                <div style="font-size: 0.9em; color: #555; margin-bottom: 8px;">
                    <div><strong>Archivo:</strong> ${pdf.name}</div>
                    <div><strong>Generado:</strong> ${fechaGenerado}</div>
                </div>
                
                ${!tienePDF ? 
                    '<div style="color: #dc3545; font-size: 0.8em; margin-bottom: 10px;"><i class="fas fa-exclamation-triangle"></i> Archivo PDF no almacenado. Solo metadatos.</div>' 
                    : ''
                }
                
                <div style="display: flex; justify-content: center; gap: 8px; flex-wrap: wrap;">
                    <button onclick="compartirParticipacion(${index})" class="swal2-confirm swal2-styled" style="background-color: #007bff; font-size: 12px; padding: 8px 12px; min-width: 110px;" ${!tienePDF ? 'disabled' : ''}>
                        <i class="fas fa-share-alt"></i> Compartir
                    </button>
                    <button onclick="descargarParticipacion(${index})" class="swal2-confirm swal2-styled" style="background-color: #28a745; font-size: 12px; padding: 8px 12px; min-width: 110px;" ${!tienePDF ? 'disabled' : ''}>
                        <i class="fas fa-download"></i> Descargar
                    </button>
                    <button onclick="eliminarParticipacion(${index})" class="swal2-cancel swal2-styled" style="background-color: #dc3545; font-size: 12px; padding: 8px 12px; min-width: 110px;">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </div>
        `;
    });
    
    htmlContent += `
            </div>
            <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;">
                <button id="eliminarTodasBtn" class="swal2-cancel swal2-styled" style="background-color: #dc3545; font-size: 12px; padding: 10px 15px;">
                    <i class="fas fa-trash-alt"></i> Eliminar todos (${pdfsAlmacenados.length})
                </button>
                <button id="cerrarDialogoBtn" class="swal2-confirm swal2-styled" style="background-color: #6c757d; font-size: 12px; padding: 10px 15px;">
                    <i class="fas fa-times"></i> Cerrar
                </button>
            </div>
        </div>
    `;
    
    Swal.fire({
        html: htmlContent,
        icon: 'info',
        showConfirmButton: false,
        showCloseButton: true,
        allowOutsideClick: false,
        width: '95%',
        maxWidth: '700px',
        didOpen: () => {
            document.getElementById('eliminarTodasBtn').addEventListener('click', function() {
                Swal.fire({
                    title: '¿Eliminar todos los registros?',
                    html: `
                        <div style="text-align: center;">
                            <p style="color: #dc3545; font-size: 3em; margin: 10px 0;">⚠️</p>
                            <p>Esta acción eliminará <strong>${pdfsAlmacenados.length} registros</strong> permanentemente.</p>
                            <p>¿Estás seguro de que quieres continuar?</p>
                        </div>
                    `,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: '#d33',
                    cancelButtonColor: '#3085d6',
                    confirmButtonText: 'Sí, eliminar todos',
                    cancelButtonText: 'Cancelar'
                }).then((result) => {
                    if (result.isConfirmed) {
                        localStorage.removeItem(PARTICIPACION_STORAGE_KEY);
                        mostrarBotonesParticipacionPendiente();
                        Swal.fire('Eliminados', `Se eliminaron ${pdfsAlmacenados.length} registros`, 'success').then(() => {
                            Swal.close();
                        });
                    }
                });
            });
            
            document.getElementById('cerrarDialogoBtn').addEventListener('click', function() {
                Swal.close();
            });
        }
    });
}

function descargarParticipacion(indice) {
    const pdfsAlmacenados = JSON.parse(localStorage.getItem(PARTICIPACION_STORAGE_KEY) || '[]');
    const pdfData = pdfsAlmacenados[indice];
    
    if (!pdfData || !pdfData.data || pdfData.error) {
        Swal.fire('Información', 'El archivo PDF no está disponible para descargar', 'info');
        return;
    }
    
    try {
        const blob = dataUrlToBlob(pdfData.data);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = pdfData.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(link.href), 100);
        
        Swal.fire('Éxito', 'Registro descargado correctamente', 'success');
    } catch (error) {
        console.error('Error al descargar registro:', error);
        Swal.fire('Error', 'No se pudo descargar el registro', 'error');
    }
}

async function compartirParticipacion(indice) {
    const pdfsAlmacenados = JSON.parse(localStorage.getItem(PARTICIPACION_STORAGE_KEY) || '[]');
    const pdfData = pdfsAlmacenados[indice];
    
    if (!pdfData || !pdfData.data || pdfData.error) {
        Swal.fire('Información', 'El archivo PDF no está disponible para compartir', 'info');
        return;
    }
    
    try {
        const blob = dataUrlToBlob(pdfData.data);
        const pdfFile = new File([blob], pdfData.name, { type: 'application/pdf' });
        
        if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
            await navigator.share({
                files: [pdfFile],
                title: pdfData.name,
                text: `Comparto el registro de participación para ${pdfData.colaborador}.`
            });
            Swal.fire('Éxito', 'Registro compartido correctamente', 'success');
        } else {
            descargarParticipacion(indice);
        }
    } catch (error) {
        if (error.name !== 'AbortError') {
            console.error('Error al compartir registro:', error);
            Swal.fire('Error', 'No se pudo compartir el registro', 'error');
        }
    }
}

function eliminarParticipacion(indice) {
    const pdfsAlmacenados = JSON.parse(localStorage.getItem(PARTICIPACION_STORAGE_KEY) || '[]');
    const pdfData = pdfsAlmacenados[indice];
    
    Swal.fire({
        title: '¿Eliminar este registro?',
        html: `
            <div style="text-align: left;">
                <p>¿Estás seguro de que quieres eliminar este registro?</p>
                <p><strong>Colaborador:</strong> ${window.PibrisaSec ? window.PibrisaSec.escapeHtml(pdfData.colaborador) : pdfData.colaborador}</p>
                <p><strong>Archivo:</strong> ${pdfData.name}</p>
            </div>
        `,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    }).then((result) => {
        if (result.isConfirmed) {
            pdfsAlmacenados.splice(indice, 1);
            localStorage.setItem(PARTICIPACION_STORAGE_KEY, JSON.stringify(pdfsAlmacenados));
            mostrarBotonesParticipacionPendiente();
            Swal.fire('Eliminado', 'El registro ha sido eliminado', 'success').then(() => {
                if (pdfsAlmacenados.length > 0) {
                     Swal.close();
                     setTimeout(() => { mostrarTodasLasParticipaciones(); }, 300);
                } else {
                    Swal.close();
                }
            });
        }
    });
}

// ====================================================================
// === INICIO: GENERACIÓN MODERNA Y ENVÍO DEL PDF ===
// ====================================================================

async function generarPDF() {
    if (generatedPdfData === null) {
        await processAndGeneratePdf();
    }
    if (generatedPdfData !== null) {
        await attemptSend(generatedPdfData);
    }
}

async function processAndGeneratePdf() {
    if (isCanvasBlank(canvas)) {
         Swal.fire('Error', 'La firma es requerida.', 'error');
         return;
    }

    document.getElementById('overlay').style.display = 'flex';

    const fecha = String(document.getElementById('fecha').value || '');
    const tema = String(document.getElementById('tema').value || '');
    const colaborador = String(document.getElementById('colaborador').value || '').trim().toUpperCase();
    const identidad = String(
        colaboradoresMap[colaborador] ||
        (usuarioSesion && usuarioSesion.nombre && usuarioSesion.nombre.trim().toUpperCase() === colaborador ? usuarioSesion.identidad : 'N/A')
    );
    const firmaDataUrl = canvas.toDataURL("image/png");
    const preguntasContainer = document.getElementById("preguntas");

    // 1. Evaluar preguntas
    let totalPreguntas = 0;
    let totalRespuestasCorrectas = 0;
    const preguntasEnviadas = [];

    preguntasContainer.querySelectorAll(".question-container").forEach((preguntaDiv, index) => {
        totalPreguntas++;

        const preguntaTexto = String(preguntaDiv.querySelector("label.question-label")?.textContent || "").trim();
        const respuestaElement = preguntaDiv.querySelector(".question-answer-input");
        const respuesta = String(respuestaElement?.value ?? "").trim();
        const respuestaCorrecta = String(preguntaDiv.querySelector(".respuesta-correcta")?.value ?? "").trim();

        const esCorrecta = respuesta !== "" &&
            respuestaCorrecta !== "" &&
            respuesta.toLowerCase() === respuestaCorrecta.toLowerCase();

        if (esCorrecta) {
            totalRespuestasCorrectas++;
        }

        // Resaltar tarjetas de opción en la UI tras enviar
        preguntaDiv.querySelectorAll(".option-card").forEach(card => {
            const val = String(card.getAttribute("data-value") || "").trim();
            if (card.classList.contains("selected")) {
                card.classList.add(esCorrecta ? "eval-correct" : "eval-wrong");
            }
            if (!esCorrecta && val.toLowerCase() === respuestaCorrecta.toLowerCase()) {
                card.classList.add("eval-correct");
            }
        });

        const respuestaCorrectaTextoDiv = preguntaDiv.querySelector(".respuesta-correcta-texto");
        if (respuestaCorrectaTextoDiv) {
            if (!esCorrecta) {
                respuestaCorrectaTextoDiv.innerHTML = `<i class="fas fa-times-circle"></i> Respuesta Correcta: ${respuestaCorrecta || 'No especificada'}`;
                respuestaCorrectaTextoDiv.style.display = 'block';
            } else {
                respuestaCorrectaTextoDiv.style.display = 'none';
            }
        }

        preguntaDiv.style.backgroundColor = esCorrecta ? "rgba(46, 204, 113, 0.08)" : "rgba(231, 76, 60, 0.08)";
        preguntaDiv.style.border = esCorrecta ? "2px solid #2ecc71" : "2px solid #e74c3c";

        preguntasEnviadas.push({
            id: index + 1,
            pregunta: preguntaTexto,
            respuesta: respuesta || "Sin respuesta",
            correcta: esCorrecta,
            respuestaCorrecta: respuestaCorrecta || "No especificada"
        });
    });

    const calificacion = totalPreguntas > 0 ? (totalRespuestasCorrectas * 100) / totalPreguntas : 0;

    // 2. Construcción del PDF moderno (Letter: 215.9 x 279.4 mm)
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 14;
    const contentWidth = pageWidth - (margin * 2);

    const COLORS = {
        primary: [44, 62, 80],
        secondary: [52, 152, 219],
        darkText: [45, 52, 54],
        mutedText: [108, 117, 125],
        cardBg: [248, 249, 250],
        border: [220, 225, 230],
        white: [255, 255, 255],
        success: [39, 174, 96],
        successBg: [236, 251, 242],
        danger: [192, 57, 43],
        dangerBg: [253, 239, 238],
        warning: [230, 126, 34]
    };

    const scoreColor = calificacion >= 70
        ? COLORS.success
        : (calificacion >= 50 ? COLORS.warning : COLORS.danger);

    // --- Encabezado principal ---
    const headerHeight = 32;
    pdf.setFillColor(...COLORS.primary);
    pdf.rect(0, 0, pageWidth, headerHeight, 'F');

    pdf.setFillColor(...COLORS.secondary);
    pdf.rect(0, headerHeight, pageWidth, 1.5, 'F');

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(169, 214, 245);
    pdf.text("PISOS BRILLANTES", margin, 9.5);

    pdf.setFontSize(18);
    pdf.setTextColor(...COLORS.white);
    pdf.text("Registro de Participación", margin, 18.5);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(215, 224, 232);
    pdf.text("Evaluación de Conocimientos", margin, 25.5);

    const badgeW = 46;
    const badgeH = 22;
    const badgeX = pageWidth - margin - badgeW;
    const badgeY = 5;

    pdf.setFillColor(...COLORS.white);
    pdf.roundedRect(badgeX, badgeY, badgeW, badgeH, 2.5, 2.5, 'F');

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.5);
    pdf.setTextColor(...COLORS.mutedText);
    pdf.text("NOTA FINAL", badgeX + badgeW / 2, badgeY + 6.5, { align: 'center' });

    pdf.setFontSize(17);
    pdf.setTextColor(...scoreColor);
    pdf.text(`${calificacion.toFixed(2)}%`, badgeX + badgeW / 2, badgeY + 16.5, { align: 'center' });

    let cursorY = headerHeight + 8;

    // --- Tarjeta de Datos Generales ---
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    const temaLines = pdf.splitTextToSize(tema, contentWidth - 26);
    const colabLines = pdf.splitTextToSize(colaborador, 85);
    const metaRow1H = Math.max(6, temaLines.length * 4.8);
    const metaRow2H = Math.max(6, colabLines.length * 4.8);
    const metaBoxH = 10 + metaRow1H + metaRow2H + 10;

    pdf.setFillColor(...COLORS.cardBg);
    pdf.setDrawColor(...COLORS.border);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(margin, cursorY, contentWidth, metaBoxH, 2.5, 2.5, 'FD');

    let metaY = cursorY + 7;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9.5);
    pdf.setTextColor(...COLORS.primary);
    pdf.text("TEMA:", margin + 5, metaY);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...COLORS.darkText);
    pdf.text(temaLines, margin + 20, metaY);
    metaY += metaRow1H + 2.5;

    pdf.setDrawColor(230, 234, 238);
    pdf.line(margin + 5, metaY - 2, pageWidth - margin - 5, metaY - 2);
    metaY += 2.5;

    const col2X = margin + 122;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(...COLORS.primary);
    pdf.text("COLABORADOR:", margin + 5, metaY);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...COLORS.darkText);
    pdf.text(colabLines, margin + 34, metaY);

    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...COLORS.primary);
    pdf.text("IDENTIDAD:", col2X, metaY);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...COLORS.darkText);
    pdf.text(identidad, col2X + 22, metaY);

    metaY += metaRow2H + 2.5;

    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...COLORS.primary);
    pdf.text("FECHA:", margin + 5, metaY);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...COLORS.darkText);
    pdf.text(fecha, margin + 20, metaY);

    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...COLORS.primary);
    pdf.text("ACIERTOS:", col2X, metaY);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...COLORS.darkText);
    pdf.text(`${totalRespuestasCorrectas} de ${totalPreguntas} correctas`, col2X + 22, metaY);

    cursorY += metaBoxH + 8;

    // --- Sección Cuestionario ---
    pdf.setFillColor(...COLORS.secondary);
    pdf.rect(margin, cursorY - 3.8, 2.5, 5, 'F');
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11.5);
    pdf.setTextColor(...COLORS.primary);
    pdf.text("CUESTIONARIO DE EVALUACIÓN", margin + 5, cursorY);
    cursorY += 6;

    const drawContinuationHeader = () => {
        pdf.setFillColor(...COLORS.primary);
        pdf.rect(0, 0, pageWidth, 14, 'F');
        pdf.setFillColor(...COLORS.secondary);
        pdf.rect(0, 14, pageWidth, 1, 'F');

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(9.5);
        pdf.setTextColor(...COLORS.white);
        pdf.text("Registro de Participación", margin, 9);

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8.5);
        pdf.setTextColor(215, 224, 232);
        pdf.text(`${colaborador}  |  ${fecha}`, pageWidth - margin, 9, { align: 'right' });

        cursorY = 22;
    };

    const footerReserved = 20;

    preguntasEnviadas.forEach((item) => {
        const innerLeft = margin + 12;
        const textMaxW = contentWidth - 17;

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(9.5);
        const qLines = pdf.splitTextToSize(item.pregunta, textMaxW - 22);

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9.5);
        const aLines = pdf.splitTextToSize(`Respuesta: ${item.respuesta}`, textMaxW);

        let corrLines = [];
        if (!item.correcta) {
            corrLines = pdf.splitTextToSize(`Respuesta correcta: ${item.respuestaCorrecta}`, textMaxW);
        }

        const qHeight = qLines.length * 4.5;
        const aHeight = aLines.length * 4.5;
        const corrHeight = corrLines.length > 0 ? (corrLines.length * 4.5 + 1.5) : 0;
        const cardH = 6 + qHeight + 2.5 + aHeight + corrHeight + 4;

        if (cursorY + cardH > pageHeight - footerReserved) {
            pdf.addPage();
            drawContinuationHeader();
        }

        const accentColor = item.correcta ? COLORS.success : COLORS.danger;
        const bgColor = item.correcta ? COLORS.successBg : COLORS.dangerBg;

        pdf.setFillColor(...bgColor);
        pdf.setDrawColor(...COLORS.border);
        pdf.setLineWidth(0.25);
        pdf.roundedRect(margin, cursorY, contentWidth, cardH, 2, 2, 'FD');

        pdf.setFillColor(...accentColor);
        pdf.rect(margin, cursorY, 2.2, cardH, 'F');

        pdf.setFillColor(...COLORS.primary);
        pdf.roundedRect(margin + 5, cursorY + 4, 6, 5.5, 1.2, 1.2, 'F');
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(8);
        pdf.setTextColor(...COLORS.white);
        pdf.text(String(item.id), margin + 8, cursorY + 7.8, { align: 'center' });

        const statusLabel = item.correcta ? "CORRECTA" : "INCORRECTA";
        const pillW = 21;
        const pillX = pageWidth - margin - pillW - 3;
        pdf.setFillColor(...accentColor);
        pdf.roundedRect(pillX, cursorY + 3.8, pillW, 5, 1.2, 1.2, 'F');
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(6.5);
        pdf.setTextColor(...COLORS.white);
        pdf.text(statusLabel, pillX + pillW / 2, cursorY + 7.2, { align: 'center' });

        let textY = cursorY + 7.8;
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(9.5);
        pdf.setTextColor(...COLORS.primary);
        pdf.text(qLines, innerLeft + 1, textY);
        textY += qHeight + 2;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9.5);
        pdf.setTextColor(...COLORS.darkText);
        pdf.text(aLines, innerLeft + 1, textY);
        textY += aHeight + 1.5;

        if (corrLines.length > 0) {
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(9);
            pdf.setTextColor(...COLORS.danger);
            pdf.text(corrLines, innerLeft + 1, textY);
        }

        cursorY += cardH + 3.5;
    });

    // --- Sección de Firma ---
    const sigBoxH = 44;
    if (cursorY + sigBoxH + 4 > pageHeight - footerReserved) {
        pdf.addPage();
        drawContinuationHeader();
    } else {
        cursorY += 4;
    }

    pdf.setFillColor(...COLORS.cardBg);
    pdf.setDrawColor(...COLORS.border);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(margin, cursorY, contentWidth, sigBoxH, 2.5, 2.5, 'FD');

    const ratio = canvas.width / canvas.height;
    let drawW = 55;
    let drawH = drawW / ratio;
    if (drawH > 22) {
        drawH = 22;
        drawW = drawH * ratio;
    }
    const firmaX = (pageWidth - drawW) / 2;
    const firmaY = cursorY + 4;

    pdf.addImage(firmaDataUrl, 'PNG', firmaX, firmaY, drawW, drawH);

    const lineY = cursorY + 28;
    pdf.setDrawColor(140, 150, 160);
    pdf.setLineWidth(0.4);
    pdf.line((pageWidth / 2) - 42, lineY, (pageWidth / 2) + 42, lineY);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.setTextColor(...COLORS.primary);
    pdf.text(colaborador, pageWidth / 2, lineY + 5, { align: 'center' });

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(...COLORS.mutedText);
    pdf.text(`Identidad: ${identidad}  •  Firma del Colaborador`, pageWidth / 2, lineY + 10, { align: 'center' });

    // --- Pie de página en todas las hojas ---
    const totalPages = pdf.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
        pdf.setPage(p);
        const footerY = pageHeight - 10;

        pdf.setDrawColor(...COLORS.border);
        pdf.setLineWidth(0.3);
        pdf.line(margin, footerY - 4, pageWidth - margin, footerY - 4);

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(...COLORS.mutedText);
        pdf.text("Pisos Brillantes", margin, footerY);
        pdf.text(`Página ${p} de ${totalPages}`, pageWidth - margin, footerY, { align: 'right' });
    }

    // --- Bloqueo y guardado local ---
    lockFormForReview(colaborador, tema, calificacion); 
    
    const pdfBlob = pdf.output('blob');
    const pdfBase64 = pdf.output('datauristring').split(',')[1];
    
    const pdfMetaData = {
        name: `${fecha} - ${colaborador} - ${calificacion.toFixed(0)}%.pdf`,
        colaborador: colaborador,
        fecha: fecha,
        tema: tema
    };
    
    await guardarPDFEnStorage(pdfBlob, pdfMetaData);
    
    generatedPdfData = {
        dataToSend: {
            fecha: fecha,
            colaborador: colaborador,
            tema: tema,
            identidad: identidad,
            calificacion: calificacion.toFixed(2),
            respuestas: JSON.stringify(preguntasEnviadas),
            pdfFile: pdfBase64,
            fileName: pdfMetaData.name
        }
    };
    
    document.getElementById('overlay').style.display = 'none';
}

async function attemptSend(generatedData) {
    if (!generatedData) {
        Swal.fire('Error', 'Error interno: Datos de PDF no generados.', 'error');
        return;
    }
    
    document.getElementById('overlay').style.display = 'flex';
    
    try {
        const response = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: new URLSearchParams(generatedData.dataToSend)
        });

        if (!response.ok) {
            throw new Error(`Error en el servidor: ${response.statusText}`);
        }

        const result = await response.json();
        if (result.success === false) {
            throw new Error(result.error || 'El servidor no pudo guardar el archivo.');
        }

        generatedPdfData = null;

        document.getElementById('overlay').style.display = 'none';

        Swal.fire({
            title: '¡Envío exitoso! 🥳🎉',
            html: `
                <p>Se ha registrado la participación, su nota final es de: <strong>${generatedData.dataToSend.calificacion}%</strong>.</p>
            `,
            icon: 'success',
            confirmButtonText: 'Aceptar',
            width: '400px'
        });

    } catch (error) {
        console.error('Error durante el envío online:', error);
        document.getElementById('overlay').style.display = 'none';
        
        Swal.fire({
            title: 'Error de Conexión o Envío',
            html: `
                <p>El envío falló (${error.message}). El PDF se ha guardado localmente.</p>
                <p style="margin-top: 10px;">Puedes intentar enviarlo de nuevo o gestionar el archivo guardado.</p>
            `,
            icon: 'error',
            showCancelButton: true,
            confirmButtonText: 'Reintentar Envío',
            cancelButtonText: 'Ver Recientes',
            confirmButtonColor: '#3498db',
            cancelButtonColor: '#f39c12'
        }).then((result) => {
            if (result.isConfirmed) {
                attemptSend(generatedData);
            } else if (result.dismiss === Swal.DismissReason.cancel) {
                mostrarTodasLasParticipaciones();
            }
        });
    }
}
