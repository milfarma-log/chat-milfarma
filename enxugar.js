/* =========================================================
   LOGDIS | enxugar banda
   v1.1: teste de autorizacao — nenhuma mudanca de comportamento.
   v1:
   - limita a leitura de mensagens da sala a 50 itens
     (o index pede 100; cada mensagem pode trazer anexo em
     base64, e o historico inteiro e rebaixado a cada carga);
   - comprime imagens com mais forca antes de enviar
     (800px, qualidade 0.6, em vez de 1024px / 0.72).
   ========================================================= */
(function () {
  "use strict";

  var LIMITE_MSGS = 50;
  var MAX_DIM = 800;
  var QUALIDADE = 0.6;

  /* ---------- limita o limitToLast das consultas ---------- */
  function limitarHistorico() {
    try {
      if (typeof firebase === "undefined" || !firebase.database) return false;
      var proto = firebase.database.Reference && firebase.database.Reference.prototype;
      if (!proto || typeof proto.limitToLast !== "function") return false;
      if (proto.__logdisLimite) return true;

      var orig = proto.limitToLast;
      proto.limitToLast = function (n) {
        var pedido = Number(n) || LIMITE_MSGS;
        var alvo = Math.min(pedido, LIMITE_MSGS);
        return orig.call(this, alvo);
      };
      proto.__logdisLimite = true;
      return true;
    } catch (e) { return false; }
  }

  /* ---------- comprime imagem com mais forca ---------- */
  function comprimir(file, callback) {
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var w = img.width;
        var h = img.height;
        if (w > MAX_DIM || h > MAX_DIM) {
          if (w > h) { h = Math.round((h * MAX_DIM) / w); w = MAX_DIM; }
          else { w = Math.round((w * MAX_DIM) / h); h = MAX_DIM; }
        }
        var canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        callback(canvas.toDataURL("image/jpeg", QUALIDADE));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function trocarCompressor() {
    try {
      if (typeof window.compressImage !== "function") return false;
      if (window.compressImage.__logdisEnxuto) return true;
      comprimir.__logdisEnxuto = true;
      window.compressImage = comprimir;
      return true;
    } catch (e) { return false; }
  }

  function iniciar() {
    /* o firebase pode carregar depois desta camada em alguns casos */
    if (!limitarHistorico()) {
      var tentativas = 0;
      var t = setInterval(function () {
        tentativas++;
        if (limitarHistorico() || tentativas > 40) clearInterval(t);
      }, 250);
    }
    trocarCompressor();
    setTimeout(trocarCompressor, 800);
    setTimeout(trocarCompressor, 2500);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.limiteMensagens = LIMITE_MSGS;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
