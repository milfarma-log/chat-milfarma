/* =========================================================
   LOGDIS | economia de banda
   Aba em segundo plano (celular bloqueado, aba escondida,
   outra janela na frente): desliga os ouvintes pesados e
   religa quando a pessoa volta.
   - tarefas_planilhas  (todas as ordens + itens)
   - ordens_encerradas
   - mensagens da sala aberta (limitToLast(100), com anexos)
   ========================================================= */
(function () {
  "use strict";

  var pausado = false;
  var ligado = false;

  function logado() {
    try { return typeof currentUser !== "undefined" && currentUser; } catch (e) { return false; }
  }

  function escondida() {
    try { return Boolean(document.hidden); } catch (e) { return false; }
  }

  function pausar() {
    if (pausado || !logado()) return;
    pausado = true;

    try { if (typeof tasksRef !== "undefined" && tasksRef) tasksRef.off(); } catch (e) {}
    try { if (typeof closedOrdersRef !== "undefined" && closedOrdersRef) closedOrdersRef.off(); } catch (e) {}
    try { if (typeof activeMsgListener !== "undefined" && activeMsgListener) activeMsgListener.off(); } catch (e) {}
    try { if (typeof historyRef !== "undefined" && historyRef) historyRef.off(); } catch (e) {}
  }

  function retomar() {
    if (!pausado) return;
    pausado = false;

    try { if (typeof listenTasks === "function") listenTasks(); } catch (e) {}
    try { if (typeof listenClosedOrders === "function") listenClosedOrders(); } catch (e) {}
    try {
      if (typeof selectRoom === "function" && typeof currentRoomId !== "undefined") {
        var nome = "";
        try { nome = (typeof currentRoomName !== "undefined" && currentRoomName) ? currentRoomName : ""; } catch (e) {}
        selectRoom(currentRoomId, nome);
      }
    } catch (e) {}
  }

  function conferir() {
    if (!logado()) return;
    if (escondida()) pausar();
    else retomar();
  }

  function iniciar() {
    if (ligado) return;
    ligado = true;
    document.addEventListener("visibilitychange", conferir);
    window.addEventListener("focus", conferir);
    window.addEventListener("blur", conferir);
    conferir();
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.pausarOuvintes = pausar;
  window.LOGDIS.retomarOuvintes = retomar;
  window.LOGDIS.economiaAtiva = function () { return pausado; };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
