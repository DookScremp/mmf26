/* Meredith 34 Sup' Pocket Timetable — offline cache
   Host this file next to index.html (same folder, HTTPS). */
const CACHE = 'dookscremp-mmf26-v30';
const NAV_TIMEOUT_MS = 3000; // on bad festival reception, fall back to the cached page after this long

const TAILWIND_URL = 'https://cdn.tailwindcss.com';
const FONT_CSS_URL = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700;9..144,800;9..144,900&family=Inter:wght@400;500;600;700;800;900&display=swap';

// Best-effort precache of the page and the styling it depends on, so a fresh cache is never "page only".
async function precache(cache) {
  const scope = self.registration.scope;
  try { // cache:'reload' skips the browser HTTP cache so we store the genuinely latest page
    const r = await fetch(scope, { cache: 'reload' });
    if (r.ok) await cache.put(scope, r);
  } catch (e) {}
  try { // the 3D site map
    const u = new URL('map.html', scope).href;
    const r = await fetch(u, { cache: 'reload' });
    if (r.ok) await cache.put(u, r);
  } catch (e) {}
  try { // Tailwind (cross-origin script => opaque response is fine)
    const r = await fetch(TAILWIND_URL, { mode: 'no-cors' });
    if (r && (r.ok || r.type === 'opaque')) await cache.put(TAILWIND_URL, r);
  } catch (e) {}
  try { // Google Fonts stylesheet + the font files it points at (font files are fetched with CORS)
    const r = await fetch(FONT_CSS_URL, { mode: 'cors' });
    if (r.ok) {
      const css = await r.clone().text();
      await cache.put(FONT_CSS_URL, r);
      const urls = Array.from(css.matchAll(/url\((https:[^)]+)\)/g)).map((m) => m[1]);
      await Promise.all(urls.map((u) =>
        fetch(u, { mode: 'cors' }).then((x) => x.ok ? cache.put(u, x) : null).catch(() => {})
      ));
    }
  } catch (e) {}
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(precache).catch(() => {}));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const keys = await caches.keys();
    for (const k of keys) {
      if (k === CACHE) continue;
      // Carry over cross-origin assets (Tailwind, fonts) from the old cache so styling never vanishes
      // between versions; the page itself is always re-fetched fresh.
      try {
        const old = await caches.open(k);
        for (const req of await old.keys()) {
          if (new URL(req.url).origin === self.location.origin) continue;
          if (await cache.match(req)) continue;
          const resp = await old.match(req);
          if (resp) await cache.put(req, resp);
        }
      } catch (e) {}
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Analytics: let GoatCounter go straight to the network (no caching, so every visit is counted).
  const host = new URL(req.url).hostname;
  if (host === 'gc.zgo.at' || host.endsWith('.goatcounter.com')) return;

  // Page loads: NETWORK-FIRST (with a short timeout) so an update shows on the first refresh.
  // No signal / slow signal -> fall back to the cached copy, so it still works offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE).then((cache) => {
        const network = fetch(req, { cache: 'no-cache' }).then((resp) => {
          if (resp && resp.ok) cache.put(req, resp.clone());
          return resp;
        });
        const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT_MS));
        return Promise.race([network.catch(() => null), timeout]).then((resp) =>
          resp ||
          cache.match(req, { ignoreSearch: true })
            .then((c) => c || cache.match(self.registration.scope))
            .then((c) => c || network)
        );
      })
    );
    return;
  }

  // Everything else (Tailwind CDN script, Google Fonts, etc.): stale-while-revalidate.
  // Opaque cross-origin responses are cached too, so styling still works with zero signal.
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req)
          .then((resp) => {
            if (resp && (resp.ok || resp.type === 'opaque')) cache.put(req, resp.clone());
            return resp;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
