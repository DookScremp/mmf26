/* Sup' Planner: offline cache. Host next to index.html (same folder, HTTPS).

   The app always opens from the saved copy, so it works with no signal, then checks for newer files.
   - The app's own four files (SHELL) are only ever swapped as a complete set, so a new page is never paired
     with old code. A new set waits in its own cache until the next time the app is opened.
   - Set times (.json), the map and the licences are each refreshed on their own.
   Bump the number in CACHE to make every phone download everything again. */

// Named after this folder, so two copies on one account never delete each other's offline files.
const SCOPE = self.registration.scope;
const CACHE = 'sup-planner-v55:' + SCOPE;
const NEXT = 'sup-planner-next:' + SCOPE; // a downloaded update, waiting for the next open
const isMine = (k) =>
  k.endsWith(':' + SCOPE) || (k.startsWith('dookscremp-mmf26-') && SCOPE.endsWith('/mmf26/'));

const url = (file) => new URL(file, SCOPE).href;
const SHELL = ['', 'styles.css', 'app.js', 'qrcode.js'].map(url);
const COMPLETE = url('update-complete'); // marker: every SHELL file made it into NEXT
const EXTRAS = [
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'licences.txt',
  'map.html'
];
const FONT_CSS_URL =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700;9..144,800;9..144,900&family=Inter:wght@400;500;600;700;800;900&display=swap';

// cache: 'reload' skips the browser's HTTP cache, so what gets stored is genuinely the latest
const latest = (address) => fetch(address, { cache: 'reload' });

async function tellPages() {
  const pages = await self.clients.matchAll({ type: 'window' });
  pages.forEach((page) => page.postMessage({ contentUpdated: true }));
}

/* ---------- first download ---------- */

// Nice to have: a patchy signal here must not stop the app installing.
async function saveExtras(cache) {
  const save = (address) =>
    latest(address)
      .then((r) => (r.ok ? cache.put(address, r) : null))
      .catch(() => {});

  try {
    // the festival list, every set-times file it names, and their icons
    const listUrl = url('festivals.json');
    const response = await latest(listUrl);
    if (response.ok) {
      const list = await response.clone().json();
      await cache.put(listUrl, response);
      await Promise.all(
        list.festivals.map(async (festival) => {
          const fileUrl = url(festival.file);
          const file = await latest(fileUrl);
          if (!file.ok) return;
          const icon = (await file.clone().json()).icon;
          await cache.put(fileUrl, file);
          if (icon) await save(url(icon));
        })
      );
    }
  } catch (e) {}

  await Promise.all(EXTRAS.map((file) => save(url(file))));

  try {
    // Google Fonts stylesheet and the font files it points at
    const response = await fetch(FONT_CSS_URL, { mode: 'cors' });
    if (!response.ok) return;
    const css = await response.clone().text();
    await cache.put(FONT_CSS_URL, response);
    const fonts = Array.from(css.matchAll(/url\((https:[^)]+)\)/g), (m) => m[1]);
    await Promise.all(
      fonts.map((font) =>
        fetch(font, { mode: 'cors' })
          .then((r) => (r.ok ? cache.put(font, r) : null))
          .catch(() => {})
      )
    );
  } catch (e) {}
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // all or nothing: if any of the app's files fails, this install fails and the old version stays
      await cache.addAll(SHELL.map((address) => new Request(address, { cache: 'reload' })));
      await caches.delete(NEXT);
      await saveExtras(cache);
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      for (const name of await caches.keys()) {
        if (name === CACHE || name === NEXT || !isMine(name)) continue;
        // Carry over anything the new cache could not fetch, then drop the old one.
        try {
          const old = await caches.open(name);
          for (const request of await old.keys()) {
            if (await cache.match(request)) continue;
            const response = await old.match(request);
            if (response) await cache.put(request, response);
          }
        } catch (e) {}
        await caches.delete(name);
      }
      await self.clients.claim();
    })()
  );
});

/* ---------- the app's own files ---------- */

// Move a completely downloaded update into place. Only done as the app is being opened.
async function applyUpdate() {
  if (!(await caches.has(NEXT))) return;
  const next = await caches.open(NEXT);
  if (await next.match(COMPLETE)) {
    const cache = await caches.open(CACHE);
    for (const address of SHELL) await cache.put(address, await next.match(address));
  }
  await caches.delete(NEXT);
}

async function checkForUpdate() {
  const fresh = await Promise.all(SHELL.map((address) => fetch(address, { cache: 'no-cache' })));
  if (!fresh.every((r) => r.ok)) return;
  const cache = await caches.open(CACHE);
  const same = await Promise.all(
    SHELL.map(async (address, i) => {
      const saved = await cache.match(address);
      return !!saved && (await saved.text()) === (await fresh[i].clone().text());
    })
  );
  await caches.delete(NEXT);
  if (same.every(Boolean)) return;
  const next = await caches.open(NEXT);
  await Promise.all(SHELL.map((address, i) => next.put(address, fresh[i])));
  await next.put(COMPLETE, new Response('ok'));
  await tellPages();
}

// Hand out the app's own files marked "don't reuse". Otherwise the browser can keep an old script or
// stylesheet in memory (GitHub Pages allows 10 minutes) and put it with a newer page without asking here.
function noReuse(response) {
  const headers = new Headers(response.headers);
  headers.set('cache-control', 'no-store');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

const fromShell = (address, request) =>
  caches
    .open(CACHE)
    .then((cache) => cache.match(address))
    .then((saved) => (saved ? noReuse(saved) : fetch(request)));

function openApp(event) {
  const ready = applyUpdate().catch(() => {});
  event.respondWith(ready.then(() => fromShell(SHELL[0], event.request)));
  event.waitUntil(ready.then(checkForUpdate).catch(() => {})); // no signal: try again next time
}

/* ---------- set times, map and licences: saved copy first, refreshed behind it ---------- */

function savedFirst(event, key) {
  const request = event.request;
  const opened = caches.open(CACHE);
  const saved = opened.then((cache) => cache.match(key));
  const before = saved.then((r) => (r ? r.clone().text() : null));
  const fresh = fetch(request.mode === 'navigate' ? request.url : request, { cache: 'no-cache' });
  event.waitUntil(
    fresh
      .then(async (response) => {
        if (!response.ok) return;
        const copy = response.clone();
        const text = await response.clone().text();
        const old = await before;
        await (await opened).put(key, copy);
        if (old !== null && old !== text) await tellPages();
      })
      .catch(() => {})
  );
  event.respondWith(saved.then((r) => r || fresh.then((response) => response.clone())));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const { hostname, origin, pathname } = new URL(request.url);

  // Analytics goes straight to the network, so every visit is counted.
  if (hostname === 'gc.zgo.at' || hostname.endsWith('.goatcounter.com')) return;

  const key = origin + pathname.replace(/index\.html$/, ''); // so ?ref=qr is the same page
  if (request.mode === 'navigate' && key === SCOPE) return openApp(event);

  if (SHELL.includes(request.url)) return event.respondWith(fromShell(request.url, request));

  if (request.mode === 'navigate' || (origin === self.location.origin && pathname.endsWith('.json')))
    return savedFirst(event, key);

  // Everything else (fonts, icons): use the saved copy and refresh it behind.
  // Opaque cross-origin responses are kept too, so fonts still work with no signal.
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(request).then((saved) => {
        const network = fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
            return response;
          })
          .catch(() => saved);
        return saved || network;
      })
    )
  );
});
