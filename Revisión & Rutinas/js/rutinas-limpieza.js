        // ==================== DATOS DE HORARIOS POR MÓDULO (HORARIO MILITAR 24H) ====================
        const HORARIOS_EDIFICIOS = {
            'CBA': {
                nombre: 'CBA',
                icono: 'fa-building',
                etiquetaNivel: 'Nivel',
                nivelesOrden: ['PB', '1', '2', '3', '4', '5'],
                rutinas: [
                    {
                        id: 'repaso_banos_comunes',
                        titulo: 'Repaso de Baños Comunes',
                        icono: 'fa-restroom',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:00', fin: '08:30' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:02', fin: '10:32' },
                            { nivel: 'PB', repaso: 'R3', inicio: '12:01', fin: '12:31' },
                            { nivel: 'PB', repaso: 'R4', inicio: '14:03', fin: '14:33' },

                            { nivel: '1',  repaso: 'R1', inicio: '08:53', fin: '09:23' },
                            { nivel: '1',  repaso: 'R2', inicio: '10:55', fin: '11:25' },
                            { nivel: '1',  repaso: 'R3', inicio: '12:54', fin: '13:24' },
                            { nivel: '1',  repaso: 'R4', inicio: '14:56', fin: '15:26' },

                            { nivel: '2',  repaso: 'R1', inicio: '09:26', fin: '09:56' },
                            { nivel: '2',  repaso: 'R2', inicio: '11:28', fin: '11:58' },
                            { nivel: '2',  repaso: 'R3', inicio: '13:27', fin: '13:57' },
                            { nivel: '2',  repaso: 'R4', inicio: '15:29', fin: '15:59' },

                            { nivel: '3',  repaso: 'R1', inicio: '08:00', fin: '08:30' },
                            { nivel: '3',  repaso: 'R2', inicio: '10:17', fin: '10:47' },
                            { nivel: '3',  repaso: 'R3', inicio: '12:31', fin: '13:01' },
                            { nivel: '3',  repaso: 'R4', inicio: '14:18', fin: '14:48' },

                            { nivel: '4',  repaso: 'R1', inicio: '08:36', fin: '09:06' },
                            { nivel: '4',  repaso: 'R2', inicio: '10:50', fin: '11:20' },
                            { nivel: '4',  repaso: 'R3', inicio: '13:07', fin: '13:37' },
                            { nivel: '4',  repaso: 'R4', inicio: '14:51', fin: '15:21' },

                            { nivel: '5',  repaso: 'R1', inicio: '09:09', fin: '09:39' },
                            { nivel: '5',  repaso: 'R2', inicio: '11:23', fin: '11:53' },
                            { nivel: '5',  repaso: 'R3', inicio: '13:40', fin: '14:10' },
                            { nivel: '5',  repaso: 'R4', inicio: '15:24', fin: '15:54' }
                        ]
                    },
                    {
                        id: 'profundo_banos_comunes',
                        titulo: 'Profundo de Baños Comunes',
                        icono: 'fa-spray-can-sparkles',
                        tema: 'theme-indigo',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '1',  repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '2',  repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '3',  repaso: '', inicio: '17:40', fin: '18:20' },
                            { nivel: '4',  repaso: '', inicio: '18:20', fin: '19:00' },
                            { nivel: '5',  repaso: '', inicio: '18:20', fin: '19:00' }
                        ]
                    },
                    {
                        id: 'repaso_banos_privados',
                        titulo: 'Repaso de Baños Privados',
                        icono: 'fa-door-closed',
                        tema: 'theme-teal',
                        horarios: [
                            { nivel: '2', repaso: 'R1', inicio: '09:56', fin: '09:59' },
                            { nivel: '2', repaso: 'R2', inicio: '13:57', fin: '14:00' },
                            { nivel: '3', repaso: 'R1', inicio: '08:30', fin: '08:33' },
                            { nivel: '3', repaso: 'R2', inicio: '13:01', fin: '13:04' }
                        ]
                    },
                    {
                        id: 'espacios_abiertos',
                        titulo: 'Espacios Abiertos',
                        icono: 'fa-broom',
                        tema: 'theme-green',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '1',  repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '2',  repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '3',  repaso: '', inicio: '16:00', fin: '17:40' },
                            { nivel: '4',  repaso: '', inicio: '19:00', fin: '20:00' },
                            { nivel: '5',  repaso: '', inicio: '16:40', fin: '18:20' }
                        ]
                    },
                    {
                        id: 'aspirado',
                        titulo: 'Aspirado',
                        icono: 'fa-wind',
                        tema: 'theme-amber',
                        horarios: [
                            { nivel: '1', repaso: '', inicio: '06:30', fin: '08:00' },
                            { nivel: '2', repaso: '', inicio: '05:00', fin: '06:30' },
                            { nivel: '3', repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '4', repaso: '', inicio: '17:20', fin: '18:40' },
                            { nivel: '5', repaso: '', inicio: '18:40', fin: '20:00' }
                        ]
                    },
                    {
                        id: 'atencion_publico',
                        titulo: 'Repaso de Atención al Público',
                        icono: 'fa-users',
                        tema: 'theme-dark',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '09:30', fin: '10:10' },
                            { nivel: 'PB', repaso: 'R2', inicio: '12:00', fin: '12:40' },
                            { nivel: 'PB', repaso: 'R3', inicio: '14:30', fin: '15:10' }
                        ]
                    },
                    {
                        id: 'atencion_publico_mezzanine',
                        titulo: 'Repaso de Atención al Público de Mezzanine',
                        icono: 'fa-concierge-bell',
                        tema: 'theme-slate',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:50', fin: '09:30' },
                            { nivel: 'PB', repaso: 'R2', inicio: '11:20', fin: '12:00' },
                            { nivel: 'PB', repaso: 'R3', inicio: '14:10', fin: '14:30' }
                        ]
                    },
                    {
                        id: 'banos_publicos_mezzanine',
                        titulo: 'Repaso de Baños Públicos de Mezzanine',
                        icono: 'fa-sink',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:10', fin: '08:50' },
                            { nivel: 'PB', repaso: 'R2', inicio: '11:00', fin: '11:20' },
                            { nivel: 'PB', repaso: 'R3', inicio: '13:50', fin: '14:10' }
                        ]
                    }
                ]
            },

            'CBB': {
                nombre: 'CBB',
                icono: 'fa-building',
                etiquetaNivel: 'Nivel',
                nivelesOrden: ['PB', '1', '2', '3', '4', '5', '6', '7'],
                rutinas: [
                    {
                        id: 'repaso_banos_comunes',
                        titulo: 'Repaso de Baños Comunes',
                        icono: 'fa-restroom',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:00', fin: '08:30' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:10', fin: '10:40' },
                            { nivel: 'PB', repaso: 'R3', inicio: '12:20', fin: '12:50' },
                            { nivel: 'PB', repaso: 'R4', inicio: '14:30', fin: '15:00' },

                            { nivel: '1',  repaso: 'R1', inicio: '08:53', fin: '09:23' },
                            { nivel: '1',  repaso: 'R2', inicio: '11:03', fin: '11:33' },
                            { nivel: '1',  repaso: 'R3', inicio: '13:13', fin: '13:43' },
                            { nivel: '1',  repaso: 'R4', inicio: '15:23', fin: '15:53' },

                            { nivel: '2',  repaso: 'R1', inicio: '08:00', fin: '08:30' },
                            { nivel: '2',  repaso: 'R2', inicio: '10:15', fin: '10:45' },
                            { nivel: '2',  repaso: 'R3', inicio: '12:14', fin: '12:44' },
                            { nivel: '2',  repaso: 'R4', inicio: '14:24', fin: '14:54' },

                            { nivel: '3',  repaso: 'R1', inicio: '08:42', fin: '09:12' },
                            { nivel: '3',  repaso: 'R2', inicio: '10:48', fin: '11:18' },
                            { nivel: '3',  repaso: 'R3', inicio: '12:56', fin: '13:26' },
                            { nivel: '3',  repaso: 'R4', inicio: '14:57', fin: '15:27' },

                            { nivel: '4',  repaso: 'R1', inicio: '09:21', fin: '09:51' },
                            { nivel: '4',  repaso: 'R2', inicio: '11:21', fin: '11:51' },
                            { nivel: '4',  repaso: 'R3', inicio: '13:35', fin: '14:05' },
                            { nivel: '4',  repaso: 'R4', inicio: '15:30', fin: '16:00' },

                            { nivel: '5',  repaso: 'R1', inicio: '08:00', fin: '08:30' },
                            { nivel: '5',  repaso: 'R2', inicio: '10:17', fin: '10:47' },
                            { nivel: '5',  repaso: 'R3', inicio: '12:07', fin: '12:37' },
                            { nivel: '5',  repaso: 'R4', inicio: '14:24', fin: '14:54' },

                            { nivel: '6',  repaso: 'R1', inicio: '08:39', fin: '09:09' },
                            { nivel: '6',  repaso: 'R2', inicio: '10:50', fin: '11:20' },
                            { nivel: '6',  repaso: 'R3', inicio: '12:46', fin: '13:16' },
                            { nivel: '6',  repaso: 'R4', inicio: '14:57', fin: '15:27' },

                            { nivel: '7',  repaso: 'R1', inicio: '09:15', fin: '09:45' },
                            { nivel: '7',  repaso: 'R2', inicio: '11:23', fin: '11:53' },
                            { nivel: '7',  repaso: 'R3', inicio: '13:22', fin: '13:52' },
                            { nivel: '7',  repaso: 'R4', inicio: '15:30', fin: '16:00' }
                        ]
                    },
                    {
                        id: 'profundo_banos_comunes',
                        titulo: 'Profundo de Baños Comunes',
                        icono: 'fa-spray-can-sparkles',
                        tema: 'theme-indigo',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '19:20', fin: '20:00' },
                            { nivel: '1',  repaso: '', inicio: '19:20', fin: '20:00' },
                            { nivel: '2',  repaso: '', inicio: '19:20', fin: '20:00' },
                            { nivel: '3',  repaso: '', inicio: '19:20', fin: '20:00' },
                            { nivel: '4',  repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '5',  repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '6',  repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '7',  repaso: '', inicio: '05:00', fin: '05:40' }
                        ]
                    },
                    {
                        id: 'repaso_banos_privados',
                        titulo: 'Repaso de Baños Privados',
                        icono: 'fa-door-closed',
                        tema: 'theme-teal',
                        horarios: [
                            { nivel: '1', repaso: 'R1', inicio: '09:23', fin: '09:32' },
                            { nivel: '1', repaso: 'R2', inicio: '13:43', fin: '13:52' },
                            { nivel: '2', repaso: 'R1', inicio: '08:30', fin: '08:39' },
                            { nivel: '2', repaso: 'R2', inicio: '12:44', fin: '12:53' },
                            { nivel: '3', repaso: 'R1', inicio: '09:12', fin: '09:18' },
                            { nivel: '3', repaso: 'R2', inicio: '13:26', fin: '13:32' },
                            { nivel: '4', repaso: 'R1', inicio: '09:51', fin: '09:57' },
                            { nivel: '4', repaso: 'R2', inicio: '14:05', fin: '14:11' },
                            { nivel: '5', repaso: 'R1', inicio: '08:33', fin: '08:36' },
                            { nivel: '5', repaso: 'R2', inicio: '12:40', fin: '12:43' },
                            { nivel: '6', repaso: 'R1', inicio: '09:09', fin: '09:12' },
                            { nivel: '6', repaso: 'R2', inicio: '13:16', fin: '13:19' },
                            { nivel: '7', repaso: 'R1', inicio: '09:45', fin: '09:54' },
                            { nivel: '7', repaso: 'R2', inicio: '13:52', fin: '14:01' }
                        ]
                    },
                    {
                        id: 'sala_juntas',
                        titulo: 'Repaso de Sala de Juntas',
                        icono: 'fa-handshake',
                        tema: 'theme-slate',
                        horarios: [
                            { nivel: '5', repaso: 'R1', inicio: '08:30', fin: '08:33' },
                            { nivel: '5', repaso: 'R2', inicio: '12:37', fin: '12:40' }
                        ]
                    },
                    {
                        id: 'espacios_abiertos',
                        titulo: 'Espacios Abiertos',
                        icono: 'fa-broom',
                        tema: 'theme-green',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '16:00', fin: '19:20' },
                            { nivel: '1',  repaso: '', inicio: '16:00', fin: '19:20' },
                            { nivel: '2',  repaso: '', inicio: '16:00', fin: '19:20' },
                            { nivel: '3',  repaso: '', inicio: '16:00', fin: '19:20' },
                            { nivel: '4',  repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '5',  repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '6',  repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '7',  repaso: '', inicio: '05:40', fin: '08:00' }
                        ]
                    },
                    {
                        id: 'aspirado',
                        titulo: 'Aspirado',
                        icono: 'fa-wind',
                        tema: 'theme-amber',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '16:00', fin: '16:40' },
                            { nivel: '1',  repaso: '', inicio: '16:45', fin: '19:00' },
                            { nivel: '2',  repaso: '', inicio: '19:00', fin: '20:00' },
                            { nivel: '3',  repaso: '', inicio: '17:00', fin: '19:00' },
                            { nivel: '4',  repaso: '', inicio: '05:00', fin: '06:30' },
                            { nivel: '5',  repaso: '', inicio: '06:35', fin: '08:00' },
                            { nivel: '6',  repaso: '', inicio: '05:00', fin: '06:30' },
                            { nivel: '7',  repaso: '', inicio: '06:35', fin: '08:00' }
                        ]
                    },
                    {
                        id: 'atencion_publico',
                        titulo: 'Repaso de Atención al Público',
                        icono: 'fa-users',
                        tema: 'theme-dark',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:45', fin: '09:25' },
                            { nivel: 'PB', repaso: 'R2', inicio: '11:00', fin: '11:40' },
                            { nivel: 'PB', repaso: 'R3', inicio: '13:45', fin: '14:25' }
                        ]
                    },
                    {
                        id: 'banos_ip',
                        titulo: 'Repaso de Baños de IP',
                        icono: 'fa-sink',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '09:35', fin: '10:07' },
                            { nivel: 'PB', repaso: 'R2', inicio: '11:36', fin: '12:17' },
                            { nivel: 'PB', repaso: 'R3', inicio: '13:55', fin: '14:27' }
                        ]
                    }
                ]
            },

            'CBC': {
                nombre: 'CBC',
                icono: 'fa-building',
                etiquetaNivel: 'Nivel',
                nivelesOrden: ['PB', '1', '2', '3', '4', '5', '6', '7'],
                rutinas: [
                    {
                        id: 'repaso_banos_comunes',
                        titulo: 'Repaso de Baños Comunes',
                        icono: 'fa-restroom',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:00', fin: '08:30' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:10', fin: '10:40' },
                            { nivel: 'PB', repaso: 'R3', inicio: '12:20', fin: '12:50' },
                            { nivel: 'PB', repaso: 'R4', inicio: '14:30', fin: '15:00' },

                            { nivel: '1',  repaso: 'R1', inicio: '08:53', fin: '09:23' },
                            { nivel: '1',  repaso: 'R2', inicio: '11:03', fin: '11:33' },
                            { nivel: '1',  repaso: 'R3', inicio: '13:13', fin: '13:43' },
                            { nivel: '1',  repaso: 'R4', inicio: '15:23', fin: '15:53' },

                            { nivel: '2',  repaso: 'R1', inicio: '08:00', fin: '08:30' },
                            { nivel: '2',  repaso: 'R2', inicio: '10:15', fin: '10:45' },
                            { nivel: '2',  repaso: 'R3', inicio: '12:16', fin: '12:46' },
                            { nivel: '2',  repaso: 'R4', inicio: '14:24', fin: '14:54' },

                            { nivel: '3',  repaso: 'R1', inicio: '08:33', fin: '09:03' },
                            { nivel: '3',  repaso: 'R2', inicio: '10:48', fin: '11:18' },
                            { nivel: '3',  repaso: 'R3', inicio: '12:49', fin: '13:19' },
                            { nivel: '3',  repaso: 'R4', inicio: '14:57', fin: '15:27' },

                            { nivel: '4',  repaso: 'R1', inicio: '09:09', fin: '09:39' },
                            { nivel: '4',  repaso: 'R2', inicio: '11:21', fin: '11:51' },
                            { nivel: '4',  repaso: 'R3', inicio: '13:25', fin: '13:55' },
                            { nivel: '4',  repaso: 'R4', inicio: '15:30', fin: '16:00' },

                            { nivel: '5',  repaso: 'R1', inicio: '08:00', fin: '08:30' },
                            { nivel: '5',  repaso: 'R2', inicio: '10:12', fin: '10:42' },
                            { nivel: '5',  repaso: 'R3', inicio: '12:09', fin: '12:39' },
                            { nivel: '5',  repaso: 'R4', inicio: '14:24', fin: '14:54' },

                            { nivel: '6',  repaso: 'R1', inicio: '08:36', fin: '09:06' },
                            { nivel: '6',  repaso: 'R2', inicio: '10:45', fin: '11:15' },
                            { nivel: '6',  repaso: 'R3', inicio: '12:45', fin: '13:15' },
                            { nivel: '6',  repaso: 'R4', inicio: '14:57', fin: '15:27' },

                            { nivel: '7',  repaso: 'R1', inicio: '09:12', fin: '09:42' },
                            { nivel: '7',  repaso: 'R2', inicio: '11:18', fin: '11:48' },
                            { nivel: '7',  repaso: 'R3', inicio: '13:21', fin: '13:51' },
                            { nivel: '7',  repaso: 'R4', inicio: '15:30', fin: '16:00' }
                        ]
                    },
                    {
                        id: 'profundo_banos_comunes',
                        titulo: 'Profundo de Baños Comunes',
                        icono: 'fa-spray-can-sparkles',
                        tema: 'theme-indigo',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '19:20', fin: '20:00' },
                            { nivel: '1',  repaso: '', inicio: '19:20', fin: '20:00' },
                            { nivel: '2',  repaso: '', inicio: '19:20', fin: '20:00' },
                            { nivel: '3',  repaso: '', inicio: '19:20', fin: '20:00' },
                            { nivel: '4',  repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '5',  repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '6',  repaso: '', inicio: '05:00', fin: '05:40' },
                            { nivel: '7',  repaso: '', inicio: '05:00', fin: '05:40' }
                        ]
                    },
                    {
                        id: 'repaso_banos_privados',
                        titulo: 'Repaso de Baños Privados',
                        icono: 'fa-door-closed',
                        tema: 'theme-teal',
                        horarios: [
                            { nivel: '3', repaso: 'R1', inicio: '09:03', fin: '09:06' },
                            { nivel: '3', repaso: 'R2', inicio: '13:19', fin: '13:22' },
                            { nivel: '4', repaso: 'R1', inicio: '09:39', fin: '09:48' },
                            { nivel: '4', repaso: 'R2', inicio: '13:55', fin: '14:04' },
                            { nivel: '5', repaso: 'R1', inicio: '08:30', fin: '08:33' },
                            { nivel: '5', repaso: 'R2', inicio: '12:39', fin: '12:42' },
                            { nivel: '6', repaso: 'R1', inicio: '09:06', fin: '09:09' },
                            { nivel: '6', repaso: 'R2', inicio: '13:15', fin: '13:18' },
                            { nivel: '7', repaso: 'R1', inicio: '09:45', fin: '09:54' },
                            { nivel: '7', repaso: 'R2', inicio: '13:54', fin: '14:03' }
                        ]
                    },
                    {
                        id: 'sala_juntas',
                        titulo: 'Repaso de Sala de Juntas',
                        icono: 'fa-handshake',
                        tema: 'theme-slate',
                        horarios: [
                            { nivel: '7', repaso: 'R1', inicio: '09:42', fin: '09:45' },
                            { nivel: '7', repaso: 'R2', inicio: '13:51', fin: '13:54' }
                        ]
                    },
                    {
                        id: 'espacios_abiertos',
                        titulo: 'Espacios Abiertos',
                        icono: 'fa-broom',
                        tema: 'theme-green',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '16:00', fin: '19:20' },
                            { nivel: '1',  repaso: '', inicio: '16:00', fin: '19:20' },
                            { nivel: '2',  repaso: '', inicio: '16:00', fin: '19:20' },
                            { nivel: '3',  repaso: '', inicio: '16:00', fin: '19:20' },
                            { nivel: '4',  repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '5',  repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '6',  repaso: '', inicio: '05:40', fin: '08:00' },
                            { nivel: '7',  repaso: '', inicio: '05:40', fin: '08:00' }
                        ]
                    },
                    {
                        id: 'aspirado',
                        titulo: 'Aspirado',
                        icono: 'fa-wind',
                        tema: 'theme-amber',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '15:30', fin: '18:00' },
                            { nivel: '1',  repaso: '', inicio: '18:00', fin: '20:00' },
                            { nivel: '2',  repaso: '', inicio: '16:00', fin: '18:00' },
                            { nivel: '3',  repaso: '', inicio: '18:00', fin: '20:00' },
                            { nivel: '4',  repaso: '', inicio: '05:00', fin: '06:30' },
                            { nivel: '5',  repaso: '', inicio: '06:35', fin: '08:00' },
                            { nivel: '6',  repaso: '', inicio: '05:00', fin: '06:30' },
                            { nivel: '7',  repaso: '', inicio: '06:35', fin: '08:00' }
                        ]
                    },
                    {
                        id: 'atencion_publico',
                        titulo: 'Repaso de Atención al Público',
                        icono: 'fa-users',
                        tema: 'theme-dark',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:00', fin: '08:40' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:15', fin: '10:55' },
                            { nivel: 'PB', repaso: 'R3', inicio: '13:00', fin: '13:40' },
                            { nivel: 'PB', repaso: 'R4', inicio: '15:15', fin: '15:55' }
                        ]
                    },
                    {
                        id: 'banos_extranjeria',
                        titulo: 'Repaso de Baños de Extranjería',
                        icono: 'fa-sink',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:30', fin: '08:50' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:40', fin: '11:00' },
                            { nivel: 'PB', repaso: 'R3', inicio: '12:50', fin: '13:10' },
                            { nivel: 'PB', repaso: 'R4', inicio: '15:00', fin: '15:20' }
                        ]
                    },
                    {
                        id: 'periodismo',
                        titulo: 'Repaso de Periodismo',
                        icono: 'fa-newspaper',
                        tema: 'theme-slate',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:30', fin: '09:00' },
                            { nivel: 'PB', repaso: 'R2', inicio: '12:45', fin: '13:25' },
                            { nivel: 'PB', repaso: 'R3', inicio: '14:30', fin: '15:20' }
                        ]
                    }
                ]
            },

            'Torre #1': {
                nombre: 'Torre #1',
                icono: 'fa-city',
                etiquetaNivel: 'Nivel',
                nivelesOrden: [
                    'PB', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11',
                    '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23'
                ],
                rutinas: [
                    {
                        id: 'repaso_banos_comunes',
                        titulo: 'Repaso de Baños Comunes',
                        icono: 'fa-restroom',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:01', fin: '10:26' },
                            { nivel: 'PB', repaso: 'R3', inicio: '11:53', fin: '12:18' },
                            { nivel: 'PB', repaso: 'R4', inicio: '13:54', fin: '14:19' },

                            { nivel: '1',  repaso: 'R1', inicio: '08:28', fin: '08:53' },
                            { nivel: '1',  repaso: 'R2', inicio: '10:29', fin: '10:54' },
                            { nivel: '1',  repaso: 'R3', inicio: '12:21', fin: '12:46' },
                            { nivel: '1',  repaso: 'R4', inicio: '14:22', fin: '14:47' },

                            { nivel: '2',  repaso: 'R1', inicio: '09:05', fin: '09:30' },
                            { nivel: '2',  repaso: 'R2', inicio: '10:57', fin: '11:22' },
                            { nivel: '2',  repaso: 'R3', inicio: '12:58', fin: '13:23' },
                            { nivel: '2',  repaso: 'R4', inicio: '14:50', fin: '15:15' },

                            { nivel: '3',  repaso: 'R1', inicio: '09:33', fin: '09:58' },
                            { nivel: '3',  repaso: 'R2', inicio: '11:25', fin: '11:50' },
                            { nivel: '3',  repaso: 'R3', inicio: '13:26', fin: '13:51' },
                            { nivel: '3',  repaso: 'R4', inicio: '15:18', fin: '15:43' },

                            { nivel: '4',  repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '4',  repaso: 'R2', inicio: '10:04', fin: '10:29' },
                            { nivel: '4',  repaso: 'R3', inicio: '11:56', fin: '12:21' },
                            { nivel: '4',  repaso: 'R4', inicio: '14:00', fin: '14:25' },

                            { nivel: '5',  repaso: 'R1', inicio: '08:31', fin: '08:56' },
                            { nivel: '5',  repaso: 'R2', inicio: '10:32', fin: '10:57' },
                            { nivel: '5',  repaso: 'R3', inicio: '12:27', fin: '12:52' },
                            { nivel: '5',  repaso: 'R4', inicio: '14:28', fin: '14:53' },

                            { nivel: '6',  repaso: 'R1', inicio: '09:02', fin: '09:27' },
                            { nivel: '6',  repaso: 'R2', inicio: '11:00', fin: '11:25' },
                            { nivel: '6',  repaso: 'R3', inicio: '12:58', fin: '13:23' },
                            { nivel: '6',  repaso: 'R4', inicio: '14:56', fin: '15:21' },

                            { nivel: '7',  repaso: 'R1', inicio: '09:33', fin: '09:58' },
                            { nivel: '7',  repaso: 'R2', inicio: '11:28', fin: '11:53' },
                            { nivel: '7',  repaso: 'R3', inicio: '13:29', fin: '13:54' },
                            { nivel: '7',  repaso: 'R4', inicio: '15:24', fin: '15:49' },

                            { nivel: '8',  repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '8',  repaso: 'R2', inicio: '10:16', fin: '10:41' },
                            { nivel: '8',  repaso: 'R3', inicio: '12:08', fin: '12:33' },
                            { nivel: '8',  repaso: 'R4', inicio: '14:26', fin: '14:51' },

                            { nivel: '9',  repaso: 'R1', inicio: '08:34', fin: '08:59' },
                            { nivel: '9',  repaso: 'R2', inicio: '10:44', fin: '11:09' },
                            { nivel: '9',  repaso: 'R3', inicio: '12:42', fin: '13:07' },
                            { nivel: '9',  repaso: 'R4', inicio: '14:54', fin: '15:19' },

                            { nivel: '10', repaso: 'R1', inicio: '09:08', fin: '09:33' },
                            { nivel: '10', repaso: 'R2', inicio: '11:12', fin: '11:37' },
                            { nivel: '10', repaso: 'R3', inicio: '13:16', fin: '13:41' },
                            { nivel: '10', repaso: 'R4', inicio: '15:22', fin: '15:47' },

                            { nivel: '11', repaso: 'R1', inicio: '09:45', fin: '10:10' },
                            { nivel: '11', repaso: 'R2', inicio: '11:40', fin: '12:05' },
                            { nivel: '11', repaso: 'R3', inicio: '13:55', fin: '14:20' },

                            { nivel: '12', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '12', repaso: 'R2', inicio: '10:04', fin: '10:29' },
                            { nivel: '12', repaso: 'R3', inicio: '11:56', fin: '12:21' },
                            { nivel: '12', repaso: 'R4', inicio: '14:00', fin: '14:25' },

                            { nivel: '13', repaso: 'R1', inicio: '08:34', fin: '08:59' },
                            { nivel: '13', repaso: 'R2', inicio: '10:32', fin: '10:57' },
                            { nivel: '13', repaso: 'R3', inicio: '12:30', fin: '12:55' },
                            { nivel: '13', repaso: 'R4', inicio: '14:28', fin: '14:53' },

                            { nivel: '14', repaso: 'R1', inicio: '09:08', fin: '09:30' },
                            { nivel: '14', repaso: 'R2', inicio: '11:00', fin: '11:25' },
                            { nivel: '14', repaso: 'R3', inicio: '13:04', fin: '13:26' },
                            { nivel: '14', repaso: 'R4', inicio: '14:56', fin: '15:21' },

                            { nivel: '15', repaso: 'R1', inicio: '09:36', fin: '10:01' },
                            { nivel: '15', repaso: 'R2', inicio: '11:28', fin: '11:53' },
                            { nivel: '15', repaso: 'R3', inicio: '13:32', fin: '13:57' },
                            { nivel: '15', repaso: 'R4', inicio: '15:24', fin: '15:49' },

                            { nivel: '16', repaso: 'R1', inicio: '08:00', fin: '08:22' },
                            { nivel: '16', repaso: 'R2', inicio: '10:13', fin: '10:35' },
                            { nivel: '16', repaso: 'R3', inicio: '11:59', fin: '12:21' },
                            { nivel: '16', repaso: 'R4', inicio: '14:12', fin: '14:34' },

                            { nivel: '17', repaso: 'R1', inicio: '08:31', fin: '08:53' },
                            { nivel: '17', repaso: 'R2', inicio: '10:44', fin: '11:06' },
                            { nivel: '17', repaso: 'R3', inicio: '12:30', fin: '12:52' },
                            { nivel: '17', repaso: 'R4', inicio: '14:43', fin: '15:05' },

                            { nivel: '18', repaso: 'R1', inicio: '09:02', fin: '09:24' },
                            { nivel: '18', repaso: 'R2', inicio: '11:09', fin: '11:31' },
                            { nivel: '18', repaso: 'R3', inicio: '13:01', fin: '13:23' },
                            { nivel: '18', repaso: 'R4', inicio: '15:08', fin: '15:30' },

                            { nivel: '19', repaso: 'R1', inicio: '09:39', fin: '10:01' },
                            { nivel: '19', repaso: 'R2', inicio: '11:34', fin: '11:56' },
                            { nivel: '19', repaso: 'R3', inicio: '13:38', fin: '14:00' },
                            { nivel: '19', repaso: 'R4', inicio: '15:33', fin: '15:55' },

                            { nivel: '20', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '20', repaso: 'R2', inicio: '10:01', fin: '10:26' },
                            { nivel: '20', repaso: 'R3', inicio: '11:53', fin: '12:18' },
                            { nivel: '20', repaso: 'R4', inicio: '13:54', fin: '14:19' },

                            { nivel: '21', repaso: 'R1', inicio: '08:28', fin: '08:53' },
                            { nivel: '21', repaso: 'R2', inicio: '10:29', fin: '10:54' },
                            { nivel: '21', repaso: 'R3', inicio: '12:21', fin: '12:46' },
                            { nivel: '21', repaso: 'R4', inicio: '14:22', fin: '14:47' },

                            { nivel: '22', repaso: 'R1', inicio: '08:59', fin: '09:24' },
                            { nivel: '22', repaso: 'R2', inicio: '10:57', fin: '11:22' },
                            { nivel: '22', repaso: 'R3', inicio: '12:52', fin: '13:20' },
                            { nivel: '22', repaso: 'R4', inicio: '14:50', fin: '15:15' },

                            { nivel: '23', repaso: 'R1', inicio: '09:30', fin: '09:55' },
                            { nivel: '23', repaso: 'R2', inicio: '11:25', fin: '11:50' },
                            { nivel: '23', repaso: 'R3', inicio: '13:23', fin: '13:48' },
                            { nivel: '23', repaso: 'R4', inicio: '15:18', fin: '15:43' }
                        ]
                    },
                    {
                        id: 'profundo_banos_comunes',
                        titulo: 'Profundo de Baños Comunes',
                        icono: 'fa-spray-can-sparkles',
                        tema: 'theme-indigo',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '16:00', fin: '16:40' },
                            { nivel: '1',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '2',  repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '3',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '4',  repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '5',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '6',  repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '7',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '8',  repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '9',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '10', repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '11', repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '12', repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '13', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '14', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '15', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '16', repaso: '', inicio: '05:30', fin: '06:00' },
                            { nivel: '17', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '18', repaso: '', inicio: '06:00', fin: '06:30' },
                            { nivel: '19', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '20', repaso: '', inicio: '06:30', fin: '07:00' },
                            { nivel: '21', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '22', repaso: '', inicio: '07:00', fin: '07:30' },
                            { nivel: '23', repaso: '', inicio: '07:30', fin: '08:00' }
                        ]
                    },
                    {
                        id: 'repaso_banos_privados',
                        titulo: 'Repaso de Baños Privados',
                        icono: 'fa-door-closed',
                        tema: 'theme-teal',
                        horarios: [
                            { nivel: '1',  repaso: 'R1', inicio: '08:53', fin: '09:02' },
                            { nivel: '1',  repaso: 'R2', inicio: '12:46', fin: '12:55' },
                            { nivel: '5',  repaso: 'R1', inicio: '08:56', fin: '08:59' },
                            { nivel: '5',  repaso: 'R2', inicio: '12:52', fin: '12:55' },
                            { nivel: '6',  repaso: 'R1', inicio: '09:27', fin: '09:30' },
                            { nivel: '6',  repaso: 'R2', inicio: '13:23', fin: '13:26' },
                            { nivel: '7',  repaso: 'R1', inicio: '09:58', fin: '10:01' },
                            { nivel: '7',  repaso: 'R2', inicio: '13:54', fin: '13:57' },
                            { nivel: '8',  repaso: 'R1', inicio: '08:25', fin: '08:31' },
                            { nivel: '8',  repaso: 'R2', inicio: '12:33', fin: '12:39' },
                            { nivel: '9',  repaso: 'R1', inicio: '08:59', fin: '09:05' },
                            { nivel: '9',  repaso: 'R2', inicio: '13:07', fin: '13:13' },
                            { nivel: '10', repaso: 'R1', inicio: '09:36', fin: '09:42' },
                            { nivel: '10', repaso: 'R2', inicio: '13:46', fin: '13:52' },
                            { nivel: '11', repaso: 'R1', inicio: '10:10', fin: '10:13' },
                            { nivel: '11', repaso: 'R2', inicio: '14:20', fin: '14:23' },
                            { nivel: '12', repaso: 'R1', inicio: '08:25', fin: '08:31' },
                            { nivel: '12', repaso: 'R2', inicio: '12:21', fin: '12:27' },
                            { nivel: '13', repaso: 'R1', inicio: '09:02', fin: '09:05' },
                            { nivel: '13', repaso: 'R2', inicio: '12:58', fin: '13:01' },
                            { nivel: '14', repaso: 'R1', inicio: '09:30', fin: '09:33' },
                            { nivel: '14', repaso: 'R2', inicio: '13:26', fin: '13:29' },
                            { nivel: '16', repaso: 'R1', inicio: '08:22', fin: '08:28' },
                            { nivel: '16', repaso: 'R2', inicio: '10:35', fin: '10:41' },
                            { nivel: '16', repaso: 'R3', inicio: '12:21', fin: '12:27' },
                            { nivel: '16', repaso: 'R4', inicio: '14:34', fin: '14:40' },
                            { nivel: '17', repaso: 'R1', inicio: '08:53', fin: '08:59' },
                            { nivel: '17', repaso: 'R2', inicio: '12:52', fin: '12:58' },
                            { nivel: '18', repaso: 'R1', inicio: '09:27', fin: '09:36' },
                            { nivel: '18', repaso: 'R2', inicio: '13:26', fin: '13:35' },
                            { nivel: '19', repaso: 'R1', inicio: '10:01', fin: '10:10' },
                            { nivel: '19', repaso: 'R2', inicio: '14:00', fin: '14:09' },
                            { nivel: '21', repaso: 'R1', inicio: '08:53', fin: '08:56' },
                            { nivel: '21', repaso: 'R2', inicio: '12:46', fin: '12:49' },
                            { nivel: '22', repaso: 'R1', inicio: '09:24', fin: '09:27' },
                            { nivel: '22', repaso: 'R2', inicio: '13:17', fin: '13:20' }
                        ]
                    },
                    {
                        id: 'espacios_abiertos',
                        titulo: 'Espacios Abiertos',
                        icono: 'fa-broom',
                        tema: 'theme-green',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '16:00', fin: '17:00' },
                            { nivel: '1',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '2',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '3',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '4',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '5',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '6',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '7',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '8',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '9',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '10', repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '11', repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '12', repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '13', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '14', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '15', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '16', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '17', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '18', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '19', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '20', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '21', repaso: '', inicio: '05:30', fin: '06:20' },
                            { nivel: '22', repaso: '', inicio: '07:10', fin: '08:00' },
                            { nivel: '23', repaso: '', inicio: '06:20', fin: '07:10' }
                        ]
                    },
                    {
                        id: 'aspirado_alfombras',
                        titulo: 'Aspirado de Alfombras',
                        icono: 'fa-wind',
                        tema: 'theme-amber',
                        horarios: [
                            { nivel: '1',  repaso: '', inicio: '16:00', fin: '17:00' },
                            { nivel: '2',  repaso: '', inicio: '17:00', fin: '18:00' },
                            { nivel: '3',  repaso: '', inicio: '18:00', fin: '19:00' },
                            { nivel: '4',  repaso: '', inicio: '19:00', fin: '20:00' },
                            { nivel: '5',  repaso: '', inicio: '16:00', fin: '17:00' },
                            { nivel: '6',  repaso: '', inicio: '17:00', fin: '18:00' },
                            { nivel: '7',  repaso: '', inicio: '18:00', fin: '19:00' },
                            { nivel: '8',  repaso: '', inicio: '19:00', fin: '20:00' },
                            { nivel: '9',  repaso: '', inicio: '16:00', fin: '17:00' },
                            { nivel: '10', repaso: '', inicio: '17:00', fin: '18:00' },
                            { nivel: '11', repaso: '', inicio: '18:00', fin: '19:00' },
                            { nivel: '12', repaso: '', inicio: '19:00', fin: '20:00' },
                            { nivel: '13', repaso: '', inicio: '06:00', fin: '07:00' },
                            { nivel: '14', repaso: '', inicio: '07:00', fin: '08:00' },
                            { nivel: '15', repaso: '', inicio: '05:00', fin: '06:00' },
                            { nivel: '16', repaso: '', inicio: '06:00', fin: '07:00' },
                            { nivel: '17', repaso: '', inicio: '07:00', fin: '08:00' },
                            { nivel: '18', repaso: '', inicio: '05:00', fin: '06:00' },
                            { nivel: '19', repaso: '', inicio: '06:00', fin: '07:00' },
                            { nivel: '20', repaso: '', inicio: '05:00', fin: '06:00' },
                            { nivel: '21', repaso: '', inicio: '06:00', fin: '07:00' },
                            { nivel: '22', repaso: '', inicio: '07:00', fin: '08:00' },
                            { nivel: '23', repaso: '', inicio: '05:00', fin: '06:00' }
                        ]
                    },
                    {
                        id: 'sala_juntas',
                        titulo: 'Repaso de Sala de Juntas',
                        icono: 'fa-handshake',
                        tema: 'theme-slate',
                        horarios: [
                            { nivel: '4',  repaso: 'R1', inicio: '08:25', fin: '08:28' },
                            { nivel: '4',  repaso: 'R2', inicio: '12:21', fin: '12:24' },
                            { nivel: '10', repaso: 'R1', inicio: '09:33', fin: '09:36' },
                            { nivel: '10', repaso: 'R2', inicio: '13:41', fin: '13:46' },
                            { nivel: '13', repaso: 'R1', inicio: '08:59', fin: '09:02' },
                            { nivel: '13', repaso: 'R2', inicio: '12:55', fin: '12:58' },
                            { nivel: '18', repaso: 'R1', inicio: '09:24', fin: '09:27' },
                            { nivel: '18', repaso: 'R2', inicio: '13:23', fin: '13:26' },
                            { nivel: '23', repaso: 'R1', inicio: '09:55', fin: '09:58' },
                            { nivel: '23', repaso: 'R2', inicio: '13:48', fin: '13:51' }
                        ]
                    },
                    {
                        id: 'atencion_publico',
                        titulo: 'Repaso de Atención al Público',
                        icono: 'fa-users',
                        tema: 'theme-dark',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:05', fin: '08:30' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:15', fin: '10:35' },
                            { nivel: 'PB', repaso: 'R3', inicio: '12:00', fin: '12:20' },
                            { nivel: 'PB', repaso: 'R4', inicio: '13:35', fin: '13:55' }
                        ]
                    }
                ]
            },

            'Torre #2': {
                nombre: 'Torre #2',
                icono: 'fa-city',
                etiquetaNivel: 'Nivel',
                nivelesOrden: [
                    'PB', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11',
                    '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24'
                ],
                rutinas: [
                    {
                        id: 'repaso_banos_comunes',
                        titulo: 'Repaso de Baños Comunes',
                        icono: 'fa-restroom',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:01', fin: '10:26' },
                            { nivel: 'PB', repaso: 'R3', inicio: '11:53', fin: '12:18' },
                            { nivel: 'PB', repaso: 'R4', inicio: '13:54', fin: '14:19' },

                            { nivel: '1',  repaso: 'R1', inicio: '08:28', fin: '08:53' },
                            { nivel: '1',  repaso: 'R2', inicio: '10:29', fin: '10:54' },
                            { nivel: '1',  repaso: 'R3', inicio: '12:21', fin: '12:46' },
                            { nivel: '1',  repaso: 'R4', inicio: '14:22', fin: '14:47' },

                            { nivel: '2',  repaso: 'R1', inicio: '08:59', fin: '09:24' },
                            { nivel: '2',  repaso: 'R2', inicio: '10:57', fin: '11:22' },
                            { nivel: '2',  repaso: 'R3', inicio: '12:52', fin: '13:17' },
                            { nivel: '2',  repaso: 'R4', inicio: '14:50', fin: '15:15' },

                            { nivel: '3',  repaso: 'R1', inicio: '09:30', fin: '09:55' },
                            { nivel: '3',  repaso: 'R2', inicio: '11:25', fin: '11:50' },
                            { nivel: '3',  repaso: 'R3', inicio: '13:23', fin: '13:48' },
                            { nivel: '3',  repaso: 'R4', inicio: '15:18', fin: '15:43' },

                            { nivel: '4',  repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '4',  repaso: 'R2', inicio: '09:58', fin: '10:23' },
                            { nivel: '4',  repaso: 'R3', inicio: '11:50', fin: '12:15' },
                            { nivel: '4',  repaso: 'R4', inicio: '13:48', fin: '14:13' },

                            { nivel: '5',  repaso: 'R1', inicio: '08:31', fin: '08:56' },
                            { nivel: '5',  repaso: 'R2', inicio: '10:26', fin: '10:51' },
                            { nivel: '5',  repaso: 'R3', inicio: '12:21', fin: '12:46' },
                            { nivel: '5',  repaso: 'R4', inicio: '14:16', fin: '14:41' },

                            { nivel: '6',  repaso: 'R1', inicio: '08:59', fin: '09:24' },
                            { nivel: '6',  repaso: 'R2', inicio: '10:54', fin: '11:19' },
                            { nivel: '6',  repaso: 'R3', inicio: '12:49', fin: '13:14' },
                            { nivel: '6',  repaso: 'R4', inicio: '14:44', fin: '15:09' },

                            { nivel: '7',  repaso: 'R1', inicio: '09:27', fin: '09:52' },
                            { nivel: '7',  repaso: 'R2', inicio: '11:22', fin: '11:47' },
                            { nivel: '7',  repaso: 'R3', inicio: '13:17', fin: '13:42' },
                            { nivel: '7',  repaso: 'R4', inicio: '15:12', fin: '15:37' },

                            { nivel: '8',  repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '8',  repaso: 'R2', inicio: '10:10', fin: '10:35' },
                            { nivel: '8',  repaso: 'R3', inicio: '12:02', fin: '12:27' },
                            { nivel: '8',  repaso: 'R4', inicio: '14:12', fin: '14:37' },

                            { nivel: '9',  repaso: 'R1', inicio: '08:34', fin: '08:59' },
                            { nivel: '9',  repaso: 'R2', inicio: '10:38', fin: '11:03' },
                            { nivel: '9',  repaso: 'R3', inicio: '12:36', fin: '13:01' },
                            { nivel: '9',  repaso: 'R4', inicio: '14:40', fin: '15:05' },

                            { nivel: '10', repaso: 'R1', inicio: '09:05', fin: '09:30' },
                            { nivel: '10', repaso: 'R2', inicio: '11:06', fin: '11:31' },
                            { nivel: '10', repaso: 'R3', inicio: '13:07', fin: '13:32' },
                            { nivel: '10', repaso: 'R4', inicio: '15:08', fin: '15:33' },

                            { nivel: '11', repaso: 'R1', inicio: '09:36', fin: '10:01' },
                            { nivel: '11', repaso: 'R2', inicio: '11:34', fin: '11:59' },
                            { nivel: '11', repaso: 'R3', inicio: '13:38', fin: '14:03' },
                            { nivel: '11', repaso: 'R4', inicio: '15:36', fin: '16:01' },

                            { nivel: '12', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '12', repaso: 'R2', inicio: '10:07', fin: '10:32' },
                            { nivel: '12', repaso: 'R3', inicio: '11:59', fin: '12:24' },
                            { nivel: '12', repaso: 'R4', inicio: '14:06', fin: '14:31' },

                            { nivel: '13', repaso: 'R1', inicio: '08:34', fin: '08:59' },
                            { nivel: '13', repaso: 'R2', inicio: '10:35', fin: '11:00' },
                            { nivel: '13', repaso: 'R3', inicio: '12:33', fin: '12:58' },
                            { nivel: '13', repaso: 'R4', inicio: '14:34', fin: '14:59' },

                            { nivel: '14', repaso: 'R1', inicio: '09:05', fin: '09:30' },
                            { nivel: '14', repaso: 'R2', inicio: '11:03', fin: '11:28' },
                            { nivel: '14', repaso: 'R3', inicio: '13:04', fin: '13:29' },
                            { nivel: '14', repaso: 'R4', inicio: '15:02', fin: '15:27' },

                            { nivel: '15', repaso: 'R1', inicio: '09:36', fin: '10:01' },
                            { nivel: '15', repaso: 'R2', inicio: '11:31', fin: '11:56' },
                            { nivel: '15', repaso: 'R3', inicio: '13:35', fin: '14:00' },
                            { nivel: '15', repaso: 'R4', inicio: '15:30', fin: '15:55' },

                            { nivel: '16', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '16', repaso: 'R2', inicio: '10:04', fin: '10:29' },
                            { nivel: '16', repaso: 'R3', inicio: '11:56', fin: '12:21' },
                            { nivel: '16', repaso: 'R4', inicio: '14:00', fin: '14:25' },

                            { nivel: '17', repaso: 'R1', inicio: '08:31', fin: '08:56' },
                            { nivel: '17', repaso: 'R2', inicio: '10:32', fin: '10:57' },
                            { nivel: '17', repaso: 'R3', inicio: '12:27', fin: '12:52' },
                            { nivel: '17', repaso: 'R4', inicio: '14:28', fin: '14:53' },

                            { nivel: '18', repaso: 'R1', inicio: '09:02', fin: '09:27' },
                            { nivel: '18', repaso: 'R2', inicio: '11:00', fin: '11:25' },
                            { nivel: '18', repaso: 'R3', inicio: '12:58', fin: '13:23' },
                            { nivel: '18', repaso: 'R4', inicio: '14:56', fin: '15:21' },

                            { nivel: '19', repaso: 'R1', inicio: '09:30', fin: '09:55' },
                            { nivel: '19', repaso: 'R2', inicio: '11:28', fin: '11:53' },
                            { nivel: '19', repaso: 'R3', inicio: '13:26', fin: '13:51' },
                            { nivel: '19', repaso: 'R4', inicio: '15:24', fin: '15:49' },

                            { nivel: '20', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '20', repaso: 'R2', inicio: '09:57', fin: '10:22' },
                            { nivel: '20', repaso: 'R3', inicio: '12:00', fin: '12:25' },
                            { nivel: '20', repaso: 'R4', inicio: '13:57', fin: '14:22' },

                            { nivel: '21', repaso: 'R1', inicio: '08:40', fin: '09:05' },
                            { nivel: '21', repaso: 'R2', inicio: '10:48', fin: '11:13' },
                            { nivel: '21', repaso: 'R3', inicio: '12:40', fin: '13:05' },
                            { nivel: '21', repaso: 'R4', inicio: '14:48', fin: '15:13' },

                            { nivel: '22', repaso: 'R1', inicio: '09:20', fin: '09:45' },
                            { nivel: '22', repaso: 'R2', inicio: '11:16', fin: '11:41' },
                            { nivel: '22', repaso: 'R3', inicio: '13:20', fin: '13:45' },
                            { nivel: '22', repaso: 'R4', inicio: '15:16', fin: '15:41' },

                            { nivel: '23', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: '23', repaso: 'R2', inicio: '10:10', fin: '10:35' },
                            { nivel: '23', repaso: 'R3', inicio: '12:05', fin: '12:30' },
                            { nivel: '23', repaso: 'R4', inicio: '14:15', fin: '14:40' },

                            { nivel: '24', repaso: 'R1', inicio: '08:37', fin: '09:02' },
                            { nivel: '24', repaso: 'R2', inicio: '10:38', fin: '11:03' },
                            { nivel: '24', repaso: 'R3', inicio: '12:45', fin: '13:10' },
                            { nivel: '24', repaso: 'R4', inicio: '14:43', fin: '15:08' }
                        ]
                    },
                    {
                        id: 'profundo_banos_comunes',
                        titulo: 'Profundo de Baños Comunes',
                        icono: 'fa-spray-can-sparkles',
                        tema: 'theme-indigo',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '16:00', fin: '16:30' },
                            { nivel: '1',  repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '2',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '3',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '4',  repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '5',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '6',  repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '7',  repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '8',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '9',  repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '10', repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '11', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '12', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '13', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '14', repaso: '', inicio: '05:30', fin: '06:00' },
                            { nivel: '15', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '16', repaso: '', inicio: '06:00', fin: '06:30' },
                            { nivel: '17', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '18', repaso: '', inicio: '17:20', fin: '18:00' },
                            { nivel: '19', repaso: '', inicio: '18:00', fin: '18:40' },
                            { nivel: '20', repaso: '', inicio: '06:30', fin: '07:00' },
                            { nivel: '21', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '22', repaso: '', inicio: '07:00', fin: '07:30' },
                            { nivel: '23', repaso: '', inicio: '05:00', fin: '05:30' },
                            { nivel: '24', repaso: '', inicio: '07:30', fin: '08:00' }
                        ]
                    },
                    {
                        id: 'repaso_banos_privados',
                        titulo: 'Repaso de Baños Privados',
                        icono: 'fa-door-closed',
                        tema: 'theme-teal',
                        horarios: [
                            { nivel: '1',  repaso: 'R1', inicio: '08:53', fin: '08:56' },
                            { nivel: '1',  repaso: 'R2', inicio: '12:46', fin: '12:49' },
                            { nivel: '2',  repaso: 'R1', inicio: '09:24', fin: '09:27' },
                            { nivel: '2',  repaso: 'R2', inicio: '13:17', fin: '13:20' },
                            { nivel: '3',  repaso: 'R1', inicio: '09:55', fin: '09:58' },
                            { nivel: '3',  repaso: 'R2', inicio: '13:48', fin: '13:51' },
                            { nivel: '4',  repaso: 'R1', inicio: '08:25', fin: '08:28' },
                            { nivel: '4',  repaso: 'R2', inicio: '12:15', fin: '12:18' },
                            { nivel: '7',  repaso: 'R1', inicio: '09:52', fin: '09:55' },
                            { nivel: '7',  repaso: 'R2', inicio: '13:42', fin: '13:45' },
                            { nivel: '8',  repaso: 'R1', inicio: '08:25', fin: '08:31' },
                            { nivel: '8',  repaso: 'R2', inicio: '12:27', fin: '12:33' },
                            { nivel: '9',  repaso: 'R1', inicio: '08:59', fin: '09:02' },
                            { nivel: '9',  repaso: 'R2', inicio: '13:01', fin: '13:04' },
                            { nivel: '10', repaso: 'R1', inicio: '09:30', fin: '09:33' },
                            { nivel: '10', repaso: 'R2', inicio: '13:32', fin: '13:35' },
                            { nivel: '11', repaso: 'R1', inicio: '10:01', fin: '10:07' },
                            { nivel: '11', repaso: 'R2', inicio: '14:03', fin: '14:09' },
                            { nivel: '12', repaso: 'R1', inicio: '08:28', fin: '08:31' },
                            { nivel: '12', repaso: 'R2', inicio: '12:27', fin: '12:30' },
                            { nivel: '13', repaso: 'R1', inicio: '08:59', fin: '09:02' },
                            { nivel: '13', repaso: 'R2', inicio: '12:58', fin: '13:01' },
                            { nivel: '14', repaso: 'R1', inicio: '09:30', fin: '09:33' },
                            { nivel: '14', repaso: 'R2', inicio: '13:29', fin: '13:32' },
                            { nivel: '15', repaso: 'R1', inicio: '10:01', fin: '10:04' },
                            { nivel: '15', repaso: 'R2', inicio: '14:00', fin: '14:03' },
                            { nivel: '16', repaso: 'R1', inicio: '08:25', fin: '08:28' },
                            { nivel: '16', repaso: 'R2', inicio: '12:21', fin: '12:24' },
                            { nivel: '17', repaso: 'R1', inicio: '08:56', fin: '08:59' },
                            { nivel: '17', repaso: 'R2', inicio: '12:52', fin: '12:55' },
                            { nivel: '19', repaso: 'R1', inicio: '09:55', fin: '10:01' },
                            { nivel: '19', repaso: 'R2', inicio: '13:51', fin: '13:57' },
                            { nivel: '20', repaso: 'R1', inicio: '08:25', fin: '08:37' },
                            { nivel: '20', repaso: 'R2', inicio: '12:25', fin: '12:37' },
                            { nivel: '21', repaso: 'R1', inicio: '09:05', fin: '09:17' },
                            { nivel: '21', repaso: 'R2', inicio: '13:05', fin: '13:17' },
                            { nivel: '22', repaso: 'R1', inicio: '09:45', fin: '09:54' },
                            { nivel: '22', repaso: 'R2', inicio: '13:45', fin: '13:54' },
                            { nivel: '23', repaso: 'R1', inicio: '08:25', fin: '08:34' },
                            { nivel: '23', repaso: 'R2', inicio: '12:30', fin: '12:42' },
                            { nivel: '24', repaso: 'R1', inicio: '09:02', fin: '09:08' },
                            { nivel: '24', repaso: 'R2', inicio: '13:10', fin: '13:22' }
                        ]
                    },
                    {
                        id: 'espacios_abiertos',
                        titulo: 'Espacios Abiertos',
                        icono: 'fa-broom',
                        tema: 'theme-green',
                        horarios: [
                            { nivel: 'PB', repaso: '', inicio: '16:00', fin: '17:00' },
                            { nivel: '1',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '2',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '3',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '4',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '5',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '6',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '7',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '8',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '9',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '10', repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '11', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '12', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '13', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '14', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '15', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '16', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '17', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '18', repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '19', repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '20', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '21', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '22', repaso: '', inicio: '06:45', fin: '08:00' },
                            { nivel: '23', repaso: '', inicio: '05:30', fin: '06:45' },
                            { nivel: '24', repaso: '', inicio: '06:45', fin: '08:00' }
                        ]
                    },
                    {
                        id: 'aspirado_alfombras',
                        titulo: 'Aspirado de Alfombras',
                        icono: 'fa-wind',
                        tema: 'theme-amber',
                        horarios: [
                            { nivel: '1',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '2',  repaso: '', inicio: '17:20', fin: '18:40' },
                            { nivel: '3',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '4',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '5',  repaso: '', inicio: '17:20', fin: '18:40' },
                            { nivel: '6',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '7',  repaso: '', inicio: '17:20', fin: '18:40' },
                            { nivel: '8',  repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '9',  repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '10', repaso: '', inicio: '17:20', fin: '18:40' },
                            { nivel: '11', repaso: '', inicio: '05:00', fin: '06:00' },
                            { nivel: '12', repaso: '', inicio: '06:00', fin: '07:00' },
                            { nivel: '13', repaso: '', inicio: '07:00', fin: '08:00' },
                            { nivel: '14', repaso: '', inicio: '05:00', fin: '06:00' },
                            { nivel: '15', repaso: '', inicio: '06:00', fin: '07:00' },
                            { nivel: '16', repaso: '', inicio: '07:00', fin: '08:00' },
                            { nivel: '17', repaso: '', inicio: '05:00', fin: '06:00' },
                            { nivel: '18', repaso: '', inicio: '16:00', fin: '17:20' },
                            { nivel: '19', repaso: '', inicio: '18:40', fin: '20:00' },
                            { nivel: '20', repaso: '', inicio: '06:00', fin: '07:00' },
                            { nivel: '21', repaso: '', inicio: '07:00', fin: '08:00' },
                            { nivel: '22', repaso: '', inicio: '05:00', fin: '06:00' },
                            { nivel: '23', repaso: '', inicio: '06:00', fin: '07:00' },
                            { nivel: '24', repaso: '', inicio: '07:00', fin: '08:00' }
                        ]
                    },
                    {
                        id: 'sala_juntas',
                        titulo: 'Repaso de Sala de Juntas',
                        icono: 'fa-handshake',
                        tema: 'theme-slate',
                        horarios: [
                            { nivel: '12', repaso: 'R1', inicio: '08:25', fin: '08:28' },
                            { nivel: '12', repaso: 'R2', inicio: '12:24', fin: '12:27' }
                        ]
                    },
                    {
                        id: 'atencion_publico',
                        titulo: 'Repaso de Atención al Público',
                        icono: 'fa-users',
                        tema: 'theme-dark',
                        horarios: [
                            { nivel: 'PB', repaso: 'R1', inicio: '08:35', fin: '09:00' },
                            { nivel: 'PB', repaso: 'R2', inicio: '10:40', fin: '11:00' },
                            { nivel: 'PB', repaso: 'R3', inicio: '12:25', fin: '12:45' },
                            { nivel: 'PB', repaso: 'R4', inicio: '14:00', fin: '14:20' }
                        ]
                    }
                ]
            },

            'Sótanos': {
                nombre: 'Sótanos',
                icono: 'fa-warehouse',
                etiquetaNivel: 'Área',
                nivelesOrden: ['S0B', 'S0D', 'S1A', 'S1C', 'S1H', 'S2C', 'S2H', 'S3C', 'S3H', 'S4C'],
                rutinas: [
                    {
                        id: 'repaso_banos_sotanos',
                        titulo: 'Repaso de Baños Comunes',
                        icono: 'fa-restroom',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'S0B', repaso: 'R1', inicio: '08:00', fin: '08:15' },
                            { nivel: 'S0B', repaso: 'R2', inicio: '10:00', fin: '10:15' },
                            { nivel: 'S0B', repaso: 'R3', inicio: '12:00', fin: '12:15' },
                            { nivel: 'S0B', repaso: 'R4', inicio: '14:00', fin: '14:15' },

                            { nivel: 'S0D', repaso: 'R1', inicio: '08:20', fin: '08:35' },
                            { nivel: 'S0D', repaso: 'R2', inicio: '10:20', fin: '10:35' },
                            { nivel: 'S0D', repaso: 'R3', inicio: '12:20', fin: '12:35' },
                            { nivel: 'S0D', repaso: 'R4', inicio: '14:20', fin: '14:35' },

                            { nivel: 'S1A', repaso: 'R1', inicio: '08:40', fin: '08:55' },
                            { nivel: 'S1A', repaso: 'R2', inicio: '10:40', fin: '10:55' },
                            { nivel: 'S1A', repaso: 'R3', inicio: '12:40', fin: '12:55' },
                            { nivel: 'S1A', repaso: 'R4', inicio: '14:40', fin: '14:55' },

                            { nivel: 'S1C', repaso: 'R1', inicio: '09:00', fin: '09:15' },
                            { nivel: 'S1C', repaso: 'R2', inicio: '11:00', fin: '11:15' },
                            { nivel: 'S1C', repaso: 'R3', inicio: '13:00', fin: '13:15' },
                            { nivel: 'S1C', repaso: 'R4', inicio: '15:00', fin: '15:15' },

                            { nivel: 'S1H', repaso: 'R1', inicio: '09:20', fin: '09:35' },
                            { nivel: 'S1H', repaso: 'R2', inicio: '11:20', fin: '11:35' },
                            { nivel: 'S1H', repaso: 'R3', inicio: '13:20', fin: '13:35' },
                            { nivel: 'S1H', repaso: 'R4', inicio: '15:20', fin: '15:35' },

                            { nivel: 'S2C', repaso: 'R1', inicio: '08:20', fin: '08:35' },
                            { nivel: 'S2C', repaso: 'R2', inicio: '10:00', fin: '10:15' },
                            { nivel: 'S2C', repaso: 'R3', inicio: '12:00', fin: '12:15' },
                            { nivel: 'S2C', repaso: 'R4', inicio: '14:00', fin: '14:15' },

                            { nivel: 'S2H', repaso: 'R1', inicio: '08:40', fin: '08:55' },
                            { nivel: 'S2H', repaso: 'R2', inicio: '10:20', fin: '10:35' },
                            { nivel: 'S2H', repaso: 'R3', inicio: '12:20', fin: '12:35' },
                            { nivel: 'S2H', repaso: 'R4', inicio: '14:20', fin: '14:35' },

                            { nivel: 'S3C', repaso: 'R1', inicio: '09:00', fin: '09:15' },
                            { nivel: 'S3C', repaso: 'R2', inicio: '10:40', fin: '10:55' },
                            { nivel: 'S3C', repaso: 'R3', inicio: '12:40', fin: '12:55' },
                            { nivel: 'S3C', repaso: 'R4', inicio: '14:40', fin: '14:55' },

                            { nivel: 'S3H', repaso: 'R1', inicio: '09:20', fin: '09:35' },
                            { nivel: 'S3H', repaso: 'R2', inicio: '11:00', fin: '11:15' },
                            { nivel: 'S3H', repaso: 'R3', inicio: '13:00', fin: '13:15' },
                            { nivel: 'S3H', repaso: 'R4', inicio: '15:00', fin: '15:15' },

                            { nivel: 'S4C', repaso: 'R1', inicio: '09:40', fin: '09:55' },
                            { nivel: 'S4C', repaso: 'R2', inicio: '11:20', fin: '11:35' },
                            { nivel: 'S4C', repaso: 'R3', inicio: '13:20', fin: '13:35' },
                            { nivel: 'S4C', repaso: 'R4', inicio: '15:20', fin: '15:35' }
                        ]
                    },
                    {
                        id: 'profundo_banos_sotanos',
                        titulo: 'Profundo de Baños Comunes',
                        icono: 'fa-spray-can-sparkles',
                        tema: 'theme-indigo',
                        horarios: [
                            { nivel: 'S0B', repaso: '', inicio: '05:00', fin: '05:20' },
                            { nivel: 'S0D', repaso: '', inicio: '05:20', fin: '05:40' },
                            { nivel: 'S1A', repaso: '', inicio: '05:40', fin: '06:00' },
                            { nivel: 'S1C', repaso: '', inicio: '06:00', fin: '06:20' },
                            { nivel: 'S1H', repaso: '', inicio: '06:20', fin: '06:40' },
                            { nivel: 'S2C', repaso: '', inicio: '06:40', fin: '07:00' },
                            { nivel: 'S2H', repaso: '', inicio: '07:00', fin: '07:20' },
                            { nivel: 'S3C', repaso: '', inicio: '07:20', fin: '07:40' },
                            { nivel: 'S3H', repaso: '', inicio: '07:40', fin: '08:00' },
                            { nivel: 'S4C', repaso: '', inicio: '08:00', fin: '08:20' }
                        ]
                    }
                ]
            },

            'Elevadores': {
                nombre: 'Elevadores',
                icono: 'fa-elevator',
                etiquetaNivel: 'Grupo',
                nivelesOrden: ['L1 - L10', 'L11 - L20', 'L21 - L24', 'L25 - L30', 'L31 - L35', 'L40 - L42', 'L43 - L45', 'L46', 'L47'],
                rutinas: [
                    {
                        id: 'repaso_elevadores',
                        titulo: 'Repaso de Elevadores',
                        icono: 'fa-arrows-up-down',
                        tema: 'theme-blue',
                        horarios: [
                            { nivel: 'L1 - L10',  repaso: 'R1', inicio: '08:20', fin: '09:10' },
                            { nivel: 'L1 - L10',  repaso: 'R2', inicio: '10:20', fin: '11:10' },
                            { nivel: 'L1 - L10',  repaso: 'R3', inicio: '12:20', fin: '13:10' },
                            { nivel: 'L1 - L10',  repaso: 'R4', inicio: '14:20', fin: '15:10' },

                            { nivel: 'L11 - L20', repaso: 'R1', inicio: '08:20', fin: '09:10' },
                            { nivel: 'L11 - L20', repaso: 'R2', inicio: '10:17', fin: '11:07' },
                            { nivel: 'L11 - L20', repaso: 'R3', inicio: '12:14', fin: '13:04' },
                            { nivel: 'L11 - L20', repaso: 'R4', inicio: '14:11', fin: '15:01' },

                            { nivel: 'L21 - L24', repaso: 'R1', inicio: '09:15', fin: '09:35' },
                            { nivel: 'L21 - L24', repaso: 'R2', inicio: '11:12', fin: '11:32' },
                            { nivel: 'L21 - L24', repaso: 'R3', inicio: '13:09', fin: '13:29' },
                            { nivel: 'L21 - L24', repaso: 'R4', inicio: '15:06', fin: '15:26' },

                            { nivel: 'L25 - L30', repaso: 'R1', inicio: '09:15', fin: '09:45' },
                            { nivel: 'L25 - L30', repaso: 'R2', inicio: '11:15', fin: '11:45' },
                            { nivel: 'L25 - L30', repaso: 'R3', inicio: '13:15', fin: '13:45' },
                            { nivel: 'L25 - L30', repaso: 'R4', inicio: '15:15', fin: '15:45' },

                            { nivel: 'L31 - L35', repaso: 'R1', inicio: '08:00', fin: '08:25' },
                            { nivel: 'L31 - L35', repaso: 'R2', inicio: '10:00', fin: '10:25' },
                            { nivel: 'L31 - L35', repaso: 'R3', inicio: '12:00', fin: '12:25' },
                            { nivel: 'L31 - L35', repaso: 'R4', inicio: '14:00', fin: '14:25' },

                            { nivel: 'L40 - L42', repaso: 'R1', inicio: '08:00', fin: '08:15' },
                            { nivel: 'L40 - L42', repaso: 'R2', inicio: '10:00', fin: '10:15' },
                            { nivel: 'L40 - L42', repaso: 'R3', inicio: '12:00', fin: '12:15' },
                            { nivel: 'L40 - L42', repaso: 'R4', inicio: '14:00', fin: '14:15' },

                            { nivel: 'L43 - L45', repaso: 'R1', inicio: '08:00', fin: '08:15' },
                            { nivel: 'L43 - L45', repaso: 'R2', inicio: '09:57', fin: '10:12' },
                            { nivel: 'L43 - L45', repaso: 'R3', inicio: '11:54', fin: '12:09' },
                            { nivel: 'L43 - L45', repaso: 'R4', inicio: '13:51', fin: '14:06' },

                            { nivel: 'L46',       repaso: 'R1', inicio: '09:40', fin: '09:52' },
                            { nivel: 'L46',       repaso: 'R2', inicio: '11:37', fin: '11:49' },
                            { nivel: 'L46',       repaso: 'R3', inicio: '13:34', fin: '13:46' },
                            { nivel: 'L46',       repaso: 'R4', inicio: '15:31', fin: '15:43' },

                            { nivel: 'L47',       repaso: 'R1', inicio: '09:50', fin: '09:55' },
                            { nivel: 'L47',       repaso: 'R2', inicio: '11:50', fin: '11:55' },
                            { nivel: 'L47',       repaso: 'R3', inicio: '13:50', fin: '13:55' },
                            { nivel: 'L47',       repaso: 'R4', inicio: '15:50', fin: '15:55' }
                        ]
                    },
                    {
                        id: 'profundo_elevadores',
                        titulo: 'Profundo de Elevadores',
                        icono: 'fa-spray-can-sparkles',
                        tema: 'theme-indigo',
                        horarios: [
                            { nivel: 'L1 - L10',  repaso: '', inicio: '16:00', fin: '18:00' },
                            { nivel: 'L11 - L20', repaso: '', inicio: '05:41', fin: '07:41' },
                            { nivel: 'L21 - L24', repaso: '', inicio: '17:05', fin: '17:53' },
                            { nivel: 'L25 - L30', repaso: '', inicio: '18:05', fin: '19:17' },
                            { nivel: 'L31 - L35', repaso: '', inicio: '16:00', fin: '17:00' },
                            { nivel: 'L40 - L42', repaso: '', inicio: '19:22', fin: '19:58' },
                            { nivel: 'L43 - L45', repaso: '', inicio: '05:00', fin: '05:36' },
                            { nivel: 'L46',       repaso: '', inicio: '07:46', fin: '07:58' },
                            { nivel: 'L47',       repaso: '', inicio: '17:58', fin: '18:10' }
                        ]
                    }
                ]
            },

            'Plazas & Exteriores': {
                nombre: 'Plazas & Exteriores',
                icono: 'fa-tree',
                etiquetaNivel: 'Área',
                nivelesOrden: ['Plazas', 'Exteriores'],
                rutinas: [
                    {
                        id: 'repaso_plazas_exteriores',
                        titulo: 'Repaso de Plazas y Exteriores',
                        icono: 'fa-broom',
                        tema: 'theme-green',
                        horarios: [
                            { nivel: 'Plazas',     repaso: 'R1', inicio: '08:00', fin: '12:00' },
                            { nivel: 'Plazas',     repaso: 'R2', inicio: '12:00', fin: '16:00' },
                            { nivel: 'Exteriores', repaso: 'R1', inicio: '08:00', fin: '12:00' },
                            { nivel: 'Exteriores', repaso: 'R2', inicio: '12:00', fin: '16:00' }
                        ]
                    }
                ]
            }
        };

        // ==================== ESTADO ====================
        let edificioActual = Object.keys(HORARIOS_EDIFICIOS)[0];
        let nivelSeleccionado = 'todos';
        let rutinaSeleccionada = 'todas';

        document.addEventListener('DOMContentLoaded', () => {
            actualizarOffsetHeader();
            window.addEventListener('resize', actualizarOffsetHeader);

            renderTabsEdificios();
            renderFiltros();
            renderRutinas();

            document.getElementById('filtro-rutina').addEventListener('change', function() {
                rutinaSeleccionada = this.value;
                renderRutinas();
            });
        });

        function actualizarOffsetHeader() {
            const headerEl = document.getElementById('pb-sticky-header');
            if (!headerEl) return;
            document.documentElement.style.setProperty('--pb-header-height', headerEl.getBoundingClientRect().height + 'px');
        }

        function renderTabsEdificios() {
            const bar = document.getElementById('building-tabs-bar');
            bar.innerHTML = '';

            Object.keys(HORARIOS_EDIFICIOS).forEach(clave => {
                const ed = HORARIOS_EDIFICIOS[clave];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'building-tab-btn' + (edificioActual === clave ? ' active' : '');
                btn.innerHTML = `<i class="fas ${ed.icono}"></i><span>${ed.nombre}</span>`;
                btn.addEventListener('click', () => {
                    edificioActual = clave;
                    nivelSeleccionado = 'todos';
                    rutinaSeleccionada = 'todas';
                    renderTabsEdificios();
                    renderFiltros();
                    renderRutinas();
                });
                bar.appendChild(btn);
            });
        }

        function renderFiltros() {
            const ed = HORARIOS_EDIFICIOS[edificioActual];

            // Pills compactos por nivel/área/grupo
            const pillsCont = document.getElementById('nivel-pills');
            pillsCont.innerHTML = `<span class="nivel-pills-label"><i class="fas fa-layer-group me-1"></i>${ed.etiquetaNivel}:</span>`;

            const btnTodos = document.createElement('button');
            btnTodos.type = 'button';
            btnTodos.className = 'nivel-pill' + (nivelSeleccionado === 'todos' ? ' active' : '');
            btnTodos.textContent = 'Todos';
            btnTodos.addEventListener('click', () => {
                nivelSeleccionado = 'todos';
                renderFiltros();
                renderRutinas();
            });
            pillsCont.appendChild(btnTodos);

            ed.nivelesOrden.forEach(niv => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'nivel-pill' + (nivelSeleccionado === niv ? ' active' : '');
                btn.textContent = niv;
                btn.addEventListener('click', () => {
                    nivelSeleccionado = niv;
                    renderFiltros();
                    renderRutinas();
                });
                pillsCont.appendChild(btn);
            });

            // Select de rutinas
            const selectRut = document.getElementById('filtro-rutina');
            selectRut.innerHTML = '<option value="todas">Todas las rutinas</option>';
            ed.rutinas.forEach(r => {
                const opt = document.createElement('option');
                opt.value = r.id;
                opt.textContent = r.titulo;
                if (rutinaSeleccionada === r.id) opt.selected = true;
                selectRut.appendChild(opt);
            });
        }

        function renderRutinas() {
            const ed = HORARIOS_EDIFICIOS[edificioActual];
            const grid = document.getElementById('routines-grid');
            grid.innerHTML = '';

            const rutinasFiltradas = ed.rutinas.filter(r =>
                rutinaSeleccionada === 'todas' || r.id === rutinaSeleccionada
            );

            let tarjetasRenderizadas = 0;

            rutinasFiltradas.forEach(rutina => {
                const horariosFiltrados = rutina.horarios.filter(h =>
                    nivelSeleccionado === 'todos' || h.nivel === nivelSeleccionado
                );

                if (horariosFiltrados.length === 0) return;
                tarjetasRenderizadas++;

                const gruposPorNivel = new Map();
                horariosFiltrados.forEach(h => {
                    if (!gruposPorNivel.has(h.nivel)) gruposPorNivel.set(h.nivel, []);
                    gruposPorNivel.get(h.nivel).push(h);
                });

                let bloquesHtml = '';
                gruposPorNivel.forEach((slots, nivel) => {
                    const slotsHtml = slots.map(s => {
                        const tieneRepaso = Boolean(s.repaso && s.repaso.trim());
                        return `
                            <div class="time-slot-pill">
                                ${tieneRepaso ? `<span class="slot-repaso">${s.repaso}</span>` : ''}
                                <span class="slot-hours">${s.inicio} – ${s.fin}</span>
                            </div>`;
                    }).join('');

                    bloquesHtml += `
                        <div class="level-block">
                            <div class="level-badge-box">
                                <small>${ed.etiquetaNivel}</small>
                                <span>${nivel}</span>
                            </div>
                            <div class="slots-list">
                                ${slotsHtml}
                            </div>
                        </div>`;
                });

                const card = document.createElement('div');
                card.className = 'routine-card';
                card.innerHTML = `
                    <div class="routine-card-header ${rutina.tema}">
                        <span><i class="fas ${rutina.icono} me-2"></i>${rutina.titulo}</span>
                        <span class="routine-count-badge">${horariosFiltrados.length} horario(s)</span>
                    </div>
                    <div class="routine-card-body">
                        ${bloquesHtml}
                    </div>`;
                grid.appendChild(card);
            });

            if (tarjetasRenderizadas === 0) {
                grid.innerHTML = `
                    <div class="text-center py-5 text-muted" style="grid-column: 1 / -1;">
                        <i class="fas fa-clock fa-3x mb-2" style="opacity:0.35;"></i>
                        <p class="mb-0 fw-semibold">No hay rutinas programadas para el filtro seleccionado.</p>
                    </div>`;
            }
        }
