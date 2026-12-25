/* =========================================================
   LOGDIS - Chat Operacional | service worker v2
   ---------------------------------------------------------
   Alem do cache, injeta no HTML as duas camadas novas
   (redesign.css e permissoes.js) sem precisar editar o
   index.html. O arquivo original continua intacto.
   A injeção acontece apenas nas navegações do index.html.
   ========================================================= */
const CACHE_NAME = "logdis-chat-v2";
const INJETAR_CSS = '<link rel="stylesheet" href="redesign.css?v=1">';
const INJETAR_JS = '<script src="permissoes.js?v=1"><\/script>';

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(["./", "./?mini=1", "./redesign.css", "./permissoes.js"])
      )
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
        )
      )
      .then(() => self.clients.claim())
  );
});

function ehIndex(url) {
  const caminho = new URL(url).pathname;
  return caminho.endsWith("/") || caminho.endsWith("/index.html");
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const aceitaHtml = (req.headers.get("accept") || "").includes("text/html");
  const ehNavegacao = req.mode === "navigate" || aceitaHtml;

  if (!ehNavegacao || !ehIndex(req.url)) {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (!res || !res.ok) return res;
        return res.text().then((html) => {
          let novo = html;
          if (novo.indexOf("redesign.css") === -1 && novo.indexOf("</head>") !== -1) {
            novo = novo.replace("</head>", INJETAR_CSS + "</head>");
          }
          if (novo.indexOf("permissoes.js") === -1 && novo.indexOf("</body>") !== -1) {
            novo = novo.replace("</body>", INJETAR_JS + "</body>");
          }
          return new Response(novo, {
            status: res.status,
            statusText: res.statusText,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store"
            }
          });
        });
      })
      .catch(() => caches.match(req))
  );
});
