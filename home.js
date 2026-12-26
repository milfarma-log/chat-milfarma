/* =========================================================
   LOGDIS | home de setores
   v8: só assina as salas depois que o Firebase Auth confirma a
   sessão.
   v9: botão "Sair" na tela quando a conta não tem sala.
   v10: o botão "Sair" fica sempre visível na tela inicial.
   v11: ao entrar na sala passa o NOME junto do id — antes o
   selectRoom(id) recebia só o id e o título saía "undefined".
   ========================================================= */
(function () {
  "use strict";

  var CHAVE = "logdis_sala_atual";
  var CHAVE_FB = "logdis_sala_fallback";
  var aberto = false;
  var decidido = false;
  var salas = [];
  var nomes = {};
  var mapaOnline = {};
  var mapaUsuarios = {};
  var ultimoSnapshot = null;
  var assinado = false;
  var esperandoAuth = false;

  function usuario() {
    try {
      if (window.currentUser) return window.currentUser;
      if (typeof currentUser !== "undefined" && currentUser) return currentUser;
    } catch (e) {}
    return null;
  }

  function usuariosGlobais() {
    try { if (window.allUsers) return window.allUsers; } catch (e) {}
    try { if (typeof allUsers !== "undefined" && allUsers) return allUsers; } catch (e) {}
    return {};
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
    return d ? d.ref("salas") : null;
  }

  function refUsuarios() {
    try { if (window.usersRef) return window.usersRef; } catch (e) {}
    try { if (typeof usersRef !== "undefined" && usersRef) return usersRef; } catch (e) {}
    var d = db();
    return d ? d.ref("usuarios") : null;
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

  function cargoDe(nome) {
    var alvo = String(nome || "").toLowerCase();
    if (!alvo) return "";
    var achou = "";

    Object.keys(mapaUsuarios).forEach(function (k) {
      if (String(k).toLowerCase() === alvo) {
        var r = String((mapaUsuarios[k] || {}).role || "").toLowerCase();
        if (r) achou = r;
      }
    });
    if (achou) return achou;

    var globais = usuariosGlobais();
    Object.keys(globais).forEach(function (k) {
      if (String(k).toLowerCase() === alvo) {
        var r2 = String((globais[k] || {}).role || "").toLowerCase();
        if (r2) achou = r2;
      }
    });
    return achou;
  }

  function ehAdminNome(nome) {
    return cargoDe(nome) === "admin";
  }

  function setorDoUsuario(nome) {
    var alvo = String(nome || "").toLowerCase();
    var achou = "";
    Object.keys(mapaUsuarios).forEach(function (k) {
      if (String(k).toLowerCase() === alvo) {
        achou = norm((mapaUsuarios[k] || {}).setor || "");
      }
    });
    if (achou) return achou;
    var globais = usuariosGlobais();
    Object.keys(globais).forEach(function (k) {
      if (String(k).toLowerCase() === alvo) {
        achou = norm((globais[k] || {}).setor || "");
      }
    });
    return achou;
  }

  function ehMembro(sala, nome) {
    var m = (sala && sala.members) || {};
    var alvo = String(nome || "").toLowerCase();
    var achou = false;
    Object.keys(m).forEach(function (k) {
      if (String(k).toLowerCase() === alvo && m[k]) achou = true;
    });
    return achou;
  }

  function podeVer(sala) {
    var u = usuario();
    if (!u || !sala) return false;

    var cargo = String(u.role || "").toLowerCase();
    var nome = String(u.username || "").toLowerCase();

    /* conversa direta: só quem participa enxerga */
    if (sala.dm) return ehMembro(sala, nome);

    if (cargo === "admin") return true;

    var ehCriador = String(sala.createdBy || "").toLowerCase() === nome;
    if (ehMembro(sala, nome) || ehCriador) return true;

    if (cargo === "supervisor") {
      return String(sala.createdByRole || "").toLowerCase() !== "admin";
    }

    if (cargo === "lider") {
      var setorSala = norm(sala.setor || "");
      var setorEu = setorDoUsuario(u.username);
      return Boolean(setorSala) && Boolean(setorEu) && setorSala === setorEu;
    }

    return false;
  }

  function estilos() {
    if (document.getElementById("home-css")) return;
    var st = document.createElement("style");
    st.id = "home-css";
    st.textContent = [
      "#home-logdis{position:fixed;inset:0;z-index:950;display:none;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:28px;background:radial-gradient(900px 500px at 20% -10%,rgba(45,212,167,.08),transparent 60%),#0a100f;overflow:auto;}",
      "#home-logdis.aberta{display:flex;}",
      "#home-logdis h2{margin:0;font-size:22px;font-weight:750;color:#eaf4f1;letter-spacing:.2px;text-align:center;}",
      "#home-logdis p{margin:0;font-size:13.5px;color:#86a39b;text-align:center;}",
      "#home-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;width:min(900px,100%);}",
      ".home-caixa{grid-column:1 / -1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;}",
      ".home-card{display:flex;flex-direction:column;gap:8px;padding:18px;border-radius:16px;background:linear-gradient(180deg,#14211f,#0f1a18);border:1px solid rgba(255,255,255,.07);border-left:4px solid #2dd4a7;color:#eaf4f1;cursor:pointer;text-align:left;transition:transform .12s ease,border-color .15s ease,box-shadow .15s ease;}",
      ".home-card:hover{transform:translateY(-2px);border-color:rgba(45,212,167,.5);box-shadow:0 14px 30px rgba(0,0,0,.45);}",
      ".home-card strong{font-size:15.5px;font-weight:750;text-transform:uppercase;letter-spacing:.5px;}",
      ".home-card span{font-size:11.5px;color:#86a39b;letter-spacing:.3px;}",
      ".home-card .home-on{color:#2dd4a7;font-weight:700;font-style:normal;}",
      ".home-vazio{font-size:13px;color:#86a39b;text-align:center;line-height:1.5;}",
      ".home-sair{padding:10px 24px;border-radius:11px;background:transparent;border:1px solid rgba(255,59,59,.65);color:#ff6b6b;font-weight:700;font-size:13px;letter-spacing:.3px;cursor:pointer;}",
      ".home-sair:hover{background:rgba(255,59,59,.12);border-color:#ff6b6b;color:#ff8a8a;}",
      ".home-sair-top{position:fixed;top:16px;right:16px;z-index:2;padding:9px 20px;backdrop-filter:blur(4px);}",
      "#room-list .room-item[data-escondida='1']{display:none!important;}"
    ].join("");
    document.head.appendChild(st);
  }

  function montarHome() {
    if (document.getElementById("home-logdis")) return;
    var h = document.createElement("div");
    h.id = "home-logdis";
    h.innerHTML =
      '<button type="button" id="home-sair-btn" class="home-sair home-sair-top">Sair</button>' +
      '<h2>Chat Operacional</h2>' +
      '<p>Escolha o setor para entrar</p>' +
      '<div id="home-grid"></div>';
    document.body.appendChild(h);

    var b = document.getElementById("home-sair-btn");
    if (b) b.addEventListener("click", sair);
  }

  /* ---------- sair da conta ---------- */
  function sair() {
    try {
      if (window.LOGDIS && typeof window.LOGDIS.sair === "function") {
        window.LOGDIS.sair();
        return;
      }
    } catch (e) {}

    try {
      if (typeof firebase !== "undefined" && typeof firebase.auth === "function") {
        var auth = firebase.auth();
        if (auth.currentUser) auth.signOut().catch(function () {});
      }
    } catch (e) {}

    try {
      sessionStorage.removeItem("chat_session");
      localStorage.removeItem("chat_session");
      localStorage.removeItem("last_coletor_user");
      localStorage.removeItem(CHAVE);
      localStorage.removeItem(CHAVE_FB);
    } catch (e) {}

    setTimeout(function () { location.reload(); }, 200);
  }

  function render() {
    var grid = document.getElementById("home-grid");
    if (!grid) return;
    grid.innerHTML = "";

    if (!salas.length) {
      var u = usuario();
      var cargo = u ? String(u.role || "").toLowerCase() : "";
      var msg = (cargo === "admin")
        ? "Nenhuma sala encontrada. Crie uma sala no painel de gestão."
        : "Nenhuma sala liberada para a sua conta.<br>Fale com o administrador para ser adicionado a uma sala.";

      var caixa = document.createElement("div");
      caixa.className = "home-caixa";

      var aviso = document.createElement("span");
      aviso.className = "home-vazio";
      aviso.innerHTML = msg;
      caixa.appendChild(aviso);

      grid.appendChild(caixa);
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
    var nome = nomes[id] || "";
    try { localStorage.setItem(CHAVE, id); } catch (e) {}
    fecharHome();
    try {
      if (typeof window.selectRoom === "function") {
        if (nome) window.selectRoom(id, nome);
        else window.selectRoom(id);
      }
    } catch (e) {}
  }

  function estaOnline(nome) {
    var k = String(nome || "").toLowerCase();
    return Object.keys(mapaOnline).some(function (o) { return String(o).toLowerCase() === k; });
  }

  function guardarFallback(id) {
    try { if (id) localStorage.setItem(CHAVE_FB, id); } catch (e) {}
  }

  function membrosReais(sala) {
    var m = (sala && sala.members) || {};
    return Object.keys(m).filter(function (u) { return m[u] && !ehAdminNome(u); });
  }

  function montarLista(data) {
    var base = data || {};
    var lista = [];
    Object.keys(base).forEach(function (k) {
      var r = base[k] || {};
      if (!r.name || ehGeral(r.name) || k === "geral") return;
      if (!podeVer(r)) return;
      var m = membrosReais(r);
      nomes[k] = r.name;
      lista.push({
        id: k,
        name: r.name,
        membros: m.length,
        online: m.filter(estaOnline).length
      });
    });
    lista.sort(function (a, b) { return a.name.localeCompare(b.name); });
    return lista;
  }

  function recalcular() {
    if (ultimoSnapshot) salas = montarLista(ultimoSnapshot);
    render();
  }

  /* ---------- sessão do Firebase Auth ---------- */
  function authPronto(cb) {
    try {
      if (typeof firebase === "undefined" || typeof firebase.auth !== "function") {
        setTimeout(function () { authPronto(cb); }, 400);
        return;
      }
      var auth = firebase.auth();
      if (auth.currentUser) return cb(true);
      if (esperandoAuth) return;
      esperandoAuth = true;
      var cancelar = auth.onAuthStateChanged(function (u) {
        esperandoAuth = false;
        try { cancelar(); } catch (e) {}
        cb(Boolean(u));
      });
    } catch (e) {
      esperandoAuth = false;
    }
  }

  function assinar() {
    if (assinado) return;
    var ref = refSalas();
    if (!ref) return;
    assinado = true;

    ref.on("value", function (snap) {
      ultimoSnapshot = snap.val() || {};
      salas = montarLista(ultimoSnapshot);
      if (salas.length) guardarFallback(salas[0].id);
      render();
    }, function () {
      /* sem permissão ainda: volta a tentar quando o auth concluir */
      assinado = false;
      setTimeout(function () { carregar(); }, 1500);
    });

    var d = db();
    if (d) {
      d.ref("online").on("value", function (snap) {
        mapaOnline = snap.val() || {};
        recalcular();
      });
    }

    var ru = refUsuarios();
    if (ru) {
      ru.on("value", function (snap) {
        mapaUsuarios = snap.val() || {};
        recalcular();
      });
    }
  }

  function carregar() {
    if (assinado) return;
    authPronto(function (ok) {
      if (ok) assinar();
    });
  }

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

  function carregarCamada(arquivo) {
    if (document.querySelector('script[src*="' + arquivo + '"]')) return;
    var s = document.createElement("script");
    s.src = arquivo + "?v=" + Date.now();
    s.async = false;
    document.body.appendChild(s);
  }

  function iniciar() {
    estilos();
    try { document.documentElement.classList.remove("home-ativo"); } catch (e) {}
    try { document.body.classList.remove("home-ativo"); } catch (e) {}
    montarHome();
    carregar();
    carregarCamada("diretas.js");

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
  window.LOGDIS.podeVerSala = podeVer;
  window.LOGDIS.sair = sair;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
