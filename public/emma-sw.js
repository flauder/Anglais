const home = new URL("./again.html", self.location.href);
const prefix = "emma:" + home.pathname;
const cacheName = prefix + ":v3.2";
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([home.href, "./eloqa-core.js", "./emma.webmanifest", "./eloqa-192.png", "./eloqa-512.png"])
  ).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name === prefix ||
    (name.startsWith(prefix + ":v") && name !== cacheName)).map(name => caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== home.origin) return;
  if (url.pathname !== home.pathname && !["eloqa-core.js","emma.webmanifest","eloqa-192.png","eloqa-512.png"]
    .some(asset => new URL(asset, home).pathname === url.pathname)) return;
  url.search = "";
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(event.request);
      if (response.ok) await cache.put(url.href, response.clone()).catch(() => {});
      return response;
    } catch {
      return (await cache.match(url.href)) || Response.error();
    }
  })());
});
