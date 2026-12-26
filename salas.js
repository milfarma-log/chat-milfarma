/* =========================================================
   LOGDIS | salas de setor
   Remove a sala Geral e cria as salas de setor:
   Ressuprimento (Manha), Ressuprimento (Tarde),
   Checkout Picking, Recebimento e Expedicao.
   Roda so para administrador; os demais apenas deixam de
   ver a sala Geral na lista.
   ========================================================= */
(function () {
  "use strict";

  var ALVOS = [
    { nome: "Ressuprimento (Manhã)", setor: "ressuprimento", turno: "manha" },
    { nome: "Ressuprimento (Tarde)", setor: "ressuprimento", turno: "tarde" },
    { nome: "Checkout Picking", setor: "picking", turno: "" },
    { nome: "Recebimento", setor: "recebimento", turno: "" },
    { nome: "Expedição", setor: "expedicao", turno: "" }
  ];

  var feito = false;
  var indoParaSala = false;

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

  function ehAdmin(u) {
    return !!u && String(u.role || "").toLowerCase() === "admin";
  }

  /* ---------- esconde a sala Geral na lista ---------- */
  function esconderGeral() {
    var lista = document.getElementById("room-list");
    if (!lista) return;
    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      var t = norm(item.textContent);
      if (t === "geral" || item.dataset.room === "geral") {
        item.style.display = "none";
        item.dataset.escondida = "1";
      }
    });
  }

  /* ---------- se estiver na Geral, vai para a primeira sala de setor ---------- */
  function sairDaGeral(ids) {
    if (indoParaSala) return;
    var atual = "";
    try { atual = String(window.currentRoomId || currentRoomId || ""); } catch (e) {}
    var nomeTopo = "";
    var topo = document.getElementById("current-room-name");
    if (topo) nomeTopo = norm(topo.textContent);

    var naGeral = (atual === "geral") || (nomeTopo === "geral");
    if (!naGeral) return;
    if (!ids.length) return;

    indoParaSala = true;
    try {
      if (typeof window.selectRoom === "function") window.selectRoom(ids[0]);
    } catch (e) {}
    setTimeout(function () { indoParaSala = false; }, 1500);
  }

  /* ---------- remove a Geral e cria as salas de setor ---------- */
  function garantir() {
    var d = db();
    var u = usuario();
    var ref = refSalas();
    if (!d || !u || !ref) return;
    if (feito) return;
    feito = true;

    ref.once("value").then(function (snap) {
      var data = snap.val() || {};
      var porNome = {};

      Object.keys(data).forEach(function (k) {
        var r = data[k] || {};
        var n = norm(r.name);
        if (n) porNome[n] = k;
      });

      /* remove a sala Geral */
      Object.keys(data).forEach(function (k) {
        var r = data[k] || {};
        if (norm(r.name) === "geral" || k === "geral") {
          try { ref.child(k).remove(); } catch (e) {}
        }
      });

      /* cria as salas de setor que ainda nao existem */
      if (ehAdmin(u)) {
        ALVOS.forEach(function (a) {
          if (porNome[norm(a.nome)]) return;
          var novo = ref.push();
          var membros = {};
          membros[u.username] = true;
          novo.set({
            name: a.nome,
            setor: a.setor,
            turno: a.turno,
            members: membros,
            createdBy: u.username,
            createdByRole: u.role,
            createdAt: firebase.database.ServerValue.TIMESTAMP
          });
        });
      }

      setTimeout(function () {
        ref.once("value").then(function (s2) {
          var d2 = s2.val() || {};
          var ids = [];
          ALVOS.forEach(function (a) {
            Object.keys(d2).forEach(function (k) {
              var r = d2[k] || {};
              if (norm(r.name) === norm(a.nome)) ids.push(k);
            });
          });
          esconderGeral();
          sairDaGeral(ids);
        });
      }, 900);
    }).catch(function () { feito = false; });
  }

  function iniciar() {
    esconderGeral();
    garantir();

    var lista = document.getElementById("room-list");
    if (lista) {
      new MutationObserver(esconderGeral).observe(lista, { childList: true, subtree: true });
    }

    setInterval(function () {
      esconderGeral();
      if (!feito) garantir();
    }, 2000);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.salasDeSetor = ALVOS;
  window.LOGDIS.criarSalasDeSetor = garantir;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
