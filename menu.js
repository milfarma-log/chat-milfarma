/* =========================================================
   LOGDIS | menu de tres pontos
   No celular (coletor) o cabecalho tem overflow-x:auto e
   recorta o menu, que e filho de .header-actions. Aqui o
   menu e movido para o body e posicionado em position:fixed
   logo abaixo do botao.
   ========================================================= */
(function () {
  "use strict";

  var posicionado = false;

  function botao() { return document.getElementById("logdis-menu-btn"); }
  function menu() { return document.getElementById("logdis-menu"); }

  function moverMenu() {
    var m = menu();
    if (!m) return;
    if (m.parentNode !== document.body) {
      document.body.appendChild(m);
      posicionado = false;
    }
  }

  function estilos() {
    if (document.getElementById("menu-css")) return;
    var st = document.createElement("style");
    st.id = "menu-css";
    st.textContent = [
      "#logdis-menu{position:fixed !important;top:auto;right:8px;left:auto;z-index:900 !important;max-height:min(70vh,520px);overflow-y:auto;}",
      "#logdis-menu.open{display:flex !important;}",
      "@media (max-width:700px){#logdis-menu{min-width:210px;max-width:calc(100vw - 16px);}}"
    ].join("");
    document.head.appendChild(st);
  }

  function posicionar() {
    var b = botao();
    var m = menu();
    if (!b || !m) return;

    var r = b.getBoundingClientRect();
    var largura = Math.min(m.offsetWidth || 220, window.innerWidth - 16);

    var direita = window.innerWidth - r.right;
    if (direita < 8) direita = 8;
    if (r.right - largura < 8) direita = Math.max(8, window.innerWidth - largura - 8);

    m.style.position = "fixed";
    m.style.right = direita + "px";
    m.style.left = "auto";
    m.style.top = (r.bottom + 8) + "px";

    /* se nao couber embaixo, abre para cima */
    var altura = m.offsetHeight || 0;
    if (altura && (r.bottom + 8 + altura) > window.innerHeight - 8) {
      var cima = r.top - 8 - altura;
      m.style.top = Math.max(8, cima) + "px";
    }
    posicionado = true;
  }

  function abrir() {
    moverMenu();
    estilos();
    posicionar();
  }

  function ligarBotao() {
    var b = botao();
    if (!b || b.dataset.menuFix === "1") return;
    b.dataset.menuFix = "1";
    b.addEventListener("click", function () {
      setTimeout(abrir, 0);
    });
  }

  function ciclo() {
    moverMenu();
    estilos();
    ligarBotao();
    var m = menu();
    if (m && m.classList.contains("open")) posicionar();
  }

  function iniciar() {
    ciclo();
    window.addEventListener("resize", function () {
      var m = menu();
      if (m && m.classList.contains("open")) posicionar();
    });
    document.addEventListener("scroll", function () {
      var m = menu();
      if (m && m.classList.contains("open")) posicionar();
    }, true);
    setInterval(ciclo, 1200);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.reposicionarMenu = posicionar;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
