/* =========================================================
   LOGDIS | home de setores
   v3: abre sempre que a pessoa esta logada, sem depender
   de currentUser nem de as salas ja terem carregado.
   O overlay cobre a tela inteira, entao o chat nao precisa
   ficar invisivel e a sala Geral nunca e selecionada.
   ========================================================= */
(function () {
  "use strict";

  var CHAVE = "logdis_sala_atual";
  var CHAVE_FB = "logdis_sala_fallback";
  var aberto = false;
  var decidido = false;
  var salas = [];
  var mapaOnline = {};
  var assinado = false;

  function usuario() {
    try {
      if (window.currentUser) return window.currentUser;
      if (typeof currentUser !== "undefined" && currentUser) return currentUser;
    } catch (e) {}
    return null;
  }

  function db() {
    try {
      if (typeof firebase !== "undefined" && firebase.database) return firebase.database();
    } catch (e) {}
    return null;
  }

  function refSalas() {
    try { if (window.roomsRef) return window.roomsRef; } catch (e) {}
    try { if (typeof roomsRef !== "undefined" && roomsRef) return roomsRef; } catch (e) {}
    var d = db();
    return d ? d.ref("rooms") : null;
  }

  function norm(s) {
    return String(s || "").trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ");
  }

  function ehGeral(nome) {
    var t = norm(nome);
    return t === "geral" || t === "chat geral" || t === "sala geral" || t.indexOf("geral") === 0;
  }

  /* ---------- estilos ---------- */
  function estilos() {
    if (document.getElementById("home-css")) return;
    var st = document.createElement("style");
    st.id = "home-css";
    st.textContent = [
      "#home-logdis{position:fixed;inset:0;z-index:950;display:none;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:28px;background:radial-gradient(900px 500px at 20% -10%,rgba(45,212,167,.08),transparent 60%),#0a100f;overflow:auto;}",
      "#home-logdis.aberta{display:flex;}",
      "#home-logdis h2{margin:0;font-size:22px;font-weight:750;color:#eaf4f1;letter-spacing:.2px;}",
      "#home-logdis p{margin:0;font-size:13.5px;color:#86a39b;}",
      "#home-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;width:min(900px,100%);}",
      ".home-card{display:flex;flex-direction:column;gap:8px;padding:18px;border-radius:16px;background:linear-gradient(180deg,#14211f,#0f1a18);border:1px solid rgba(255,255,255,.07);border-left:4px solid #2dd4a7;color:#eaf4f1;cursor:pointer;text-align:left;transition:transform .12s ease,border-color .15s ease,box-shadow .15s ease;}",
      ".home-card:hover{transform:translateY(-2px);border-color:rgba(45,212,167,.5);box-shadow:0 14px 30px rgba(0,0,0,.45);}",
      ".home-card strong{font-size:15.5px;font-weight:750;text-transform:uppercase;letter-spacing:.5px;}",
      ".home-card span{font-size:11.5px;color:#86a39b;letter-spacing:.3px;}",
      ".home-card .home-on{color:#2dd4a7;font-weight:700;font-style:normal;}",
      ".home-vazio{font-size:13px;color:#86a39b;}",
      "#room-list .room-item[data-escondida='1']{display:none!important;}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------- tela ---------- */
  function montarHome() {
    if (document.getElementById("home-logdis")) return;
    var h = document.createElement("div");
    h.id = "home-logdis";
    h.innerHTML =
      '<h2>Chat Operacional</h2>' +
      '<p>Escolha o setor para entrar</p>' +
      '<div id="home-grid"></div>';
    document.body.appendChild(h);
  }

  function render() {
    var grid = document.getElementById("home-grid");
    if (!grid) return;
    grid.innerHTML = "";

    if (!salas.length) {
      grid.innerHTML = '<span class="home-vazio">Carregando salas...</span>';
      return;
    }

    salas.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "home-card";
      b.innerHTML =
        '<strong>' + s.name + '</strong>' +
        '<span>' + s.membros + ' membro(s) - <i class="home-on">' + s.online + ' online</i></span>';
      b.addEventListener("click", function () { entrar(s.id); });
      grid.appendChild(b);
    });
  }

  function abrirHome() {
    montarHome();
    var h = document.getElementById("home-logdis");
    if (h) h.classList.add("aberta");
    aberto = true;
    render();
  }

  function fecharHome() {
    var h = document.getElementById("home-logdis");
    if (h) h.classList.remove("aberta");
    aberto = false;
    try { document.documentElement.classList.remove("home-ativo"); } catch (e) {}
    try { document.body.classList.remove("home-ativo"); } catch (e) {}
  }

  function entrar(id) {
    try { localStorage.setItem(CHAVE, id); } catch (e) {}
    fecharHome();
    try {
      if (typeof window.selectRoom === "function") window.selectRoom(id);
    } catch (e) {}
  }

  /* ---------- dados ---------- */
  function estaOnline(nome) {
    var k = String(nome || "").toLowerCase();
    return Object.keys(mapaOnline).some(function (o) { return String(o).toLowerCase() === k; });
  }

  function aplicarOnline(data) {
    var base = data || {};
    salas.forEach(function (s) {
      var r = base[s.id] || {};
      var m = Object.keys(r.members || {});
      s.membros = m.length;
      s.online = m.filter(estaOnline).length;
    });
    render();
  }

  function guardarFallback(id) {
    try { if (id) localStorage.setItem(CHAVE_FB, id); } catch (e) {}
  }

  function carregar() {
    if (assinado) return;
    var ref = refSalas();
    if (!ref) return;
    assinado = true;

    ref.on("value", function (snap) {
      var data = snap.val() || {};
      salas = [];
      Object.keys(data).forEach(function (k) {
        var r = data[k] || {};
        if (!r.name || ehGeral(r.name) || k === "geral") return;
        var m = Object.keys(r.members || {});
        salas.push({
          id: k,
          name: r.name,
          membros: m.length,
          online: m.filter(estaOnline).length
        });
      });
      salas.sort(function (a, b) { return a.name.localeCompare(b.name); });
      if (salas.length) guardarFallback(salas[0].id);
      render();
    });

    var d = db();
    if (d) {
      d.ref("online").on("value", function (snap) {
        mapaOnline = snap.val() || {};
        aplicarOnline();
      });
    }
  }

  /* ---------- decide ---------- */
  function logado() {
    if (usuario()) return true;
    var login = document.getElementById("login-screen");
    if (login && login.offsetParent !== null && login.getClientRects().length) return false;
    var app = document.getElementById("messages");
    return !!app;
  }

  function decidir() {
    if (decidido) return;
    if (!logado()) return;
    decidido = true;
    carregar();
    abrirHome();
  }

  function iniciar() {
    estilos();
    try { document.documentElement.classList.remove("home-ativo"); } catch (e) {}
    try { document.body.classList.remove("home-ativo"); } catch (e) {}
    montarHome();
    carregar();

    var relogio = setInterval(function () {
      if (logado()) {
        decidir();
        if (decidido) clearInterval(relogio);
      }
    }, 300);

    setTimeout(decidir, 120);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.abrirHome = abrirHome;
  window.LOGDIS.fecharHome = fecharHome;
  window.LOGDIS.irParaSala = entrar;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
