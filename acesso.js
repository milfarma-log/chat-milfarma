/* =========================================================
   LOGDIS | Itens de conta bloqueados sem login
   Na tela de login o menu abria com "Gestão", "Trocar senha",
   "Quem esta online" e "Foto e efeito do avatar". Sem sessão
   esses itens nao podem aparecer nem responder ao clique.
   ========================================================= */
(function () {
  "use strict";

  var BLOQUEADOS = [
    "gestao",
    "trocar senha",
    "quem esta online",
    "quem esta on-line",
    "foto e efeito do avatar",
    "painel de gestao",
    "administracao"
  ];

  var NEGADOS = [];

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function usuario() {
    try {
      if (window.currentUser && (window.currentUser.username || window.currentUser.uid)) return window.currentUser;
    } catch (e) {}
    try {
      if (typeof currentUser !== "undefined" && currentUser && (currentUser.username || currentUser.uid)) return currentUser;
    } catch (e) {}
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) return firebase.auth().currentUser;
    } catch (e) {}
    return null;
  }

  function logado() {
    if (!usuario()) return false;
    var login = document.querySelector("#login-screen, #login, .login-screen, #auth-screen");
    if (login && login.offsetParent !== null) {
      var visivel = login.getBoundingClientRect().height > 0;
      if (visivel && !document.querySelector("#chat-screen:not([style*='none'])")) return false;
    }
    return true;
  }

  function estilos() {
    if (document.getElementById("acesso-css")) return;
    var st = document.createElement("style");
    st.id = "acesso-css";
    st.textContent = [
      ".acesso-bloqueado [id*='gestao' i],.acesso-bloqueado [class*='gestao' i]{display:none !important;}",
      ".acesso-bloqueado [id*='admin' i][role='dialog']{display:none !important;}"
    ].join("");
    document.head.appendChild(st);
  }

  function esconder(el, ocultar) {
    if (ocultar) {
      if (el.dataset.acessoOculto !== "1") {
        el.dataset.acessoOculto = "1";
        el.dataset.acessoDisplay = el.style.display || "";
      }
      if (el.style.display !== "none") el.style.display = "none";
    } else if (el.dataset.acessoOculto === "1") {
      el.style.display = el.dataset.acessoDisplay || "";
      delete el.dataset.acessoOculto;
      delete el.dataset.acessoDisplay;
    }
  }

  function ehAlvo(el) {
    if (!el || el.nodeType !== 1) return false;
    var txt = norm(el.textContent);
    if (!txt || txt.length > 45) return false;
    return BLOQUEADOS.indexOf(txt) !== -1;
  }

  function ciclo() {
    estilos();
    var livre = logado();
    document.documentElement.classList.toggle("acesso-bloqueado", !livre);

    var candidatos = document.querySelectorAll("button, a, li, [role='menuitem'], [class*='menu-item'], [class*='menuItem'], [class*='item']");
    for (var i = 0; i < candidatos.length; i++) {
      var el = candidatos[i];
      if (!ehAlvo(el)) continue;
      if (!livre && NEGADOS.indexOf(el) === -1) NEGADOS.push(el);
      esconder(el, !livre);
    }

    if (livre && NEGADOS.length) {
      NEGADOS.forEach(function (el) { esconder(el, false); });
      NEGADOS = [];
    }
  }

  document.addEventListener("click", function (e) {
    if (logado()) return;
    var el = e.target && e.target.closest ? e.target.closest("button, a, li, [role='menuitem'], [class*='item']") : null;
    if (el && ehAlvo(el)) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
  }, true);

  function iniciar() {
    ciclo();
    try {
      new MutationObserver(ciclo).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    setInterval(ciclo, 700);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.estaLogado = logado;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
