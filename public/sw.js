// Rede primeiro (para sempre pegar a versão nova), cópia guardada quando não há internet.
const CACHE = "bingo-v1";
const ARQUIVOS = ["./", "estilo.css", "app.js", "bingo.js", "som.js", "manifest.webmanifest", "icone-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copia = r.clone();
        if (r.ok || r.type === "opaque") e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copia)));
        return r;
      })
      .catch(async () => (await caches.match(e.request)) ?? Response.error()),
  );
});
