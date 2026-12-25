// Abre sempre da cópia salva no aparelho e busca a versão nova em segundo plano, para a próxima abertura.
const CACHE = "bingo-v2";
const ARQUIVOS = [
  "./", "estilo.css", "app.js", "bingo.js", "som.js", "manifest.webmanifest",
  "icone-192.png", "icone-512.png", "lilita.woff2", "nunito.woff2",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: "reload" })))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  const antigos = async () => {
    for (const nome of await caches.keys()) if (nome.startsWith("bingo-") && nome !== CACHE) await caches.delete(nome);
    await self.clients.claim();
  };
  e.waitUntil(antigos());
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const daRede = fetch(e.request).then(async (r) => {
    if (r.ok) await (await caches.open(CACHE)).put(e.request, r.clone());
    return r;
  });
  e.waitUntil(daRede.catch(() => {}));
  e.respondWith(caches.match(e.request).then((salvo) => salvo ?? daRede));
});
