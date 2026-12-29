/* =========================================================
   LOGDIS | Planilhas restrito ao setor Ressuprimento
   v2: o botao "Planilhas" aparece para quem e do setor
   Ressuprimento E TAMBEM para admin e supervisor. A lista de
   destinatarios continua mostrando apenas usuarios do
   Ressuprimento.
   ========================================================= */
(function () {
  "use strict";

  var mapa = {};
  var idx = {};
  var assinado = false;

  function db() {
    try {
      if (typeof firebase !== "undefined" && firebase.database) return firebase.database();
    } catch (e) {}
    return null;
  }

  function refUsuarios() {
    try { if (window.usersRef) return window.usersRef; } catch (e) {}
    try { if (typeof usersRef !== "undefined" && usersRef) return usersRef; } catch (e) {}
    var d = db();
    return d ? d.ref("usuarios") : null;
  }

  function usuario() {
    try {
      if (window.currentUser) return window.currentUser;
      if (typeof currentUser !== "undefined" && currentUser) return currentUser;
    } catch (e) {}
    return null;
  }

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function ehRessuprimento(s) {
    return norm(s).indexOf("ressuprimento") !== -1;
  }

  function montarMapa(d) {
    mapa = {};
    idx = {};
    Object.keys(d || {}).forEach(function (k) {
      var v = d[k] || {};
      mapa[k] = {
        setor: String(v.setor || ""),
        exib: String(v.displayName || v.nomeExibicao || "").trim(),
        role: String(v.role || "")
      };
      idx[String(k).toLowerCase()] = k;
    });
  }

  function setorDe(nome) {
    var k = idx[String(nome || "").toLowerCase()];
    if (k) return mapa[k].setor;
    try {
      var m = window.allUsers || (typeof allUsers !== "undefined" ? allUsers : null);
      if (m && m[nome]) return String(m[nome].setor || "");
    } catch (e) {}
    return null;
  }

  function cargoDe(nome) {
    var k = idx[String(nome || "").toLowerCase()];
    if (k) return mapa[k].role;
    try {
      var m = window.allUsers || (typeof allUsers !== "undefined" ? allUsers : null);
      if (m && m[nome]) return String(m[nome].role || "");
    } catch (e) {}
    return "";
  }

  function podeUsar() {
    var u = usuario();
    if (!u) return false;
    var cargo = String(u.role || cargoDe(u.username) || "").toLowerCase();
    if (cargo === "admin" || cargo === "supervisor") return true;
    var s = setorDe(u.username);
    if (s === null) return false;
    return ehRessuprimento(s);
  }

  function esconderBotao() {
    var b = document.getElementById("sheets-btn");
    if (!b) return;
    var alvo = podeUsar() ? "inline-block" : "none";
    if (b.style.display !== alvo) b.style.display = alvo;
    if (alvo === "none") {
      var modal = document.getElementById("sheets-modal");
      if (modal && modal.classList.contains("open")) modal.classList.remove("open");
    }
  }

  function listaRessuprimento() {
    var lista = [];
    Object.keys(mapa).forEach(function (k) {
      if (ehRessuprimento(mapa[k].setor)) lista.push(k);
    });
    return lista.sort(function (a, b) { return a.localeCompare(b); });
  }

  function rotulo(k) {
    var m = mapa[k] || {};
    var nome = m.exib || k;
    return m.role ? nome + " (" + m.role + ")" : nome;
  }

  function aplicarSelect(sel, itens) {
    var atual = sel.value;
    var iguais = sel.options.length === itens.length;
    if (iguais) {
      for (var i = 0; i < itens.length; i++) {
        if (sel.options[i].value !== itens[i].v || sel.options[i].textContent !== itens[i].t) {
          iguais = false;
          break;
        }
      }
    }
    if (iguais) return;

    sel.innerHTML = "";
    itens.forEach(function (it) {
      var o = document.createElement("option");
      o.value = it.v;
      o.textContent = it.t;
      sel.appendChild(o);
    });
    if (atual && Array.prototype.some.call(sel.options, function (o) { return o.value === atual; })) {
      sel.value = atual;
    }
  }

  function filtrarAlvo() {
    var sel = document.querySelector('select[id*="target-user" i]');
    if (!sel) return;
    var itens = [{ v: "", t: "Escolha um usuário do Ressuprimento" }];
    listaRessuprimento().forEach(function (k) { itens.push({ v: k, t: rotulo(k) }); });
    aplicarSelect(sel, itens);
  }

  function filtrarDestinatario() {
    var sel = document.getElementById("task-user-filter");
    if (!sel) return;
    var itens = [
      { v: "", t: "Todos os utilizadores (destinatários)" },
      { v: "__ALL__", t: "Enviado para: Todos" }
    ];
    listaRessuprimento().forEach(function (k) { itens.push({ v: k, t: rotulo(k) }); });
    aplicarSelect(sel, itens);
  }

  function ciclo() {
    assinar();
    esconderBotao();
    filtrarAlvo();
    filtrarDestinatario();
  }

  function assinar() {
    if (assinado || !usuario()) return;
    var ref = refUsuarios();
    if (!ref) return;
    assinado = true;
    try {
      ref.on("value", function (snap) {
        montarMapa(snap.val() || {});
        ciclo();
      });
    } catch (e) { assinado = false; }
  }

  function iniciar() {
    ciclo();
    assinar();

    var btn = document.getElementById("sheets-btn");
    if (btn) {
      try { new MutationObserver(ciclo).observe(btn, { attributes: true, attributeFilter: ["style"] }); } catch (e) {}
    }

    setInterval(ciclo, 800);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.planilhasPermitidas = podeUsar;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
