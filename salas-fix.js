/* =========================================================
   LOGDIS | corretor de sala
   v6: identifica a sala pelo nome e vence o dataset.txt do salas.js
   v7: contador com fallback -
         1) membros + online do setor da sala
         2) se zero: online SEM setor definido
         3) se ainda zero: todos os online (nao-admin)
       e diagContadores() devolve TEXTO pronto.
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

  /* ---------- identificar a sala de um item da lista ---------- */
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

  /* ---------- contagem on/membros ---------- */
  function nomesOnline() {
    var on = onlineGlobais() || {};
    var out = {};
    Object.keys(on).forEach(function (k) {
      var n = String((on[k] || {}).username || k).toLowerCase();
      out[n] = true;
    });
    return out;
  }

  function contagemSala(id) {
    var r = mapa[id];
    if (!r) return null;

    var on = onlineGlobais() || {};
    var users = usuariosGlobais() || {};
    var setorSala = setorNorm(r.setor || "");
    var turmaSala = norm(r.turno || "");
    var online = nomesOnline();

    var membros = Object.keys(r.members || {}).filter(function (u) {
      return (r.members || {})[u] && !ehAdmin(u);
    });

    var lista = [];
    var vistos = {};

    function add(nome) {
      var n = String(nome || "").trim();
      if (!n) return;
      var low = n.toLowerCase();
      if (vistos[low] || ehAdmin(n)) return;
      vistos[low] = true;
      lista.push(n);
    }

    function dadosDe(nome) {
      var low = String(nome || "").toLowerCase();
      var u = users[nome] || users[low] || {};
      return { setor: setorNorm(u.setor || ""), turma: norm(u.turno || "") };
    }

    var onlineNomes = [];
    Object.keys(on).forEach(function (k) {
      var nome = String((on[k] || {}).username || k);
      if (!ehAdmin(nome)) onlineNomes.push(nome);
    });

    membros.forEach(add);

    /* 1) online do setor da sala */
    onlineNomes.forEach(function (nome) {
      if (vistos[String(nome).toLowerCase()]) return;
      var d = dadosDe(nome);
      if (setorSala) {
        if (d.setor !== setorSala) return;
        if (turmaSala && d.turma && turmaSala !== d.turma) return;
      } else {
        if (d.setor && d.setor !== "geral") return;
      }
      add(nome);
    });

    function contarOn() {
      return lista.filter(function (u) { return online[u.toLowerCase()]; }).length;
    }

    /* 2) ninguem casou o setor: entra quem esta online SEM setor */
    if (contarOn() === 0) {
      onlineNomes.forEach(function (nome) {
        if (vistos[String(nome).toLowerCase()]) return;
        var d = dadosDe(nome);
        if (!d.setor || d.setor === "geral") add(nome);
      });
    }

    /* 3) ultimo fallback: todos os online (nao-admin) */
    if (contarOn() === 0) {
      onlineNomes.forEach(add);
    }

    var onCount = contarOn();
    var onMembros = membros.filter(function (u) { return online[u.toLowerCase()]; }).length;

    return {
      on: onCount,
      total: lista.length,
      /* valor que o salas.js calcula sozinho (so membros) */
      txtSala: onMembros + "/" + membros.length
    };
  }

  function atualizarContadores() {
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      var id = resolverId(item);
      if (!id) return;
      var c = contagemSala(id);
      if (!c) return;

      var btn = item.querySelector(".sala-mem-btn");
      if (!btn) return;

      var txt = c.on + "/" + c.total;
      if (btn.dataset.fixTxt !== txt) {
        btn.dataset.fixTxt = txt;
        btn.innerHTML = "<b>" + c.on + "</b>/" + c.total;
      }
      btn.dataset.txt = c.txtSala;
    });
  }

  /* ---------- esconder sala sem nome na lista ---------- */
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

  /* diagnostico em TEXTO (o console mostra direto, sem objeto recolhido) */
  window.LOGDIS.diagContadores = function () {
    var out = [];
    var on = onlineGlobais() || {};
    var users = usuariosGlobais() || {};
    var chaves = Object.keys(on);

    out.push("ONLINE (" + chaves.length + "):");
    chaves.forEach(function (k) {
      var nome = String((on[k] || {}).username || k);
      var low = nome.toLowerCase();
      var u = users[nome] || users[low] || {};
      out.push("  " + nome + " | setor=" + (u.setor || "(vazio)") + " | turno=" + (u.turno || "(vazio)") + " | role=" + (u.role || "(vazio)"));
    });

    out.push("SALAS:");
    Object.keys(mapa).forEach(function (k) {
      var c = contagemSala(k);
      out.push("  " + (mapa[k].name || "(sem nome)") +
        " | setor=" + (mapa[k].setor || "(vazio)") +
        " | turno=" + (mapa[k].turno || "(vazio)") +
        " | membros=" + Object.keys(mapa[k].members || {}).length +
        " | contagem=" + (c ? c.on + "/" + c.total : "null"));
    });

    return out.join("\n");
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
