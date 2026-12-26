/* =========================================================
   LOGDIS | modo leve
   v2: tira o content-visibility das mensagens. Ele aplica
   contain:paint e recortava o avatar, que fica posicionado
   fora da bolha (left:-54px). Sem ele o avatar volta a
   aparecer. O modo leve segue pausando as animacoes.
   ========================================================= */
(function () {
  "use strict";

  var LIMITE_MSGS = 18;
  var timer = null;

  function css() {
    if (document.getElementById("leve-css")) return;
    var st = document.createElement("style");
    st.id = "leve-css";
    st.textContent = [
      ".msg{overflow:visible !important;}",
      "body.modo-leve .avatar-iniciais,",
      "body.modo-leve .avatar-iniciais::before,",
      "body.modo-leve .avatar-iniciais::after{animation:none !important;}",
      "body.modo-leve .avatar-iniciais::before,",
      "body.modo-leve .avatar-iniciais::after{display:none;}",
      "body.modo-leve .avatar-iniciais{box-shadow:none !important;}",
      "#room-list .room-item[data-escondida='1']{display:none !important;}"
    ].join("");
    document.head.appendChild(st);
  }

  function contarMensagens() {
    var box = document.getElementById("messages");
    if (!box) return 0;
    return box.querySelectorAll(".msg").length;
  }

  function decidir() {
    var oculta = !!document.hidden;
    var muitas = contarMensagens() > LIMITE_MSGS;
    document.body.classList.toggle("modo-leve", oculta || muitas);
  }

  function agendar() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      decidir();
    }, 250);
  }

  function iniciar() {
    css();
    decidir();

    document.addEventListener("visibilitychange", decidir);

    var box = document.getElementById("messages");
    if (box) {
      new MutationObserver(agendar).observe(box, { childList: true });
    }

    setInterval(decidir, 8000);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.modoLeve = decidir;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
