/**
 * Registro centralizado de TODOS los endpoints de Google Apps Script de PIBRISA (CCG).
 * Compatible con GitHub Pages (/CCG/) y servidor Node/Express en raíz (/).
 *
 * Total de endpoints registrados: 43
 * Cuando redeployes un Apps Script con una nueva URL, actualízala aquí una sola vez.
 */
(function (global) {
    'use strict';

    global.PIBRISA_ENDPOINTS = Object.freeze({
        ACTIVIDADES_REVISION: 'https://script.google.com/macros/s/AKfycbyB6lBzb1MnR7XH1Lqr6CdT9YmSOwvWQU_TU3viCM_0uMgoXIJdO_3oQ_Y5c7CsBs9U/exec',
        ASPIRADORAS_DATOS: 'https://script.google.com/macros/s/AKfycbwPyQyx_PVtxrtxDVFYV1BUqUdfOdtqPpJslDaMh-Dmyv9YBrbTt0Qp6xly0C0Aao6gCw/exec',
        AUTH_COLABORADORES: 'https://script.google.com/macros/s/AKfycbxf0zTffPZmzQsm9US7Igfldx2LRzuhuoBu5brSKKMyny2SIYQ6HHdVNWTqg3t0nl4dwQ/exec',
        BUZON_SUGERENCIAS: 'https://script.google.com/macros/s/AKfycbyrOFyYZzu8EFCox-en4loOdb0bG3w0zm3MxgxrbSAb7aeu46DLT6mS_KO2z-ngwyeI/exec',
        DEVOLUCIONES_ENVIAR: 'https://script.google.com/macros/s/AKfycbxEXH2WUibjrHol0rT8IE_gp0pbe38DC_gMlpjx9mOJRZFr6Rnqgedb4lE4kRIhVpua/exec',
        DEVOLUCIONES_OBTENER: 'https://script.google.com/macros/s/AKfycbw18ARasOIjW4cXkdbsJ7Cc5H5yz_g9xokhKEHSh3EcH2x9yft56dxRvZ0tCVzrfnzH/exec',
        EMPLEADOS_ENVIAR: 'https://script.google.com/macros/s/AKfycbzNhz3UQhdFwL5fOYYJ8nHaQaBCsysAC6O3jiu-zMym4PT20JyQf8YkMcChaSz3PyRnZA/exec',
        EMPLEADOS_OBTENER: 'https://script.google.com/macros/s/AKfycbzzc0oprrMXsDIAOIkdHZaVj3gwI2u0uliSLtIKWRueTfHn8jJWAbYXkWOz0uPNwDDK/exec',
        ENCUESTAS_ADMIN: 'https://script.google.com/macros/s/AKfycbzsP6rcB5bJ646BTfwA8fiJgSxn3cBVy4NrDQyuZnNYvWuni2-Wq-bNJ4r3TsX2YNYv1A/exec',
        ENCUESTA_BIENESTAR: 'https://script.google.com/macros/s/AKfycbxkW0jvHEQR9FC8RH_R_0auP_1BTeJBsiubJA2GFmxZDUwZQg5ZQa99OQDityIC-xUSew/exec',
        EQUIPOS_GESTION: 'https://script.google.com/macros/s/AKfycbwlLH1EKP33Ja-sKsu_lLJbNk4anYHoYuKXbMZy9enKh3O_UGK9ihaKYgqfcsx3iaof/exec',
        EVALUACION_DESEMPENO_ENVIAR: 'https://script.google.com/macros/s/AKfycby1WnStW-0dl7sBL9QyanclyV94hXIWONaz57letnJp3TSYcW2Suw-OOYzTF29H9i1S/exec',
        EXAMENES_ADMIN: 'https://script.google.com/macros/s/AKfycbwvIb0RKAP5ACSKHbYOTh0GkXt91YraOpwooKL2GvE8KJidAJIqTZo7swzwRARFityS3Q/exec',
        EXAMENES_ELABORACION: 'https://script.google.com/macros/s/AKfycbyeEB4k6aRK4IEoaVatdieFvPEIqquIV0yWvXnSPKFzwkTCSNelozZ0KavKts0B1KLL/exec',
        FALLAS_EQUIPOS: 'https://script.google.com/macros/s/AKfycbzGBAw6qO6nR95pckWSbm4kufkJCGAqoqXxvQiIoo0QxrRTn5CaReMncmtZOAC_HcQyGQ/exec',
        FALLAS_EQUIPOS_ENVIAR: 'https://script.google.com/macros/s/AKfycbym4MHT0MqNjd7BiEYibfrD1h28mXbxbxMzmIWooMwfB0mG0RypXn84XfC785OdMK60/exec',
        GASTOS_INSUMOS_RESUMEN: 'https://script.google.com/macros/s/AKfycbyTMhGvnY0MNY1bRYjx6A57kBJAznNhADiU35X5xlSA5IfeMX2Mcb8XNxvsD5i-OLFq/exec',
        GESTION_PERMISOS: 'https://script.google.com/macros/s/AKfycbzyW8BXlcFBrVl2Ju_OsIifEfXGz4i7uskZzyd7iUxtozqijjDJBdN00MBcoM-CDAn3-A/exec',
        INVENTARIO_GENERAL: 'https://script.google.com/macros/s/AKfycbxI_nXX27zboyRdquqmzymD3M__bLbX0kyN8gbIjo3e3anjiyyuFV2FIPpuB-EBp57tcw/exec',
        INVENTARIO_INSUMOS: 'https://script.google.com/macros/s/AKfycbxjRwlZ3-xhGjx9QiYKW4yqb7XwyTC3iFQoZ_L3zY_WxntSoXq9u8PuPqIdkZGhlJWhOQ/exec',
        INVENTARIO_MAQUINAS: 'https://script.google.com/macros/s/AKfycbyTIXytIe7THWR8idD4iiMFrm9ldg3ZTfVjEHNBN0uxLcXJeBJ_6XITl6e-zlKXMs_l/exec',
        MAQUINAS_MANTENIMIENTO: 'https://script.google.com/macros/s/AKfycbwPQLjNtm3mJG6udGg0aewR97dUrW4HUVVOmJ9uNBy4K-izIQ9coBHXEIHaseWNJaD5/exec',
        MICROBIOLOGIA_LISTADO: 'https://script.google.com/macros/s/AKfycbyi7F0ccL24_11UMWsu1OEF9Zuw3DaTOUOlrYhYIyp187Yhh2JlZia_DSHAAJDK0zHkRg/exec',
        MICROBIOLOGIA_LUGARES: 'https://script.google.com/macros/s/AKfycbwnmBB4MuNAgTDEERGii40Xb-PvjVF2oREqOU7bNhTX1xgO6Y0-LQp3aRvtppzhjeHzUg/exec',
        PARTICIPACION_ENVIAR: 'https://script.google.com/macros/s/AKfycbwRK9llAUUZ9zE2gJNmkPYuxBiF0l6dhMKLALZg1S8y7YZURejsrwdyFOllBwa0tGQ0lw/exec',
        PARTICIPACION_OBTENER: 'https://script.google.com/macros/s/AKfycbzUwzZ58KcYa9zMK7veStiu3g9vfxa6FVfEUGj0e3ERl285HKjrBu7AfgmrRw3TS7lK/exec',
        PRODUCTOS_GUARDAR: 'https://script.google.com/macros/s/AKfycbyU7ZCQD0pyFNJG27GLWhPTIo6uncWO_HGk7MVOfk35oy_dLeKzujXmJ9Z77hlVdROWwg/exec',
        PRODUCTOS_OBTENER: 'https://script.google.com/macros/s/AKfycbxAiqaB9mjbGLMyuMM21EexYj-F548mm5R5ys5GdyNpNrgyqIfTNBqeHjjmKmoa0QiA/exec',
        QUIMICOS_ENTRADAS: 'https://script.google.com/macros/s/AKfycbwLnAUKdkFjFS0vob9LoohCD0kUob6w6RGoXND5cCFu1AOokrZuDWBzIeC1t_jXvZs8_A/exec',
        QUIMICOS_INVENTARIO: 'https://script.google.com/macros/s/AKfycbyxRhOj-MtZ64a1aasgVWlhYupbUcXKsoufk3qopRgbMcjPcE2hfEdhOP0XqmvcPg_EUQ/exec',
        QUIMICOS_REGISTRO: 'https://script.google.com/macros/s/AKfycbxFAuKkX2NgIDHXb26AsaciPwIqBRuUYQBO9oBSi96GbFs3paEjrbAMGMmUv0YNXgzH/exec',
        QUIMICOS_SALIDAS: 'https://script.google.com/macros/s/AKfycbzve284pSs9bBUaDUlVtA9Mt_8CZYWViVy1qO3sIuGPAKwvTK7eyOrbGbRqk1IsKQX7/exec',
        REPORTES_ENVIO: 'https://script.google.com/macros/s/AKfycbzfuUJONJupY8tnU5GEjH7QP1XyPTmnOnYUcwGQopV9F4lzMIppdLulTq94JbsPIzZK/exec',
        REQUISICIONES_CONSULTA: 'https://script.google.com/macros/s/AKfycbwXagF9il2vYKJOtHQTduloeBQT8Qsrv0pjI5iY8H3CRYPTOf3kzaMDFz22Gr_nG8E9/exec',
        REQUISICIONES_ENVIAR: 'https://script.google.com/macros/s/AKfycbycdaRv56TNY4srEOuUfravAWd_XXEB0ICTVwi_C7rkIBDP97tnPhyz861L6iIKsjS-/exec',
        RESIDUOS_DEVOLUCION: 'https://script.google.com/macros/s/AKfycbzReAz45QSORhtm3hVWUgi__Cd6w3Zt5ZsI_jhFNCbPPAqnqBSqrQLGDcwLnOh6rInY/exec',
        RESIDUOS_RECOLECCION: 'https://script.google.com/macros/s/AKfycbyp9WIfg_ubrWzPYPvI72M5IbwiMKKNunIjPGw4GD5Eke4NpFLy8PaZMxpV1GUdoyjV/exec',
        RESIDUOS_REGISTRO: 'https://script.google.com/macros/s/AKfycbxacnStDZn8roks0e6HP03W-QQF37awDu-aIy7KKkB4Dkd77xisjyha7G_hYqyVZjS9/exec',
        RESIDUOS_TRAZABILIDAD: 'https://script.google.com/macros/s/AKfycbwlz9tt9P_8iynjpyO0GzGfqm1zMFfUVOimkCiG2n9PHhjXtTHAoAAJVRcyT7_cZQ8t/exec',
        SOLICITUD_CARNETS: 'https://script.google.com/macros/s/AKfycbwjoSBUgnB4ZtRv9-6ijNzFo9HufIhEZnsPxRCsmXQvYI25mllyloUo3qSRUaR54KojEQ/exec',
        SOLUCIONES_QUIMICAS: 'https://script.google.com/macros/s/AKfycby01PwkgFrhTXF-hP5Bmt5PvHdat7KicKDmZ7dZXwLzKSIubAZ5az-N2ANta0Z2VssXLA/exec',
        SUPERVISION_DATOS: 'https://script.google.com/macros/s/AKfycbzD79WlfK01t_wF9awCX_uR5wGEdu6R7C8TdKxuyOPs_bpzrqSL5zFM82sqU-PdEXQ/exec',
        SUPERVISION_ENVIAR: 'https://script.google.com/macros/s/AKfycbwvd_nZdzZ05QGqSMYCBcLBZwToQiWd6cFxgwrbvqLMdF1F5UErUyFEkKHG30RmRO1B/exec'
    });
})(window);
