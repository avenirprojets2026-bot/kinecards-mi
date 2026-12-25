const V = "kinecards-19d3cbe429";
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("kinecards-") && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Reseau d'abord : les nouveaux cours arrivent seuls. Sans connexion, la copie locale prend le relais.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./"))));
});
