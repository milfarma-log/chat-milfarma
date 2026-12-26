/* =========================================================
   LOGDIS | salas de setor + botao de adicionar pessoas
   v3: corrige a deteccao da sala Geral (o item da lista traz
   icone/emoji e "#" antes do nome, entao a comparacao antiga
   nunca casava). Agora limpa tudo e so compara letras.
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
  var mapaSalas = {};
  var alvoSala = null;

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

  /* so letras e numeros, sem acento, sem icone, sem # */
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

  function ehAdmin(u) {
    return !!u && String(u.role || "").toLowerCase() === "admin";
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

  /* ---------- esconde a sala Geral ---------- */
  function esconderGeral() {
    var lista = document.getElementById("room-list");
    if (!lista) return;
    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      var id = item.dataset.room || item.dataset.id || "";
      var txt = item.textContent || "";
      if (String(id).toLowerCase() === "geral" || ehGeral(txt)) {
        item.style.display = "none";
        item.dataset.escondida = "1";
        item.setAttribute("aria-hidden", "true");
      }
    });
  }

  /* ---------- se estiver na Geral, vai para a primeira sala ---------- */
  function sairDaGeral(ids) {
    if (indoParaSala) return;
    var atual = "";
    try { atual = String(window.currentRoomId || currentRoomId || ""); } catch (e) {}
    var nomeTopo = "";
    var topo = document.getElementById("current-room-name");
    if (topo) nomeTopo = soLetras(topo.textContent);

    var naGeral = (atual === "geral") || (nomeTopo === "geral") || (nomeTopo.indexOf("geral") === 0);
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
        var n = soLetras(r.name);
        if (n) porNome[n] = k;
      });

      Object.keys(data).forEach(function (k) {
        var r = data[k] || {};
        if (k === "geral" || ehGeral(r.name)) {
          try { ref.child(k).remove(); } catch (e) {}
        }
      });

      if (ehAdmin(u)) {
        ALVOS.forEach(function (a) {
          if (porNome[soLetras(a.nome)]) return;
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
              if (soLetras(r.name) === soLetras(a.nome)) ids.push(k);
            });
          });
          esconderGeral();
          sairDaGeral(ids);
        });
      }, 900);
    }).catch(function () { feito = false; });
  }

  /* ---------- acompanha as salas ---------- */
  function assinarSalas() {
    var ref = refSalas();
    if (!ref || ref.__logdisSalas) return;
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
        esconderGeral();
        decorarBotoes();
      });
    } catch (e) {}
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
      ".sala-add-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:24px;height:24px;border-radius:8px;border:1px solid rgba(45,212,167,.4);background:rgba(45,212,167,.14);color:#b9f7e6;font-size:15px;line-height:1;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;}",
      ".sala-add-btn:hover{background:rgba(45,212,167,.3);border-color:#2dd4a7;}",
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
      ".sala-acoes{display:flex;gap:8px;justify-content:flex-end;padding:12px 16px;border-top:1px solid rgba(255,255,255,.06);}",
      ".sala-salvar{height:38px;padding:0 18px;border-radius:11px;border:none;background:linear-gradient(180deg,#2dd4a7,#12a37f);color:#052a22;font-weight:800;font-size:13px;cursor:pointer;}",
      ".sala-cancelar{height:38px;padding:0 14px;border-radius:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#eaf4f1;font-size:13px;cursor:pointer;}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------- modal ---------- */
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

    var info = null;
    Object.keys(mapaSalas).forEach(function (k) {
      if (mapaSalas[k].id === chave) info = mapaSalas[k];
    });
    var nomeSala = info ? info.name : (item.textContent || "Sala").trim();
    var membros = info ? info.members : {};

    document.getElementById("sala-nome").textContent = nomeSala;

    var lista = document.getElementById("sala-lista");
    lista.innerHTML = "";

    var mapa = usuarios();
    var nomes = Object.keys(mapa).sort(function (a, b) { return a.localeCompare(b); });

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

  /* ---------- botoes nas salas ---------- */
  function decorarBotoes() {
    if (!ehAdmin(usuario())) return;
    var lista = document.getElementById("room-list");
    if (!lista) return;
    Array.prototype.slice.call(lista.querySelectorAll(".room-item")).forEach(function (item) {
      if (item.dataset.salaBtn === "1") return;
      if (item.dataset.escondida === "1") return;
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
    esconderGeral();
    decorarBotoes();
  }

  function iniciar() {
    estilos();
    esconderGeral();
    assinarSalas();
    garantir();
    decorarBotoes();

    var lista = document.getElementById("room-list");
    if (lista) {
      new MutationObserver(ciclo).observe(lista, { childList: true, subtree: true, characterData: true });
    }

    setInterval(function () {
      ciclo();
      if (!feito) garantir();
    }, 1500);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.salasDeSetor = ALVOS;
  window.LOGDIS.criarSalasDeSetor = garantir;
  window.LOGDIS.abrirPessoasDaSala = abrir;
  window.LOGDIS.esconderGeral = esconderGeral;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
