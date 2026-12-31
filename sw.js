/* Sup' Planner: offline cache. Host next to index.html (same folder, HTTPS).

   The app always opens from the saved copy, so it works with no signal, then checks for newer files.
   - The app's own four files (SHELL) are only ever swapped as a complete set, so a new page is never paired
     with old code. A new set waits in its own cache until the next time the app is opened.
   - Set times (.json), the map and the licences are each refreshed on their own.
   - First visit on weak signal: the app and set times are saved first, and the app then works offline. Fonts, the
     map and icons (EXTRAS) follow one at a time in the background, and carry on where they stopped next time.
   Bump the number in CACHE with every release: phones re-check every file, and the footer shows the number. */

// Named after this folder, so two copies on one account never delete each other's offline files.
const SCOPE = self.registration.scope;
const CACHE = 'sup-planner-v66:' + SCOPE;
const NEXT = 'sup-planner-next:' + SCOPE; // a downloaded update, waiting for the next open
const isMine = (k) =>
  k.endsWith(':' + SCOPE) || (k.startsWith('dookscremp-mmf26-') && SCOPE.endsWith('/mmf26/'));

const url = (file) => new URL(file, SCOPE).href;
// A folder with its own copy of the page can reuse this file: it says where the shared files are, which extra files
// it has (SUP_FILES), and if there's no map.
const SHARED = self.SUP_SHARED || '';
const SHELL = ['', SHARED + 'styles.css', SHARED + 'app.js', SHARED + 'qrcode.js', ...(self.SUP_FILES || [])].map(url);
const COMPLETE = url('update-complete'); // marker: every SHELL file made it into NEXT
const MAP = self.SUP_NO_MAP ? '' : url('map.html');
// Saved in the background: EXTRAS, fonts, the map, then EXTRAS_LAST. The 512px icons are left out: only installing needs them, with signal.
const EXTRAS = ['manifest.webmanifest', 'icon.svg', SHARED + 'licences.txt'].map(url);
const EXTRAS_LAST = ['icon-192.png', 'apple-touch-icon.png'].map(url);
const SAVED_LIST = url('saved-list'); // which of these files this version has already downloaded
const FONT_CSS_URL =
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700;9..144,800;9..144,900&family=Inter:wght@400;500;600;700;800;900&display=swap';

// cache: 'no-cache' always checks with the site, but doesn't download a file again if the copy we have is current
const latest = (address) => fetch(address, { cache: 'no-cache' });

async function tellPages(message = { contentUpdated: true }) {
  const pages = await self.clients.matchAll({ type: 'window' });
  pages.forEach((page) => page.postMessage(message));
}

/* ---------- first download ---------- */

const downloads = new Map(); // address -> promise, while a file is being saved

// Returns save(address): downloads a file once per version and says if it is saved. A patchy signal is fine, it is
// tried again later.
async function saver(cache) {
  const list = await cache.match(SAVED_LIST);
  const done = new Set(list ? await list.json() : []);
  return (address, get = latest) => {
    if (done.has(address)) return Promise.resolve(true);
    const job = get(address)
      .then(async (response) => {
        if (!response.ok) return false;
        await cache.put(address, response);
        done.add(address);
        await cache.put(SAVED_LIST, new Response(JSON.stringify([...done])));
        return true;
      })
      .catch(() => false)
      .then((ok) => {
        downloads.delete(address);
        return ok;
      });
    downloads.set(address, job);
    return job;
  };
}

// The festival list, every set-times file it names, and their badges
async function saveFestivals(cache, save) {
  try {
    const listUrl = url('festivals.json');
    await save(listUrl);
    const list = await (await cache.match(listUrl)).json();
    await Promise.all(
      list.festivals.map(async (festival) => {
        const fileUrl = url(festival.file);
        await save(fileUrl);
        const icon = (await (await cache.match(fileUrl)).json()).icon;
        if (icon) await save(url(icon));
      })
    );
  } catch (e) {}
}

// Google Fonts stylesheet and the font files it points at, minus alphabets the app doesn't use.
// (latin-ext stays: the act Nū needs it.)
async function saveFonts(cache, save, onSaved) {
  try {
    const get = (address) => fetch(address, { mode: 'cors' });
    await save(FONT_CSS_URL, get);
    const css = await (await cache.match(FONT_CSS_URL)).text();
    const wanted = css.replace(/\/\* (?!latin)[\w-]+ \*\/[^}]*}/g, '');
    const fonts = new Set(Array.from(wanted.matchAll(/url\((https:[^)]+)\)/g), (m) => m[1]));
    for (const font of fonts) if (await save(font, get)) await onSaved(1 / fonts.size);
  } catch (e) {}
}

