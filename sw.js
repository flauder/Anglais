/* English B2 Direct — service worker
   HTML : réseau d'abord (mises à jour immédiates), cache en secours hors connexion.
   Fichiers statiques : cache d'abord, rafraîchis en arrière-plan.
   Les appels à l'API Gemini (autre domaine) ne sont jamais interceptés ni mis en cache. */
const VERSION = "english-b2-direct-v3.5.0";
const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-maskable.svg"
];
const NAV_TIMEOUT = 4000;

// Une réponse issue d'une redirection ne peut pas servir une navigation : on la recopie.
async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.clone().blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(CORE.map(async url => {
      try {
        const res = await fetch(new Request(url, { cache: "reload" }));
        if (res.ok) await cache.put(url, await clean(res));
      } catch (e) { /* une icône manquante ne doit pas bloquer l'installation */ }
    }));
    if (!(await cache.match("./index.html")) && !(await cache.match("./"))) throw new Error("index.html non mis en cache");
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter(k => k.startsWith("english-b2-direct-") && k !== VERSION);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    if (old.length) {
      const clients = await self.clients.matchAll({ type: "window" });
      clients.forEach(c => c.postMessage("APP_UPDATED"));
    }
  })());
});

async function networkFirstPage(request) {
  const cache = await caches.open(VERSION);
  try {
    const res = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), NAV_TIMEOUT))
    ]);
    if (res && res.ok) {
      const copy = await clean(res.clone());
      cache.put("./index.html", copy.clone()).catch(() => {});
      cache.put("./", copy).catch(() => {});
    }
    return clean(res);
  } catch (e) {
    return (await cache.match("./index.html")) || (await cache.match("./")) ||
      new Response("<!doctype html><meta charset=utf-8><title>Hors connexion</title><p style='font-family:system-ui;padding:24px'>Hors connexion. Ouvre l'application une première fois en ligne pour l'utiliser ensuite sans réseau.</p>",
        { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(event.request, { ignoreSearch: true });
  const update = fetch(event.request).then(async res => {
    if (res && res.ok && res.type === "basic") await cache.put(event.request, await clean(res.clone()));
    return res;
  }).catch(() => null);
  if (cached) { event.waitUntil(update); return cached; }
  return (await update) || new Response("", { status: 504 });
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Gemini et autres domaines : réseau direct
  if (req.mode === "navigate") { event.respondWith(networkFirstPage(req)); return; }
  event.respondWith(staleWhileRevalidate(event));
});
