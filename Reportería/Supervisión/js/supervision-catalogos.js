// =========================================================================
// CATÁLOGOS COMPARTIDOS DE SUPERVISIÓN (Pisos Brillantes)
// Compartido entre Reporte de Supervisión y Programación de Supervisiones
// =========================================================================

window.SUPERVISION_CATALOGOS = (function () {
    const SUPERVISORES_AUTORIZADOS_BASE = [
        { nombre: 'Ana Moreno', email: '' },
        { nombre: 'Ana Ponce', email: 'aponce@grupomacdel.com' },
        { nombre: 'Angela Flores', email: 'aflores@grupomacdel.com' },
        { nombre: 'Eva García', email: 'egarcia@grupomacdel.com' },
        { nombre: 'Henry Ávila', email: 'havila@grupomacdel.com' },
        { nombre: 'Mario Hernandez', email: 'mfhernandez@grupomacdel.com' },
        { nombre: 'Marvin Motiño', email: 'mmotino@grupomacdel.com' },
        { nombre: 'Noe Izaguirre', email: 'nizaguirre@grupomacdel.com' }
    ];

    const SUPERVISORES = SUPERVISORES_AUTORIZADOS_BASE.map(s => s.nombre);

    const CONFIG_SUB_UBICACIONES = {
        "ARGOS": {
            "ARPIA": [
                "Administración", "Almacén General", "Baños de Transportistas", "Bodega de Limpieza",
                "Camerinos", "Club de Argos", "Despacho", "Enfermería", "Equipo Móvil", "Expedición",
                "Laboratorio de Calidad", "Laboratorio de Concreto", "Machaqueo A", "Posta Principal",
                "Sala de Control", "Sala de Maternidad", "Sala de Reuniones Chiminique", "Salón Vial", "Taller Eléctrico"
            ]
        },
        "CCG": {
            "CBA": ["Nivel 0", "Nivel 1", "Nivel 2", "Nivel 3", "Nivel 4", "Nivel 5"],
            "CBB": ["Nivel 0", "Nivel 1", "Nivel 2", "Nivel 3", "Nivel 4", "Nivel 5", "Nivel 6", "Nivel 7"],
            "CBC": ["Nivel 0", "Nivel 1", "Nivel 2", "Nivel 3", "Nivel 4", "Nivel 5", "Nivel 6", "Nivel 7"],
            "SÓTANOS": ["Nivel 0", "Nivel 1", "Nivel 2", "Nivel 3", "Nivel 4"],
            "TORRE #1": [
                "Nivel 0", "Nivel 1", "Nivel 2", "Nivel 3", "Nivel 4", "Nivel 5", "Nivel 6", "Nivel 7",
                "Nivel 8", "Nivel 9", "Nivel 10", "Nivel 11", "Nivel 12", "Nivel 13", "Nivel 14", "Nivel 15",
                "Nivel 16", "Nivel 17", "Nivel 18", "Nivel 19", "Nivel 20", "Nivel 21", "Nivel 22", "Nivel 23"
            ],
            "TORRE #2": [
                "Nivel 0", "Nivel 1", "Nivel 2", "Nivel 3", "Nivel 4", "Nivel 5", "Nivel 6", "Nivel 7",
                "Nivel 8", "Nivel 9", "Nivel 10", "Nivel 11", "Nivel 12", "Nivel 13", "Nivel 14", "Nivel 15",
                "Nivel 16", "Nivel 17", "Nivel 18", "Nivel 19", "Nivel 20", "Nivel 21", "Nivel 22", "Nivel 23", "Nivel 24"
            ]
        }
    };

    const CONFIG_PROYECTOS = {
        "proyectos": {
            "AEROPUERTO": ["PALMEROLA", "TOCONTIN"],
            "ARGOS": ["ARPIA", "ARRIO"],
            "CASA JAAR": [],
            "CCG": ["CBA", "CBB", "CBC", "EXTERIORES", "PLAZAS", "SÓTANOS", "TORRE #1", "TORRE #2"],
            "DISEMSA": [],
            "DIUNSA": ["CHOLUTECA", "COMAYAGUA", "METROMALL (TGU)", "MIRAFLORES (TGU)", "PRÓCERES (TGU)"],
            "LAFISE": ["CASCADAS MALL (TGU)", "CHOLUTECA", "CITY MALL (TGU)", "COMAYAGUA", "DANLI", "JUTICALPA", "PARQUE CENTRAL (TGU)", "SANTA FÉ (TGU)", "SUYAPA (TGU)", "TORRE (TGU)", "UNAH (TGU)"],
            "MALL EL DORADO": [],
            "UNITED AIRLINES": []
        },
        "filtros": {
            "ARGOS": [
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Administración"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Almacén General"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-comedor", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Baños de Transportistas"], "paginas": ["pagina-banos", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Bodega de Limpieza"], "paginas": ["pagina-oficinas", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Camerinos"], "paginas": ["pagina-banos", "pagina-pasillos", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Club de Argos"], "paginas": ["pagina-banos", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Despacho"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Enfermería"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-pasillos", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Equipo Móvil"], "paginas": ["pagina-oficinas", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Expedición"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-comedor", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Laboratorio de Calidad"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-espacios", "pagina-comedor", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Laboratorio de Concreto"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Machaqueo A"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Posta Principal"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-pasillos", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Sala de Control"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-espacios", "pagina-comedor", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Sala de Maternidad"], "paginas": ["pagina-espacios", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Sala de Reuniones Chiminique"], "paginas": ["pagina-sala-de-juntas", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Salón Vial"], "paginas": ["pagina-banos", "pagina-sala-de-juntas", "pagina-alrededores", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["ARPIA"], "subUbicaciones": ["Taller Eléctrico"], "paginas": ["pagina-banos", "pagina-oficinas", "pagina-espacios", "pagina-alrededores", "pagina-buenaspracticas"] }
            ],
            "CCG": [
                { "nombre": "", "ubicaciones": ["CBA"], "subUbicaciones": null, "paginas": ["pagina-lobbys-atencion-al-publico", "pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-elevadores", "pagina-espacios", "pagina-comedor", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["CBB"], "subUbicaciones": null, "paginas": ["pagina-lobbys-atencion-al-publico", "pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-elevadores", "pagina-espacios", "pagina-comedor", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["CBC"], "subUbicaciones": null, "paginas": ["pagina-lobbys-atencion-al-publico", "pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-elevadores", "pagina-espacios", "pagina-comedor", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["TORRE #1"], "subUbicaciones": null, "paginas": ["pagina-lobbys-atencion-al-publico", "pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-elevadores", "pagina-espacios", "pagina-comedor", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["TORRE #2"], "subUbicaciones": null, "paginas": ["pagina-lobbys-atencion-al-publico", "pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-pasillos", "pagina-elevadores", "pagina-espacios", "pagina-comedor", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["SÓTANOS"], "subUbicaciones": null, "paginas": ["pagina-banos", "pagina-elevadores", "pagina-secciones-de-parqueos", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["PLAZAS"], "subUbicaciones": null, "paginas": ["pagina-elevadores", "pagina-plazas", "pagina-buenaspracticas"] },
                { "nombre": "", "ubicaciones": ["EXTERIORES"], "subUbicaciones": null, "paginas": ["pagina-secciones-de-exteriores", "pagina-buenaspracticas"] }
            ],
            "DIUNSA": [
                { "nombre": "", "ubicaciones": null, "subUbicaciones": null, "paginas": ["pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-sala-de-ventas", "pagina-comedor", "pagina-elevadores", "pagina-secciones-de-parqueos", "pagina-alrededores", "pagina-cuarto-de-aseo", "pagina-buenaspracticas"] }
            ],
            "LAFISE": [
                { "nombre": "", "ubicaciones": null, "subUbicaciones": null, "paginas": ["pagina-banos", "pagina-oficinas", "pagina-area-de-caja-atencion-al-cliente", "pagina-comedor", "pagina-elevadores", "pagina-secciones-de-parqueos", "pagina-alrededores", "pagina-cuarto-de-aseo", "pagina-buenaspracticas"] }
            ],
            "MALL EL DORADO": [
                { "nombre": "", "ubicaciones": null, "subUbicaciones": null, "paginas": ["pagina-banos", "pagina-oficinas", "pagina-sala-de-juntas", "pagina-centro-comercial", "pagina-comedor", "pagina-elevadores", "pagina-secciones-de-parqueos", "pagina-cuarto-de-aseo", "pagina-alrededores", "pagina-buenaspracticas"] }
            ]
        }
    };

    return {
        SUPERVISORES,
        SUPERVISORES_AUTORIZADOS_BASE,
        CONFIG_SUB_UBICACIONES,
        CONFIG_PROYECTOS
    };
})();
