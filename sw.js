/* Meredith 34 Sup' Pocket Timetable — offline cache
   Host this file next to mmf.html (same folder, HTTPS). */
const CACHE = 'dookscremp-mmf26-v27';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.add(self.registration.scope)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate for everything (page, Tailwind CDN script, Google Fonts).
// Opaque cross-origin responses are cached too, so styling still works with zero signal.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req, { ignoreSearch: req.mode === 'navigate' }).then((cached) => {
        const network = fetch(req)
          .then((resp) => {
            if (resp && (resp.ok || resp.type === 'opaque')) cache.put(req, resp.clone());
            return resp;
          })
          .catch(() => cached || (req.mode === 'navigate' ? cache.match(self.registration.scope) : undefined));
        return cached || network;
      })
    )
  );
});
