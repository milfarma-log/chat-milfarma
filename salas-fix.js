/* =========================================================
   LOGDIS | corretor de sala
   v9: grava data-room em cada item da lista. O salas.js identifica
   a sala pelo data-room; sem ele o clique no + respondia
   "Nao foi possivel identificar a sala" e o modal de membros
   nao abria. Mantem titulo, selectRoom e esconder sala sem nome.
   ========================================================= */
(function () {
  "use strict";

  var mapa = {};
  var cicloAgendado = false;
  var selectGuardado = false;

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

  function salasGlobais() {
    try { if (typeof allRooms !== "undefined" && allRooms) return allRooms; } catch (e) {}
    try { if (window.allRooms) return window.allRooms; } catch (e) {}
    return {};
  }

  function norm(s) {
    return String(s || "").trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ");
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

  function idDoItem(item) {
    if (item.dataset.room) return item.dataset.room;
    if (item.dataset.id) return item.dataset.id;
    var oc = item.getAttribute("onclick") || "";
    var m = oc.match(/['\"]([^'\"]+)['\"]/);
    if (m) return m[1];
    return "";
  }

  function idPorNome(texto) {
    var t = norm(texto);
    if (!t) return "";
    var achou = "";
    var melhor = 0;
    Object.keys(mapa).forEach(function (k) {
      var n = norm(mapa[k].name);
      if (!n) return;
      if (t.indexOf(n) !== -1 && n.length > melhor) {
        melhor = n.length;
        achou = k;
      }
    });
    return achou;
  }

  function resolverId(item) {
    var id = idDoItem(item);
    if (id) return id;
    return idPorNome(item.textContent || "");
  }

  /* ---------- marca o item com o id da sala (o salas.js usa data-room) ---------- */
  function marcarItens() {
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      if (item.dataset.room) return;
      var id = resolverId(item);
      if (id) item.dataset.room = id;
    });
  }

  function esconderSemNome() {
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      if (item.dataset.escondida === "1" && item.dataset.fixOculta !== "1") return;

      var id = resolverId(item);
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

  function lerSalas() {
    var dados = salasGlobais() || {};
    var novo = {};
    Object.keys(dados).forEach(function (k) {
      var r = dados[k] || {};
      novo[k] = {
        name: r.name || "",
        dm: Boolean(r.dm),
        members: r.members || {}
      };
    });
    mapa = novo;
  }

  function ciclo() {
    lerSalas();
    guardarSelect();
    corrigirTitulo();
    marcarItens();
    esconderSemNome();
  }

  function agendar() {
    if (cicloAgendado) return;
    cicloAgendado = true;
    setTimeout(function () { cicloAgendado = false; ciclo(); }, 120);
  }

  function iniciar() {
    ciclo();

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
