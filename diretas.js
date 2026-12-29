/* =========================================================
   LOGDIS | conversa direta entre pessoas
   v2: botao X na conversa direta para encerrar ela quando
   quiser (apaga a sala, as mensagens e o historico).
   ========================================================= */
(function () {
  "use strict";

  var dmIndex = {};
  var nomesDm = {};
  var idPorNomeDm = {};
  var inscrito = false;
  var cicloAgendado = false;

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

  function podeIniciar() {
    var u = usuario();
    if (!u) return false;
    var r = String(u.role || "").toLowerCase();
    return r === "admin" || r === "supervisor" || r === "lider";
  }

  function avisar(msg, tipo) {
    try {
      if (window.LOGDIS && typeof window.LOGDIS.toast === "function") {
        window.LOGDIS.toast(msg, tipo);
        return;
      }
    } catch (e) {}
    console.log(msg);
  }

  function chaveDe(a, b) {
    return [String(a).toLowerCase(), String(b).toLowerCase()].sort().join("__");
  }

  function soNome(txt) {
    return String(txt || "")
      .replace(/\(voc[eê]\)/i, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ---------- estilos ---------- */
  function estilos() {
    if (document.getElementById("diretas-css")) return;
    var st = document.createElement("style");
    st.id = "diretas-css";
    st.textContent = [
      ".online-user-item.dm-clique,.user-row.dm-clique{cursor:pointer;}",
      ".dm-btn{width:26px;height:26px;flex:0 0 26px;border-radius:8px;border:1px solid rgba(45,212,167,.4);background:rgba(45,212,167,.14);color:#b9f7e6;display:inline-flex;align-items:center;justify-content:center;padding:0;cursor:pointer;margin-left:6px;}",
      ".dm-btn:hover{background:rgba(45,212,167,.3);border-color:#2dd4a7;}",
      ".dm-btn svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}",
      "#room-list .room-item[data-dm='1']{padding-right:40px !important;}",
      "#room-list .room-item[data-dm='1'] .sala-add-btn,#room-list .room-item[data-dm='1'] .sala-mem-btn{display:none !important;}",
      ".dm-fechar{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:24px;height:24px;border-radius:8px;border:1px solid rgba(239,68,68,.45);background:rgba(239,68,68,.12);color:#fca5a5;font-size:15px;line-height:1;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;z-index:3;}",
      ".dm-fechar:hover{background:rgba(239,68,68,.28);border-color:#ef4444;color:#fff;}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------- privacidade: sala dm so para os participantes ---------- */
  function restringirVisibilidade() {
    if (window.__logdisDmGuarda) return;
    if (typeof window.canSeeRoom !== "function") return;
    window.__logdisDmGuarda = true;
    var orig = window.canSeeRoom;
    window.canSeeRoom = function (room) {
      if (room && room.dm) {
        var u = usuario();
        if (!u) return false;
        var m = room.members || {};
        var nome = String(u.username || "").toLowerCase();
        var eh = false;
        Object.keys(m).forEach(function (k) {
          if (String(k).toLowerCase() === nome && m[k]) eh = true;
        });
        return eh;
      }
      return orig.apply(this, arguments);
    };
  }

  /* ---------- indice das conversas diretas ---------- */
  function assinarSalas() {
    if (inscrito || !usuario()) return;
    var ref = refSalas();
    if (!ref) return;
    inscrito = true;
    try {
      ref.on("value", function (snap) {
        var data = snap.val() || {};
        dmIndex = {};
        nomesDm = {};
        idPorNomeDm = {};
        Object.keys(data).forEach(function (k) {
          var r = data[k] || {};
          if (!r.dm) return;
          var ch = r.dmKey;
          if (!ch) {
            var ks = Object.keys(r.members || {});
            if (ks.length === 2) ch = chaveDe(ks[0], ks[1]);
          }
          if (!ch) return;
          dmIndex[ch] = { id: k, name: r.name || "Conversa" };
          if (r.name) {
            var n = String(r.name).toLowerCase();
            nomesDm[n] = true;
            idPorNomeDm[n] = k;
          }
        });
        marcarItens();
      });
    } catch (e) { inscrito = false; }
  }

  function achaDm(texto) {
    var t = String(texto || "").toLowerCase();
    var achou = null;
    Object.keys(idPorNomeDm).forEach(function (n) {
      if (n && t.indexOf(n) !== -1 && (!achou || n.length > achou.nome.length)) {
        achou = { nome: n, id: idPorNomeDm[n] };
      }
    });
    return achou;
  }

  function marcarItens() {
    var lista = document.getElementById("room-list");
    if (!lista) return;
    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      var achado = achaDm(item.textContent);

      if (!achado) {
        if (item.dataset.dm === "1") delete item.dataset.dm;
        var velho = item.querySelector(".dm-fechar");
        if (velho) velho.remove();
        return;
      }

      item.dataset.dm = "1";
      if (item.dataset.dmId !== achado.id) item.dataset.dmId = achado.id;

      if (!item.querySelector(".dm-fechar")) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "dm-fechar";
        b.title = "Encerrar conversa";
        b.setAttribute("aria-label", "Encerrar conversa");
        b.innerHTML = "&times;";
        b.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          encerrar(achado.id, achado.nome);
        });
        item.appendChild(b);
      }
    });
  }

  /* ---------- encerrar a conversa ---------- */
  function encerrar(id, nome) {
    if (!id) return;
    if (!confirm('Encerrar a conversa "' + nome + '"? As mensagens serao apagadas.')) return;

    var ref = refSalas();
    var d = db();
    if (!ref) {
      avisar("Nao foi possivel encerrar a conversa.", "erro");
      return;
    }

    var topo = document.getElementById("current-room-name");
    var estavaAberta = topo && String(topo.textContent || "").toLowerCase().indexOf(nome) !== -1;

    try { ref.child(id).remove(); } catch (e) {}
    if (d) {
      try { d.ref("mensagens_salas").child(id).remove(); } catch (e) {}
      try { d.ref("historico_mensagens").child(id).remove(); } catch (e) {}
    }

    avisar("Conversa encerrada");

    if (estavaAberta && window.LOGDIS && typeof window.LOGDIS.abrirHome === "function") {
      try { window.LOGDIS.abrirHome(); } catch (e) {}
    }
  }

  /* ---------- abrir / criar a conversa ---------- */
  function entrar(id, nome) {
    try {
      var modal = document.getElementById("online-modal");
      if (modal) modal.classList.remove("open");
      var side = document.getElementById("sidebar");
      if (side) side.classList.remove("open");
    } catch (e) {}
    try { if (window.LOGDIS && window.LOGDIS.fecharHome) window.LOGDIS.fecharHome(); } catch (e) {}
    try {
      if (typeof window.selectRoom === "function") window.selectRoom(id, nome);
    } catch (e) {}
  }

  function abrirConversa(nomeBruto) {
    var u = usuario();
    if (!u) return;

    if (!podeIniciar()) {
      avisar("So lideres, supervisores e administradores podem iniciar conversas.", "erro");
      return;
    }

    var eu = String(u.username || "");
    var outro = soNome(nomeBruto);
    if (!outro) return;
    if (outro.toLowerCase() === eu.toLowerCase()) {
      avisar("Voce nao pode iniciar uma conversa consigo mesmo.");
      return;
    }

    var ch = chaveDe(eu, outro);
    if (dmIndex[ch]) {
      entrar(dmIndex[ch].id, dmIndex[ch].name);
      return;
    }

    var ref = refSalas();
    if (!ref) {
      avisar("Nao foi possivel abrir a conversa.", "erro");
      return;
    }

    var membros = {};
    membros[eu] = true;
    membros[outro] = true;
    var nomeSala = eu + " e " + outro;

    var nova = ref.push();
    nova.set({
      name: nomeSala,
      dm: true,
      dmKey: ch,
      members: membros,
      createdBy: eu,
      createdByRole: u.role || "",
      createdAt: firebase.database.ServerValue.TIMESTAMP
    }).then(function () {
      dmIndex[ch] = { id: nova.key, name: nomeSala };
      nomesDm[String(nomeSala).toLowerCase()] = true;
      idPorNomeDm[String(nomeSala).toLowerCase()] = nova.key;
      avisar("Conversa com " + outro + " aberta");
      setTimeout(function () { entrar(nova.key, nomeSala); }, 250);
    }).catch(function () {
      avisar("Nao foi possivel abrir a conversa.", "erro");
    });
  }

  /* ---------- enfeita as listas de quem esta online ---------- */
  function decorarLista(idLista, seletorItem, seletorNome) {
    var box = document.getElementById(idLista);
    if (!box) return;
    var u = usuario();
    var eu = u ? String(u.username || "").toLowerCase() : "";
    var pode = podeIniciar();

    Array.prototype.slice.call(box.querySelectorAll(seletorItem)).forEach(function (item) {
      var elNome = item.querySelector(seletorNome);
      if (!elNome) return;
      var nome = soNome(elNome.textContent);
      if (!nome) return;

      if (!pode || nome.toLowerCase() === eu) {
        item.classList.remove("dm-clique");
        return;
      }

      if (item.dataset.dmOk !== "1") {
        item.dataset.dmOk = "1";
        item.classList.add("dm-clique");
        item.title = "Abrir conversa com " + nome;
        item.addEventListener("click", function (ev) {
          if (ev.target && ev.target.closest && ev.target.closest("button")) return;
          abrirConversa(nome);
        });
      }

      if (!item.querySelector(".dm-btn")) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "dm-btn";
        b.title = "Conversar com " + nome;
        b.setAttribute("aria-label", "Conversar com " + nome);
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 3z"/></svg>';
        b.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          abrirConversa(nome);
        });
        item.appendChild(b);
      }
    });
  }

  function ciclo() {
    assinarSalas();
    estilos();
    restringirVisibilidade();
    decorarLista("online-sidebar-list", ".online-user-item", ".name");
    decorarLista("online-modal-list", ".user-row", "strong");
    marcarItens();
  }

  function agendar() {
    if (cicloAgendado) return;
    cicloAgendado = true;
    setTimeout(function () {
      cicloAgendado = false;
      ciclo();
    }, 120);
  }

  function iniciar() {
    ciclo();
    assinarSalas();

    ["online-sidebar-list", "online-modal-list", "room-list"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      try {
        new MutationObserver(agendar).observe(el, { childList: true, subtree: true });
      } catch (e) {}
    });

    setInterval(ciclo, 1200);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.abrirConversaDireta = abrirConversa;
  window.LOGDIS.encerrarConversaDireta = encerrar;
  window.LOGDIS.podeIniciarConversa = podeIniciar;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
