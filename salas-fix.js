/* =========================================================
   LOGDIS | corretor de título de sala
   v2: intercepta selectRoom(id) sem nome e corrige o título
   v3: o esconder da lista agora só mexe no que ELE escondeu
   (dataset.fixOculta). Antes ele desfazia o "esconder Geral"
   do salas.js, e o item piscava aparecendo e sumindo.
   ========================================================= */
(function () {
  "use strict";

  var mapa = {};
  var assinado = false;
  var cicloAgendado = false;
  var selectGuardado = false;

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

  function ehAdmin(nome) {
    var alvo = String(nome || "").toLowerCase();
    var g = usuariosGlobais();
    var achou = false;
    Object.keys(g).forEach(function (k) {
      if (String(k).toLowerCase() === alvo) {
        if (String((g[k] || {}).role || "").toLowerCase() === "admin") achou = true;
      }
    });
    return achou;
  }

  function capitalizar(s) {
    return String(s || "").replace(/(^|[\s\-'.])([a-z\u00e0-\u00ff])/g, function (m, p, c) {
      return p + c.toUpperCase();
    });
  }

  /* nome de exibição da sala: name, ou os participantes se for DM */
  function nomeDe(id) {
    if (id === "geral") return "Geral";
    var r = mapa[id];
    if (!r) return "";
    var n = String(r.name || "").trim();
    if (n) return capitalizar(n);

    if (r.dm) {
      var eu = String((usuario() || {}).username || "").toLowerCase();
      var ms = Object.keys(r.members || {}).filter(function (u) {
        return (r.members || {})[u] && String(u).toLowerCase() !== eu && !ehAdmin(u);
      });
      if (ms.length) return capitalizar(ms.join(" e "));
    }
    return "Sala";
  }

  function salaSemNome(id) {
    var r = mapa[id];
    if (!r) return false;
    if (String(r.name || "").trim()) return false;
    return !r.dm;
  }

  /* ---------- selectRoom: completa o nome quando vier vazio ---------- */
  function guardarSelect() {
    if (selectGuardado) return;
    if (typeof window.selectRoom !== "function") return;
    selectGuardado = true;

    var orig = window.selectRoom;
    window.selectRoom = function (id, nome) {
      var n = String(nome || "").trim();
      if (!n || n.toLowerCase() === "undefined") {
        n = nomeDe(String(id || ""));
      }
      return orig.call(this, id, n || "Sala");
    };
  }

  /* ---------- título do chat ---------- */
  function corrigirTitulo() {
    var topo = document.getElementById("current-room-name");
    if (!topo) return;

    var txt = String(topo.textContent || "").trim();
    if (txt.toLowerCase().indexOf("undefined") === -1) return;

    var id = "";
    try { id = String(window.currentRoomId || currentRoomId || ""); } catch (e) {}
    if (!id) return;

    var nome = nomeDe(id);
    if (nome) topo.textContent = "\uD83D\uDCAC " + nome;
  }

  /* ---------- esconder sala sem nome na lista ---------- */
  function idDoItem(item) {
    if (item.dataset.room) return item.dataset.room;
    if (item.dataset.id) return item.dataset.id;
    var oc = item.getAttribute("onclick") || "";
    var m = oc.match(/['\"]([^'\"]+)['\"]/);
    if (m) return m[1];
    return "";
  }

  function esconderSemNome() {
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      /* quem já foi escondido por outro script (ex.: "Geral" pelo salas.js) fica como está */
      if (item.dataset.escondida === "1" && item.dataset.fixOculta !== "1") return;

      var id = idDoItem(item);
      var txt = String(item.textContent || "").toLowerCase();
      var invalido = (id && salaSemNome(id)) || txt.indexOf("undefined") !== -1;

      if (invalido) {
        item.style.display = "none";
        item.dataset.fixOculta = "1";
        item.setAttribute("aria-hidden", "true");
      } else if (item.dataset.fixOculta === "1") {
        item.style.display = "";
        delete item.dataset.fixOculta;
        item.removeAttribute("aria-hidden");
      }
    });
  }

  function ciclo() {
    guardarSelect();
    corrigirTitulo();
    esconderSemNome();
  }

  function agendar() {
    if (cicloAgendado) return;
    cicloAgendado = true;
    setTimeout(function () { cicloAgendado = false; ciclo(); }, 120);
  }

  function assinar() {
    if (assinado) return;
    var ref = refSalas();
    if (!ref) return;
    assinado = true;

    try {
      ref.on("value", function (snap) {
        var dados = snap.val() || {};
        mapa = {};
        Object.keys(dados).forEach(function (k) {
          var r = dados[k] || {};
          mapa[k] = { name: r.name || "", dm: Boolean(r.dm), members: r.members || {} };
        });
        agendar();
      });
    } catch (e) { assinado = false; }
  }

  function iniciar() {
    ciclo();
    assinar();

    ["room-list", "current-room-name", "messages"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      try { new MutationObserver(agendar).observe(el, { childList: true, subtree: true, characterData: true }); } catch (e) {}
    });

    setInterval(ciclo, 1200);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.nomeDaSala = nomeDe;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
