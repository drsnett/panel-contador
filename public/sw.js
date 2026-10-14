const CACHE_NAME = 'panel-contador-v3';

self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then(names => Promise.all(names.map(n => caches.delete(n))))
            .then(() => self.clients.claim())
    );
});

// Network-first para todo: si falla la red, intenta cache
self.addEventListener('fetch', (event) => {
    // No interceptar peticiones a otros dominios (CDN fonts, chart.js)
    if (!event.request.url.startsWith(self.location.origin)) return;

    event.respondWith(
        fetch(event.request, { cache: 'no-store' })
            .then(response => response)
            .catch(() => caches.match(event.request))
    );
});

// Escuchar mensaje de versión nueva desde app.js
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
