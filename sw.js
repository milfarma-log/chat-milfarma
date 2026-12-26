/* =========================================================
   LOGDIS - Chat Operacional | service worker v85
   ========================================================= */
const CACHE_NAME = "logdis-chat-v85";
const INJETAR_CSS = '<link rel="stylesheet" href="efeitos.css?v=15">';
const INJETAR_JS = '<script src="efeitos.js?v=14"><\/script><script src="gestao.js?v=2"><\/script><script src="salas.js?v=11"><\/script><script src="salas-fix.js?v=7"><\/script><script src="leve.js?v=2"><\/script><script src="menu.js?v=1"><\/script><script src="setores.js?v=19"><\/script><script src="setores-usuario.js?v=1"><\/script><script src="perfil.js?v=5"><\/script><script src="planilhas.js?v=2"><\/script><script src="online.js?v=2"><\/script><script src="grupo.js?v=1"><\/script><script src="acesso.js?v=1"><\/script><script src="home.js?v=12"><\/script><script src="diretas.js?v=2"><\/script><script src="seguranca.js?v=5"><\/script><script src="economia.js?v=1"><\/script><script src="enxugar.js?v=1"><\/script>';

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll([
          "./", "./?mini=1", "./redesign.css", "./permissoes.js", "./visual.js",
          "./efeitos.css", "./efeitos.js", "./gestao.js", "./salas.js", "./salas-fix.js", "./leve.js",
          "./menu.js", "./home.js", "./setores.js", "./setores-usuario.js", "./perfil.js",
          "./planilhas.js", "./online.js", "./grupo.js", "./acesso.js", "./seguranca.js", "./diretas.js",
          "./economia.js", "./enxugar.js"
        ])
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
          novo = novo.replace(/redesign\.css(\?v=\d+)?/g, "redesign.css?v=6");
          novo = novo.replace(/visual\.js(\?v=\d+)?/g, "visual.js?v=4");
          novo = novo.replace(/permissoes\.js(\?v=\d+)?/g, "permissoes.js?v=3");
          novo = novo.replace(/efeitos\.css(\?v=\d+)?/g, "efeitos.css?v=15");
          novo = novo.replace(/efeitos\.js(\?v=\d+)?/g, "efeitos.js?v=14");
          novo = novo.replace(/gestao\.js(\?v=\d+)?/g, "gestao.js?v=2");
          novo = novo.replace(/salas\.js(\?v=\d+)?/g, "salas.js?v=11");
          novo = novo.replace(/salas-fix\.js(\?v=\d+)?/g, "salas-fix.js?v=7");
          novo = novo.replace(/leve\.js(\?v=\d+)?/g, "leve.js?v=2");
          novo = novo.replace(/menu\.js(\?v=\d+)?/g, "menu.js?v=1");
          novo = novo.replace(/home\.js(\?v=\d+)?/g, "home.js?v=12");
          novo = novo.replace(/setores\.js(\?v=\d+)?/g, "setores.js?v=19");
          novo = novo.replace(/setores-usuario\.js(\?v=\d+)?/g, "setores-usuario.js?v=1");
          novo = novo.replace(/perfil\.js(\?v=\d+)?/g, "perfil.js?v=5");
          novo = novo.replace(/planilhas\.js(\?v=\d+)?/g, "planilhas.js?v=2");
          novo = novo.replace(/online\.js(\?v=\d+)?/g, "online.js?v=2");
          novo = novo.replace(/grupo\.js(\?v=\d+)?/g, "grupo.js?v=1");
          novo = novo.replace(/acesso\.js(\?v=\d+)?/g, "acesso.js?v=1");
          novo = novo.replace(/seguranca\.js(\?v=\d+)?/g, "seguranca.js?v=5");
          novo = novo.replace(/diretas\.js(\?v=\d+)?/g, "diretas.js?v=2");
          novo = novo.replace(/economia\.js(\?v=\d+)?/g, "economia.js?v=1");
          novo = novo.replace(/enxugar\.js(\?v=\d+)?/g, "enxugar.js?v=1");
          if (novo.indexOf("efeitos.css") === -1 && novo.indexOf("</head>") !== -1) {
            novo = novo.replace("</head>", INJETAR_CSS + "</head>");
          }
          if (novo.indexOf("seguranca.js") === -1 && novo.indexOf("</body>") !== -1) {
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
