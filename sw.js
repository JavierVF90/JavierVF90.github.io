/* SolarCuba Pro — Service Worker
   Estrategia: precarga integral del paquete local en "install" (app shell + librerías
   locales + fuentes Inter locales + iconos), luego caché-primero para recursos
   estáticos y red-primera con respaldo en caché para navegaciones.
   La app NO depende de ningún recurso de terceros: todo se sirve desde el propio
   origen, por lo que el modo avión funciona tras la primera carga. */
const SW_CACHE = 'solarcuba-pro-v1-0-0';
const SW_CORE = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './assets/vendor/tailwind.js',
  './assets/vendor/chart.umd.min.js',
  './assets/vendor/lucide.min.js',
  './assets/vendor/three.min.js',
  './assets/fonts/inter.css',
  './assets/fonts/inter-400-latin.woff2',
  './assets/fonts/inter-400-latin-ext.woff2',
  './assets/fonts/inter-500-latin.woff2',
  './assets/fonts/inter-500-latin-ext.woff2',
  './assets/fonts/inter-600-latin.woff2',
  './assets/fonts/inter-600-latin-ext.woff2',
  './assets/fonts/inter-700-latin.woff2',
  './assets/fonts/inter-700-latin-ext.woff2',
  './assets/fonts/inter-800-latin.woff2',
  './assets/fonts/inter-800-latin-ext.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SW_CACHE)
      .then(cache => cache.addAll(SW_CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SW_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // sin dependencias de red de terceros
  if (req.mode === 'navigate') {
    // Red-primera para poder recibir actualizaciones; respaldo offline en caché
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(SW_CACHE).then(c => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(SW_CACHE).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
