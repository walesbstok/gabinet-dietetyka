/* Gabinet Dietetyka — service worker.
   Cache'uje TYLKO pliki aplikacji (shell + statyczne assety z tego samego
   origin). Dane z Supabase (inny origin) i żądania nie-GET zawsze idą
   do sieci i nigdy nie trafiają do cache. */
const CACHE = 'gabinet-v1';
const SHELL = ['./', './index.html', './manifest.json', './icons/icon.svg', './icons/icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((klucze) => Promise.all(klucze.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (e.request.mode === 'navigate') {
    // Nawigacja: najpierw sieć (świeża wersja), offline — shell z cache.
    e.respondWith(
      fetch(e.request)
        .then((resp) => {
          const kopia = resp.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', kopia));
          return resp;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Statyczne assety (haszowane nazwy Vite): cache-first + uzupełnianie.
  if (/\.(?:js|css|png|jpg|jpeg|svg|webp|woff2?|json)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(e.request).then(
        (zCache) =>
          zCache ||
          fetch(e.request).then((resp) => {
            if (resp.ok) {
              const kopia = resp.clone();
              caches.open(CACHE).then((c) => c.put(e.request, kopia));
            }
            return resp;
          })
      )
    );
  }
});
