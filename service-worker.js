"use strict";

const CACHE_VERSION = "golosa-v1";
const STATIC_CACHE = CACHE_VERSION + "-static";
const OFFLINE_URL = new URL("./offline.html", self.location.href).toString();
const APP_SHELL = [
  new URL("./", self.location.href).toString(),
  new URL("./index.html", self.location.href).toString(),
  OFFLINE_URL,
  new URL("./manifest.json", self.location.href).toString(),
  new URL("./css/styles.css", self.location.href).toString(),
  new URL("./css/tailwind.css", self.location.href).toString(),
  new URL("./js/config.js", self.location.href).toString(),
  new URL("./js/legacy.js", self.location.href).toString(),
  new URL("./js/firebase-init.js", self.location.href).toString(),
  new URL("./js/security.js", self.location.href).toString(),
  new URL("./js/photos.js", self.location.href).toString(),
  new URL("./js/geo.js", self.location.href).toString(),
  new URL("./js/catalog.js", self.location.href).toString(),
  new URL("./js/auth.js", self.location.href).toString(),
  new URL("./js/chat.js", self.location.href).toString(),
  new URL("./js/merchant.js", self.location.href).toString(),
  new URL("./js/rider.js", self.location.href).toString(),
  new URL("./js/payments.js", self.location.href).toString(),
  new URL("./js/app.js", self.location.href).toString(),
  new URL("./inteligencia/cerebro.js", self.location.href).toString(),
  new URL("./icon-192.png", self.location.href).toString(),
  new URL("./icon-512.png", self.location.href).toString(),
  new URL("./icon-maskable-512.png", self.location.href).toString()
];
const STATIC_HOSTS = new Set([
  self.location.hostname,
  "cdn.jsdelivr.net",
  "cdnjs.cloudflare.com",
  "www.gstatic.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com"
]);

function isFirebaseApi(url) {
  return /(^|\.)firebaseio\.com$/.test(url.hostname) ||
    /^(firestore|identitytoolkit|securetoken|firebaseinstallations)\.googleapis\.com$/.test(url.hostname) ||
    /(^|\.)firebasestorage\.app$/.test(url.hostname) ||
    url.hostname === "firebasestorage.googleapis.com" ||
    /identitytoolkit|securetoken|firestore|firebaseinstallations/i.test(url.pathname);
}

self.addEventListener("install", event => {
  event.waitUntil(caches.open(STATIC_CACHE).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("golosa-") && key !== STATIC_CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (isFirebaseApi(url)) {
    event.respondWith(fetch(request));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(STATIC_CACHE).then(cache => cache.put(request, copy)));
      }
      return response;
    }).catch(() => caches.match(request).then(cached => cached || caches.match(OFFLINE_URL))));
    return;
  }
  if (request.method !== "GET" || !STATIC_HOSTS.has(url.hostname)) return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok || response.type === "opaque") {
      const copy = response.clone();
      event.waitUntil(caches.open(STATIC_CACHE).then(cache => cache.put(request, copy)));
    }
    return response;
  })));
});

self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch (error) { payload = { body: event.data ? event.data.text() : "" }; }
  event.waitUntil(self.registration.showNotification(String(payload.title || "Golosa"), {
    body: String(payload.body || "Tienes una actualización."),
    icon: "./icon-192.png",
    badge: "./icon-192.png",
    data: { url: payload.url || "./" },
    tag: payload.tag || "golosa-update"
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data && event.notification.data.url || "./", self.location.href);
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
    const existing = clients.find(client => new URL(client.url).origin === target.origin);
    return existing ? existing.focus().then(client => client.navigate(target.href)) : self.clients.openWindow(target.href);
  }));
});
