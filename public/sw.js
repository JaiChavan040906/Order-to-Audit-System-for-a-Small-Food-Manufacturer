// Service worker: lets the salesman's order screen open with no network.
// It is only registered in production builds (see src/app/sales/OfflineSync.jsx).
//
//   * App code (/_next/static/...): cache-first. These files never change
//     once built (their names contain a hash), so the cached copy is safe.
//   * Salesman pages (/sales...): network-first. Always fresh when online;
//     the last copy seen is used when offline.
// Orders themselves are not handled here: they wait in localStorage and are
// sent by the page (src/lib/orderQueue.js).
const CACHE = "ota-sales-v1";
const PRECACHE = ["/sales", "/sales/new"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => {}) // not signed in yet: pages are cached on first visit instead
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
            return res;
          })
      )
    );
    return;
  }

  if (request.mode === "navigate" && url.pathname.startsWith("/sales")) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          // Only keep real pages, not redirects to the login screen.
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match("/sales/new")))
    );
  }
});
