// Shows a friendly page when there is no internet. Orders, prices and documents are never stored on the device.
const CACHE = "krisluxeco-offline-1";
const FILES = ["/offline.html", "/app-icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
  else if (new URL(e.request.url).pathname === "/app-icon-192.png") e.respondWith(fetch(e.request).catch(() => caches.match("/app-icon-192.png")));
});
