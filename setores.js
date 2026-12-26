/* =========================================================
   LOGDIS | avatar por setor + cor do texto
   v19: na tela de login mantem o LOGO (imagem com a escrita) e
   esconde apenas a escrita extra "LOGDIS" de baixo dele.
   A v18 escondia o bloco inteiro porque o wrapper do logo tem
   exactamente o mesmo textContent (o alt da imagem nao conta).
   ========================================================= */
(function () {
  "use strict";

  var VERDE = "#39ff9c";
  var VERMELHO = "#ff3b3b";
  var PLACEHOLDER = "Digite algo ou bipe um código...";
  var TROCAS = {
    "utilizador": "Usuário",
    "utilizadores": "Usuários",
    "palavra-passe": "Senha",
    "palavra chave": "Senha",
    "palavra-chave": "Senha"
  };
  var LOGIN_ESCONDER = [
    "logdis",
    "use a conta criada pelo administrador.",
    "use a conta criada pelo administrador",
    "pressione enter para entrar"
  ];
  var selectRoomPreso = false;
  var iconesOk = false;

  var ICONES = {
    caixas: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v9"/>',
    carrinho: '<path d="M3 4h2l2.6 10.4h10.2L20 7H6"/><circle cx="9" cy="19" r="1.7"/><circle cx="17" cy="19" r="1.7"/>',
    entrada: '<path d="M12 3v11"/><path d="M8 10.5l4 4 4-4"/><path d="M4 17v3h16v-3"/>',
    caminhao: '<path d="M2 6h11v10H2z"/><path d="M13 9h4l3 3v4h-7z"/><circle cx="6.5" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
    etiqueta: '<path d="M4 6h16v12H4z"/><path d="M7 9v6M10 9v6M13 9v6M17 9v6"/>',
    chat: '<path d="M4 5h16v11H8l-4 3z"/>',
    clipe: '<path d="M20.5 11.5l-8.4 8.4a5 5 0 01-7.1-7.1l8.6-8.6a3.4 3.4 0 014.8 4.8l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.7-7.7"/>',
    camera: '<path d="M3 8.5h3.2L7.8 6h8.4l1.6 2.5H21v10.5H3z"/><circle cx="12" cy="13.8" r="3.4"/>',
    microfone: '<rect x="9" y="3" width="6" height="10" rx="3"/><path d="M5.6 11.2a6.4 6.4 0 0012.8 0"/><path d="M12 17.6V21"/><path d="M8.6 21h6.8"/>',
    parar: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>'
  };

  var REGRAS = [
    { re: /checkout/, cor: "#a78bfa", icone: "etiqueta" },
    { re: /picking/, cor: "#ff3b3b", icone: "carrinho" },
    { re: /ressuprimento|reposicao|abastecimento/, cor: "#ff8c1a", icone: "caixas" },
    { re: /recebimento|entrada|descarga/, cor: "#a0522d", icone: "entrada" },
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

  function svgIcone(nome) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[nome] + '</svg>';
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

      "header .header-actions .btn-icon,header #planilhas-btn,header a.btn-icon{color:" + VERDE + " !important;border-color:rgba(57,255,156,.38) !important;}",
      ".quick-btn{color:" + VERDE + " !important;border-color:rgba(57,255,156,.32) !important;}",
      ".quick-btn:hover{color:" + VERDE + " !important;border-color:rgba(57,255,156,.7) !important;}",
      ".modal-header strong,.modal-tab,.sidebar-header,.online-user-item .role-tag{color:" + VERDE + " !important;}",
      "#msg-input{color:" + VERDE + " !important;}",
      "#msg-input::placeholder{color:rgba(57,255,156,.55) !important;}",
      ".check-row,.checkbox-row{color:" + VERDE + " !important;}",

      ".quick-bar{display:none !important;}",

      "#attach-btn,#camera-btn,#record-btn{color:" + VERDE + " !important;background:transparent !important;border:1px solid rgba(57,255,156,.4) !important;}",
      "#attach-btn svg,#camera-btn svg,#record-btn svg{width:21px;height:21px;fill:none;stroke:" + VERDE + " !important;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;display:block;}",
      "#attach-btn:hover,#camera-btn:hover,#record-btn:hover{border-color:" + VERDE + " !important;}",
      "#record-btn.recording svg{stroke:#ff6b6b !important;}",

      ".badge-count,#sheets-badge{background:transparent !important;border:1px solid " + VERMELHO + " !important;color:" + VERMELHO + " !important;box-shadow:0 0 6px rgba(255,59,59,.45) !important;text-shadow:0 0 6px rgba(255,59,59,.6) !important;font-weight:800 !important;}",
      ".badge-count{min-width:18px !important;height:18px !important;line-height:16px !important;text-align:center !important;}",

      "header #logout-btn,header .header-actions #logout-btn{color:" + VERMELHO + " !important;background:transparent !important;border:1px solid " + VERMELHO + " !important;box-shadow:0 0 6px rgba(255,59,59,.45) !important;text-shadow:0 0 6px rgba(255,59,59,.6) !important;}",
      "header #logout-btn:hover,header .header-actions #logout-btn:hover{color:#ff6b6b !important;border-color:#ff6b6b !important;background:rgba(255,59,59,.12) !important;}",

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

  function trocarIcone(id, nome, alternativo) {
    var b = document.getElementById(id);
    if (!b) return;
    var gravando = b.classList.contains("recording");
    var alvo = gravando && alternativo ? alternativo : nome;
    if (b.dataset.icone === alvo) return;
    b.dataset.icone = alvo;
    b.innerHTML = svgIcone(alvo);
  }

  function trocarIcones() {
    trocarIcone("attach-btn", "clipe");
    trocarIcone("camera-btn", "camera");
    trocarIcone("record-btn", "microfone", "parar");
  }

  function ajustarPlaceholder() {
    var inp = document.getElementById("msg-input");
    if (!inp) return;
    var atual = inp.getAttribute("placeholder") || "";
    if (atual.indexOf("Digite, bipe") === 0 || atual === "") {
      inp.setAttribute("placeholder", PLACEHOLDER);
    }
  }

  /* ---------- textos do login ---------- */
  function foraDoChat(el) {
    try {
      if (!el) return true;
      if (el.closest && el.closest("#messages, .msg, #chat-screen, #chat-area, #mini-chat, header, #header, .topbar, #room-list")) return false;
    } catch (e) {}
    return true;
  }

  /* nao esconder nada que contenha campos, botoes ou midia
     (o logo e uma <img> dentro do mesmo bloco da escrita) */
  function temConteudo(el) {
    try {
      return Boolean(el && el.querySelector &&
        el.querySelector("input, textarea, select, button, img, svg, picture, canvas, video, iframe"));
    } catch (e) { return true; }
  }

  function ajustarLogin() {
    if (!document.body) return;
    try {
      var walker = document.createTreeWalker(document.body, 4, null, false);
      var n;
      while ((n = walker.nextNode())) {
        var t = String(n.nodeValue || "");
        var limpo = t.trim();
        if (!limpo) continue;
        var chave = norm(limpo);
        var pai = n.parentNode;

        if (TROCAS[chave] && foraDoChat(pai)) {
          n.nodeValue = t.replace(limpo, TROCAS[chave]);
          continue;
        }

        if (LOGIN_ESCONDER.indexOf(chave) !== -1 && foraDoChat(pai) && pai && pai.nodeType === 1) {
          var alvo = pai;
          while (alvo.parentNode &&
                 alvo.parentNode !== document.body &&
                 alvo.parentNode.nodeType === 1 &&
                 norm(alvo.parentNode.textContent) === chave &&
                 !temConteudo(alvo.parentNode)) {
            alvo = alvo.parentNode;
          }
          if (alvo !== document.body && alvo.style && !temConteudo(alvo)) {
            alvo.style.setProperty("display", "none", "important");
          }
          continue;
        }

        if (chave === "entrar no chat" && foraDoChat(pai) && pai && pai.nodeType === 1) {
          pai.style.setProperty("color", VERDE, "important");
          pai.style.setProperty("text-shadow", "0 0 10px rgba(57,255,156,.9), 0 0 26px rgba(57,255,156,.5)", "important");
        }
      }
    } catch (e) {}

    var campos = document.querySelectorAll("input, textarea");
    for (var i = 0; i < campos.length; i++) {
      var ph = campos[i].getAttribute("placeholder");
      if (ph) {
        var k = norm(ph);
        if (TROCAS[k]) campos[i].setAttribute("placeholder", TROCAS[k]);
      }
      var al = campos[i].getAttribute("aria-label");
      if (al) {
        var ka = norm(al);
        if (TROCAS[ka]) campos[i].setAttribute("aria-label", TROCAS[ka]);
      }
    }
  }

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

  function carregarScript(arquivo) {
    if (document.querySelector('script[src*="' + arquivo + '"]')) return;
    var s = document.createElement("script");
    s.src = arquivo + "?v=" + Date.now();
    s.async = false;
    document.body.appendChild(s);
  }

  function carregarExtra() {
    carregarScript("setores-usuario.js");
    carregarScript("perfil.js");
    carregarScript("planilhas.js");
    carregarScript("online.js");
    carregarScript("grupo.js");
    carregarScript("acesso.js");
  }

  function ciclo() {
    estilos();
    guardarSelectRoom();
    decorarLista();
    decorarTopo();
    decorarHome();
    trocarIcones();
    ajustarPlaceholder();
    ajustarLogin();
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

  function observarIcones() {
    if (iconesOk) return;
    var b = document.getElementById("record-btn");
    if (!b) return;
    iconesOk = true;
    try {
      new MutationObserver(function () { trocarIcones(); }).observe(b, { childList: true, characterData: true, subtree: true });
    } catch (e) {}
  }

  function iniciar() {
    ciclo();
    carregarExtra();
    observarTopo();
    observarIcones();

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
      observarIcones();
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
