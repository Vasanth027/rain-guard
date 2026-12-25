const CACHE = 'rainguard:' + self.registration.scope + ':sky1';
const ASSETS = ['./', './index.html', './styles.css', './weather-v2.css', './app-v2.js', './imd.css', './imd-live.js', './imd-data.json', './windy-ui.css', './windy-ui-fix.css', './windy-ui-v5.js', './flow-overlay.css', './flow-overlay.js', './india-forecast-label.js', './weather-tools-fix.css', './weather-tools-fix.js', './manifest.webmanifest', './icon.svg', './sky-192.png', './sky-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope) && ASSETS.some(file => new URL(file, self.registration.scope).pathname === new URL(request.url).pathname)) {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok && request.method === 'GET') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        const cached = await (await caches.open(CACHE)).match(request, { ignoreSearch: true });
        if (cached) return cached;
        throw new Error('SkyPulse asset is not cached for offline use.');
      })
    );
  }
});
