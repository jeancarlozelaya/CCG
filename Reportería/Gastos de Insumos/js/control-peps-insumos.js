    const STORAGE_KEY = 'requisitionFormData';
    let formData = {}; // Global object to store all form data
    let modoEspecialPeps = true;
    let usuarioSesionNombrePeps = '';

    const ENCARGADOS_RESPALDO_PEPS = [
        'Adelfa Esperanza Romero',
        'Dayana Julissa Vásquez Degrandez',
        'Iris Undina Izaguirre Medina',
        'Jennifer Jaritza Zavala Molina',
        'Jensy Mariela Argueta Escobar',
        'Karen Yadira Martínez López',
        'Karin Jaquelin Figueroa Palma',
        'Mirian Yolanda Hernández Contreras',
        'Sindy Marilu Rivera Marquez',
        'Vilma Vasquez Avila'
    ];
    let colaboradoresSugerenciasPeps = ENCARGADOS_RESPALDO_PEPS.slice();
    let autocompleteActiveIndex = -1;

    function normalizarTextoPeps(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase();
    }

    function fusionarSugerenciasPeps(activos) {
        const vistos = new Map();
        const agregar = (nombre) => {
            const limpio = String(nombre || '').trim();
            if (!limpio) return;
            const clave = normalizarTextoPeps(limpio);
            if (!vistos.has(clave)) {
                vistos.set(clave, limpio);
            }
        };
        if (Array.isArray(activos) && activos.length > 0) {
            activos.forEach(item => {
                if (typeof item === 'string') agregar(item);
                else if (item && item.nombre) agregar(item.nombre);
            });
        }
        ENCARGADOS_RESPALDO_PEPS.forEach(agregar);
        colaboradoresSugerenciasPeps = Array.from(vistos.values()).sort((a, b) => a.localeCompare(b, 'es'));
    }

    async function cargarColaboradoresPeps() {
        const url = window.PIBRISA_ENDPOINTS && window.PIBRISA_ENDPOINTS.EMPLEADOS_OBTENER;
        if (!url) return;
        const aplicar = (info) => {
            if (info && Array.isArray(info.activos) && info.activos.length > 0) {
                fusionarSugerenciasPeps(info.activos);
            }
        };
        try {
            if (window.PibrisaEmployees && typeof window.PibrisaEmployees.loadActivos === 'function') {
                const res = await window.PibrisaEmployees.loadActivos({
                    url: url,
                    onUpdate: aplicar
                });
                if (res && Array.isArray(res.activos) && res.activos.length > 0) {
                    aplicar(res);
                    return;
                }
            }
            const resp = await fetch(url + '?t=' + Date.now(), { credentials: 'omit', redirect: 'follow' });
            if (resp.ok) {
                const data = await resp.json();
                aplicar(data);
            }
        } catch (err) {
            console.warn('Usando lista de respaldo para sugerencias PEPS:', err);
        }
    }

    function ocultarSugerenciasPeps() {
        const list = document.getElementById('personaEncargadaList');
        if (list) {
            list.style.display = 'none';
            list.innerHTML = '';
        }
        autocompleteActiveIndex = -1;
    }

    function mostrarSugerenciasPeps(texto) {
        if (!modoEspecialPeps) {
            ocultarSugerenciasPeps();
            return;
        }
        const input = document.getElementById('personaEncargada');
        const list = document.getElementById('personaEncargadaList');
        if (!input || !list || input.disabled) return;

        const filtro = normalizarTextoPeps(texto);
        if (filtro.length < 2) {
            ocultarSugerenciasPeps();
            return;
        }

        const sugerencias = colaboradoresSugerenciasPeps.filter(nombre =>
            normalizarTextoPeps(nombre).includes(filtro)
        ).slice(0, 12);

        list.innerHTML = '';
        autocompleteActiveIndex = -1;

        if (sugerencias.length === 0) {
            list.style.display = 'none';
            return;
        }

        sugerencias.forEach(nombre => {
            const item = document.createElement('div');
            item.className = 'autocomplete-item';
            item.textContent = nombre;
            item.addEventListener('mousedown', function(e) {
                e.preventDefault();
                seleccionarSugerenciaPeps(nombre);
            });
            list.appendChild(item);
        });
        list.style.display = 'block';
    }

    function seleccionarSugerenciaPeps(nombre) {
        const input = document.getElementById('personaEncargada');
        if (!input) return;
        input.value = nombre;
        ocultarSugerenciasPeps();
        saveFormData();
        checkInitialFieldsForAdvanceButton();
    }

    function setupAutocompletePersonaEncargada() {
        const input = document.getElementById('personaEncargada');
        const list = document.getElementById('personaEncargadaList');
        if (!input || !list) return;

        input.addEventListener('input', function() {
            mostrarSugerenciasPeps(this.value);
            saveFormData();
            checkInitialFieldsForAdvanceButton();
        });

        input.addEventListener('focus', function() {
            if (modoEspecialPeps && !this.disabled && normalizarTextoPeps(this.value).length >= 2) {
                mostrarSugerenciasPeps(this.value);
            }
        });

        input.addEventListener('keydown', function(e) {
            if (!modoEspecialPeps || list.style.display !== 'block') return;
            const items = list.querySelectorAll('.autocomplete-item');
            if (!items.length) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                autocompleteActiveIndex = (autocompleteActiveIndex + 1) % items.length;
                items.forEach((el, i) => el.classList.toggle('active', i === autocompleteActiveIndex));
                items[autocompleteActiveIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                autocompleteActiveIndex = (autocompleteActiveIndex - 1 + items.length) % items.length;
                items.forEach((el, i) => el.classList.toggle('active', i === autocompleteActiveIndex));
                items[autocompleteActiveIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter' && autocompleteActiveIndex >= 0) {
                e.preventDefault();
                seleccionarSugerenciaPeps(items[autocompleteActiveIndex].textContent);
            } else if (e.key === 'Escape') {
                ocultarSugerenciasPeps();
            }
        });

        document.addEventListener('click', function(e) {
            if (!e.target.closest('.autocomplete-container')) {
                ocultarSugerenciasPeps();
            }
        });
    }

    function aplicarNombreSesionPeps() {
      const input = document.getElementById('personaEncargada');
      if (!input) return;
      if (!modoEspecialPeps && usuarioSesionNombrePeps) {
          input.value = usuarioSesionNombrePeps;
          input.disabled = true;
          input.setAttribute('data-locked-collab', '1');
          formData.personaEncargada = usuarioSesionNombrePeps;
          ocultarSugerenciasPeps();
      }
    }

    document.addEventListener('DOMContentLoaded', async function() {
      try {
          if (window.PibrisaAuth) {
              const sesion = await window.PibrisaAuth.obtenerSesion();
              if (sesion && sesion.identidad && sesion.sessionToken) {
                  modoEspecialPeps = window.PibrisaAuth.isMasterSession(sesion);
                  if (!modoEspecialPeps && sesion.nombre) {
                      usuarioSesionNombrePeps = String(sesion.nombre).trim();
                  }
              }
          }
      } catch (e) {}
      setDefaultDate();
      loadFormData();
      aplicarNombreSesionPeps();
      setupEventListeners();
      setupAutocompletePersonaEncargada();
      if (modoEspecialPeps) {
          cargarColaboradoresPeps();
      }
      // Determine initial UI state based on loaded formData
      if (formData.formUnlocked) {
          unlockAndLoadForm();
      } else {
          resetFormUI(false); // Do not clear formData, just UI
      }
      aplicarNombreSesionPeps();
      checkInitialFieldsForAdvanceButton(); // Check initial state for advance button
    });

    function setDefaultDate() {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0'); // Months are 0-indexed
        const dd = String(today.getDate()).padStart(2, '0');
        document.getElementById('fecha').value = `${yyyy}-${mm}-${dd}`;
    }

    function setupEventListeners() {
      // General form fields for initial section
      document.getElementById('fecha').addEventListener('change', function() { saveFormData(); checkInitialFieldsForAdvanceButton(); });
      document.getElementById('turno').addEventListener('change', function() { saveFormData(); checkInitialFieldsForAdvanceButton(); });
      document.getElementById('personaEncargada').addEventListener('change', function() { saveFormData(); checkInitialFieldsForAdvanceButton(); });
      document.getElementById('edificio').addEventListener('change', function() {
        if (formData.formUnlocked) { // Only save/update if form is unlocked (advanced)
            saveFormData(); // Save current building's level data BEFORE changing building UI
            updateDynamicFields(); // Load data for the new building's UI
        } else {
            saveFormData(); // Save initial selection even if not advanced
        }
        checkInitialFieldsForAdvanceButton(); // Check advance button state
      });

      document.getElementById('advanceBtn').addEventListener('click', handleAdvance);

      // Sobrante inputs event listeners
      document.getElementById('papelHigienicoSobrante').addEventListener('input', () => saveSobranteQuantity('papelHigienicoSobrante'));
      document.getElementById('papelHigienicoSobrante').addEventListener('blur', () => restoreZero(document.getElementById('papelHigienicoSobrante')));
      document.getElementById('papelToallaSobrante').addEventListener('input', () => saveSobranteQuantity('papelToallaSobrante'));
      document.getElementById('papelToallaSobrante').addEventListener('blur', () => restoreZero(document.getElementById('papelToallaSobrante')));
    }

    function checkInitialFieldsForAdvanceButton() {
        const fecha = document.getElementById('fecha').value;
        const turno = document.getElementById('turno').value;
        const personaEncargada = document.getElementById('personaEncargada').value.trim();
        const edificio = document.getElementById('edificio').value;
        const advanceBtn = document.getElementById('advanceBtn');

        if (fecha && turno && personaEncargada && edificio) {
            advanceBtn.disabled = false;
        } else {
            advanceBtn.disabled = true;
        }
    }


function saveFormData() {
    formData.fecha = document.getElementById('fecha').value;
    formData.turno = document.getElementById('turno').value;
    formData.personaEncargada = (!modoEspecialPeps && usuarioSesionNombrePeps) ? usuarioSesionNombrePeps : document.getElementById('personaEncargada').value.trim();
    formData.edificio = document.getElementById('edificio').value;

    // Nuevos campos de producto restante
    formData.papelHigienicoRestante = parseInt(document.getElementById('papelHigienicoRestante').value) || 0;
    formData.papelToallaRestante = parseInt(document.getElementById('papelToallaRestante').value) || 0;



    // Save sobrante quantities
    formData.papelHigienicoSobrante = parseInt(document.getElementById('papelHigienicoSobrante').value) || 0;
    formData.papelToallaSobrante = parseInt(document.getElementById('papelToallaSobrante').value) || 0;

    // Save dynamic level quantities for the *currently active* building(s)
    const currentEdificio = formData.edificio;
    if (currentEdificio) {
        formData.dynamicLevelQuantities = formData.dynamicLevelQuantities || {};

        if (currentEdificio === 'Cuerpos Bajos') {
            const subBuildings = ['CBA', 'CBB', 'CBC'];
            formData.dynamicLevelQuantities[currentEdificio] = formData.dynamicLevelQuantities[currentEdificio] || {};

            subBuildings.forEach(sub => {
                formData.dynamicLevelQuantities[currentEdificio][sub] = formData.dynamicLevelQuantities[currentEdificio][sub] || { higienico: {}, toalla: {} };

                const higienicoInputs = document.querySelectorAll(`#dynamicHigienicoQuantitiesContainer-${sub} input[type="number"]`);
                const toallaInputs = document.querySelectorAll(`#dynamicToallaQuantitiesContainer-${sub} input[type="number"]`);

                formData.dynamicLevelQuantities[currentEdificio][sub].higienico = {};
                higienicoInputs.forEach(input => {
                    formData.dynamicLevelQuantities[currentEdificio][sub].higienico[input.id] = parseInt(input.value) || 0;
                });

                formData.dynamicLevelQuantities[currentEdificio][sub].toalla = {};
                toallaInputs.forEach(input => {
                    formData.dynamicLevelQuantities[currentEdificio][sub].toalla[input.id] = parseInt(input.value) || 0;
                });
            });
        } else {
            formData.dynamicLevelQuantities[currentEdificio] = formData.dynamicLevelQuantities[currentEdificio] || { higienico: {}, toalla: {} };

            const safeEdificioId = currentEdificio.replace(/[ #]/g, '');
            const higienicoInputs = document.querySelectorAll(`#dynamicHigienicoQuantitiesContainer-${safeEdificioId} input[type="number"]`);
            const toallaInputs = document.querySelectorAll(`#dynamicToallaQuantitiesContainer-${safeEdificioId} input[type="number"]`);

            formData.dynamicLevelQuantities[currentEdificio].higienico = {};
            higienicoInputs.forEach(input => {
                formData.dynamicLevelQuantities[currentEdificio].higienico[input.id] = parseInt(input.value) || 0;
            });

            formData.dynamicLevelQuantities[currentEdificio].toalla = {};
            toallaInputs.forEach(input => {
                formData.dynamicLevelQuantities[currentEdificio].toalla[input.id] = parseInt(input.value) || 0;
            });
        }
    }
    calcularSobranteSistema();

    localStorage.setItem(STORAGE_KEY, JSON.stringify(formData));
}

function loadFormData() {
    const storedData = localStorage.getItem(STORAGE_KEY);
    
    // Limpiar contenedores ANTES de cualquier cosa
    document.getElementById('papelHigienicoQuantitiesContainer').innerHTML = '';
    document.getElementById('papelToallaQuantitiesContainer').innerHTML = '';
    
    if (storedData) {
        formData = JSON.parse(storedData);
        document.getElementById('fecha').value = formData.fecha || document.getElementById('fecha').value;
        document.getElementById('turno').value = formData.turno || '';
        document.getElementById('personaEncargada').value = formData.personaEncargada || '';
        document.getElementById('edificio').value = formData.edificio || '';

        // Carga los valores restantes
        document.getElementById('papelHigienicoRestante').value = formData.papelHigienicoRestante !== undefined ? formData.papelHigienicoRestante : 0;
        document.getElementById('papelToallaRestante').value = formData.papelToallaRestante !== undefined ? formData.papelToallaRestante : 0;
        restoreZero(document.getElementById('papelHigienicoRestante'));
        restoreZero(document.getElementById('papelToallaRestante'));

        // Load sobrante quantities
        document.getElementById('papelHigienicoSobrante').value = formData.papelHigienicoSobrante !== undefined ? formData.papelHigienicoSobrante : 0;
        document.getElementById('papelToallaSobrante').value = formData.papelToallaSobrante !== undefined ? formData.papelToallaSobrante : 0;
        restoreZero(document.getElementById('papelHigienicoSobrante'));
        restoreZero(document.getElementById('papelToallaSobrante'));

        // Initialize dynamicLevelQuantities if not present
        formData.dynamicLevelQuantities = formData.dynamicLevelQuantities || {};
        
        // Asegurarse de que los arrays existen
        formData.papelHigienicoQuantities = formData.papelHigienicoQuantities || [];
        formData.papelToallaQuantities = formData.papelToallaQuantities || [];
        
        
        // Cargar campos de cantidad dinámicos
        loadQuantityFields();

        // Verificar si el formulario estaba desbloqueado
        if (formData.formUnlocked) {
            unlockAndLoadForm();
        }
    } else {
        // Initialize formData if nothing is in localStorage
        formData = {
            dynamicLevelQuantities: {},
            papelHigienicoQuantities: [0], // Solo un campo inicial
            papelToallaQuantities: [0],    // Solo un campo inicial
            papelHigienicoRestante: 0,
            papelToallaRestante: 0,
            papelHigienicoSobrante: 0,
            papelToallaSobrante: 0,
            formUnlocked: false
        };
        
        // Set initial values
        document.getElementById('papelHigienicoRestante').value = 0;
        document.getElementById('papelToallaRestante').value = 0;
        document.getElementById('papelHigienicoSobrante').value = 0;
        document.getElementById('papelToallaSobrante').value = 0;
        restoreZero(document.getElementById('papelHigienicoRestante'));
        restoreZero(document.getElementById('papelToallaRestante'));
        restoreZero(document.getElementById('papelHigienicoSobrante'));
        restoreZero(document.getElementById('papelToallaSobrante'));
        
        // Agregar un campo por defecto para cada producto
        addQuantityField('papelHigienico');
        addQuantityField('papelToalla');
    }
    
    // Verificar estado del botón de avanzar
    checkInitialFieldsForAdvanceButton();


    setTimeout(() => {
        calcularSobranteSistema();
    }, 100);
    
    // Verificar estado del botón de avanzar
    checkInitialFieldsForAdvanceButton();


}




    function clearZero(inputElement) {
        if (inputElement.value === '0') {
            inputElement.value = '';
        }
    }

    function restoreZero(inputElement) {
        if (inputElement.value === '' || isNaN(parseInt(inputElement.value))) {
            inputElement.value = '0';
        }
    }

function saveFixedProductQuantity(productType, index) {
    const input = document.getElementById(`${productType}-${index}`);
    let value = parseInt(input.value) || 0;

    if (productType === 'papelHigienico') {
        // Asegurarse de que el array existe
        if (!formData.papelHigienicoQuantities) {
            formData.papelHigienicoQuantities = [];
        }
        formData.papelHigienicoQuantities[index] = value;
    } else if (productType === 'papelToalla') {
        // Asegurarse de que el array existe
        if (!formData.papelToallaQuantities) {
            formData.papelToallaQuantities = [];
        }
        formData.papelToallaQuantities[index] = value;
    }
    saveFormData(); // Save entire form data
}

function saveSobranteQuantity(id) {
    const input = document.getElementById(id);
    const value = parseInt(input.value) || 0;
    formData[id] = value;
    saveFormData();
    verificarCoincidenciaSobrante(); // Agregar esta línea
}

    function handleAdvance() {
        const fecha = document.getElementById('fecha').value;
        const turno = document.getElementById('turno').value;
        const personaEncargada = document.getElementById('personaEncargada').value.trim();
        const edificio = document.getElementById('edificio').value;

        if (!fecha || !turno || !personaEncargada || !edificio) {
            Swal.fire('Advertencia', 'Por favor complete todos los campos iniciales (Fecha, Turno, Persona Encargada, Edificio) antes de avanzar.', 'warning');
            return;
        }

        ocultarSugerenciasPeps();
        formData.formUnlocked = true;
        saveFormData();
        unlockAndLoadForm();
    }

function unlockAndLoadForm() {
    // Lock initial fields
    ocultarSugerenciasPeps();
    document.getElementById('initialFieldsGroup').classList.add('locked');
    document.getElementById('fecha').disabled = true;
    document.getElementById('turno').disabled = true;
    document.getElementById('personaEncargada').disabled = true;
    document.getElementById('edificio').disabled = true;
    document.getElementById('advanceBtn').style.display = 'none';

    // Show fixed quantities section
    document.getElementById('fixedQuantitiesSection').style.display = 'block';

    // Show sobrante section
    document.getElementById('sobranteSection').style.display = 'block';

    // Enable action buttons
    document.getElementById('clearBtn').disabled = false;
    document.getElementById('generateBtn').disabled = false;

    // Update and show dynamic level sections
    updateDynamicFields();

    // Calcular sobrante del sistema
    calcularSobranteSistema();
    
    // Guardar los cambios
    saveFormData();
}


function resetFormUI(clearData = true) {
    // Clear and enable initial fields
    document.getElementById('initialFieldsGroup').classList.remove('locked');
    document.getElementById('fecha').disabled = false;
    document.getElementById('turno').disabled = false;
    document.getElementById('personaEncargada').disabled = (!modoEspecialPeps && !!usuarioSesionNombrePeps);
    document.getElementById('edificio').disabled = false;
    document.getElementById('advanceBtn').style.display = 'block';
    document.getElementById('advanceBtn').disabled = true;

    // Disable action buttons
    document.getElementById('clearBtn').disabled = true;
    document.getElementById('generateBtn').disabled = true;

    if (clearData) {
        setDefaultDate();
        document.getElementById('turno').value = '';
        if (!modoEspecialPeps && usuarioSesionNombrePeps) {
            aplicarNombreSesionPeps();
        } else {
            document.getElementById('personaEncargada').value = '';
        }
        document.getElementById('edificio').value = '';

        // Reset restante and sobrante quantities to 0
        document.getElementById('papelHigienicoRestante').value = 0;
        document.getElementById('papelToallaRestante').value = 0;
        
        // Solo resetear estos campos si existen (cuando el formulario está desbloqueado)
        const papelHigienicoSobrante = document.getElementById('papelHigienicoSobrante');
        const papelToallaSobrante = document.getElementById('papelToallaSobrante');
        const papelHigienicoSistema = document.getElementById('papelHigienicoSistema');
        const papelToallaSistema = document.getElementById('papelToallaSistema');
        
        if (papelHigienicoSobrante) papelHigienicoSobrante.value = 0;
        if (papelToallaSobrante) papelToallaSobrante.value = 0;
        if (papelHigienicoSistema) papelHigienicoSistema.value = 0;
        if (papelToallaSistema) papelToallaSistema.value = 0;
        
        restoreZero(document.getElementById('papelHigienicoRestante'));
        restoreZero(document.getElementById('papelToallaRestante'));
        
        if (papelHigienicoSobrante) restoreZero(papelHigienicoSobrante);
        if (papelToallaSobrante) restoreZero(papelToallaSobrante);
        
        // Resetear campos dinámicos
        formData.papelHigienicoQuantities = [0];
        formData.papelToallaQuantities = [0];
        
        // Limpiar contenedores
        const higienicoContainer = document.getElementById('papelHigienicoQuantitiesContainer');
        const toallaContainer = document.getElementById('papelToallaQuantitiesContainer');
        
        if (higienicoContainer) higienicoContainer.innerHTML = '';
        if (toallaContainer) toallaContainer.innerHTML = '';
        
        // Agregar un campo por defecto para cada producto
        addQuantityField('papelHigienico');
        addQuantityField('papelToalla');
    }

    // Hide fixed quantities section
    document.getElementById('fixedQuantitiesSection').style.display = 'none';

    // Hide sobrante section (solo si existe)
    const sobranteSection = document.getElementById('sobranteSection');
    if (sobranteSection) sobranteSection.style.display = 'none';

    // Clear and hide dynamic level sections
    const dynamicContainer = document.getElementById('dynamicLevelSectionsContainer');
    if (dynamicContainer) dynamicContainer.innerHTML = '';
    
    // Reset formUnlocked flag and save
    formData.formUnlocked = false;
    if (clearData) {
        formData.papelHigienicoRestante = 0;
        formData.papelToallaRestante = 0;
        formData.papelHigienicoSobrante = 0;
        formData.papelToallaSobrante = 0;
        formData.dynamicLevelQuantities = {};
        saveFormData();
    }
}


function saveRestanteQuantity(id) {
    const input = document.getElementById(id);
    const value = parseInt(input.value) || 0;
    formData[id] = value; // Directly set property in formData
    saveFormData(); // Esto a su vez llamará a calcularSobranteSistema()
}

    function updateDynamicFields() {
        const selectedEdificio = document.getElementById('edificio').value;
        const dynamicContainer = document.getElementById('dynamicLevelSectionsContainer');
        dynamicContainer.innerHTML = '';
        
        if (!selectedEdificio) return;

        // Crear ID seguro (sin espacios ni #)
        const safeBuildingId = selectedEdificio.replace(/[ #]/g, '');

        if (selectedEdificio === 'Cuerpos Bajos') {
            const subBuildings = ['CBA', 'CBB', 'CBC'];
            subBuildings.forEach(sub => {
                const numFields = (sub === 'CBA') ? 6 : 8; // CBA has 6 levels, CBB/CBC have 8

                const sectionDiv = document.createElement('div');
                sectionDiv.className = 'level-quantities-section';
                sectionDiv.id = `subBuildingSection-${sub}`; // Added unique ID for sub-building sections
                sectionDiv.innerHTML = `<h3>Cuerpos Bajos - ${sub}</h3>`;

                const paginationTabsDiv = document.createElement('div');
                paginationTabsDiv.className = 'pagination-tabs';
                paginationTabsDiv.innerHTML = `
                    <div class="pagination-tab active" data-product="${sub}-higienico">Papel Higiénico</div>
                    <div class="pagination-tab" data-product="${sub}-toalla">Papel Toalla</div>
                `;
                sectionDiv.appendChild(paginationTabsDiv);

                const higienicoPageDiv = document.createElement('div');
                higienicoPageDiv.id = `${sub}HigienicoPage`;
                higienicoPageDiv.className = 'product-page active';
                higienicoPageDiv.innerHTML = `
                                                <div id="dynamicHigienicoQuantitiesContainer-${sub}" class="level-quantities-grid"></div>`;
                sectionDiv.appendChild(higienicoPageDiv);

                const toallaPageDiv = document.createElement('div');
                toallaPageDiv.id = `${sub}ToallaPage`;
                toallaPageDiv.className = 'product-page';
                toallaPageDiv.innerHTML = `
                                            <div id="dynamicToallaQuantitiesContainer-${sub}" class="level-quantities-grid"></div>`;
                sectionDiv.appendChild(toallaPageDiv);

                dynamicContainer.appendChild(sectionDiv);

                // Attach event listeners for the newly created tabs
                paginationTabsDiv.querySelectorAll('.pagination-tab').forEach(tab => {
                    tab.addEventListener('click', function() {
                        const productType = this.getAttribute('data-product');
                        activateProductPage(productType, sub); // Pass sub-building identifier
                    });
                });

                // Populate fields for this sub-building
                populateLevelQuantities(sub, numFields, 'Cuerpos Bajos');
                activateProductPage(`${sub}-higienico`, sub); // Activate default tab for this section
            });
        } else { // Single building like Torre #1, Torre #2, Sótano
            let numFields = 0;
            switch (selectedEdificio) {
                case 'Torre #1': numFields = 24; break;
                case 'Torre #2': numFields = 25; break;
                case 'Sótano': numFields = 5; break; // Sótano tiene 5 niveles (0-4)
            }

            const sectionDiv = document.createElement('div');
            sectionDiv.className = 'level-quantities-section';
            
            // Usar safeBuildingId en los IDs
            sectionDiv.innerHTML = `
                <div class="pagination-tabs">
                    <div class="pagination-tab active" data-product="higienico">Papel Higiénico</div>
                    <div class="pagination-tab" data-product="toalla">Papel Toalla</div>
                </div>
                <div id="higienicoPage-${safeBuildingId}" class="product-page active">
                    <div id="dynamicHigienicoQuantitiesContainer-${safeBuildingId}" class="level-quantities-grid"></div>
                </div>
                <div id="toallaPage-${safeBuildingId}" class="product-page">
                    <div id="dynamicToallaQuantitiesContainer-${safeBuildingId}" class="level-quantities-grid"></div>
                </div>
            `;

            dynamicContainer.appendChild(sectionDiv);

            // Attach event listeners for the newly created tabs for single buildings
            sectionDiv.querySelectorAll('.pagination-tab').forEach(tab => {
                tab.addEventListener('click', function() {
                    const productType = this.getAttribute('data-product');
                    activateProductPage(productType); // No subBuilding for single buildings
                });
            });

            populateLevelQuantities(safeBuildingId, numFields);
            activateProductPage('higienico'); // Activate default tab for single section
        }


    calcularSobranteSistema();
    }

    function populateLevelQuantities(buildingOrSub, numFields, parentBuilding = null) {
        const currentEdificioKey = parentBuilding || formData.edificio; // Use formData.edificio as the main key
        
        // Crear un ID seguro para el edificio/sub-edificio (remover caracteres especiales)
        const safeBuildingIdForContainer = buildingOrSub.replace(/[ #]/g, '');

        // Ensure the data structure exists for current building/sub-building
        formData.dynamicLevelQuantities = formData.dynamicLevelQuantities || {};
        if (parentBuilding) { // Cuerpos Bajos scenario
            formData.dynamicLevelQuantities[currentEdificioKey] = formData.dynamicLevelQuantities[currentEdificioKey] || {};
            formData.dynamicLevelQuantities[currentEdificioKey][buildingOrSub] = formData.dynamicLevelQuantities[currentEdificioKey][buildingOrSub] || { higienico: {}, toalla: {} };
        } else { // Single building scenario
            formData.dynamicLevelQuantities[currentEdificioKey] = formData.dynamicLevelQuantities[currentEdificioKey] || { higienico: {}, toalla: {} };
        }

        const higienicoContainerId = `dynamicHigienicoQuantitiesContainer-${safeBuildingIdForContainer}`;
        const toallaContainerId = `dynamicToallaQuantitiesContainer-${safeBuildingIdForContainer}`;

        const higienicoContainer = document.getElementById(higienicoContainerId);
        const toallaContainer = document.getElementById(toallaContainerId);


        if (!higienicoContainer || !toallaContainer) {
            console.error('Containers not found:', higienicoContainerId, toallaContainerId, '. Cannot populate levels.');
            return;
        }

        higienicoContainer.innerHTML = '';
        toallaContainer.innerHTML = '';

        for (let i = 0; i < numFields; i++) {
            // Use safeBuildingIdForContainer in the input IDs for consistency with how containers are named
            const higienicoItemId = `higienico-${safeBuildingIdForContainer}-${i}`;
            const toallaItemId = `toalla-${safeBuildingIdForContainer}-${i}`;

            let higienicoValue, toallaValue;

            if (parentBuilding) { // Cuerpos Bajos scenario
                higienicoValue = formData.dynamicLevelQuantities[currentEdificioKey][buildingOrSub].higienico[higienicoItemId] !== undefined
                               ? formData.dynamicLevelQuantities[currentEdificioKey][buildingOrSub].higienico[higienicoItemId]
                               : 0;
                toallaValue = formData.dynamicLevelQuantities[currentEdificioKey][buildingOrSub].toalla[toallaItemId] !== undefined
                            ? formData.dynamicLevelQuantities[currentEdificioKey][buildingOrSub].toalla[toallaItemId]
                            : 0;
            } else { // Single building scenario
                higienicoValue = formData.dynamicLevelQuantities[currentEdificioKey].higienico[higienicoItemId] !== undefined
                               ? formData.dynamicLevelQuantities[currentEdificioKey].higienico[higienicoItemId]
                               : 0;
                toallaValue = formData.dynamicLevelQuantities[currentEdificioKey].toalla[toallaItemId] !== undefined
                            ? formData.dynamicLevelQuantities[currentEdificioKey].toalla[toallaItemId]
                            : 0;
            }
            higienicoContainer.appendChild(createLevelQuantityItem(higienicoItemId, `Nivel ${i}`, higienicoValue, 'higienico'));
            toallaContainer.appendChild(createLevelQuantityItem(toallaItemId, `Nivel ${i}`, toallaValue, 'toalla'));
        }
    }

    function createLevelQuantityItem(id, labelText, value, productType) {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'level-quantity-item';
        itemDiv.innerHTML = `
          <label for="${id}">${labelText}:</label>
          <div class="level-quantity-controls">
            <button type="button" class="level-quantity-button minus" onclick="changeLevelQuantity('${id}', -1, '${productType}')">-</button>
            <input type="number" id="${id}" class="level-quantity-input" value="${value}" min="0"
                   oninput="saveLevelQuantity('${id}', '${productType}')"
                   onfocus="clearZero(this)" onblur="restoreZero(this)">
            <button type="button" class="level-quantity-button" onclick="changeLevelQuantity('${id}', 1, '${productType}')">+</button>
          </div>
        `;
        return itemDiv;
    }

    function changeLevelQuantity(id, delta, productType) {
      const input = document.getElementById(id);
      let value = parseInt(input.value) || 0;
      value += delta;
      if (value < 0) value = 0; // Ensure non-negative
      input.value = value;
      saveLevelQuantity(id, productType); // Call the unified save function
    }

    // saveLevelQuantity now updates formData and calls saveFormData
    function saveLevelQuantity(id, productType) {
        // Example IDs: "higienico-CBA-0" or "higienico-Torre1-0" (note: using safe name now)
        const parts = id.split('-'); 
        // For "higienico-CBA-0", parts[1] is "CBA"
        // For "higienico-Torre1-0", parts[1] is "Torre1"
        const buildingOrSubId = parts[1]; // This will be "CBA", "Torre1", etc.

        const currentEdificio = formData.edificio; // This is "Cuerpos Bajos" or "Torre #1"
        const input = document.getElementById(id);
        const value = parseInt(input.value) || 0;

        if (currentEdificio === 'Cuerpos Bajos') {
            // Check if dynamicLevelQuantities[currentEdificio] (Cuerpos Bajos) exists
            // and then if dynamicLevelQuantities[currentEdificio][buildingOrSubId] (CBA, CBB, CBC) exists
            if (formData.dynamicLevelQuantities[currentEdificio] && formData.dynamicLevelQuantities[currentEdificio][buildingOrSubId]) {
                formData.dynamicLevelQuantities[currentEdificio][buildingOrSubId][productType][id] = value;
            }
        } else { // Single buildings like Torre #1, Torre #2, Sótano
            // The key in dynamicLevelQuantities should be the original building name, e.g., "Torre #1"
            if (formData.dynamicLevelQuantities[currentEdificio]) {
                formData.dynamicLevelQuantities[currentEdificio][productType][id] = value;
            }
        }
        saveFormData(); // Unified call to save all data
    }

function activateProductPage(productTypeFromTab, subBuilding = null) {
    let sectionElement;
    let pageIdSuffix = '';
    let actualProductType;

    if (subBuilding) {
        sectionElement = document.getElementById(`subBuildingSection-${subBuilding}`);
        pageIdSuffix = subBuilding;
        actualProductType = productTypeFromTab.split('-')[1];
    } else {
        sectionElement = document.querySelector(`#dynamicLevelSectionsContainer .level-quantities-section`);
        pageIdSuffix = formData.edificio ? formData.edificio.replace(/[ #]/g, '') : '';
        actualProductType = productTypeFromTab;
    }
    
    if (!sectionElement) {
        console.warn('No sectionElement found for activation. Exiting activateProductPage.');
        return;
    }

    // Hide all product pages within the current section and deactivate all tabs within the current section
    sectionElement.querySelectorAll('.product-page').forEach(page => {
        page.classList.remove('active');
        page.classList.remove('higienico-page');
        page.classList.remove('toalla-page');
    });
    sectionElement.querySelectorAll('.pagination-tab').forEach(tab => tab.classList.remove('active'));

    // Construct the target page ID
    let finalTargetPageId;
    if (subBuilding) {
        finalTargetPageId = `${subBuilding}${actualProductType.charAt(0).toUpperCase() + actualProductType.slice(1)}Page`;
    } else {
        finalTargetPageId = `${actualProductType}Page-${pageIdSuffix}`;
    }

    const targetTabSelector = `.pagination-tab[data-product="${productTypeFromTab}"]`;

    const targetPage = document.getElementById(finalTargetPageId);
    const targetTab = sectionElement.querySelector(targetTabSelector);

    if (targetPage) {
        targetPage.classList.add('active');
        if (actualProductType === 'higienico') {
            targetPage.classList.add('higienico-page');
        } else {
            targetPage.classList.add('toalla-page');
        }
    } else {
        console.warn(`Target page not found: ${finalTargetPageId}`);
    }
    if (targetTab) {
        targetTab.classList.add('active');
    } else {
        console.warn(`Target tab not found: ${targetTabSelector}`);
    }
}

    async function clearAllData() {
        const result1 = await Swal.fire({
            title: '¿Está seguro?',
            text: "Esta acción borrará TODOS los datos ingresados en el formulario de forma permanente.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc3545',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'Sí, borrar todo',
            cancelButtonText: 'Cancelar'
        });

        if (result1.isConfirmed) {
            const result2 = await Swal.fire({
                title: '¿Realmente seguro?',
                text: "Esta es la última advertencia. Los datos no se podrán recuperar.",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc3545',
                cancelButtonColor: '#6c757d',
                confirmButtonText: 'Sí, estoy absolutamente seguro',
                cancelButtonText: 'No, cancelar'
            });

            if (result2.isConfirmed) {
                localStorage.removeItem(STORAGE_KEY);
                // Reset formData to initial state with 5 default fields for each product
                formData = {
                    dynamicLevelQuantities: {},
                    papelHigienicoQuantities: [0,0,0,0,0],
                    papelToallaQuantities: [0,0,0,0,0],
                    papelHigienicoSobrante: 0, // Reset sobrante
                    papelToallaSobrante: 0,     // Reset sobrante
                    formUnlocked: false
                };
                resetFormUI(true); // Clear UI and data
                Swal.fire('¡Borrado!', 'Todos los datos han sido eliminados.', 'success');
            } else {
                Swal.fire('Cancelado', 'La operación de borrado ha sido cancelada.', 'info');
            }
        } else {
            Swal.fire('Cancelado', 'La operación de borrado ha sido cancelada.', 'info');
        }
    }

async function generarReporte() {
    saveFormData();

    const { fecha, turno, papelHigienicoQuantities, papelToallaQuantities, personaEncargada, edificio, 
            dynamicLevelQuantities, papelHigienicoSobrante, papelToallaSobrante, 
            papelHigienicoRestante, papelToallaRestante } = formData;

    if (!fecha || !turno || !personaEncargada || !edificio || !formData.formUnlocked) {
        Swal.fire('Advertencia', 'Por favor complete todos los campos iniciales y haga clic en "Avanzar" antes de generar el reporte.', 'warning');
        return;
    }

    Swal.fire({
        title: 'Procesando...',
        html: 'Generando su reporte PDF. Por favor, espere.',
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
    });

    // Configuración de estilos mejorados
    const styles = {
        title: {
            fontSize: 18,
            bold: true,
            color: [13, 71, 161],
            marginBottom: 10
        },
        subtitle: {
            fontSize: 14,
            bold: true,
            color: [33, 33, 33],
            marginBottom: 8,
            background: [240, 240, 240],
            padding: 4
        },
        tableColors: {
            inventory: { header: [13, 71, 161], body: [255, 255, 255], footer: [227, 242, 253] },
            distribution: { header: [0, 96, 100], body: [255, 255, 255], footer: [224, 242, 241] },
            summary: { header: [49, 27, 146], body: [255, 255, 255], footer: [237, 231, 246] },
            remaining: { header: [183, 28, 28], body: [255, 255, 255], footer: [255, 235, 238] }
        },
        infoText: {
            fontSize: 11,
            color: [33, 33, 33]
        },
        margins: {
            left: 15,
            right: 15,
            top: 20,
            bottom: 20,
            section: 15,
            paragraph: 10
        },
        tableWidth: 180
    };

    // Formatear fecha
    const dateObj = new Date(fecha + 'T00:00:00');
    const formattedDateForFilename = fecha;
    const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const dayName = days[dateObj.getDay()];
    const formattedDate = `${String(dateObj.getDate()).padStart(2, '0')}/${String(dateObj.getMonth() + 1).padStart(2, '0')}/${dateObj.getFullYear()}`;
    const displayDate = `${dayName}, ${formattedDate}`;

    // Encabezado mejorado
    let currentY = styles.margins.top;
    
    // Logo o título principal
    doc.setFillColor(13, 71, 161);
    doc.roundedRect(styles.margins.left, currentY, styles.tableWidth, 15, 3, 3, 'F');
    
    doc.setFontSize(styles.title.fontSize);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.text("CONTROL DE INVENTARIO PEPS", 105, currentY + 10, { align: 'center' });
    currentY += 20;
    
    // Línea decorativa
    doc.setDrawColor(13, 71, 161);
    doc.setLineWidth(0.5);
    doc.line(styles.margins.left, currentY, styles.margins.left + styles.tableWidth, currentY);
    currentY += 5;
    
    // Información general con diseño mejorado
    doc.setFontSize(12);
    doc.setTextColor(13, 71, 161);
    doc.setFont('helvetica', 'bold');
    doc.text("INFORMACIÓN DEL REPORTE", styles.margins.left, currentY);
    currentY += 8;
    
    // Fondo para información
    doc.setFillColor(240, 240, 240);
    doc.roundedRect(styles.margins.left, currentY, styles.tableWidth, 28, 3, 3, 'F');
    
    doc.setFontSize(11);
    doc.setTextColor(60, 60, 60);
    doc.setFont('helvetica', 'normal');
    
    const infoLines = [
        `Fecha: ${displayDate}`,
        `Turno: ${turno}`,
        `Encargado/a: ${personaEncargada}`,
        `Edificio: ${edificio}`,
        `Generado: ${new Date().toLocaleString()}`
    ];
    
    infoLines.forEach((line, index) => {
        doc.text(line, styles.margins.left + 5, currentY + 5 + (index * 5));
    });
    
    currentY += 30;

    // Cálculos
    const totalPapelHigienicoFixed = papelHigienicoQuantities.reduce((sum, qty) => sum + qty, 0);
    const totalPapelToallaFixed = papelToallaQuantities.reduce((sum, qty) => sum + qty, 0);
    const totalHigienicoDisponible = (papelHigienicoRestante || 0) + totalPapelHigienicoFixed;
    const totalToallaDisponible = (papelToallaRestante || 0) + totalPapelToallaFixed;

    // 🔽 CÁLCULO AUTOMÁTICO DEL SOBRANTE DEL SISTEMA (RESTA)
    let sistemaHigienico = 0;
    let sistemaToalla = 0;
    
    if (edificio && dynamicLevelQuantities[edificio]) {
        if (edificio === 'Cuerpos Bajos') {
            const subBuildings = ['CBA', 'CBB', 'CBC'];
            subBuildings.forEach(sub => {
                const subBuildingData = dynamicLevelQuantities[edificio][sub] || {higienico: {}, toalla: {}};
                // Sumar papel higiénico
                Object.values(subBuildingData.higienico).forEach(value => {
                    if (typeof value === 'number') {
                        sistemaHigienico += value;
                    }
                });
                // Sumar papel toalla
                Object.values(subBuildingData.toalla).forEach(value => {
                    if (typeof value === 'number') {
                        sistemaToalla += value;
                    }
                });
            });
        } else {
            // Sumar papel higiénico
            if (dynamicLevelQuantities[edificio].higienico) {
                Object.values(dynamicLevelQuantities[edificio].higienico).forEach(value => {
                    if (typeof value === 'number') {
                        sistemaHigienico += value;
                    }
                });
            }
            // Sumar papel toalla
            if (dynamicLevelQuantities[edificio].toalla) {
                Object.values(dynamicLevelQuantities[edificio].toalla).forEach(value => {
                    if (typeof value === 'number') {
                        sistemaToalla += value;
                    }
                });
            }
        }
    }
    
    // Calcular sobrante del sistema: Total disponible - Distribuido
    const sobranteSistemaHigienico = totalHigienicoDisponible - sistemaHigienico;
    const sobranteSistemaToalla = totalToallaDisponible - sistemaToalla;

    // Función para verificar espacio en página
    function checkPageHeight(neededSpace) {
        if (currentY + neededSpace > 270) { // 270mm es aproximadamente el límite de una página A4
            doc.addPage();
            currentY = styles.margins.top;
            return true;
        }
        return false;
    }

    // Función para títulos de sección mejorados
    const drawSectionTitle = (title, y) => {
        checkPageHeight(15);
        
        doc.setFontSize(14);
        doc.setTextColor(13, 71, 161);
        doc.setFont('helvetica', 'bold');
        doc.text(title, 105, y, { align: 'center' });
        
        // Línea decorativa bajo el título
        doc.setDrawColor(13, 71, 161);
        doc.setLineWidth(0.5);
        const titleWidth = doc.getTextWidth(title);
        doc.line(105 - titleWidth/2 - 5, y + 2, 105 + titleWidth/2 + 5, y + 2);
        
        return y + 10;
    };

    // 1. TABLA DE INVENTARIO (con color en fila final)
    currentY = drawSectionTitle("INVENTARIO DE PRODUCTOS", currentY+5);
    checkPageHeight(40); // Espacio aproximado que necesita la tabla

    doc.autoTable({
        startY: currentY,
        head: [['Concepto', 'Papel Higiénico', 'Papel Toalla']],
        body: [
            ['Sobrante turno anterior', papelHigienicoRestante || 0, papelToallaRestante || 0],
            ['Requisado turno actual', totalPapelHigienicoFixed, totalPapelToallaFixed],
            ['Total disponible', totalHigienicoDisponible, totalToallaDisponible]
        ],
        styles: {
            fontSize: 11,
            cellPadding: 6,
            overflow: 'linebreak',
            valign: 'middle',
            minCellWidth: 20,
            cellWidth: 'wrap',
            lineWidth: 0.2,
            lineColor: [200, 200, 200]
        },
        headStyles: {
            fillColor: styles.tableColors.inventory.header,
            textColor: 255,
            fontStyle: 'bold',
            halign: 'center',
            fontSize: 12
        },
        bodyStyles: {
            fillColor: styles.tableColors.inventory.body,
            textColor: 0,
            halign: 'center',
            lineWidth: 0.2,
            lineColor: [220, 220, 220]
        },
        didDrawCell: (data) => {
            if (data.section === 'body' && data.row.index === 2) {
                doc.setFillColor(227, 242, 253);
                doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
                doc.setTextColor(0, 0, 0);
                doc.setFont('helvetica', 'bold');
                doc.text(data.cell.text, data.cell.x + data.cell.width/2, data.cell.y + 7, {
                    align: 'center',
                    baseline: 'middle'
                });
                return false;
            }
        },
        columnStyles: {
            0: { cellWidth: 90, halign: 'center', fontStyle: 'bold' },
            1: { cellWidth: 45, halign: 'center' },
            2: { cellWidth: 45, halign: 'center' }
        },
        margin: { left: styles.margins.left, right: styles.margins.right },
        tableWidth: styles.tableWidth,
        theme: 'grid',
        tableLineWidth: 0.2,
        tableLineColor: [200, 200, 200]
    });
    currentY = doc.autoTable.previous.finalY + styles.margins.section;

    // 2. DISTRIBUCIÓN POR NIVELES
    currentY = drawSectionTitle(`DISTRIBUCIÓN POR NIVELES - ${edificio.toUpperCase()}`, currentY);

    let grandTotalHigienicoNiveles = 0;
    let grandTotalToallaNiveles = 0;

    if (edificio && dynamicLevelQuantities[edificio]) {
        if (edificio === 'Cuerpos Bajos') {
            const subBuildings = ['CBA', 'CBB', 'CBC'];
            
            subBuildings.forEach(sub => {
                checkPageHeight(50);
                
                const subBuildingData = dynamicLevelQuantities[edificio][sub] || {higienico: {}, toalla: {}};
                const combinedLevelData = [];
                let subTotalHigienico = 0;
                let subTotalToalla = 0;

                const allLevels = new Set([
                    ...Object.keys(subBuildingData.higienico).filter(key => subBuildingData.higienico[key] > 0).map(key => parseInt(key.split('-')[key.split('-').length - 1])),
                    ...Object.keys(subBuildingData.toalla).filter(key => subBuildingData.toalla[key] > 0).map(key => parseInt(key.split('-')[key.split('-').length - 1]))
                ]);
                const sortedLevels = Array.from(allLevels).sort((a, b) => a - b);

                sortedLevels.forEach(levelIndex => {
                    const safeSubId = sub.replace(/[ #]/g, '');
                    const higienicoItemId = `higienico-${safeSubId}-${levelIndex}`;
                    const toallaItemId = `toalla-${safeSubId}-${levelIndex}`;
                    const phQty = subBuildingData.higienico[higienicoItemId] || 0;
                    const ptQty = subBuildingData.toalla[toallaItemId] || 0;
                    
                    if (phQty > 0 || ptQty > 0) {
                        combinedLevelData.push([`Nivel ${levelIndex}`, phQty, ptQty]);
                        subTotalHigienico += phQty;
                        subTotalToalla += ptQty;
                    }
                });

                if (combinedLevelData.length > 0) {
                    doc.setFontSize(12);
                    doc.setTextColor(0, 96, 100);
                    doc.setFont('helvetica', 'bold');
                    doc.text(`EDIFICIO ${sub}`, 105, currentY, { align: 'center' });
                    currentY += 7;
                    
                    doc.autoTable({
                        startY: currentY,
                        head: [['Nivel', 'Higiénico', 'Toalla']],
                        body: combinedLevelData,
                        foot: [['Subtotal', subTotalHigienico, subTotalToalla]],
                        styles: {
                            fontSize: 10,
                            cellPadding: 5,
                            overflow: 'linebreak',
                            minCellWidth: 20,
                            cellWidth: 'wrap',
                            lineWidth: 0.2,
                            lineColor: [200, 200, 200]
                        },
                        headStyles: {
                            fillColor: styles.tableColors.distribution.header,
                            textColor: 255,
                            fontStyle: 'bold',
                            halign: 'center',
                            fontSize: 11
                        },
                        bodyStyles: {
                            fillColor: styles.tableColors.distribution.body,
                            textColor: 0,
                            halign: 'center'
                        },
                        footStyles: {
                            fillColor: styles.tableColors.distribution.footer,
                            textColor: 0,
                            fontStyle: 'bold',
                            halign: 'center'
                        },
                        columnStyles: {
                            0: { cellWidth: 60, halign: 'center', fontStyle: 'bold' },
                            1: { cellWidth: 60, halign: 'center' },
                            2: { cellWidth: 60, halign: 'center' }
                        },
                        margin: { left: styles.margins.left, right: styles.margins.right },
                        tableWidth: styles.tableWidth,
                        theme: 'grid'
                    });
                    currentY = doc.autoTable.previous.finalY + styles.margins.paragraph;
                }
                grandTotalHigienicoNiveles += subTotalHigienico;
                grandTotalToallaNiveles += subTotalToalla;
            });
        } else {
            checkPageHeight(50);
            
            const higienicoLevels = dynamicLevelQuantities[edificio].higienico || {};
            const toallaLevels = dynamicLevelQuantities[edificio].toalla || {};
            const combinedLevelData = [];
            let subTotalHigienico = 0;
            let subTotalToalla = 0;

            const allLevels = new Set([
                ...Object.keys(higienicoLevels).filter(key => higienicoLevels[key] > 0).map(key => parseInt(key.split('-')[key.split('-').length - 1])),
                ...Object.keys(toallaLevels).filter(key => toallaLevels[key] > 0).map(key => parseInt(key.split('-')[key.split('-').length - 1]))
            ]);
            const sortedLevels = Array.from(allLevels).sort((a, b) => a - b);

            sortedLevels.forEach(levelIndex => {
                const safeEdificioId = edificio.replace(/[ #]/g, '');
                const higienicoItemId = `higienico-${safeEdificioId}-${levelIndex}`;
                const toallaItemId = `toalla-${safeEdificioId}-${levelIndex}`;
                const phQty = higienicoLevels[higienicoItemId] || 0;
                const ptQty = toallaLevels[toallaItemId] || 0;

                if (phQty > 0 || ptQty > 0) {
                    combinedLevelData.push([`Nivel ${levelIndex}`, phQty, ptQty]);
                    subTotalHigienico += phQty;
                    subTotalToalla += ptQty;
                }
            });

            if (combinedLevelData.length > 0) {
                doc.autoTable({
                    startY: currentY,
                    head: [['Nivel', 'Higiénico', 'Toalla']],
                    body: combinedLevelData,
                    foot: [['Subtotal', subTotalHigienico, subTotalToalla]],
                    styles: {
                        fontSize: 10,
                        cellPadding: 5,
                        overflow: 'linebreak',
                        minCellWidth: 20,
                        cellWidth: 'wrap',
                        lineWidth: 0.2,
                        lineColor: [200, 200, 200]
                    },
                    headStyles: {
                        fillColor: styles.tableColors.distribution.header,
                        textColor: 255,
                        fontStyle: 'bold',
                        halign: 'center',
                        fontSize: 11
                    },
                    bodyStyles: {
                        fillColor: styles.tableColors.distribution.body,
                        textColor: 0,
                        halign: 'center'
                    },
                    footStyles: {
                        fillColor: styles.tableColors.distribution.footer,
                        textColor: 0,
                        fontStyle: 'bold',
                        halign: 'center'
                    },
                    columnStyles: {
                        0: { cellWidth: 60, halign: 'center', fontStyle: 'bold' },
                        1: { cellWidth: 60, halign: 'center' },
                        2: { cellWidth: 60, halign: 'center' }
                    },
                    margin: { left: styles.margins.left, right: styles.margins.right },
                    tableWidth: styles.tableWidth,
                    theme: 'grid'
                });
                currentY = doc.autoTable.previous.finalY + styles.margins.paragraph;
            }
            grandTotalHigienicoNiveles += subTotalHigienico;
            grandTotalToallaNiveles += subTotalToalla;
        }
    }

    // 3. TABLA DE RESUMEN - AHORA CON EL CÁLCULO AUTOMÁTICO
    checkPageHeight(40);
    currentY = drawSectionTitle("RESUMEN DE DISTRIBUCIÓN", currentY);

    doc.autoTable({
        startY: currentY,
        head: [['Concepto', 'Papel Higiénico', 'Papel Toalla']],
        body: [
            ['Total disponible', totalHigienicoDisponible, totalToallaDisponible],
            ['Distribuido por niveles', grandTotalHigienicoNiveles, grandTotalToallaNiveles],
            // 🔽 AHORA USA EL CÁLCULO AUTOMÁTICO EN LUGAR DEL VALOR INGRESADO POR EL USUARIO
            ['Sobrante actual (Según Sistema)', sobranteSistemaHigienico, sobranteSistemaToalla]
        ],
        styles: {
            fontSize: 11,
            cellPadding: 6,
            overflow: 'linebreak',
            valign: 'middle',
            minCellWidth: 20,
            cellWidth: 'wrap',
            lineWidth: 0.2,
            lineColor: [200, 200, 200]
        },
        headStyles: {
            fillColor: styles.tableColors.summary.header,
            textColor: 255,
            fontStyle: 'bold',
            halign: 'center',
            fontSize: 12
        },
        bodyStyles: {
            fillColor: styles.tableColors.summary.body,
            textColor: 0,
            halign: 'center'
        },
        didDrawCell: (data) => {
            if (data.section === 'body' && data.row.index === 2) {
                doc.setFillColor(255, 235, 238);
                doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F');
                doc.setTextColor(183, 28, 28);
                doc.setFont('helvetica', 'bold');
                doc.text(data.cell.text, data.cell.x + data.cell.width/2, data.cell.y + 7, {
                    align: 'center',
                    baseline: 'middle'
                });
                return false;
            }
        },
        columnStyles: {
            0: { cellWidth: 90, halign: 'center', fontStyle: 'bold' },
            1: { cellWidth: 45, halign: 'center' },
            2: { cellWidth: 45, halign: 'center' }
        },
        margin: { left: styles.margins.left, right: styles.margins.right },
        tableWidth: styles.tableWidth,
        theme: 'grid'
    });
    currentY = doc.autoTable.previous.finalY + styles.margins.section;

    // 4. TABLA DE SOBRANTE (REALIDAD - VALOR INGRESADO POR EL USUARIO)
    checkPageHeight(40);
    currentY = drawSectionTitle("SOBRANTE PARA EL SIGUIENTE TURNO (REALIDAD)", currentY);

    doc.autoTable({
        startY: currentY,
        head: [['Producto', 'Cantidad']],
        body: [
            ['Papel Higiénico', (papelHigienicoSobrante || 0)],
            ['Papel Toalla', (papelToallaSobrante || 0)]
        ],
        styles: {
            fontSize: 11,
            cellPadding: 6,
            overflow: 'linebreak',
            valign: 'middle',
            minCellWidth: 20,
            cellWidth: 'wrap',
            lineWidth: 0.2,
            lineColor: [200, 200, 200]
        },
        headStyles: {
            fillColor: styles.tableColors.remaining.header,
            textColor: 255,
            fontStyle: 'bold',
            halign: 'center',
            fontSize: 12
        },
        bodyStyles: {
            fillColor: styles.tableColors.remaining.body,
            textColor: 0,
            halign: 'center'
        },
        columnStyles: {
            0: { cellWidth: 135, halign: 'center', fontStyle: 'bold' },
            1: { cellWidth: 45, halign: 'center' }
        },
        margin: { left: styles.margins.left, right: styles.margins.right },
        tableWidth: styles.tableWidth,
        theme: 'grid'
    });
    currentY = doc.autoTable.previous.finalY + styles.margins.section;

    
// --- BLOQUE PARA GOOGLE SHEETS ---
    
    doc.addPage();
    currentY = styles.margins.top;
    currentY = drawSectionTitle("DATOS PARA GOOGLE SHEETS", currentY);

    const sheetsData = [];
    let productoHigienico = "PAPEL HIGIENICO SMARTONE MINI";
    if (edificio === "Sótano") {
        productoHigienico = "PAPEL HIGIENICO SMARTONE";
    }
    const productoToalla = "TOALLA PARA MANOS 240MTS";
    
    const generationTime = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (edificio && dynamicLevelQuantities[edificio]) {
        if (edificio === 'Cuerpos Bajos') {
            const subBuildings = ['CBA', 'CBB', 'CBC'];
            
            subBuildings.forEach(sub => {
                const subBuildingData = dynamicLevelQuantities[edificio][sub] || {higienico: {}, toalla: {}};
                const edificioLabel = sub;

                const allLevels = new Set([
                    ...Object.keys(subBuildingData.higienico).filter(key => subBuildingData.higienico[key] > 0).map(key => parseInt(key.split('-')[key.split('-').length - 1])),
                    ...Object.keys(subBuildingData.toalla).filter(key => subBuildingData.toalla[key] > 0).map(key => parseInt(key.split('-')[key.split('-').length - 1]))
                ]);
                const sortedLevels = Array.from(allLevels).sort((a, b) => a - b);

                sortedLevels.forEach(levelIndex => {
                    const safeSubId = sub.replace(/[ #]/g, '');
                    const higienicoItemId = `higienico-${safeSubId}-${levelIndex}`;
                    const toallaItemId = `toalla-${safeSubId}-${levelIndex}`;
                    const phQty = subBuildingData.higienico[higienicoItemId] || 0;
                    const ptQty = subBuildingData.toalla[toallaItemId] || 0;
                    const nivelLabel = levelIndex;
                    
                    if (phQty > 0) {
                        sheetsData.push(`${formattedDate};${generationTime};${personaEncargada};${edificioLabel};${nivelLabel};${productoHigienico};${phQty}`);
                    }
                    if (ptQty > 0) {
                        sheetsData.push(`${formattedDate};${generationTime};${personaEncargada};${edificioLabel};${nivelLabel};${productoToalla};${ptQty}`);
                    }
                });
            });
        } else {
            const higienicoLevels = dynamicLevelQuantities[edificio].higienico || {};
            const toallaLevels = dynamicLevelQuantities[edificio].toalla || {};
            const edificioLabel = edificio;

            const allLevels = new Set([
                ...Object.keys(higienicoLevels).filter(key => higienicoLevels[key] > 0).map(key => parseInt(key.split('-')[key.split('-').length - 1])),
                ...Object.keys(toallaLevels).filter(key => toallaLevels[key] > 0).map(key => parseInt(key.split('-')[key.split('-').length - 1]))
            ]);
            const sortedLevels = Array.from(allLevels).sort((a, b) => a - b);

            sortedLevels.forEach(levelIndex => {
                const safeEdificioId = edificio.replace(/[ #]/g, '');
                const higienicoItemId = `higienico-${safeEdificioId}-${levelIndex}`;
                const toallaItemId = `toalla-${safeEdificioId}-${levelIndex}`;
                const phQty = higienicoLevels[higienicoItemId] || 0;
                const ptQty = toallaLevels[toallaItemId] || 0;
                const nivelLabel = levelIndex;

                if (phQty > 0) {
                    sheetsData.push(`${formattedDate};${generationTime};${personaEncargada};${edificioLabel};${nivelLabel};${productoHigienico};${phQty}`);
                }
                if (ptQty > 0) {
                    sheetsData.push(`${formattedDate};${generationTime};${personaEncargada};${edificioLabel};${nivelLabel};${productoToalla};${ptQty}`);
                }
            });
        }
    }

    const finalSheetsString = sheetsData.join('\n');
    
    const lines = finalSheetsString.split('\n');
    const lineHeight = 4;
    const blockHeight = (lines.length * lineHeight) + 6;

    doc.setFillColor(248, 249, 250);
    doc.setDrawColor(206, 212, 218);
    doc.roundedRect(styles.margins.left, currentY, styles.tableWidth, blockHeight, 3, 3, 'FD');
    
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);

    let textY = currentY + 5;
    
    lines.forEach(line => {
        if (textY + lineHeight > 280) {
             doc.addPage();
             currentY = styles.margins.top;
             textY = currentY;
        }
        doc.text(line, styles.margins.left + 3, textY);
        textY += lineHeight;
    });

    currentY = textY + 10;

    // Número de página
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Página ${i} de ${pageCount}`, 200, 285, { align: 'right' });
    }

    // Nombre del archivo
    const filename = `${formattedDateForFilename} - ${edificio} - Turno ${turno}.pdf`;

    const pdfBlob = doc.output('blob');
    Swal.close();

    function tryShareOrDownload() {
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [new File([pdfBlob], filename, { type: 'application/pdf' })] })) {
            navigator.share({
                files: [new File([pdfBlob], filename, { type: 'application/pdf' })],
                title: `Reporte de PEPS de Insumos - ${filename.replace('.pdf', '')}`,
                text: `Adjunto el reporte de PEPS de insumos para ${fecha}.`
            })
            .then(() => {
                Swal.fire({
                    icon: 'success',
                    title: '¡Reporte Compartido!',
                    text: 'El PDF ha sido enviado.',
                    confirmButtonColor: '#007bff'
                });
            })
            .catch((error) => {
                console.error('Error al Compartir:', error);
                showDownloadOptions();
            });
        } else {
            showDownloadOptions();
        }
    }

    function showDownloadOptions() {
        Swal.fire({
            title: 'Descargar Reporte',
            html: '¿Desea descargar el reporte PDF?',
            icon: 'info',
            showCancelButton: true,
            confirmButtonText: 'Descargar PDF',
            cancelButtonText: 'Cancelar'
        }).then((result) => {
            if (result.isConfirmed) {
                doc.save(filename);
                Swal.fire('¡Descargado!', 'El PDF se ha descargado.', 'success');
            }
        });
    }
    
    tryShareOrDownload();
}


// Funciones para scroll
function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function scrollToBottom() {
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

// Mostrar/ocultar botones de scroll según la posición
window.onscroll = function() {
    const scrollTopBtn = document.getElementById('scroll-top-button');
    const scrollBottomBtn = document.getElementById('scroll-bottom-button');
    
    if (document.body.scrollTop > 20 || document.documentElement.scrollTop > 20) {
        scrollTopBtn.style.display = 'flex';
    } else {
        scrollTopBtn.style.display = 'none';
    }
    
    // Mostrar el botón de bajar solo si no está cerca del final
    if ((window.innerHeight + window.scrollY) < document.body.offsetHeight - 100) {
        scrollBottomBtn.style.display = 'flex';
    } else {
        scrollBottomBtn.style.display = 'none';
    }
};


// Función para agregar campos de cantidad dinámicamente
// Función para agregar campos de cantidad dinámicamente
// Función para agregar campos de cantidad dinámicamente
// Función para agregar campos de cantidad dinámicamente
function addQuantityField(productType) {
    const container = document.getElementById(`${productType}QuantitiesContainer`);
    const index = container.children.length;
    
    const fieldRow = document.createElement('div');
    fieldRow.className = 'quantity-field-row';
    fieldRow.innerHTML = `
        <input type="number" id="${productType}-${index}" min="0" value="0" 
               oninput="saveFixedProductQuantity('${productType}', ${index})"
               onfocus="clearZero(this)" onblur="restoreZero(this)">
        <button type="button" class="remove-quantity-btn" onclick="removeQuantityField(this, '${productType}', ${index})" title="Eliminar">
            <i class="fas fa-trash-alt"></i>
        </button>
    `;
    
    container.appendChild(fieldRow);
    
    // Inicializar el valor en formData
    if (productType === 'papelHigienico') {
        if (!formData.papelHigienicoQuantities) formData.papelHigienicoQuantities = [];
        // Solo agregar un nuevo elemento si no existe en esa posición
        if (formData.papelHigienicoQuantities.length <= index) {
            formData.papelHigienicoQuantities[index] = 0;
        }
    } else if (productType === 'papelToalla') {
        if (!formData.papelToallaQuantities) formData.papelToallaQuantities = [];
        // Solo agregar un nuevo elemento si no existe en esa posición
        if (formData.papelToallaQuantities.length <= index) {
            formData.papelToallaQuantities[index] = 0;
        }
    }
    
    saveFormData();
}


// Función para eliminar campos de cantidad
function removeQuantityField(button, productType, index) {
    const fieldRow = button.parentElement;
    const container = document.getElementById(`${productType}QuantitiesContainer`);
    
    // No permitir eliminar si solo queda un campo
    if (container.children.length <= 1) {
        Swal.fire('Información', 'Debe haber al menos un campo de cantidad.', 'info');
        return;
    }
    
    // Eliminar la fila con animación
    fieldRow.style.opacity = '0';
    fieldRow.style.transform = 'translateX(-20px)';
    
    setTimeout(() => {
        container.removeChild(fieldRow);
        
        // Actualizar los índices de los campos restantes
        const fields = container.querySelectorAll('.quantity-field-row');
        
        // Crear nuevos arrays para los datos
        const newQuantities = [];
        
        fields.forEach((field, newIndex) => {
            const input = field.querySelector('input');
            const value = parseInt(input.value) || 0;
            
            // Actualizar ID y eventos
            input.id = `${productType}-${newIndex}`;
            input.setAttribute('oninput', `saveFixedProductQuantity('${productType}', ${newIndex})`);
            
            // Actualizar el botón de eliminar
            const removeBtn = field.querySelector('.remove-quantity-btn');
            removeBtn.setAttribute('onclick', `removeQuantityField(this, '${productType}', ${newIndex})`);
            
            // Guardar valor
            newQuantities[newIndex] = value;
        });
        
        // Actualizar formData
        if (productType === 'papelHigienico') {
            formData.papelHigienicoQuantities = newQuantities;
        } else if (productType === 'papelToalla') {
            formData.papelToallaQuantities = newQuantities;
        }
        
        saveFormData();
    }, 300);

    calcularSobranteSistema();

}



// Función para cargar campos desde formData
function loadQuantityFields() {
    // Cargar campos de papel higiénico
    if (formData.papelHigienicoQuantities && formData.papelHigienicoQuantities.length > 0) {
        const container = document.getElementById('papelHigienicoQuantitiesContainer');
        
        formData.papelHigienicoQuantities.forEach((value, index) => {
            // Solo crear campo si el valor existe
            if (value !== undefined && value !== null) {
                const fieldRow = document.createElement('div');
                fieldRow.className = 'quantity-field-row';
                fieldRow.innerHTML = `
                    <input type="number" id="papelHigienico-${index}" min="0" value="${value}" 
                           oninput="saveFixedProductQuantity('papelHigienico', ${index})"
                           onfocus="clearZero(this)" onblur="restoreZero(this)">
                    <button type="button" class="remove-quantity-btn" onclick="removeQuantityField(this, 'papelHigienico', ${index})" title="Eliminar">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                `;
                container.appendChild(fieldRow);
            }
        });
    }
    
    // Cargar campos de papel toalla
    if (formData.papelToallaQuantities && formData.papelToallaQuantities.length > 0) {
        const container = document.getElementById('papelToallaQuantitiesContainer');
        
        formData.papelToallaQuantities.forEach((value, index) => {
            // Solo crear campo si el valor existe
            if (value !== undefined && value !== null) {
                const fieldRow = document.createElement('div');
                fieldRow.className = 'quantity-field-row';
                fieldRow.innerHTML = `
                    <input type="number" id="papelToalla-${index}" min="0" value="${value}" 
                           oninput="saveFixedProductQuantity('papelToalla', ${index})"
                           onfocus="clearZero(this)" onblur="restoreZero(this)">
                    <button type="button" class="remove-quantity-btn" onclick="removeQuantityField(this, 'papelToalla', ${index})" title="Eliminar">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                `;
                container.appendChild(fieldRow);
            }
        });
    }
    
    // Si no hay campos, agregar uno por defecto
    if (document.getElementById('papelHigienicoQuantitiesContainer').children.length === 0) {
        addQuantityField('papelHigienico');
    }
    if (document.getElementById('papelToallaQuantitiesContainer').children.length === 0) {
        addQuantityField('papelToalla');
    }
}


// Función para calcular el producto sobrante según el sistema
// Función para calcular el producto sobrante según el sistema
function calcularSobranteSistema() {
    // Solo calcular si los elementos existen (formulario desbloqueado)
    const sistemaHigienico = document.getElementById('papelHigienicoSistema');
    const sistemaToalla = document.getElementById('papelToallaSistema');
    
    if (!sistemaHigienico || !sistemaToalla) {
        return { higienico: 0, toalla: 0 }; // Salir si los elementos no existen
    }
    
    // Calcular total disponible (sobrante anterior + requisado)
    const totalHigienicoDisponible = (formData.papelHigienicoRestante || 0) + 
                                   (formData.papelHigienicoQuantities ? 
                                    formData.papelHigienicoQuantities.reduce((a, b) => a + b, 0) : 0);
    
    const totalToallaDisponible = (formData.papelToallaRestante || 0) + 
                                (formData.papelToallaQuantities ? 
                                 formData.papelToallaQuantities.reduce((a, b) => a + b, 0) : 0);
    
    // Calcular total distribuido en niveles
    let totalHigienicoDistribuido = 0;
    let totalToallaDistribuido = 0;
    
    if (formData.edificio && formData.dynamicLevelQuantities[formData.edificio]) {
        if (formData.edificio === 'Cuerpos Bajos') {
            // Lógica para Cuerpos Bajos
            const subBuildings = ['CBA', 'CBB', 'CBC'];
            subBuildings.forEach(sub => {
                if (formData.dynamicLevelQuantities[formData.edificio][sub]) {
                    // Sumar valores de papel higiénico
                    if (formData.dynamicLevelQuantities[formData.edificio][sub].higienico) {
                        Object.values(formData.dynamicLevelQuantities[formData.edificio][sub].higienico).forEach(value => {
                            if (typeof value === 'number') {
                                totalHigienicoDistribuido += value;
                            }
                        });
                    }
                    
                    // Sumar valores de papel toalla
                    if (formData.dynamicLevelQuantities[formData.edificio][sub].toalla) {
                        Object.values(formData.dynamicLevelQuantities[formData.edificio][sub].toalla).forEach(value => {
                            if (typeof value === 'number') {
                                totalToallaDistribuido += value;
                            }
                        });
                    }
                }
            });
        } else {
            // Lógica para edificios individuales
            // Sumar valores de papel higiénico
            if (formData.dynamicLevelQuantities[formData.edificio].higienico) {
                Object.values(formData.dynamicLevelQuantities[formData.edificio].higienico).forEach(value => {
                    if (typeof value === 'number') {
                        totalHigienicoDistribuido += value;
                    }
                });
            }
            
            // Sumar valores de papel toalla
            if (formData.dynamicLevelQuantities[formData.edificio].toalla) {
                Object.values(formData.dynamicLevelQuantities[formData.edificio].toalla).forEach(value => {
                    if (typeof value === 'number') {
                        totalToallaDistribuido += value;
                    }
                });
            }
        }
    }
    
    // Calcular sobrante (disponible - distribuido) - PERMITIR VALORES NEGATIVOS
    const sobranteHigienico = totalHigienicoDisponible - totalHigienicoDistribuido;
    const sobranteToalla = totalToallaDisponible - totalToallaDistribuido;
    
    // SOLO actualizar los campos del sistema (PERMITIR VALORES NEGATIVOS)
    sistemaHigienico.value = sobranteHigienico;
    sistemaToalla.value = sobranteToalla;
    
    // Aplicar estilo de error si el valor es negativo
    aplicarEstiloSobranteSistema('papelHigienicoSistema', sobranteHigienico);
    aplicarEstiloSobranteSistema('papelToallaSistema', sobranteToalla);
    
    // Verificar coincidencia con el sobrante final
    verificarCoincidenciaSobrante();
    
    return {
        higienico: sobranteHigienico,
        toalla: sobranteToalla
    };
}




// Función para aplicar estilo a campos de sobrante del sistema con valores negativos
function aplicarEstiloSobranteSistema(elementId, valor) {
    const elemento = document.getElementById(elementId);
    
    if (!elemento) return; // Salir si el elemento no existe
    
    if (valor < 0) {
        elemento.style.background = 'linear-gradient(135deg, #ffebee, #ffcdd2)';
        elemento.style.border = '2px solid #f44336';
        elemento.style.color = '#c62828';
        elemento.title = 'Valor negativo: Hay discrepancia en el inventario';
    } else {
        elemento.style.background = 'linear-gradient(135deg, #e3f2fd, #bbdefb)';
        elemento.style.border = '2px solid #3498db';
        elemento.style.color = '#1565c0';
        elemento.title = '';
    }
}

// Función para verificar coincidencia entre sobrante del sistema y final
function verificarCoincidenciaSobrante() {
    const sistemaHigienico = parseInt(document.getElementById('papelHigienicoSistema').value) || 0;
    const sistemaToalla = parseInt(document.getElementById('papelToallaSistema').value) || 0;
    
    const finalHigienico = parseInt(document.getElementById('papelHigienicoSobrante').value) || 0;
    const finalToalla = parseInt(document.getElementById('papelToallaSobrante').value) || 0;
    
    // Verificar coincidencia para papel higiénico
    mostrarIconoValidacion('validacionHigienico', sistemaHigienico, finalHigienico);
    
    // Verificar coincidencia para papel toalla
    mostrarIconoValidacion('validacionToalla', sistemaToalla, finalToalla);
}

// Función para mostrar icono de validación
function mostrarIconoValidacion(contenedorId, valorSistema, valorFinal) {
    const contenedor = document.getElementById(contenedorId);
    
    if (valorSistema === valorFinal) {
        contenedor.innerHTML = '<i class="fas fa-check-circle" style="color: #2ecc71; font-size: 1.2em;"></i>';
        contenedor.title = 'Los valores coinciden';
    } else {
        contenedor.innerHTML = '<i class="fas fa-times-circle" style="color: #e74c3c; font-size: 1.2em;"></i>';
        contenedor.title = 'Los valores no coinciden';
    }
}

// Función para actualizar la validación cuando cambia el sobrante final
function actualizarValidacionSobrante() {
    verificarCoincidenciaSobrante();
    saveFormData(); // Guardar los cambios
}
