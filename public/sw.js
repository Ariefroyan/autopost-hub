/**
 * Service worker minimal: cukup untuk syarat installable + aset brand offline.
 * Halaman/API tetap network-first supaya data jadwal tidak pernah basi.
 */
const CACHE = "autopost-shell-v1";
const SHELL = [
  "/login",
  "/logo.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/brand/wordmark.png",
  "/apple-icon.png",
  "/icons/maskable-512.png",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  const staticAsset = /\.(?:png|ico|svg|jpg|jpeg|webp|css|js|woff2?|webmanifest)$/.test(url.pathname);

  if (staticAsset) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            return response;
          }),
      ),
    );
    return;
  }

  event.respondWith(fetch(request).catch(() => caches.match(request).then((cached) => cached ?? Response.error())));
});
