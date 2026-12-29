/* Meredith 34 Sup' Planner — offline cache
   Host this file next to index.html (same folder, HTTPS). */
// Named after this folder, so two copies on one account never delete each other's offline files.
const CACHE = 'sup-planner-v38:' + self.registration.scope;
const isMine = (k) => k.endsWith(':' + self.registration.scope) ||
  (k.startsWith('dookscremp-mmf26-') && self.registration.scope.endsWith('/mmf26/'));

const FONT_CSS_URL = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700;9..144,800;9..144,900&family=Inter:wght@400;500;600;700;800;900&display=swap';

// Best-effort precache of the page and the styling it depends on, so a fresh cache is never "page only".
async function precache(cache) {
  const scope = self.registration.scope;
  try { // cache:'reload' skips the browser HTTP cache so we store the genuinely latest page
    const r = await fetch(scope, { cache: 'reload' });
    if (r.ok) await cache.put(scope, r);
  } catch (e) {}
  try { // the festival list and every set-times file it names
    const u = new URL('festivals.json', scope).href;
    const r = await fetch(u, { cache: 'reload' });
    if (r.ok) {
      const list = await r.clone().json();
      await cache.put(u, r);
      await Promise.all(list.festivals.map(async (f) => {
        const file = new URL(f.file, scope).href;
        const x = await fetch(file, { cache: 'reload' }).catch(() => null);
        if (!x || !x.ok) return;
        const icon = (await x.clone().json()).icon;
        await cache.put(file, x);
        if (icon) await cache.add(new URL(icon, scope).href).catch(() => {});
      }));
    }
  } catch (e) {}
  await Promise.all(['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']
    .map((f) => cache.add(new URL(f, scope).href).catch(() => {})));
  try { // the 3D site map
    const u = new URL('map.html', scope).href;
    const r = await fetch(u, { cache: 'reload' });
    if (r.ok) await cache.put(u, r);
  } catch (e) {}
  await Promise.all(['site-map.svg', 'site-map.pdf'] // the official site map
    .map((f) => cache.add(new URL(f, scope).href).catch(() => {})));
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
      if (k === CACHE || !isMine(k)) continue;
      // Carry over anything the new cache could not fetch, so a patchy signal during an update
      // never leaves the app without its styling or set times.
      try {
        const old = await caches.open(k);
        for (const req of await old.keys()) {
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

  // The page, map and set-times files: SAVED COPY FIRST, so the app opens at once even on weak signal.
  // A fresh copy is fetched behind it; if it differs, the page is told so it can refresh.
  const url = new URL(req.url);
  const isData = url.origin === self.location.origin && url.pathname.endsWith('.json');
  if (req.mode === 'navigate' || isData) {
    const key = url.origin + url.pathname.replace(/index\.html$/, ''); // ?ref=qr is the same page
    const opened = caches.open(CACHE);
    const saved = opened.then((cache) => cache.match(key));
    const old = saved.then((c) => (c ? c.clone().text() : null));
    const fresh = fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' });
    const update = fresh.then(async (resp) => {
      if (!resp.ok) return;
      const copy = resp.clone();
      const text = await resp.clone().text();
      const before = await old;
      await (await opened).put(key, copy);
      if (before !== null && before !== text) {
        const pages = await self.clients.matchAll({ type: 'window' });
        pages.forEach((p) => p.postMessage({ contentUpdated: true }));
      }
    }).catch(() => {});
    event.waitUntil(update);
    event.respondWith(saved.then((c) => c || fresh.then((r) => r.clone())));
    return;
  }

  // Everything else (fonts, icons): stale-while-revalidate.
  // Opaque cross-origin responses are cached too, so fonts still work with zero signal.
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
