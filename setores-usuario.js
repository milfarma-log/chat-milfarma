/* =========================================================
   LOGDIS | setor do usuario no Painel do Administrador
   Troca a lista fixa de setores do formulario "Criar Conta"
   (index.html) por: Ressuprimento (Manhã), Ressuprimento
   (Tarde), Checkout, Picking, Recebimento, Expedição.
   Ao criar a conta, grava o setor no perfil e coloca a pessoa
   automaticamente como membro da sala daquele setor.
   ========================================================= */
(function () {
  "use strict";

  var SETORES = [
    ["geral", "Geral"],
    ["ressuprimento_manha", "Ressuprimento (Manhã)"],
    ["ressuprimento_tarde", "Ressuprimento (Tarde)"],
    ["checkout", "Checkout"],
    ["picking", "Picking"],
    ["recebimento", "Recebimento"],
    ["expedicao", "Expedição"]
  ];

  var TURNOS = ["manha", "tarde", "noite"];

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

  function refUsuarios() {
    try { if (window.usersRef) return window.usersRef; } catch (e) {}
    try { if (typeof usersRef !== "undefined" && usersRef) return usersRef; } catch (e) {}
    var d = db();
    return d ? d.ref("usuarios") : null;
  }

  function usuarios() {
    try { if (window.allUsers) return window.allUsers; } catch (e) {}
    try { if (typeof allUsers !== "undefined" && allUsers) return allUsers; } catch (e) {}
    return {};
  }

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function partesDoSetor(valor) {
    var v = norm(valor).replace(/\s+/g, "_");
    for (var i = 0; i < TURNOS.length; i++) {
      var t = TURNOS[i];
      if (v.length > t.length + 1 && v.slice(-t.length) === t && v.charAt(v.length - t.length - 1) === "_") {
        return { base: v.slice(0, v.length - t.length - 1), turno: t };
      }
    }
    return { base: v, turno: "" };
  }

  /* ---------- lista de setores ---------- */
  function montar(sel, comTodos) {
    if (!sel) return;
    var atual = sel.value;
    sel.innerHTML = "";

    if (comTodos) {
      var g = document.createElement("option");
      g.value = "geral";
      g.textContent = "Setor: Geral";
      sel.appendChild(g);
    } else {
      var v = document.createElement("option");
      v.value = "";
      v.textContent = "Setor: todos";
      sel.appendChild(v);
    }

    SETORES.forEach(function (s) {
      if (s[0] === "geral") return;
      var o = document.createElement("option");
      o.value = s[0];
      o.textContent = s[1];
      sel.appendChild(o);
    });

    if (comTodos) {
      var t = document.createElement("option");
      t.value = "todos";
      t.textContent = "Todos os setores (supervisor)";
      sel.appendChild(t);
    }

    if (atual && sel.querySelector('option[value="' + atual + '"]')) sel.value = atual;
  }

  function aplicar() {
    var u = document.getElementById("new-setor");
    if (u && u.dataset.suOk !== "1") { montar(u, true); u.dataset.suOk = "1"; }
    var r = document.getElementById("new-room-setor");
    if (r && r.dataset.suOk !== "1") { montar(r, false); r.dataset.suOk = "1"; }
  }

  /* ---------- vinculos ---------- */
  function salvarSetorNoUsuario(nome, setor) {
    var ref = refUsuarios();
    if (!ref || !nome) return;
    try { ref.child(nome).update({ setor: setor }); } catch (e) {}
  }

  function vincularSala(nome, setor) {
    var ref = refSalas();
    if (!ref || !nome) return;

    var p = partesDoSetor(setor);
    if (!p.base || p.base === "geral" || p.base === "todos") return;

    ref.once("value").then(function (snap) {
      var data = snap.val() || {};
      Object.keys(data).forEach(function (k) {
        var r = data[k] || {};
        if (!r.name || r.dm) return;
        if (norm(r.setor) !== p.base) return;

        var turnoSala = norm(r.turno || "");
        if (p.turno && turnoSala && turnoSala !== p.turno) return;

        try { ref.child(k).child("members").child(nome).set(true); } catch (e) {}
      });
    }).catch(function () {});
  }

  /* ---------- ao criar a conta, entra na sala do setor ---------- */
  function acompanhar(nome, setor) {
    var tentativas = 0;
    var relogio = setInterval(function () {
      tentativas++;
      if (tentativas > 80) { clearInterval(relogio); return; }
      var mapa = usuarios();
      if (!mapa || !mapa[nome]) return;
      clearInterval(relogio);
      salvarSetorNoUsuario(nome, setor);
      vincularSala(nome, setor);
    }, 400);
  }

  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("#create-user-btn") : null;
    if (!b) return;

    var nEl = document.getElementById("new-username");
    var sEl = document.getElementById("new-setor");
    if (!nEl || !sEl) return;

    var nome = String(nEl.value || "").trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    var setor = sEl.value;
    if (!nome || !setor) return;

    acompanhar(nome, setor);
  }, true);

  function iniciar() {
    aplicar();
    setInterval(aplicar, 1200);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.setoresDoUsuario = SETORES;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
