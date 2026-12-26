/* =========================================================
   LOGDIS | home de setores
   v2: a home abre assim que o usuario esta logado, sem
   depender das salas terem carregado. Ao fechar, limpa a
   classe home-ativo do <html> E do <body> (antes ficava
   presa no <html> e o chat continuava invisivel).
   ========================================================= */
(function () {
  "use strict";

  var CHAVE = "logdis_sala_atual";
  var decidido = false;
  var salas = [];
  var mapaOnline = {};
  var assinado = false;

  function db() {
    try {
      if (typeof firebase !== "undefined" && firebase.database) return firebase.database();
    } catch (e) {}
    return null;
  }

  function usuario() {
    try { return window.currentUser || currentUser || null; } catch (e) { return null; }
  }

  function refSalas() {
    try { if (window.roomsRef || roomsRef) return window.roomsRef || roomsRef; } catch (e) {}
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

  function lerSala() {
    try { return localStorage.getItem(CHAVE) || ""; } catch (e) { return ""; }
  }

  function gravarSala(id) {
    try {
      if (id) localStorage.setItem(CHAVE, id);
      else localStorage.removeItem(CHAVE);
    } catch (e) {}
  }

  /* ---------- estilos ---------- */
  function estilos() {
    if (document.getElementById("home-css")) return;
    var st = document.createElement("style");
    st.id = "home-css";
    st.textContent = [
      "#home-logdis{position:fixed;inset:0;z-index:900;display:none;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:28px;background:radial-gradient(900px 500px at 20% -10%,rgba(45,212,167,.08),transparent 60%),#0a100f;overflow:auto;}",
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
      "html.home-ativo #messages,html.home-ativo .input-bar,html.home-ativo .quick-bar,body.home-ativo #messages,body.home-ativo .input-bar,body.home-ativo .quick-bar{visibility:hidden!important;}",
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
    document.documentElement.classList.add("home-ativo");
    document.body.classList.add("home-ativo");
    document.getElementById("home-logdis").classList.add("aberta");
    render();
  }

  function fecharHome() {
    var h = document.getElementById("home-logdis");
    if (h) h.classList.remove("aberta");
    document.documentElement.classList.remove("home-ativo");
    document.body.classList.remove("home-ativo");
  }

  function entrar(id) {
    gravarSala(id);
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
      render();
      decidir();
    });

    var d = db();
    if (d) {
      d.ref("online").on("value", function (snap) {
        mapaOnline = snap.val() || {};
        aplicarOnline();
      });
    }
  }

  function decidir() {
    if (decidido) return;
    if (!usuario()) return;
    decidido = true;

    var salva = lerSala();
    var achou = null;
    salas.forEach(function (s) { if (s.id === salva) achou = s; });

    if (achou) {
      fecharHome();
      try { if (typeof window.selectRoom === "function") window.selectRoom(achou.id); } catch (e) {}
      return;
    }

    abrirHome();
  }

  function iniciar() {
    estilos();
    montarHome();
    carregar();

    /* espera o usuario logar; ao logar, decide uma vez */
    var relogio = setInterval(function () {
      if (usuario()) {
        carregar();
        decidir();
        if (decidido) clearInterval(relogio);
      }
    }, 500);

    setTimeout(function () {
      if (usuario()) { carregar(); decidir(); }
    }, 150);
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
