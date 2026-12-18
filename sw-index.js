// Archivo: sw-index.js
// Compatible con GitHub Pages (/CCG/) y servidores en raíz (/)

// ⚠️ Cambia esta versión cuando desees forzar limpieza de caché del shell
const CACHE_NAME_INDEX = 'pibrisa-index-v3.6.18';
const RUNTIME_MEDIA_CACHE = 'pibrisa-media-v2';
const RUNTIME_API_CACHE = 'pibrisa-api-v2';

// Límites máximos de entradas por caché para proteger el almacenamiento en móviles
const MAX_CACHE_ENTRIES = {
    [CACHE_NAME_INDEX]: 120,
    [RUNTIME_MEDIA_CACHE]: 160,
    [RUNTIME_API_CACHE]: 80
};

const APP_VERSION = CACHE_NAME_INDEX.replace('pibrisa-index-', '');

// Precache ligero: solo el shell esencial para instalación rápida en datos móviles.
// El resto de páginas, imágenes y CDNs se cachean dinámicamente al visitarlas.
const CORE_ASSETS = [
    './',
    './index.html',
    './css/index.css',
    './js/index.js',
    './login.html',
    './offline.html',
    './manifest.json',
    './js/auth-config.js',
    './js/endpoints.js',
    './js/pibrisa-core.js',
    './css/menu-page.css',
    './Imágenes/Icono.png',
    './Imágenes/I.png',
    './Imágenes/Otros/HojadeLiberación.jpg'
];

const ACTIVE_CACHES = new Set([
    CACHE_NAME_INDEX,
    RUNTIME_MEDIA_CACHE,
    RUNTIME_API_CACHE
]);

// ============================================
// MENSAJES DESDE LA PÁGINA
// ============================================
self.addEventListener('message', function (event) {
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
// INSTALL - Precache ligero tolerante a fallos
// ============================================
self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME_INDEX)
            .then(function (cache) {
                return Promise.allSettled(
                    CORE_ASSETS.map((url) =>
                        cache.add(url).catch((err) => {
                            console.warn('No se pudo precachear:', url, '-', err.message);
                        })
                    )
                );
            })
            .then(() => self.skipWaiting())
    );
});

// ============================================
// ACTIVATE - Limpiar cachés obsoletas
// ============================================
self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys()
            .then(function (cacheNames) {
                return Promise.all(
                    cacheNames.map(function (cacheName) {
                        if (cacheName.startsWith('pibrisa-') && !ACTIVE_CACHES.has(cacheName)) {
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => self.clients.claim())
            .then(() =>
                self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
                    clients.forEach((client) => {
                        client.postMessage({
                            type: 'SW_ACTIVATED',
                            version: APP_VERSION
                        });
                    });
                })
            )
    );
});

// ============================================
// ESTRATEGIAS DE CACHÉ
// ============================================
function isCacheableResponse(response) {
    return response && (response.ok || response.type === 'opaque');
}

const _PROTECTED_PATHS = new Set([
    '/', '/index.html', '/css/index.css', '/js/index.js',
    '/login.html', '/offline.html', '/manifest.json',
    '/js/auth-config.js', '/js/endpoints.js', '/js/pibrisa-core.js', '/css/menu-page.css'
]);

async function trimCache(cacheName) {
    const max = MAX_CACHE_ENTRIES[cacheName];
    if (!max) return;
    try {
        const cache = await caches.open(cacheName);
        const keys = await cache.keys();
        if (keys.length <= max) return;
        const toDelete = keys.length - max;
        let removed = 0;
        for (let i = 0; i < keys.length && removed < toDelete; i++) {
            const req = keys[i];
            if (cacheName === CACHE_NAME_INDEX) {
                try {
                    const p = new URL(req.url).pathname.replace(/^\/CCG(?=\/|$)/i, '') || '/';
                    if (_PROTECTED_PATHS.has(p)) continue;
                } catch {}
            }
            await cache.delete(req);
            removed++;
        }
    } catch {}
}

function putAndTrim(cache, key, response, cacheName) {
    return cache.put(key, response)
        .then(() => trimCache(cacheName))
        .catch(() => {});
}

function isMediaOrFont(urlObj) {
    return /\.(png|jpe?g|webp|gif|svg|ico|mp3|woff2?|ttf|eot|pdf)$/i.test(urlObj.pathname) ||
        urlObj.hostname === 'fonts.gstatic.com';
}

function isStaticCdn(urlObj) {
    return urlObj.hostname === 'cdnjs.cloudflare.com' ||
        urlObj.hostname === 'cdn.jsdelivr.net' ||
        urlObj.hostname === 'code.jquery.com' ||
        urlObj.hostname === 'unpkg.com' ||
        urlObj.hostname === 'fonts.googleapis.com';
}

