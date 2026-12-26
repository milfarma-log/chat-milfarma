/* =========================================================
   LOGDIS | avatar por setor + cor do texto
   v5: o cadeado nao volta mais ao trocar de sala. O selectRoom
   do index.html escreve "\uD83D\uDD12 nome" toda vez; aqui a
   funcao e interceptada e o avatar e redesenhado na hora, e o
   titulo fica observado por MutationObserver.
   ========================================================= */
(function () {
  "use strict";

  var VERDE = "#39ff9c";
  var selectRoomPreso = false;

  var ICONES = {
    caixas: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v9"/>',
    carrinho: '<path d="M3 4h2l2.6 10.4h10.2L20 7H6"/><circle cx="9" cy="19" r="1.7"/><circle cx="17" cy="19" r="1.7"/>',
    entrada: '<path d="M12 3v11"/><path d="M8 10.5l4 4 4-4"/><path d="M4 17v3h16v-3"/>',
    caminhao: '<path d="M2 6h11v10H2z"/><path d="M13 9h4l3 3v4h-7z"/><circle cx="6.5" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
    etiqueta: '<path d="M4 6h16v12H4z"/><path d="M7 9v6M10 9v6M13 9v6M17 9v6"/>',
    chat: '<path d="M4 5h16v11H8l-4 3z"/>'
  };

  var REGRAS = [
    { re: /checkout/, cor: "#a78bfa", icone: "etiqueta" },
    { re: /picking/, cor: "#22d3ee", icone: "carrinho" },
    { re: /ressuprimento|reposicao|abastecimento/, cor: "#2dd4a7", icone: "caixas" },
    { re: /recebimento|entrada|descarga/, cor: "#f5a524", icone: "entrada" },
    { re: /expedicao|saida|carregamento/, cor: "#38bdf8", icone: "caminhao" }
  ];

  var PADRAO = { cor: "#7f9d95", icone: "chat" };

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  function achar(texto) {
    var n = norm(texto);
    for (var i = 0; i < REGRAS.length; i++) {
      if (REGRAS[i].re.test(n)) return REGRAS[i];
    }
    return PADRAO;
  }

  function escapar(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function limpar(txt) {
    return String(txt || "").replace(/^[^0-9A-Za-z\u00C0-\u00FF]+/, "").replace(/\s+/g, " ").trim();
  }

  function avatar(cfg) {
    return '<span class="setor-av" style="--sc:' + cfg.cor + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[cfg.icone] + '</svg></span>';
  }

  function estilos() {
    if (document.getElementById("setores-css")) return;
    var st = document.createElement("style");
    st.id = "setores-css";
    st.textContent = [
      ".setor-av{width:24px;height:24px;flex:0 0 24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;border:2px solid var(--sc);background:rgba(255,255,255,.06);box-shadow:0 0 8px -2px var(--sc);vertical-align:middle;}",
      ".setor-av svg{width:13px;height:13px;fill:none;stroke:var(--sc);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}",
      ".setor-nome{font:inherit;font-weight:inherit;letter-spacing:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;text-transform:lowercase !important;color:" + VERDE + " !important;}",
      ".setor-nome::first-letter{text-transform:uppercase !important;}",

      "#messages .msg{color:" + VERDE + " !important;}",
      "#messages .msg > div{color:" + VERDE + " !important;}",
      "#messages .msg .order-chat-num{color:" + VERDE + " !important;}",
      "#messages .msg .order-chat-sub{color:" + VERDE + " !important;}",
      ".msg-meta strong,.msg .msg-meta strong,.msg-meta,.msg .msg-meta{color:" + VERDE + " !important;}",
      ".online-user-item .name,#users-list .user-row strong,#online-modal-list .user-row strong,.history-meta strong{color:" + VERDE + " !important;}",
      "#current-room-name{color:" + VERDE + " !important;}",
      "#header-title{color:" + VERDE + " !important;}",
      "#room-list .room-item{color:" + VERDE + " !important;}",
      ".home-card strong,.home-card .setor-nome{color:" + VERDE + " !important;}",
      ".sala-head strong,#sala-nome,#memb-nome,#gestao-nome,.sala-user span,.memb-nome{color:" + VERDE + " !important;}",
      "#mini-chat-messages .msg{color:" + VERDE + " !important;}",
      "#mini-chat-title{color:" + VERDE + " !important;}",

      "#room-list .room-item > span.setor-linha{display:flex !important;align-items:center !important;gap:8px !important;min-width:0 !important;max-width:100% !important;overflow:hidden !important;text-overflow:clip !important;}",
      "#current-room-name.setor-linha{display:inline-flex !important;align-items:center !important;gap:8px !important;}",
      ".home-card strong.setor-linha{display:flex !important;align-items:center !important;gap:8px !important;min-width:0 !important;}",
      ".home-card strong.setor-linha .setor-nome{font:inherit;font-weight:inherit;letter-spacing:inherit;text-transform:lowercase !important;}",
      ".home-card strong.setor-linha .setor-nome::first-letter{text-transform:uppercase !important;}",
      "@media (max-width:700px){.setor-av{width:22px;height:22px;flex:0 0 22px;}.setor-av svg{width:12px;height:12px;}}"
    ].join("");
    document.head.appendChild(st);
  }

  function jaTem(el, nome) {
    var b = el.querySelector(".setor-nome");
    return Boolean(b) && b.textContent === nome && Boolean(el.querySelector(".setor-av"));
  }

  function decorarLista() {
    var lista = document.getElementById("room-list");
    if (!lista) return;
    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      var span = item.querySelector("span");
      if (!span) return;
      var nome = limpar(span.textContent);
      if (!nome) return;
      if (jaTem(span, nome)) return;
      var cfg = achar(nome);
      span.classList.add("setor-linha");
      span.innerHTML = avatar(cfg) + '<b class="setor-nome">' + escapar(nome) + '</b>';
    });
  }

  function decorarTopo() {
    var el = document.getElementById("current-room-name");
    if (!el) return;
    var nome = limpar(el.textContent);
    if (!nome) return;
    if (jaTem(el, nome)) return;
    var cfg = achar(nome);
    el.classList.add("setor-linha");
    el.innerHTML = avatar(cfg) + '<b class="setor-nome">' + escapar(nome) + '</b>';
  }

  function decorarHome() {
    var grid = document.getElementById("home-grid");
    if (!grid) return;
    Array.prototype.slice.call(grid.querySelectorAll(".home-card")).forEach(function (card) {
      var strong = card.querySelector("strong");
      if (!strong) return;
      var nome = limpar(strong.textContent);
      if (!nome) return;
      if (jaTem(strong, nome)) return;
      var cfg = achar(nome);
      strong.classList.add("setor-linha");
      strong.innerHTML = avatar(cfg) + '<b class="setor-nome">' + escapar(nome) + '</b>';
    });
  }

  /* ---------- impede o cadeado de voltar ao trocar de sala ---------- */
  function guardarSelectRoom() {
    if (selectRoomPreso) return;
    if (typeof window.selectRoom !== "function") return;
    selectRoomPreso = true;
    var orig = window.selectRoom;
    window.selectRoom = function () {
      var r = orig.apply(this, arguments);
      try { decorarTopo(); } catch (e) {}
      setTimeout(function () {
        try { decorarTopo(); decorarLista(); } catch (e) {}
      }, 0);
      setTimeout(function () {
        try { decorarTopo(); decorarLista(); } catch (e) {}
      }, 60);
      return r;
    };
  }

  function carregarExtra() {
    if (document.querySelector('script[src*="setores-usuario.js"]')) return;
    var s = document.createElement("script");
    s.src = "setores-usuario.js?v=" + Date.now();
    s.async = false;
    document.body.appendChild(s);
  }

  function ciclo() {
    estilos();
    guardarSelectRoom();
    decorarLista();
    decorarTopo();
    decorarHome();
  }

  function observarTopo() {
    var el = document.getElementById("current-room-name");
    if (!el || el.__setorObs) return;
    el.__setorObs = true;
    try {
      new MutationObserver(function () { decorarTopo(); }).observe(el, {
        childList: true, characterData: true, subtree: true
      });
    } catch (e) {}
  }

  function iniciar() {
    ciclo();
    carregarExtra();
    observarTopo();

    var alvos = ["room-list", "home-grid"];
    alvos.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      try {
        new MutationObserver(ciclo).observe(el, { childList: true, subtree: true });
      } catch (e) {}
    });

    var obsGeral = new MutationObserver(function () {
      var el = document.getElementById("room-list");
      var hg = document.getElementById("home-grid");
      var topo = document.getElementById("current-room-name");
      if (el && !el.__setorObs) {
        el.__setorObs = true;
        try { new MutationObserver(ciclo).observe(el, { childList: true, subtree: true }); } catch (e) {}
      }
      if (hg && !hg.__setorObs) {
        hg.__setorObs = true;
        try { new MutationObserver(ciclo).observe(hg, { childList: true, subtree: true }); } catch (e) {}
      }
      if (topo) observarTopo();
    });
    try { obsGeral.observe(document.body, { childList: true, subtree: false }); } catch (e) {}

    setInterval(ciclo, 1200);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.setorDoNome = function (n) { return achar(n); };
  window.LOGDIS.corDoTexto = VERDE;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
