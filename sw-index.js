// Archivo: sw-index.js

// ⚠️ IMPORTANTE: Cambia esta versión CADA VEZ que hagas cambios
const CACHE_NAME_INDEX = 'pibrisa-index-v1.0.1'; 

const APP_VERSION = CACHE_NAME_INDEX.replace('pibrisa-index-', '');

const urlsToCacheIndex = [
    './',
    './index.html',
    './QR.html',
    './manifest.json',
    './Imágenes/Icono.png',
    './Imágenes/I.png',

    './Control de Llaves.html',
    './Control de PEPS de Insumos.html',

    './Pag - Inventario.html',
    './Requisiciones de Bodega.html',
    
    './Pag - Gestión y Bienestar.html',
    './Pag - Reportería.html',

    './Revisión & Rutinas/Pag - Revisión & Rutinas.html',
    './Revisión & Rutinas/Revisión de Bitácoras.html',
    './Revisión & Rutinas/Rutinas de Limpieza.html',
    './Revisión & Rutinas/Desglose de Rutinas.html',


    './Gestión de Equipos.html',

    './Máquinas/Pag - Estado & Mantenimiento de Máquinas.html',
    './Máquinas/Reporte de Fallas en Equipos.html',
    './Máquinas/Revisión & Mantenimiento de Máquinas.html',
    
    './Supervisión/Pag - Reporte de Supervisión.html',
    './Supervisión/Reporte de Supervisión.html',

    './Reportería/Pag - Reporte de Actividades.html',
    './Reportería/Reporte de Actividades.html',
    
    './Liberación de Responsabilidad/Pag - Liberación de Responsabilidad.html',
    './Liberación de Responsabilidad/Liberación de Responsabilidad.html',
    
    './Pruebas Microbiológicas/Pag - Pruebas Microbiológicas.html',
    './Pruebas Microbiológicas/Registro de Pruebas Microbiológicas.html',

    './Gestión de Residuos/Pag - Residuos.html',
    './Gestión de Residuos/Registro de Residuos.html',

    './Primeros Pasos/Pag - Primeros Pasos.html',
    './Primeros Pasos/Grupos de WhatsApp.html',
    
    'https://raw.githubusercontent.com/jeancarlozelaya/CCG/refs/heads/main/Im%C3%A1genes/Otros/HojadeLiberaci%C3%B3n.jpg', 
    'https://unpkg.com/dexie/dist/dexie.js',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css',
    'https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap',
    'https://cdn.jsdelivr.net/npm/sweetalert2@11',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    'https://code.jquery.com/jquery-3.6.0.min.js'
];

// ============================================
// ESCUCHAR MENSAJES DESDE LA PÁGINA
// ============================================
self.addEventListener('message', function(event) {
    if (event.data && event.data.type === 'GET_VERSION') {
        if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({
                type: 'VERSION_INFO',
                version: APP_VERSION
            });
        }
    }
    
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

// ============================================
// INSTALL - Usa add() individual en lugar de addAll()
// para que una URL fallida NO tumbe todo el SW
// ============================================
self.addEventListener('install', function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME_INDEX)
            .then(function(cache) {
                // ✅ Promise.allSettled: si una URL falla, las demás se cachean igual
                return Promise.allSettled(
                    urlsToCacheIndex.map(url => {
                        return cache.add(url).catch(err => {
                            console.warn('⚠️ No se pudo cachear:', url, '-', err.message);
                        });
                    })
                );
            })
            .then(() => {
                console.log('✅ Instalación del SW completada. Versión:', APP_VERSION);
                return self.skipWaiting();
            })
            .catch(err => {
                console.error('❌ Error en install:', err);
            })
    );
});

// ============================================
// ACTIVATE
// ============================================
self.addEventListener('activate', function(event) {
    event.waitUntil(
        caches.keys()
            .then(function(cacheNames) {
                return Promise.all(
                    cacheNames.map(function(cacheName) {
                        if (cacheName !== CACHE_NAME_INDEX && cacheName.startsWith('pibrisa-index')) {
                            console.log('🗑️ Eliminando caché antigua:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => self.clients.claim())
            .then(() => {
                return self.clients.matchAll({ type: 'window', includeUncontrolled: true })
                    .then(clients => {
                        clients.forEach(client => {
                            client.postMessage({
                                type: 'SW_ACTIVATED',
                                version: APP_VERSION
                            });
                        });
                    });
            })
    );
});

// ============================================
// FETCH - Estrategia de caché
// ============================================
self.addEventListener('fetch', function(event) {
    if (event.request.method !== 'GET') return;
    
    const url = event.request.url;
    
    // No interceptar sw-index.js ni version.json
    if (url.includes('sw-index.js') || url.includes('version.json')) {
        return;
    }
    
    event.respondWith(
        caches.match(event.request).then(function(response) {
            return response || fetch(event.request);
        })
    );
});