function isAppsScriptRead(urlObj) {
    if (urlObj.hostname !== 'script.google.com') return false;
    // Evitar cachear endpoints con acciones potencialmente mutadoras
    const qs = urlObj.search.toLowerCase();
    if (/(guardar|save|delete|eliminar|editar|update|enviar|registrar|crear|subir|logout)/.test(qs)) {
        return false;
    }
    return true;
}

function normalizeAppsScriptRequest(request) {
    try {
        const u = new URL(request.url);
        ['t', '_t', '_', 'ts', 'nocache', 'cb'].forEach((k) => u.searchParams.delete(k));
        u.searchParams.sort();
        return new Request(u.toString(), { method: 'GET' });
    } catch {
        return request;
    }
}

async function networkFirst(request, cacheName, timeoutMs) {
    const cache = await caches.open(cacheName);
    const cacheKey = cacheName === RUNTIME_API_CACHE ? normalizeAppsScriptRequest(request) : request;

    try {
        let networkPromise = fetch(request);
        if (timeoutMs) {
            networkPromise = Promise.race([
                networkPromise,
                new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs))
            ]);
        }
        const response = await networkPromise;
        if (response && response.ok) {
            putAndTrim(cache, cacheKey, response.clone(), cacheName);
        }
        return response;
    } catch {
        const cached = await cache.match(cacheKey);
        if (cached) return cached;
        // Fallback offline amigable para navegaciones no cacheadas
        if (request.mode === 'navigate') {
            const offlinePage = await caches.match('./offline.html');
            if (offlinePage) return offlinePage;
            const shell = await caches.match('./index.html');
            if (shell) return shell;
        }
        throw new Error('Offline sin copia en caché');
    }
}

async function staleWhileRevalidate(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    const networkPromise = fetch(request)
        .then((response) => {
            if (isCacheableResponse(response)) {
                putAndTrim(cache, request, response.clone(), cacheName);
            }
            return response;
        })
        .catch(() => null);

    if (cached) {
        return cached;
    }
    let fresh = await networkPromise;
    if (fresh && (fresh.ok || fresh.type === 'opaque')) return fresh;

    // Reintento único ante fallos transitorios de red o actualización de Service Worker
    try {
        const retryResp = await fetch(request.url, { cache: 'no-cache' });
        if (retryResp && (retryResp.ok || retryResp.type === 'opaque')) {
            putAndTrim(cache, request, retryResp.clone(), cacheName);
            return retryResp;
        }
    } catch {}

    // Respaldo tolerante a ?v=... distinto en caché antes de devolver 503
    const fallbackCached = await caches.match(request, { ignoreSearch: true });
    if (fallbackCached) return fallbackCached;

    if (fresh) return fresh;
    return new Response('Sin conexión', { status: 503, statusText: 'Service Unavailable' });
}

async function cacheFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (isCacheableResponse(response)) {
        putAndTrim(cache, request, response.clone(), cacheName);
    }
    return response;
}

self.addEventListener('fetch', function (event) {
    const request = event.request;
    if (request.method !== 'GET') return;

    const urlObj = new URL(request.url);
    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return;

    // Nunca interceptar sw-index.js, version.json ni tráfico de Firebase Auth / Firestore
    if (urlObj.pathname.endsWith('sw-index.js') ||
        urlObj.pathname.endsWith('version.json') ||
        urlObj.hostname.endsWith('googleapis.com') ||
        urlObj.hostname.endsWith('firebaseapp.com') ||
        urlObj.hostname.endsWith('gstatic.com') ||
        urlObj.hostname.endsWith('googleusercontent.com')) {
        return;
    }

    // 1. HTML / Navegación: Network-first (los cambios en GitHub se reflejan al instante; offline usa caché)
    if (request.mode === 'navigate' || (urlObj.origin === self.location.origin && /\.html?$/i.test(urlObj.pathname))) {
        event.respondWith(networkFirst(request, CACHE_NAME_INDEX, 4000));
        return;
    }

    // 2. CSS/JS propios: Stale-while-revalidate (instantáneo + actualiza en segundo plano)
    if (urlObj.origin === self.location.origin && /\.(css|js|json)$/i.test(urlObj.pathname)) {
        event.respondWith(staleWhileRevalidate(request, CACHE_NAME_INDEX));
        return;
    }

    // 3. Imágenes, PDFs, audio, fuentes y CDNs estáticos: Cache-first
    if (isMediaOrFont(urlObj) || isStaticCdn(urlObj)) {
        event.respondWith(cacheFirst(request, RUNTIME_MEDIA_CACHE));
        return;
    }

    // 4. Lecturas GET a Google Apps Script: Network-first con timeout amplio para redes móviles
    if (isAppsScriptRead(urlObj)) {
        event.respondWith(networkFirst(request, RUNTIME_API_CACHE, 25000));
        return;
    }
});
