/* =========================================================
   LOGDIS | salas de setor + membros + online   (v12)
   Reescrito do zero para resolver de uma vez:
     - identifica a sala de cada item pelo NOME (o index nao
       grava data-room) -> o botao + sempre acha a sala;
     - nao abre ouvinte proprio: le allRooms e onlineData que o
       index ja mantem;
     - contador = membros online / membros da sala;
     - modal de participantes (checkbox) e modal de membros;
     - esconde e remove a sala Geral;
     - cria as salas padrao uma vez, para admin.
   ========================================================= */
(function () {
  "use strict";

  var ALVOS = [
    { nome: "Ressuprimento (Manhã)", setor: "ressuprimento", turno: "manha" },
    { nome: "Ressuprimento (Tarde)", setor: "ressuprimento", turno: "tarde" },
    { nome: "Recebimento", setor: "recebimento", turno: "" },
    { nome: "Expedição", setor: "expedicao", turno: "" }
  ];

  var CHAVE_SEED = "logdis_salas_seed_v1";
  var mapaSalas = {};   /* id -> sala */
  var porNome = {};     /* nomeNormalizado -> id */
  var online = {};      /* username minusculo -> true */
  var alvoSala = null;  /* id aberto no modal de participantes */
  var alvoMembros = null;
  var guardaSelect = false;
  var cicloAgendado = false;
  var semeando = false;

  /* ---------------- dados globais do index ---------------- */
  function salasDados() {
    try { if (typeof allRooms !== "undefined" && allRooms) return allRooms; } catch (e) {}
    try { if (window.allRooms) return window.allRooms; } catch (e) {}
    return {};
  }

  function onlineDados() {
    try { if (typeof onlineData !== "undefined" && onlineData) return onlineData; } catch (e) {}
    try { if (window.onlineData) return window.onlineData; } catch (e) {}
    return {};
  }

  function usuarios() {
    try { if (typeof allUsers !== "undefined" && allUsers) return allUsers; } catch (e) {}
    try { if (window.allUsers) return window.allUsers; } catch (e) {}
    return {};
  }

  function refSalas() {
    try { if (typeof roomsRef !== "undefined" && roomsRef) return roomsRef; } catch (e) {}
    try { if (window.roomsRef) return window.roomsRef; } catch (e) {}
    try {
      if (typeof firebase !== "undefined" && firebase.database) return firebase.database().ref("salas");
    } catch (e) {}
    return null;
  }

  function usuario() {
    try { if (window.currentUser) return window.currentUser; } catch (e) {}
    try { if (typeof currentUser !== "undefined" && currentUser) return currentUser; } catch (e) {}
    return null;
  }

  /* ---------------- utilidades ---------------- */
  function norm(s) {
    return String(s || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function ehGeral(nome) {
    var t = norm(nome);
    if (!t) return false;
    return t === "geral" || t === "chat geral" || t === "sala geral";
  }

  function ehAdmin(nome) {
    var alvo = String(nome || "").toLowerCase();
    var mapa = usuarios();
    var achou = false;
    Object.keys(mapa).forEach(function (k) {
      if (String(k).toLowerCase() === alvo) {
        if (String((mapa[k] || {}).role || "").toLowerCase() === "admin") achou = true;
      }
    });
    return achou;
  }

  function podeGerenciar() {
    var u = usuario();
    if (!u) return false;
    var r = String(u.role || "").toLowerCase();
    return r === "admin" || r === "supervisor";
  }

  function membrosDe(sala) {
    var m = (sala && sala.members) || {};
    return Object.keys(m).filter(function (u) { return m[u] && !ehAdmin(u); });
  }

  function estaOnline(nome) {
    if (!nome) return false;
    return Boolean(online[String(nome).toLowerCase()]);
  }

  function avisar(msg) {
    try {
      if (window.LOGDIS && typeof window.LOGDIS.toast === "function") {
        window.LOGDIS.toast(msg);
        return;
      }
    } catch (e) {}
  }

  /* ---------------- leitura do estado ---------------- */
  function carregar() {
    var dados = salasDados() || {};
    mapaSalas = {};
    porNome = {};

    Object.keys(dados).forEach(function (id) {
      var r = dados[id] || {};
      if (!r.name) return;
      mapaSalas[id] = {
        id: id,
        name: r.name,
        members: r.members || {},
        setor: r.setor || "",
        turno: r.turno || ""
      };
      porNome[norm(r.name)] = id;
    });

    online = {};
    var on = onlineDados() || {};
    Object.keys(on).forEach(function (k) {
      var n = (on[k] && on[k].username) || k;
      online[String(n).toLowerCase()] = true;
    });
  }

  /* ---------------- descobre a sala de um item da lista ---------------- */
  function textoDoItem(item) {
    var span = item.querySelector("span");
    return norm(span ? span.textContent : item.textContent);
  }

  function idDoItem(item) {
    if (item.dataset.room && mapaSalas[item.dataset.room]) return item.dataset.room;

    var nome = textoDoItem(item);
    if (!nome) return null;

    if (porNome[nome]) {
      item.dataset.room = porNome[nome];
      return porNome[nome];
    }

    var achou = null;
    var melhor = 0;
    Object.keys(porNome).forEach(function (n) {
      if (n && nome.indexOf(n) !== -1 && n.length > melhor) {
        melhor = n.length;
        achou = porNome[n];
      }
    });

    if (achou) item.dataset.room = achou;
    return achou;
  }

  /* ---------------- esconder a sala Geral ---------------- */
  function esconderGeral() {
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      if (item.dataset.escondida === "1") return;
      var id = item.dataset.room || "";
      var nome = textoDoItem(item);
      if (String(id).toLowerCase() === "geral" || nome === "geral" || nome.indexOf("geral ") === 0) {
        item.style.display = "none";
        item.dataset.escondida = "1";
        item.setAttribute("aria-hidden", "true");
      }
    });
  }

  /* ---------------- botoes de cada sala ---------------- */
  function criarBotaoMembros(item, id) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "sala-mem-btn";
    b.title = "Membros e quem esta online";
    b.setAttribute("aria-label", "Membros e quem esta online");
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      abrirMembros(id);
    });
    item.appendChild(b);
    return b;
  }

  function criarBotaoParticipantes(item, id) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "sala-add-btn";
    b.title = "Adicionar pessoas nesta sala";
    b.setAttribute("aria-label", "Adicionar pessoas nesta sala");
    b.textContent = "+";
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      abrirParticipantes(id);
    });
    item.appendChild(b);
    return b;
  }

  function decorar() {
    if (!podeGerenciar()) return;
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      if (item.dataset.escondida === "1") return;

      var id = idDoItem(item);
      if (!id) return;

      var sala = mapaSalas[id];
      if (!sala) return;

      var membros = membrosDe(sala);
      var onlineQtd = membros.filter(estaOnline).length;

      var memBtn = item.querySelector(".sala-mem-btn") || criarBotaoMembros(item, id);
      var txt = onlineQtd + "/" + membros.length;
      if (memBtn.dataset.txt !== txt) {
        memBtn.dataset.txt = txt;
        memBtn.innerHTML = "<b>" + onlineQtd + "</b>/" + membros.length;
      }

      if (!item.querySelector(".sala-add-btn")) criarBotaoParticipantes(item, id);
    });
  }

  /* ---------------- estilos ---------------- */
  function estilos() {
    if (document.getElementById("salas-css")) return;
    var st = document.createElement("style");
    st.id = "salas-css";
    st.textContent = [
      "#room-list .room-item{position:relative !important;padding-right:78px !important;overflow:hidden !important;}",
      "#room-list .room-item > span:first-child{display:block !important;min-width:0 !important;flex:0 1 auto !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important;}",
      ".sala-add-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:24px;height:24px;border-radius:8px;border:1px solid rgba(45,212,167,.4);background:rgba(45,212,167,.14);color:#b9f7e6;font-size:15px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;z-index:3;}",
      ".sala-add-btn:hover{background:rgba(45,212,167,.3);border-color:#2dd4a7;}",
      ".sala-mem-btn{position:absolute;right:38px;top:50%;transform:translateY(-50%);height:24px;padding:0 7px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#a9c2bb;font-size:10.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;z-index:3;}",
      ".sala-mem-btn:hover{border-color:rgba(45,212,167,.5);color:#b9f7e6;background:rgba(45,212,167,.12);}",
      ".sala-mem-btn b{color:#2dd4a7;}",
      ".sala-back{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(3,8,7,.72);backdrop-filter:blur(4px);z-index:720;}",
      ".sala-back.open{display:flex;}",
      ".sala-modal{width:min(440px,100%);max-height:86vh;display:flex;flex-direction:column;background:linear-gradient(180deg,#131f1d,#0d1615);border:1px solid rgba(255,255,255,.09);border-top:3px solid #2dd4a7;border-radius:16px;overflow:hidden;}",
      ".sala-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 16px;border-bottom:1px solid rgba(255,255,255,.06);}",
      ".sala-head strong{font-size:14px;color:#eaf4f1;}",
      ".sala-head span{display:block;font-size:11.5px;color:#86a39b;}",
      ".sala-x{width:30px;height:30px;border-radius:9px;background:transparent;border:1px solid rgba(255,255,255,.12);color:#eaf4f1;font-size:17px;cursor:pointer;}",
      ".sala-lista{overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:6px;}",
      ".sala-user{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);cursor:pointer;font-size:13px;color:#eaf4f1;}",
      ".sala-user small{margin-left:auto;color:#86a39b;font-size:11px;}",
      ".sala-acoes{display:flex;gap:8px;justify-content:flex-end;padding:12px 16px;border-top:1px solid rgba(255,255,255,.06);}",
      ".sala-salvar{height:38px;padding:0 18px;border-radius:11px;border:none;background:linear-gradient(180deg,#2dd4a7,#12a37f);color:#052a22;font-weight:800;font-size:13px;cursor:pointer;}",
      ".sala-cancelar{height:38px;padding:0 14px;border-radius:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#eaf4f1;font-size:13px;cursor:pointer;}",
      ".memb-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);font-size:13px;color:#eaf4f1;}",
      ".memb-row small{margin-left:auto;color:#86a39b;font-size:11px;}",
      ".memb-dot{width:9px;height:9px;border-radius:50%;background:#3b4d49;}",
      ".memb-row.on .memb-dot{background:#2dd4a7;}",
      ".memb-row.on small{color:#2dd4a7;}",
      ".memb-vazio{padding:14px 6px;font-size:12.5px;color:#86a39b;text-align:center;}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------------- modal: participantes ---------------- */
  function fecharParticipantes() {
    var b = document.getElementById("sala-back");
    if (b) b.classList.remove("open");
    alvoSala = null;
  }

  function montarParticipantes() {
    if (document.getElementById("sala-back")) return;
    var back = document.createElement("div");
    back.id = "sala-back";
    back.className = "sala-back";
    back.innerHTML =
      '<div class="sala-modal" role="dialog" aria-modal="true">' +
        '<div class="sala-head"><div><strong id="sala-nome">Sala</strong>' +
        '<span>Marque quem participa desta sala</span></div>' +
        '<button type="button" class="sala-x" aria-label="Fechar">&times;</button></div>' +
        '<div class="sala-lista" id="sala-lista"></div>' +
        '<div class="sala-acoes">' +
          '<button type="button" class="sala-cancelar" id="sala-cancelar">Cancelar</button>' +
          '<button type="button" class="sala-salvar" id="sala-salvar">Salvar</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(back);

    back.addEventListener("click", function (e) { if (e.target === back) fecharParticipantes(); });
    back.querySelector(".sala-x").addEventListener("click", fecharParticipantes);
    back.querySelector("#sala-cancelar").addEventListener("click", fecharParticipantes);
    back.querySelector("#sala-salvar").addEventListener("click", salvarParticipantes);
  }

  function abrirParticipantes(id) {
    var sala = mapaSalas[id];
    if (!sala) return;

    montarParticipantes();
    alvoSala = id;

    document.getElementById("sala-nome").textContent = sala.name;

    var lista = document.getElementById("sala-lista");
    lista.innerHTML = "";

    var mapa = usuarios();
    var nomes = Object.keys(mapa)
      .sort(function (a, b) { return a.localeCompare(b); })
      .filter(function (u) { return !ehAdmin(u); });

    if (!nomes.length) {
      lista.innerHTML = '<div class="memb-vazio">Nenhum usuario carregado.</div>';
    }

    nomes.forEach(function (u) {
      var dados = mapa[u] || {};
      var label = document.createElement("label");
      label.className = "sala-user";

      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = u;
      if (sala.members && sala.members[u]) cb.checked = true;

      var nome = document.createElement("span");
      nome.textContent = u;

      var info = document.createElement("small");
      info.textContent = (dados.role || "") + (dados.setor ? " - " + dados.setor : "");

      label.appendChild(cb);
      label.appendChild(nome);
      label.appendChild(info);
      lista.appendChild(label);
    });

    document.getElementById("sala-back").classList.add("open");
  }

  function salvarParticipantes() {
    if (!alvoSala) return;
    var ref = refSalas();
    if (!ref) return;

    var lista = document.getElementById("sala-lista");
    var novos = {};

    Array.prototype.slice.call(lista.querySelectorAll("input[type=checkbox]")).forEach(function (c) {
      if (c.checked) novos[c.value] = true;
    });

    var id = alvoSala;

    ref.child(id).child("members").set(novos).then(function () {
      fecharParticipantes();
      avisar(Object.keys(novos).length + " pessoa(s) na sala");
    }).catch(function () {
      avisar("Nao foi possivel salvar");
    });
  }

  /* ---------------- modal: membros ---------------- */
  function fecharMembros() {
    var b = document.getElementById("memb-back");
    if (b) b.classList.remove("open");
    alvoMembros = null;
  }

  function montarMembros() {
    if (document.getElementById("memb-back")) return;
    var back = document.createElement("div");
    back.id = "memb-back";
    back.className = "sala-back";
    back.innerHTML =
      '<div class="sala-modal" role="dialog" aria-modal="true">' +
        '<div class="sala-head"><div><strong id="memb-nome">Sala</strong>' +
        '<span id="memb-resumo"></span></div>' +
        '<button type="button" class="sala-x" aria-label="Fechar">&times;</button></div>' +
        '<div class="sala-lista" id="memb-lista"></div>' +
      '</div>';
    document.body.appendChild(back);

    back.addEventListener("click", function (e) { if (e.target === back) fecharMembros(); });
    back.querySelector(".sala-x").addEventListener("click", fecharMembros);
  }

  function abrirMembros(id) {
    if (!mapaSalas[id]) return;
    montarMembros();
    alvoMembros = id;
    renderMembros();
    document.getElementById("memb-back").classList.add("open");
  }

  function renderMembros() {
    var back = document.getElementById("memb-back");
    if (!back || !alvoMembros) return;

    var sala = mapaSalas[alvoMembros];
    if (!sala) return;

    document.getElementById("memb-nome").textContent = sala.name;

    var membros = membrosDe(sala);
    var mapa = usuarios();

    var linhas = membros.map(function (u) {
      return { nome: u, on: estaOnline(u), dados: mapa[u] || {} };
    });

    linhas.sort(function (a, b) {
      if (a.on !== b.on) return a.on ? -1 : 1;
      return a.nome.localeCompare(b.nome);
    });

    var qtdOn = linhas.filter(function (l) { return l.on; }).length;
    document.getElementById("memb-resumo").textContent =
      linhas.length + " membro(s) - " + qtdOn + " online agora";

    var lista = document.getElementById("memb-lista");
    lista.innerHTML = "";

    if (!linhas.length) {
      lista.innerHTML = '<div class="memb-vazio">Nenhum membro nesta sala. Use o + para adicionar pessoas.</div>';
      return;
    }

    linhas.forEach(function (l) {
      var row = document.createElement("div");
      row.className = "memb-row " + (l.on ? "on" : "off");

      var dot = document.createElement("span");
      dot.className = "memb-dot";

      var nome = document.createElement("span");
      nome.className = "memb-nome";
      nome.textContent = l.nome;

      var cargo = document.createElement("small");
      cargo.textContent = (l.on ? "ONLINE" : "OFFLINE") +
        (l.dados.role ? " - " + String(l.dados.role).toUpperCase() : "") +
        (l.dados.setor ? " " + String(l.dados.setor).toUpperCase() : "");

      row.appendChild(dot);
      row.appendChild(nome);
      row.appendChild(cargo);
      lista.appendChild(row);
    });
  }

  /* ---------------- guarda selectRoom (Geral nunca abre) ---------------- */
  function guardarSelect() {
    if (guardaSelect) return;
    if (typeof window.selectRoom !== "function") return;
    guardaSelect = true;

    var orig = window.selectRoom;
    window.selectRoom = function (id, nome) {
      var n = norm(nome || id || "");
      if (String(id).toLowerCase() === "geral" || ehGeral(n)) {
        var alvo = null;
        var chaves = Object.keys(mapaSalas);
        for (var i = 0; i < chaves.length; i++) {
          var s = mapaSalas[chaves[i]];
          if (s && !ehGeral(s.name)) { alvo = s; break; }
        }
        if (alvo) return orig.call(this, alvo.id, alvo.name);
        return;
      }
      return orig.apply(this, arguments);
    };
  }

  function corrigirTitulo() {
    var topo = document.getElementById("current-room-name");
    if (!topo) return;
    var t = String(topo.textContent || "").trim().toLowerCase();
    if (t && t.indexOf("undefined") === -1) return;

    var atual = "";
    try { atual = String(window.currentRoomId || currentRoomId || ""); } catch (e) {}
    if (!atual) return;

    var sala = mapaSalas[atual];
    if (sala) topo.textContent = "\uD83D\uDCAC " + sala.name;
  }

  /* ---------------- criar salas padrao (uma vez) ---------------- */
  function jaSemeou() {
    try { return localStorage.getItem(CHAVE_SEED) === "1"; } catch (e) { return false; }
  }

  function marcarSemeou() {
    try { localStorage.setItem(CHAVE_SEED, "1"); } catch (e) {}
  }

  function semear() {
    if (semeando || jaSemeou()) return;
    var u = usuario();
    if (!u) return;
    if (String(u.role || "").toLowerCase() !== "admin") return;

    var ref = refSalas();
    if (!ref) return;

    semeando = true;
    marcarSemeou();

    var presentes = {};
    Object.keys(mapaSalas).forEach(function (id) {
      presentes[norm(mapaSalas[id].name)] = true;
    });

    ALVOS.forEach(function (a) {
      if (presentes[norm(a.nome)]) return;
      try {
        ref.push({
          name: a.nome,
          setor: a.setor,
          turno: a.turno,
          members: {},
          createdBy: u.username,
          createdRole: u.role,
          createdAt: firebase.database.ServerValue.TIMESTAMP
        });
      } catch (e) {}
    });
  }

  /* ---------------- ciclo ---------------- */
  function ciclo() {
    carregar();
    guardarSelect();
    esconderGeral();
    decorar();
    corrigirTitulo();
    if (alvoMembros) renderMembros();
    semear();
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
    estilos();
    ciclo();

    var lista = document.getElementById("room-list");
    if (lista) {
      try {
        new MutationObserver(agendar).observe(lista, { childList: true, subtree: true });
      } catch (e) {}
    }

    setInterval(ciclo, 1500);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.salasDeSetor = ALVOS;
  window.LOGDIS.abrirPessoasDaSala = abrirParticipantes;
  window.LOGDIS.abrirMembrosDaSala = abrirMembros;
  window.LOGDIS.esconderGeral = esconderGeral;
  window.LOGDIS.diagSalas = function () {
    var linhas = [];
    linhas.push("ONLINE: " + Object.keys(online).join(", "));
    Object.keys(mapaSalas).forEach(function (id) {
      var s = mapaSalas[id];
      var m = membrosDe(s);
      linhas.push(s.name + " | membros=" + m.length + " online=" + m.filter(estaOnline).length + " | id=" + id);
    });
    return linhas.join("\n");
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
