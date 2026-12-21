/* #region Network-first navigation and bounded offline fallback */
const scope = new URL(self.registration.scope);
const cacheName = `jamos-offline:${scope.pathname}:v1`;
const offlineUrl = new URL("offline.html", scope).href;
self.addEventListener("install", event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.add(offlineUrl)));
});
self.addEventListener("activate", event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith(`jamos-offline:${scope.pathname}:`) && key !== cacheName)
        .map(key => caches.delete(key)))));
});
self.addEventListener("fetch", event => {
    const url = new URL(event.request.url);
    // Leave scripts, textures, streaming media, range requests and CDN resources
    // to the browser. Avoid mixing different JamOS release versions.
    event.request.mode === "navigate" && event.request.method === "GET"
        && url.origin === scope.origin && url.pathname.startsWith(scope.pathname)
        && event.respondWith(fetch(event.request).catch(() => caches.match(offlineUrl)));
});
/* #endregion */
