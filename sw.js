/* =========================================================
   LOGDIS - Chat Operacional | service worker v32
   - injeta home.js v3 (home sempre ao logar)
   - guarda: bloqueia selectRoom("geral") e devolve a
     primeira sala de setor
   - nao esconde mais o chat por CSS (era o que deixava a
     tela em branco quando a home nao abria)
   ========================================================= */
const CACHE_NAME = "logdis-chat-v32";
const INJETAR_CSS = '<link rel="stylesheet" href="efeitos.css?v=14">';
const GUARDA = '<script>(function(){var t=setInterval(function(){if(typeof window.selectRoom!=="function")return;clearInterval(t);var orig=window.selectRoom;window.selectRoom=function(id){var nome="";try{var r=(window.allRooms||{})[id];nome=(r&&r.name)||id||"";}catch(e){}var n=String(nome).toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").trim();if(n==="geral"||n.indexOf("geral")===0||id==="geral"){var fb=null;try{fb=localStorage.getItem("logdis_sala_fallback");}catch(e){}if(!fb){var rooms=window.allRooms||{};var ks=Object.keys(rooms);for(var i=0;i<ks.length;i++){var nm=String((rooms[ks[i]]||{}).name||"").toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").trim();if(nm&&nm.indexOf("geral")!==0){fb=ks[i];break;}}}if(fb)return orig.call(this,fb);return;}return orig.apply(this,arguments);};},200);})();<\/script>';
const INJETAR_JS = '<script src="efeitos.js?v=12"><\/script><script src="gestao.js?v=1"><\/script><script src="salas.js?v=5"><\/script><script src="leve.js?v=1"><\/script><script src="home.js?v=3"><\/script>';
const CRITICO = '<style id="critico-home">#room-list .room-item[data-escondida="1"]{display:none !important;}</style>';

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll([
          "./", "./?mini=1", "./redesign.css", "./permissoes.js", "./visual.js",
          "./efeitos.css", "./efeitos.js", "./gestao.js", "./salas.js", "./leve.js", "./home.js"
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
          novo = novo.replace(/efeitos\.css(\?v=\d+)?/g, "efeitos.css?v=14");
          novo = novo.replace(/efeitos\.js(\?v=\d+)?/g, "efeitos.js?v=12");
          novo = novo.replace(/gestao\.js(\?v=\d+)?/g, "gestao.js?v=1");
          novo = novo.replace(/salas\.js(\?v=\d+)?/g, "salas.js?v=5");
          novo = novo.replace(/leve\.js(\?v=\d+)?/g, "leve.js?v=1");
          novo = novo.replace(/home\.js(\?v=\d+)?/g, "home.js?v=3");

          if (novo.indexOf("critico-home") === -1 && novo.indexOf("</head>") !== -1) {
            novo = novo.replace("</head>", CRITICO + "</head>");
          }
          if (novo.indexOf("efeitos.css") === -1 && novo.indexOf("</head>") !== -1) {
            novo = novo.replace("</head>", INJETAR_CSS + "</head>");
          }
          if (novo.indexOf("home.js") === -1 && novo.indexOf("</body>") !== -1) {
            novo = novo.replace("</body>", GUARDA + INJETAR_JS + "</body>");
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
