const CACHE_NAME = "pto-tracker-v16";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
];

// Pre-cache the app for offline use. cache: "reload" skips the browser's HTTP cache,
// so a new version never gets stored with a stale copy of the old page.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(APP_SHELL.map((url) =>
        fetch(new Request(url, { cache: "reload" })).then((res) => { if (res.ok) return cache.put(url, res); }).catch(() => {})
      )))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network first for everything: always load the newest version when online,
// and fall back to the saved copy only when there's no connection.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const isPage = req.mode === "navigate";
  event.respondWith(
    fetch(isPage ? new Request(req, { cache: "no-cache" }) : req)
      .then((res) => {
        if (res && (res.ok || res.type === "opaque")) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => {
            if (!isPage) return cache.put(req.url, clone);
            // The app opens at both "./" and "./index.html" — keep both pointing at the newest page.
            const scope = self.registration.scope;
            return Promise.all([cache.put(new URL("./", scope).href, clone.clone()), cache.put(new URL("./index.html", scope).href, clone)]);
          }).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req.url).then((hit) => hit || (isPage ? caches.match(new URL("./index.html", self.registration.scope).href) : undefined)))
  );
});
