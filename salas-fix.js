/* =========================================================
   LOGDIS | corretor de sala
   v3: só esconde o que ele mesmo escondeu
   v4: lê allRooms sem ouvinte próprio
   v5: o contador on/membros passa a considerar TAMBÉM quem
   está online no setor da sala (antes só contava membros
   explícitos em members, e a conta teste aparecia 0/0).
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

  function onlineGlobais() {
    try { if (window.onlineData) return window.onlineData; } catch (e) {}
    try { if (typeof onlineData !== "undefined" && onlineData) return onlineData; } catch (e) {}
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

  function setorNorm(v) {
    return norm(v).replace(/\s+/g, "_");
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

  /* ---------- contador on/membros ---------- */
  function idDoItem(item) {
    if (item.dataset.room) return item.dataset.room;
    if (item.dataset.id) return item.dataset.id;
    var oc = item.getAttribute("onclick") || "";
    var m = oc.match(/['\"]([^'\"]+)['\"]/);
    if (m) return m[1];
    return "";
  }

  function contagemSala(id, item) {
    var r = mapa[id];
    if (!r) return null;

    var membros = Object.keys(r.members || {}).filter(function (u) {
      return (r.members || {})[u] && !ehAdmin(u);
    });

    var on = onlineGlobais() || {};
    var users = usuariosGlobais() || {};
    var setorSala = setorNorm(r.setor || "");
    var turmaSala = norm(r.turno || "");

    var lista = membros.slice();
    Object.keys(on).forEach(function (k) {
      var nome = String((on[k] || {}).username || k);
      if (ehAdmin(nome)) return;
      if (lista.some(function (u) { return u.toLowerCase() === nome.toLowerCase(); })) return;

      if (!setorSala) return;
      var u = users[nome] || users[nome.toLowerCase()] || {};
      var setorU = setorNorm(u.setor || "");
      if (!setorU || setorU !== setorSala) return;

      var turmaU = norm(u.turno || "");
      if (turmaSala && turmaU && turmaSala !== turmaU) return;

      lista.push(nome);
    });

    var onlineCount = lista.filter(function (u) {
      return Object.keys(on).some(function (k) {
        var nome = String((on[k] || {}).username || k);
        return nome.toLowerCase() === u.toLowerCase();
      });
    }).length;

    return { on: onlineCount, total: lista.length };
  }

  function atualizarContadores() {
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      var id = idDoItem(item);
      if (!id) return;
      var c = contagemSala(id, item);
      if (!c) return;

      var btn = item.querySelector(".sala-mem-btn");
      if (!btn) return;
      var txt = c.on + "/" + c.total;
      if (btn.dataset.txt === txt) return;
      btn.dataset.txt = txt;
      btn.innerHTML = '<b>' + c.on + '</b>/' + c.total;
    });
  }

  /* ---------- esconder sala sem nome na lista ---------- */
  function esconderSemNome() {
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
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

  function lerSalas() {
    var dados = salasGlobais() || {};
    var novo = {};
    Object.keys(dados).forEach(function (k) {
      var r = dados[k] || {};
      novo[k] = {
        name: r.name || "",
        dm: Boolean(r.dm),
        members: r.members || {},
        setor: r.setor || "",
        turno: r.turno || ""
      };
    });
    mapa = novo;
  }

  function ciclo() {
    lerSalas();
    guardarSelect();
    corrigirTitulo();
    esconderSemNome();
    atualizarContadores();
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
