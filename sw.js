/* Golosa PWA. Sube VERSION cuando cambies este archivo o los recursos precargados. */
const VERSION = 'v3';
const SHELL = 'golosa-shell-' + VERSION;
const ASSETS = 'golosa-assets-' + VERSION;
const PAGE = './index.html';
const LOCAL = ['./manifest.json', './icon-192.png', './icon-512.png', './inteligencia/cerebro.js'];
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
// [url, modo]: deben coincidir con las URL que usa index.html
const REMOTE = [
  ['https://cdn.tailwindcss.com/3.4.17', 'no-cors'],
  ['https://cdn.jsdelivr.net/npm/alpinejs@3.14.1/dist/cdn.min.js', 'cors'],
  ['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css', 'cors'],
  ['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js', 'cors'],
  [FB + 'app.js', 'cors'], [FB + 'auth.js', 'cors'], [FB + 'firestore.js', 'cors']
];
// Solo estos hosts se guardan. Firestore y Auth van siempre directo a la red.
const HOSTS = ['cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

const usable = r => !!r && (r.ok || r.type === 'opaque');

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL), assets = await caches.open(ASSETS);
    // Sin la página no hay modo sin conexión: si falla, la instalación se reintenta después.
    const page = await fetch(PAGE, { cache: 'reload' });
    if (!page.ok) throw new Error('No se pudo descargar index.html');
    await shell.put(PAGE, page);
    await Promise.allSettled(LOCAL.map(u => shell.add(new Request(u, { cache: 'reload' }))));
    await Promise.allSettled(REMOTE.map(async ([u, mode]) => {
      const r = await fetch(u, { mode });
      if (usable(r)) await assets.put(u, r);
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => /golosa|sabor/i.test(k) && k !== SHELL && k !== ASSETS).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => { if (event.data === 'SKIP_WAITING') self.skipWaiting(); });

// Página: red primero; si tarda más de 4 s o no hay señal, usa la copia guardada.
function page(event) {
  const scope = new URL(self.registration.scope).pathname, path = new URL(event.request.url).pathname;
  const isApp = path === scope || path === scope + 'index.html';
  const network = fetch(event.request).then(async r => {
    if (isApp && r.ok) await (await caches.open(SHELL)).put(PAGE, r.clone());
    return r;
  });
  event.waitUntil(network.catch(() => {}));
  if (!isApp) return network;
  return (async () => {
    const saved = await caches.match(PAGE, { cacheName: SHELL });
    if (!saved) return network;
    const slow = new Promise(res => setTimeout(() => res(saved), 4000));
    return Promise.race([network.then(r => (r.ok ? r : saved), () => saved), slow]);
  })();
}

// Recursos: responde desde la copia y la renueva cuando hace falta.
function asset(event, cacheName, refresh) {
  const req = event.request;
  const result = (async () => {
    const cache = await caches.open(cacheName);
    let saved = await cache.match(req, { ignoreVary: true });
    // Una respuesta opaca no sirve para una petición CORS (módulos de Firebase).
    if (saved && saved.type === 'opaque' && req.mode === 'cors') saved = undefined;
    const update = () => fetch(req).then(async r => { if (usable(r)) await cache.put(req, r.clone()); return r; });
    if (!saved) return update();
    if (refresh || saved.type === 'opaque') event.waitUntil(update().catch(() => {}));
    return saved;
  })();
  event.waitUntil(result.catch(() => {}));
  return result;
}

// El cerebro: red primero, para que los cambios se vean al abrir. Sin señal, usa la copia.
async function fresh(req) {
  const cache = await caches.open(SHELL);
  try {
    const r = await fetch(req.url, { cache: 'no-cache' });
    if (r.ok) { await cache.put(req, r.clone()); return r; }
    return (await cache.match(req, { ignoreVary: true })) || r;
  } catch (e) {
    const saved = await cache.match(req, { ignoreVary: true });
    if (saved) return saved;
    throw e;
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate') event.respondWith(page(event));
    else if (url.pathname.endsWith('/inteligencia/cerebro.js')) event.respondWith(fresh(req));
    else if (/\.(png|jpe?g|webp|svg|ico|json|webmanifest|css|js)$/i.test(url.pathname)) event.respondWith(asset(event, SHELL, true));
  } else if (HOSTS.includes(url.hostname)) {
    // Las hojas de Google Fonts cambian; el resto tiene versión en la URL.
    event.respondWith(asset(event, ASSETS, url.hostname === 'fonts.googleapis.com'));
  }
});

// Al tocar una notificación, vuelve a la app.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(self.registration.scope);
  })());
});
