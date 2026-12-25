/* =========================================================
   LOGDIS | aplica os efeitos de anel (efeitos.css) no avatar
   ========================================================= */
(function () {
  "use strict";

  var MASCARA = [2, 3, 4, 5, 9, 10, 13, 14, 19, 20, 22, 23, 26, 27, 30, 46, 47, 48];
  var POR_CARGO = { admin: 1, lider: 10, supervisor: 46, pc: 22, coletor: 27 };
  var CHAVE = "chat_efeito_avatar";
  var forcar = null;

  function salvo() {
    try {
      var v = localStorage.getItem(CHAVE);
      return v ? parseInt(v, 10) : null;
    } catch (e) { return null; }
  }

  function corDe(el) {
    var bg = el.style.background || el.style.backgroundColor || "";
    if (!bg) return "";
    if (bg.charAt(0) === "#" || bg.indexOf("rgb") === 0) return bg;
    return "";
  }

  function cargoDe(el) {
    if (!el.closest) return "";
    var meta = el.closest(".msg-meta");
    if (!meta) return "";
    var tag = meta.querySelector(".role-tag");
    return tag ? tag.textContent.trim().toLowerCase() : "";
  }

  function aplicar(el) {
    var n = forcar || salvo() || POR_CARGO[cargoDe(el)] || 1;
    if (el.dataset.fx === String(n)) return;
    el.classList.remove("fx-m");
    for (var i = 1; i <= 50; i++) el.classList.remove("fx-" + i);
    el.classList.add("fx-" + n);
    if (MASCARA.indexOf(n) !== -1) el.classList.add("fx-m");
    el.dataset.fx = String(n);
    var cor = corDe(el);
    if (cor) el.style.setProperty("--c", cor);
  }

  function decorar() {
    document.querySelectorAll(".avatar-iniciais").forEach(aplicar);
  }

  function iniciar() {
    decorar();
    var box = document.getElementById("messages");
    if (box) {
      new MutationObserver(decorar).observe(box, { childList: true, subtree: true });
    }
    setTimeout(decorar, 800);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.setEfeito = function (n) {
    n = parseInt(n, 10);
    if (!(n >= 1 && n <= 50)) return false;
    forcar = n;
    try { localStorage.setItem(CHAVE, String(n)); } catch (e) {}
    decorar();
    return true;
  };
  window.LOGDIS.limparEfeito = function () {
    forcar = null;
    try { localStorage.removeItem(CHAVE); } catch (e) {}
    decorar();
  };
  window.LOGDIS.listaEfeitos = function () {
    var nomes = ["Pulso radial", "Arco único", "Arcos opostos", "Três arcos", "Pontilhado andando", "Espessura pulsante", "Encolher e voltar", "Anel duplo", "Setores piscando", "Faixa clara", "Tremor de contorno", "Contorno orgânico", "Arco de 300 graus", "Falhas girando", "Duas cores", "Espessura em degraus", "Brilho interno", "Aura externa", "Degradê diagonal", "Oito traços", "Feixe diagonal", "Reflexo girando", "Luzes opostas", "Neon falhando", "Flash duplo", "Canto iluminado", "Luz com cauda", "Scanner horizontal", "Scanner vertical", "Luz quicando", "Pêndulo", "Flutuação", "Respiração", "Inclinação 3D", "Vira ao contrário", "Tremor de entrada", "Zoom de foco", "Salto", "Vibração sutil", "Órbita", "Holograma", "Chuva de pixels", "Ruído", "Glitch", "Estática de TV", "Radar", "Eclipse", "Anel de energia", "Partículas orbitando", "Sinal de notificação"];
    return nomes;
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