// Is everything people need with no signal here? (The app's own files always are, by the time this runs.)
async function offlineReady(cache) {
  const list = await cache.match(url('festivals.json'));
  if (!list || (MAP && !(await cache.match(MAP)))) return false;
  const { festivals } = await list.json();
  const files = await Promise.all(festivals.map((festival) => cache.match(url(festival.file))));
  return files.every(Boolean);
}

// The page's "Saving for offline" bar shows only if something people need is missing, so not on ordinary updates.
// Rough share of the download, in percent: set times and small files 4, fonts 57, map 39.
let saving = null;
let progress = null; // the last thing the bar was told
function saveExtras() {
  if (!saving)
    saving = (async () => {
      const cache = await caches.open(CACHE);
      const showBar = !(await offlineReady(cache));
      const tell = async (state) => {
        if (!showBar) return;
        progress = { offline: state };
        await tellPages(progress);
      };
      const save = await saver(cache);
      let percent = 4;
      await saveFestivals(cache, save);
      for (const address of EXTRAS) await save(address);
      await tell({ percent });
      await saveFonts(cache, save, (share) => {
        percent += (MAP ? 57 : 96) * share;
        return tell({ percent });
      });
      if (MAP) {
        await tell({ percent, map: true });
        await save(MAP);
      }
      await tell((await offlineReady(cache)) ? { ready: true } : { paused: true, percent });
      progress = null;
      for (const address of EXTRAS_LAST) await save(address); // icons: not needed to use the app
    })()
      .catch(() => {})
      .then(() => {
        saving = null;
        progress = null;
      });
  return saving;
}

// The page asks for this once it is up and running, and again when signal returns
self.addEventListener('message', (event) => {
  if (event.data && event.data.takeOver) return self.skipWaiting();
  if (!event.data || !event.data.saveExtras) return;
  if (progress) event.waitUntil(tellPages(progress)); // already under way: catch this page up
  event.waitUntil(saveExtras());
});

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // all or nothing: if any of the app's files fails, this install fails and the old version stays
      await cache.addAll(SHELL.map((address) => new Request(address, { cache: 'no-cache' })));
      await caches.delete(NEXT);
      await saveFestivals(cache, await saver(cache));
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
            if (request.url === SAVED_LIST || (await cache.match(request))) continue;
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
  event.waitUntil(
    ready
      .then(checkForUpdate)
      .catch(() => {}) // no signal: try again next time
      .then(saveExtras)
  );
}

/* ---------- set times, map and licences: saved copy first, refreshed behind it ---------- */

const mapNotSavedYet = () =>
  new Response(
    '<!DOCTYPE html><meta name="viewport" content="width=device-width"><body style="margin:0;height:100vh;display:grid;' +
      'place-content:center;gap:16px;text-align:center;padding:24px;box-sizing:border-box;background:#2b302b;color:#fff;' +
      'font:700 15px system-ui">The map hasn\u2019t downloaded yet. It needs signal once, then it works offline.' +
      '<button onclick="location.reload()" style="justify-self:center;border:0;border-radius:99px;padding:12px 20px;' +
      'background:#c8f4da;color:#0f2a33;font:inherit">Try again</button>' +
      '<script>addEventListener("online",function(){location.reload()})</script>',
    { headers: { 'content-type': 'text/html; charset=utf-8' } }
  );

function savedFirst(event, key) {
  const request = event.request;
  const opened = caches.open(CACHE);
  const saved = opened.then((cache) => cache.match(key));
  const before = saved.then((r) => (r ? r.clone().text() : null));
  // if the background download is already fetching this file, let it finish rather than fetch it twice
  const fresh = (downloads.get(key) || Promise.resolve()).then(() =>
    fetch(request.mode === 'navigate' ? request.url : request, { cache: 'no-cache' })
  );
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
  event.respondWith(
    saved
      .then((r) => r || fresh.then((response) => response.clone()))
      .catch(async (error) => {
        const late = await (await opened).match(key); // saved in the background while we waited
        if (late) return late;
        if (key === MAP) return mapNotSavedYet();
        throw error;
      })
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const { hostname, origin, pathname } = new URL(request.url);

  // Analytics goes straight to the network, so every visit is counted.
  if (hostname === 'gc.zgo.at' || hostname.endsWith('.goatcounter.com')) return;

  // A folder's address without its last "/": add it here, as the site's own redirect can't be passed on to the page
  if (request.mode === 'navigate' && /\/[^/.]+$/.test(pathname))
    return event.respondWith(Response.redirect(request.url.replace(pathname, pathname + '/')));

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
