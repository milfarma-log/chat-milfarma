/* =========================================================
   LOGDIS | salas de setor + membros + online
   v10: o administrador nao conta como membro nem aparece na
   lista de membros (ele ja ve todas as salas).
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
  var feito = false;
  var indoParaSala = false;
  var mapaSalas = {};
  var alvoSala = null;
  var alvoMembros = null;
  var mapaOnline = {};
  var cicloAgendado = false;
  var guardaFeita = false;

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

  function usuarios() {
    try { return window.allUsers || allUsers || {}; } catch (e) { return {}; }
  }

  function soLetras(s) {
    return String(s || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function ehGeral(txt) {
    var t = soLetras(txt);
    if (!t) return false;
    return t === "geral" || t === "chat geral" || t === "sala geral" || t.indexOf("geral") === 0;
  }

  function ehAdminNome(nome) {
    var mapa = usuarios();
    var alvo = String(nome || "").toLowerCase();
    var achou = false;
    Object.keys(mapa).forEach(function (k) {
      if (String(k).toLowerCase() === alvo) {
        if (String((mapa[k] || {}).role || "").toLowerCase() === "admin") achou = true;
      }
    });
    return achou;
  }

  /* membros de verdade: tira os administradores */
  function membrosReais(info) {
    var m = (info && info.members) || {};
    return Object.keys(m).filter(function (u) { return m[u] && !ehAdminNome(u); });
  }

  function podeGerenciar() {
    var u = usuario();
    if (!u) return false;
    var r = String(u.role || "").toLowerCase();
    return r === "admin" || r === "supervisor";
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

  function jaSemeou() {
    try { return localStorage.getItem(CHAVE_SEED) === "1"; } catch (e) { return false; }
  }

  function marcarSemeou() {
    try { localStorage.setItem(CHAVE_SEED, "1"); } catch (e) {}
  }

  /* ---------- carrega as camadas que faltam no index.html ---------- */
  function carregarCamada(arquivo) {
    if (document.querySelector('script[src*="' + arquivo + '"]')) return;
    var s = document.createElement("script");
    s.src = arquivo + "?v=" + Date.now();
    s.async = false;
    document.body.appendChild(s);
  }

  function carregarCamadas() {
    carregarCamada("leve.js");
    carregarCamada("setores.js");
    setTimeout(function () { carregarCamada("home.js"); }, 150);
  }

  /* ---------- guarda: bloqueia selectRoom("geral") ---------- */
  function guardarSelectRoom() {
    if (guardaFeita) return;
    if (typeof window.selectRoom !== "function") return;
    guardaFeita = true;
    var orig = window.selectRoom;
    window.selectRoom = function (id, nome) {
      var n = soLetras(nome || id || "");
      if (String(id).toLowerCase() === "geral" || ehGeral(n)) {
        var fb = null;
        try { fb = localStorage.getItem("logdis_sala_fallback"); } catch (e) {}
        if (!fb) {
          var ks = Object.keys(mapaSalas);
          if (ks.length) fb = mapaSalas[ks[0]].id;
        }
        if (fb) return orig.call(this, fb, (infoDaSala(fb) || {}).name || "Sala");
        return;
      }
      return orig.apply(this, arguments);
    };
  }

  /* ---------- corrige o titulo "undefined" ---------- */
  function corrigirTitulo() {
    var topo = document.getElementById("current-room-name");
    if (!topo) return;
    var t = (topo.textContent || "").trim().toLowerCase();
    if (t !== "undefined" && t !== "" && t.indexOf("undefined") === -1) return;

    var atual = "";
    try { atual = String(window.currentRoomId || currentRoomId || ""); } catch (e) {}
    if (!atual) return;

    var info = infoDaSala(atual);
    if (info) topo.textContent = "\uD83D\uDD12 " + info.name;
  }

  function estaOnline(nome) {
    if (!nome) return false;
    var k = String(nome).toLowerCase();
    return Object.keys(mapaOnline).some(function (o) { return String(o).toLowerCase() === k; });
  }

  /* ---------- esconde a sala Geral ---------- */
  function esconderGeral() {
    var lista = document.getElementById("room-list");
    if (!lista) return;
    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      if (item.dataset.escondida === "1") return;
      var id = item.dataset.room || item.dataset.id || "";
      var txt = item.textContent || "";
      if (String(id).toLowerCase() === "geral" || ehGeral(txt)) {
        item.style.display = "none";
        item.dataset.escondida = "1";
        item.setAttribute("aria-hidden", "true");
      }
    });
  }

  function sairDaGeral(ids) {
    if (indoParaSala) return;
    var atual = "";
    try { atual = String(window.currentRoomId || currentRoomId || ""); } catch (e) {}
    var nomeTopo = "";
    var topo = document.getElementById("current-room-name");
    if (topo) nomeTopo = soLetras(topo.textContent);

    var naGeral = (atual === "geral") || (nomeTopo === "geral") || (nomeTopo.indexOf("geral") === 0);
    if (!naGeral || !ids.length) return;

    indoParaSala = true;
    try {
      if (typeof window.selectRoom === "function") window.selectRoom(ids[0]);
    } catch (e) {}
    setTimeout(function () { indoParaSala = false; }, 1500);
  }

  /* ---------- remove a Geral e cria as salas de setor UMA VEZ ---------- */
  function garantir() {
    var d = db();
    var u = usuario();
    var ref = refSalas();
    if (!d || !u || !ref || feito) return;
    feito = true;

    ref.once("value").then(function (snap) {
      var data = snap.val() || {};
      var porNome = {};

      Object.keys(data).forEach(function (k) {
        var r = data[k] || {};
        var n = soLetras(r.name);
        if (n) porNome[n] = k;
      });

      Object.keys(data).forEach(function (k) {
        var r = data[k] || {};
        if (k === "geral" || ehGeral(r.name)) {
          try { ref.child(k).remove(); } catch (e) {}
        }
      });

      var ehAdmin = String(u.role || "").toLowerCase() === "admin";
      if (ehAdmin && !jaSemeou()) {
        marcarSemeou();
        ALVOS.forEach(function (a) {
          if (porNome[soLetras(a.nome)]) return;
          var novo = ref.push();
          novo.set({
            name: a.nome,
            setor: a.setor,
            turno: a.turno,
            members: {},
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
              if (soLetras(r.name) === soLetras(a.nome)) ids.push(k);
            });
          });
          esconderGeral();
          sairDaGeral(ids);
        });
      }, 900);
    }).catch(function () { feito = false; });
  }

  /* ---------- acompanha salas e presenca ---------- */
  function assinarSalas() {
    var ref = refSalas();
    if (ref && !ref.__logdisSalas) {
      try {
        ref.__logdisSalas = true;
        ref.on("value", function (snap) {
          var data = snap.val() || {};
          mapaSalas = {};
          Object.keys(data).forEach(function (k) {
            var r = data[k] || {};
            if (!r.name) return;
            mapaSalas[soLetras(r.name)] = { id: k, name: r.name, members: r.members || {} };
          });
          agendarCiclo();
          if (alvoMembros) renderMembros();
        });
      } catch (e) {}
    }

    var d = db();
    if (d && !d.__logdisOnline) {
      try {
        d.__logdisOnline = true;
        d.ref("online").on("value", function (snap) {
          mapaOnline = snap.val() || {};
          agendarCiclo();
          if (alvoMembros) renderMembros();
        });
      } catch (e) {}
    }
  }

  function infoDaSala(chave) {
    var achou = null;
    Object.keys(mapaSalas).forEach(function (k) {
      if (mapaSalas[k].id === chave) achou = mapaSalas[k];
    });
    return achou;
  }

  function chaveDaSala(item) {
    if (item.dataset.room) return item.dataset.room;
    if (item.dataset.id) return item.dataset.id;
    var oc = item.getAttribute("onclick") || "";
    var m = oc.match(/['\"]([^'\"]+)['\"]/);
    if (m) return m[1];
    var nome = soLetras(item.textContent);
    var achou = null;
    Object.keys(mapaSalas).forEach(function (k) {
      if (nome.indexOf(k) !== -1 && (!achou || k.length > achou.length)) achou = k;
    });
    return achou ? mapaSalas[achou].id : null;
  }

  /* ---------- estilos ---------- */
  function estilos() {
    if (document.getElementById("salas-css")) return;
    var st = document.createElement("style");
    st.id = "salas-css";
    st.textContent = [
      ".msg-meta strong,.msg .msg-meta strong,.online-user-item .name,#users-list .user-row strong,#online-modal-list .user-row strong,.history-meta strong,.sala-user span,.memb-nome,#gestao-nome{text-transform:uppercase !important;letter-spacing:.4px;}",

      "#room-list .room-item{position:relative !important;display:flex !important;align-items:center !important;justify-content:flex-start !important;gap:0 !important;padding-right:78px !important;overflow:hidden !important;}",
      "#room-list .room-item > span:first-child{display:block !important;min-width:0 !important;max-width:100% !important;flex:0 1 auto !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important;}",

      ".sala-add-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:24px;height:24px;border-radius:8px;border:1px solid rgba(45,212,167,.4);background:rgba(45,212,167,.14);color:#b9f7e6;font-size:15px;line-height:1;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;z-index:3;}",
      ".sala-add-btn:hover{background:rgba(45,212,167,.3);border-color:#2dd4a7;}",
      ".sala-mem-btn{position:absolute;right:38px;top:50%;transform:translateY(-50%);height:24px;padding:0 7px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#a9c2bb;font-size:10.5px;font-weight:700;line-height:1;cursor:pointer;display:inline-flex;align-items:center;gap:4px;z-index:3;}",
      ".sala-mem-btn:hover{border-color:rgba(45,212,167,.5);color:#b9f7e6;background:rgba(45,212,167,.12);}",
      ".sala-mem-btn b{color:#2dd4a7;}",
      ".sala-back{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(3,8,7,.72);backdrop-filter:blur(4px);z-index:720;}",
      ".sala-back.open{display:flex;}",
      ".sala-modal{width:min(440px,100%);max-height:86vh;display:flex;flex-direction:column;background:linear-gradient(180deg,#131f1d,#0d1615);border:1px solid rgba(255,255,255,.09);border-top:3px solid #2dd4a7;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;}",
      ".sala-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 16px;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.03);}",
      ".sala-head strong{font-size:14px;color:#eaf4f1;}",
      ".sala-head span{display:block;font-size:11.5px;color:#86a39b;}",
      ".sala-x{width:30px;height:30px;border-radius:9px;background:transparent;border:1px solid rgba(255,255,255,.12);color:#eaf4f1;font-size:17px;line-height:1;cursor:pointer;}",
      ".sala-lista{overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:6px;}",
      ".sala-user{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);cursor:pointer;font-size:13px;color:#eaf4f1;}",
      ".sala-user:hover{border-color:rgba(45,212,167,.4);}",
      ".sala-user input{width:16px;height:16px;accent-color:#2dd4a7;}",
      ".sala-user small{margin-left:auto;color:#86a39b;font-size:11px;}",
      ".memb-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);font-size:13px;color:#eaf4f1;}",
      ".memb-row small{margin-left:auto;font-size:10.5px;letter-spacing:.5px;font-weight:700;}",
      ".memb-dot{width:9px;height:9px;border-radius:50%;flex:0 0 9px;background:#3b4d49;}",
      ".memb-row.on .memb-dot{background:#2dd4a7;box-shadow:0 0 0 3px rgba(45,212,167,.18),0 0 10px rgba(45,212,167,.6);}",
      ".memb-row.on small{color:#2dd4a7;}",
      ".memb-row.off small{color:#6f8a83;}",
      ".memb-vazio{padding:14px 6px;font-size:12.5px;color:#86a39b;text-align:center;}",
      ".sala-acoes{display:flex;gap:8px;justify-content:flex-end;padding:12px 16px;border-top:1px solid rgba(255,255,255,.06);}",
      ".sala-salvar{height:38px;padding:0 18px;border-radius:11px;border:none;background:linear-gradient(180deg,#2dd4a7,#12a37f);color:#052a22;font-weight:800;font-size:13px;cursor:pointer;}",
      ".sala-cancelar{height:38px;padding:0 14px;border-radius:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#eaf4f1;font-size:13px;cursor:pointer;}",
      "@media (max-width:700px){#room-list .room-item{padding-right:70px !important;}}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------- modal: escolher participantes ---------- */
  function fechar() {
    var b = document.getElementById("sala-back");
    if (b) b.classList.remove("open");
  }

  function montarModal() {
    if (document.getElementById("sala-back")) return;
    var back = document.createElement("div");
    back.id = "sala-back";
    back.className = "sala-back";
    back.innerHTML =
      '<div class="sala-modal" role="dialog" aria-modal="true">' +
        '<div class="sala-head">' +
          '<div><strong id="sala-nome">Sala</strong><span>Marque quem participa desta sala</span></div>' +
          '<button type="button" class="sala-x" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="sala-lista" id="sala-lista"></div>' +
        '<div class="sala-acoes">' +
          '<button type="button" class="sala-cancelar" id="sala-cancelar">Cancelar</button>' +
          '<button type="button" class="sala-salvar" id="sala-salvar">Salvar</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(back);
    back.addEventListener("click", function (e) { if (e.target === back) fechar(); });
    back.querySelector(".sala-x").addEventListener("click", fechar);
    back.querySelector("#sala-cancelar").addEventListener("click", fechar);
    back.querySelector("#sala-salvar").addEventListener("click", salvar);
  }

  function abrir(item) {
    var chave = chaveDaSala(item);
    if (!chave) { avisar("Nao foi possivel identificar a sala", "erro"); return; }
    montarModal();
    alvoSala = chave;

    var info = infoDaSala(chave);
    var nomeSala = info ? info.name : (item.textContent || "Sala").trim();
    var membros = info ? info.members : {};

    document.getElementById("sala-nome").textContent = nomeSala;

    var lista = document.getElementById("sala-lista");
    lista.innerHTML = "";

    var mapa = usuarios();
    var nomes = Object.keys(mapa).sort(function (a, b) { return a.localeCompare(b); })
      .filter(function (u) { return !ehAdminNome(u); });

    if (!nomes.length) {
      lista.innerHTML = '<span style="font-size:12.5px;color:#86a39b;">Nenhum usuario carregado.</span>';
    }

    nomes.forEach(function (u) {
      var dados = mapa[u] || {};
      var linha = document.createElement("label");
      linha.className = "sala-user";
      linha.innerHTML =
        '<input type="checkbox" value="' + u.replace(/"/g, "&quot;") + '"' + (membros[u] ? " checked" : "") + '>' +
        '<span>' + u + '</span>' +
        '<small>' + (dados.role || "") + (dados.setor ? " - " + dados.setor : "") + '</small>';
      lista.appendChild(linha);
    });

    document.getElementById("sala-back").classList.add("open");
  }

  function salvar() {
    if (!alvoSala) return;
    var lista = document.getElementById("sala-lista");
    var novos = {};
    Array.prototype.slice.call(lista.querySelectorAll("input[type=checkbox]")).forEach(function (c) {
      if (c.checked) novos[c.value] = true;
    });

    var ref = refSalas();
    if (!ref) { avisar("Nao foi possivel salvar", "erro"); return; }

    ref.child(alvoSala).child("members").set(novos).then(function () {
      fechar();
      avisar(Object.keys(novos).length + " pessoa(s) na sala");
    }).catch(function () {
      avisar("Nao foi possivel salvar", "erro");
    });
  }

  /* ---------- modal: membros e quem esta online ---------- */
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
        '<div class="sala-head">' +
          '<div><strong id="memb-nome">Sala</strong><span id="memb-resumo"></span></div>' +
          '<button type="button" class="sala-x" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="sala-lista" id="memb-lista"></div>' +
      '</div>';
    document.body.appendChild(back);
    back.addEventListener("click", function (e) { if (e.target === back) fecharMembros(); });
    back.querySelector(".sala-x").addEventListener("click", fecharMembros);
  }

  function renderMembros() {
    var back = document.getElementById("memb-back");
    if (!back || !alvoMembros) return;

    var info = infoDaSala(alvoMembros);
    var nomeSala = info ? info.name : "Sala";

    document.getElementById("memb-nome").textContent = nomeSala;

    var chaves = membrosReais(info);
    var lista = document.getElementById("memb-lista");
    lista.innerHTML = "";

    var mapa = usuarios();
    var linhas = chaves.map(function (u) {
      return { nome: u, on: estaOnline(u), dados: mapa[u] || {} };
    });

    linhas.sort(function (a, b) {
      if (a.on !== b.on) return a.on ? -1 : 1;
      return a.nome.localeCompare(b.nome);
    });

    var qtdOn = linhas.filter(function (l) { return l.on; }).length;
    document.getElementById("memb-resumo").textContent =
      linhas.length + " membro(s) - " + qtdOn + " online agora";

    if (!linhas.length) {
      lista.innerHTML = '<div class="memb-vazio">Nenhum membro nesta sala. Use o + para adicionar pessoas.</div>';
      return;
    }

    linhas.forEach(function (l) {
      var row = document.createElement("div");
      row.className = "memb-row " + (l.on ? "on" : "off");
      var cargo = String(l.dados.role || "");
      var setor = String(l.dados.setor || "");
      row.innerHTML =
        '<span class="memb-dot"></span>' +
        '<span class="memb-nome">' + l.nome + '</span>' +
        '<small>' + (l.on ? "ONLINE" : "OFFLINE") + (cargo ? " - " + cargo.toUpperCase() : "") + (setor ? " " + setor.toUpperCase() : "") + '</small>';
      lista.appendChild(row);
    });
  }

  function abrirMembros(item) {
    var chave = chaveDaSala(item);
    if (!chave) { avisar("Nao foi possivel identificar a sala", "erro"); return; }
    montarMembros();
    alvoMembros = chave;
    renderMembros();
    document.getElementById("memb-back").classList.add("open");
  }

  /* ---------- botoes nas salas ---------- */
  function decorarBotoes() {
    if (!podeGerenciar()) return;
    var lista = document.getElementById("room-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      if (item.dataset.escondida === "1") return;

      var chave = chaveDaSala(item);
      var info = chave ? infoDaSala(chave) : null;
      var membros = membrosReais(info);
      var on = membros.filter(estaOnline).length;

      var memBtn = item.querySelector(".sala-mem-btn");
      if (!memBtn) {
        memBtn = document.createElement("button");
        memBtn.type = "button";
        memBtn.className = "sala-mem-btn";
        memBtn.title = "Membros e quem esta online";
        memBtn.setAttribute("aria-label", "Membros e quem esta online");
        memBtn.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          abrirMembros(item);
        });
        item.appendChild(memBtn);
      }

      var txt = on + "/" + membros.length;
      if (memBtn.dataset.txt !== txt) {
        memBtn.dataset.txt = txt;
        memBtn.innerHTML = '<b>' + on + '</b>/' + membros.length;
      }

      if (item.dataset.salaBtn === "1") return;
      item.dataset.salaBtn = "1";

      var b = document.createElement("button");
      b.type = "button";
      b.className = "sala-add-btn";
      b.title = "Adicionar pessoas nesta sala";
      b.setAttribute("aria-label", "Adicionar pessoas nesta sala");
      b.textContent = "+";
      b.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        abrir(item);
      });
      item.appendChild(b);
    });
  }

  function ciclo() {
    guardarSelectRoom();
    esconderGeral();
    decorarBotoes();
    corrigirTitulo();
  }

  function agendarCiclo() {
    if (cicloAgendado) return;
    cicloAgendado = true;
    setTimeout(function () {
      cicloAgendado = false;
      ciclo();
    }, 120);
  }

  function iniciar() {
    estilos();
    carregarCamadas();
    guardarSelectRoom();
    esconderGeral();
    assinarSalas();
    garantir();
    decorarBotoes();
    corrigirTitulo();

    var lista = document.getElementById("room-list");
    if (lista) {
      new MutationObserver(agendarCiclo).observe(lista, { childList: true, subtree: true });
    }

    setInterval(function () {
      ciclo();
      if (!feito) garantir();
    }, 2000);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.salasDeSetor = ALVOS;
  window.LOGDIS.criarSalasDeSetor = garantir;
  window.LOGDIS.abrirPessoasDaSala = abrir;
  window.LOGDIS.abrirMembrosDaSala = abrirMembros;
  window.LOGDIS.esconderGeral = esconderGeral;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
