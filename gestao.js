/* =========================================================
   LOGDIS | gestao de contas
   v2: inclui Checkout e separa Ressuprimento em Manha e
   Tarde. Ao salvar, a pessoa entra automaticamente na sala
   do setor escolhido e sai das salas dos outros setores.
   ========================================================= */
(function () {
  "use strict";

  var CARGOS = [
    ["admin", "Administrador"],
    ["supervisor", "Supervisor"],
    ["lider", "Lider"],
    ["pc", "PC / Mesa"],
    ["coletor", "Coletor"]
  ];

  var SETORES = [
    ["geral", "Geral"],
    ["ressuprimento_manha", "Ressuprimento (Manhã)"],
    ["ressuprimento_tarde", "Ressuprimento (Tarde)"],
    ["checkout", "Checkout"],
    ["picking", "Picking"],
    ["recebimento", "Recebimento"],
    ["expedicao", "Expedicao"]
  ];

  var TURNOS = ["manha", "tarde", "noite"];

  function usuario() {
    try { return window.currentUser || currentUser || null; } catch (e) { return null; }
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

  function usuarios() {
    try { return window.allUsers || allUsers || {}; } catch (e) { return {}; }
  }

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

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  /* Usa apenas o nome de utilizador (primeiro <strong> da linha) e
     compara de forma exata. Antes, procurava subtexto no texto inteiro
     da linha, e "Criado por italo" fazia todas as linhas receberem o
     cargo e o setor do admin italo. */
  function nomeDaLinha(row) {
    var strong = row.querySelector("strong");
    var alvo = norm(strong ? strong.textContent : "");
    if (!alvo) return null;
    var mapa = usuarios();
    var chaves = Object.keys(mapa);
    for (var i = 0; i < chaves.length; i++) {
      if (norm(chaves[i]) === alvo) return String(chaves[i]);
    }
    return null;
  }

  function rotuloCargo(r) {
    for (var i = 0; i < CARGOS.length; i++) if (CARGOS[i][0] === r) return CARGOS[i][1];
    return r || "-";
  }

  function rotuloSetor(s) {
    for (var i = 0; i < SETORES.length; i++) if (SETORES[i][0] === s) return SETORES[i][1];
    return s || "Geral";
  }

  /* ---------- setor + turno ---------- */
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

  function setorConhecido(base) {
    for (var i = 0; i < SETORES.length; i++) {
      if (partesDoSetor(SETORES[i][0]).base === base) return true;
    }
    return false;
  }

  /* ---------- entra na sala do setor, sai das outras ---------- */
  function vincularSalaDoSetor(nome, setor) {
    var ref = refSalas();
    if (!ref) return;

    var alvo = partesDoSetor(setor);
    if (!alvo.base || alvo.base === "geral") return;
    if (!setorConhecido(alvo.base)) return;

    var alvoNome = String(nome || "").toLowerCase();

    ref.once("value").then(function (snap) {
      var data = snap.val() || {};

      Object.keys(data).forEach(function (k) {
        var r = data[k] || {};
        if (!r.name || r.dm) return;

        var setorSala = norm(r.setor || "");
        if (!setorSala) return;

        var turnoSala = norm(r.turno || "");
        var casa = (setorSala === alvo.base) && (!alvo.turno || turnoSala === alvo.turno);

        var membros = r.members || {};
        var ehMembro = false;
        Object.keys(membros).forEach(function (m) {
          if (String(m).toLowerCase() === alvoNome && membros[m]) ehMembro = true;
        });

        if (casa) {
          if (!ehMembro) ref.child(k).child("members").child(nome).set(true);
        } else if (setorSala === alvo.base && ehMembro) {
          ref.child(k).child("members").child(nome).remove();
        }
      });
    }).catch(function () {});
  }

  /* ---------- estilo ---------- */
  function estilos() {
    if (document.getElementById("gestao-css")) return;
    var st = document.createElement("style");
    st.id = "gestao-css";
    st.textContent = [
      ".gestao-btn{font-size:11px;min-height:28px;padding:4px 9px;margin-left:6px;}",
      ".gestao-tag{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;letter-spacing:.4px;background:rgba(45,212,167,.12);border:1px solid rgba(45,212,167,.3);color:#b9f7e6;}",
      ".gestao-back{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(3,8,7,.72);backdrop-filter:blur(4px);z-index:700;}",
      ".gestao-back.open{display:flex;}",
      ".gestao-modal{width:min(420px,100%);background:linear-gradient(180deg,#131f1d,#0d1615);border:1px solid rgba(255,255,255,.09);border-top:3px solid #2dd4a7;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;}",
      ".gestao-head{display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.03);}",
      ".gestao-head strong{font-size:14px;color:#eaf4f1;}",
      ".gestao-head span{display:block;font-size:11.5px;color:#86a39b;}",
      ".gestao-x{width:30px;height:30px;border-radius:9px;background:transparent;border:1px solid rgba(255,255,255,.12);color:#eaf4f1;font-size:17px;line-height:1;cursor:pointer;}",
      ".gestao-corpo{padding:14px 16px 16px;display:flex;flex-direction:column;gap:12px;}",
      ".gestao-corpo label{display:flex;flex-direction:column;gap:5px;font-size:11.5px;letter-spacing:.4px;text-transform:uppercase;color:#7f9d95;font-weight:700;}",
      ".gestao-corpo select{height:40px;border-radius:11px;background:rgba(6,12,11,.75);border:1px solid #1e2e2a;color:#eaf4f1;padding:0 10px;font-size:13.5px;}",
      ".gestao-acoes{display:flex;gap:8px;justify-content:flex-end;margin-top:4px;}",
      ".gestao-salvar{height:40px;padding:0 18px;border-radius:11px;border:none;background:linear-gradient(180deg,#2dd4a7,#12a37f);color:#052a22;font-weight:800;font-size:13px;cursor:pointer;}",
      ".gestao-cancelar{height:40px;padding:0 14px;border-radius:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#eaf4f1;font-size:13px;cursor:pointer;}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------- modal ---------- */
  function fechar() {
    var b = document.getElementById("gestao-back");
    if (b) b.classList.remove("open");
  }

  function montarModal() {
    if (document.getElementById("gestao-back")) return;
    var back = document.createElement("div");
    back.id = "gestao-back";
    back.className = "gestao-back";

    var optsC = CARGOS.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join("");
    var optsS = SETORES.map(function (s) { return '<option value="' + s[0] + '">' + s[1] + '</option>'; }).join("");

    back.innerHTML =
      '<div class="gestao-modal" role="dialog" aria-modal="true">' +
        '<div class="gestao-head">' +
          '<div><strong id="gestao-nome">Conta</strong><span>Trocar cargo e setor</span></div>' +
          '<button type="button" class="gestao-x" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="gestao-corpo">' +
          '<label>Cargo<select id="gestao-cargo">' + optsC + '</select></label>' +
          '<label>Setor<select id="gestao-setor">' + optsS + '</select></label>' +
          '<div class="gestao-acoes">' +
            '<button type="button" class="gestao-cancelar" id="gestao-cancelar">Cancelar</button>' +
            '<button type="button" class="gestao-salvar" id="gestao-salvar">Salvar</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(back);

    back.addEventListener("click", function (e) { if (e.target === back) fechar(); });
    back.querySelector(".gestao-x").addEventListener("click", fechar);
    back.querySelector("#gestao-cancelar").addEventListener("click", fechar);
    back.querySelector("#gestao-salvar").addEventListener("click", salvar);
  }

  var alvoAtual = null;

  function abrir(username) {
    montarModal();
    alvoAtual = username;
    var u = usuarios()[username] || {};
    document.getElementById("gestao-nome").textContent = username;
    var selC = document.getElementById("gestao-cargo");
    var selS = document.getElementById("gestao-setor");
    var cargo = String(u.role || "coletor").toLowerCase();
    var setor = norm(u.setor || "geral");

    if (!selC.querySelector('option[value="' + cargo + '"]')) cargo = "coletor";
    if (!selS.querySelector('option[value="' + setor + '"]')) setor = "geral";

    selC.value = cargo;
    selS.value = setor;
    document.getElementById("gestao-back").classList.add("open");
  }

  function salvar() {
    if (!alvoAtual) return;
    var cargo = document.getElementById("gestao-cargo").value;
    var setor = document.getElementById("gestao-setor").value;

    var d = db();
    var ref = null;
    try { ref = (window.usersRef || usersRef).child(alvoAtual); } catch (e) {}
    if (!ref && d) ref = d.ref("usuarios").child(alvoAtual);
    if (!ref) { avisar("Nao foi possivel salvar", "erro"); return; }

    ref.update({ role: cargo, setor: setor }).then(function () {
      var mapa = usuarios();
      if (mapa[alvoAtual]) {
        mapa[alvoAtual].role = cargo;
        mapa[alvoAtual].setor = setor;
      }
      fechar();
      avisar(alvoAtual + " agora e " + rotuloCargo(cargo) + " - " + rotuloSetor(setor));
      vincularSalaDoSetor(alvoAtual, setor);
      setTimeout(decorar, 120);
      try { if (typeof window.renderAdminUsers === "function") window.renderAdminUsers(); } catch (e) {}
    }).catch(function () {
      avisar("Nao foi possivel salvar", "erro");
    });
  }

  /* ---------- botoes nas linhas ---------- */
  function decorar() {
    if (!podeGerenciar()) return;
    var lista = document.getElementById("users-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".user-row")).forEach(function (row) {
      if (row.dataset.gestao === "1") return;
      var nome = nomeDaLinha(row);
      if (!nome) return;
      row.dataset.gestao = "1";

      var u = usuarios()[nome] || {};
      var tag = document.createElement("span");
      tag.className = "gestao-tag";
      tag.textContent = rotuloCargo(String(u.role || "").toLowerCase()) + " - " + rotuloSetor(norm(u.setor || "geral"));
      row.appendChild(tag);

      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn-icon gestao-btn";
      b.textContent = "Cargo/Setor";
      b.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        abrir(nome);
      });
      row.appendChild(b);
    });
  }

  function iniciar() {
    estilos();
    decorar();
    var lista = document.getElementById("users-list");
    if (lista) {
      new MutationObserver(decorar).observe(lista, { childList: true, subtree: true });
    }
    setInterval(decorar, 1500);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.abrirGestaoConta = abrir;
  window.LOGDIS.cargosDisponiveis = CARGOS;
  window.LOGDIS.setoresDisponiveis = SETORES;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
