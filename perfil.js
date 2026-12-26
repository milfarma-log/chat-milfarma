/* =========================================================
   LOGDIS | nome de exibicao do perfil
   v5: cada linha da lista de utilizadores ganha data-perfil-user,
   para as Cloud Functions saberem qual conta redefinir/excluir.
   ========================================================= */
(function () {
  "use strict";

  var VERDE = "#39ff9c";
  var CORES = {
    admin: "#f5c542",
    supervisor: "#a78bfa",
    lider: "#38bdf8",
    pc: "#22d3ee",
    coletor: "#39ff9c"
  };
  var SELETORES = ".msg .msg-meta strong,.online-user-item .name,#online-modal-list .user-row strong,.memb-nome,.sala-user span,#users-list .user-row strong";

  var mapa = {};
  var cargos = {};
  var assinado = false;
  var alvoAtual = null;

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

  function podeGerenciar() {
    var u = usuario();
    if (!u) return false;
    var r = String(u.role || "").toLowerCase();
    return r === "admin" || r === "supervisor";
  }

  function usuariosGlobais() {
    try { if (window.allUsers) return window.allUsers; } catch (e) {}
    try { if (typeof allUsers !== "undefined" && allUsers) return allUsers; } catch (e) {}
    return {};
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

  function capitalizar(s) {
    return String(s || "").replace(/(^|[\s\-'.])([a-z\u00e0-\u00ff])/g, function (m, p, c) {
      return p + c.toUpperCase();
    });
  }

  function estilos() {
    if (document.getElementById("perfil-css")) return;
    var st = document.createElement("style");
    st.id = "perfil-css";

    var partes = [
      ".msg .msg-meta .role-tag{display:none !important;}",
      ".online-user-item .role-tag{display:none !important;}",
      ".msg-meta strong{letter-spacing:.3px;}",
      ".msg .msg-meta strong,#users-list .user-row strong,.memb-nome,.sala-user span{text-transform:capitalize !important;}",
      ".perfil-btn{font-size:11px;min-height:28px;padding:4px 9px;margin-left:6px;}",
      ".perfil-tag{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;color:" + VERDE + ";background:rgba(57,255,156,.10);border:1px solid rgba(57,255,156,.35);}",
      ".perfil-back{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(3,8,7,.72);backdrop-filter:blur(4px);z-index:740;}",
      ".perfil-back.open{display:flex;}",
      ".perfil-modal{width:min(400px,100%);background:linear-gradient(180deg,#131f1d,#0d1615);border:1px solid rgba(255,255,255,.09);border-top:3px solid " + VERDE + ";border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;}",
      ".perfil-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 16px;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.03);}",
      ".perfil-head strong{font-size:14px;color:" + VERDE + ";}",
      ".perfil-head span{display:block;font-size:11.5px;color:#86a39b;}",
      ".perfil-x{width:30px;height:30px;border-radius:9px;background:transparent;border:1px solid rgba(255,255,255,.12);color:" + VERDE + ";font-size:17px;line-height:1;cursor:pointer;}",
      ".perfil-corpo{padding:14px 16px 16px;display:flex;flex-direction:column;gap:10px;}",
      ".perfil-corpo input{height:42px;border-radius:11px;background:rgba(6,12,11,.75);border:1px solid rgba(57,255,156,.35);color:" + VERDE + ";padding:0 12px;font-size:14px;outline:none;}",
      ".perfil-corpo input:focus{border-color:" + VERDE + ";}",
      ".perfil-dica{font-size:11.5px;color:#86a39b;line-height:1.4;}",
      ".perfil-acoes{display:flex;gap:8px;justify-content:flex-end;}",
      ".perfil-salvar{height:40px;padding:0 18px;border-radius:11px;border:none;background:linear-gradient(180deg,#2dd4a7,#12a37f);color:#052a22;font-weight:800;font-size:13px;cursor:pointer;}",
      ".perfil-cancelar{height:40px;padding:0 14px;border-radius:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:" + VERDE + ";font-size:13px;cursor:pointer;}"
    ];

    var bases = SELETORES.split(",").map(function (s) { return s.trim(); });
    Object.keys(CORES).forEach(function (cargo) {
      var sel = bases.map(function (b) { return b + '[data-role-cor="' + cargo + '"]'; }).join(",");
      partes.push(sel + "{color:" + CORES[cargo] + " !important;}");
    });

    st.textContent = partes.join("");
    document.head.appendChild(st);
  }

  function nomeDe(u) {
    if (!u) return "";
    return mapa[String(u).toLowerCase()] || "";
  }

  function aplicarCor(el, nome) {
    var cargo = String(cargos[String(nome || "").toLowerCase()] || "").toLowerCase();
    if (cargo && CORES[cargo]) el.setAttribute("data-role-cor", cargo);
    else el.removeAttribute("data-role-cor");
  }

  function decorar() {
    var els = document.querySelectorAll(".msg .msg-meta strong");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.dataset.nomeOriginal) el.dataset.nomeOriginal = el.textContent.trim();
      var original = el.dataset.nomeOriginal;
      var novo = capitalizar(nomeDe(original) || original);
      if (el.textContent !== novo) el.textContent = novo;
      aplicarCor(el, original);
    }

    var on = document.querySelectorAll("#online-sidebar-list .online-user-item .name, #online-modal-list .user-row strong");
    for (var j = 0; j < on.length; j++) {
      var e2 = on[j];
      if (!e2.dataset.nomeOriginal) {
        e2.dataset.nomeOriginal = e2.textContent.replace(/\s*\(voc[eê]\)\s*/i, "").trim();
      }
      var o2 = e2.dataset.nomeOriginal;
      var base = capitalizar(nomeDe(o2) || o2);
      var temVoce = /\(voc[eê]\)/i.test(e2.textContent);
      var txt = temVoce ? base + " (voc\u00EA)" : base;
      if (e2.textContent !== txt) e2.textContent = txt;
      aplicarCor(e2, o2);
    }

    var membros = document.querySelectorAll(".memb-nome, .sala-user span");
    for (var k = 0; k < membros.length; k++) {
      var m = membros[k];
      if (!m.dataset.nomeOriginal) m.dataset.nomeOriginal = m.textContent.trim();
      aplicarCor(m, m.dataset.nomeOriginal);
    }

    var linhas = document.querySelectorAll("#users-list .user-row strong");
    for (var l = 0; l < linhas.length; l++) {
      var s = linhas[l];
      if (!s.dataset.nomeOriginal) s.dataset.nomeOriginal = s.textContent.trim();
      aplicarCor(s, s.dataset.nomeOriginal);
    }

    var outros = document.querySelectorAll(".online-pessoa strong, .grupo-quem strong");
    for (var n = 0; n < outros.length; n++) {
      var o = outros[n];
      if (!o.dataset.nomeBase) {
        o.dataset.nomeBase = o.textContent.replace(/\s*\(voc[eê]\)\s*/i, "").trim();
      }
      var temV = /\(voc[eê]\)/i.test(o.textContent);
      var cap = capitalizar(o.dataset.nomeBase) + (temV ? " (voc\u00EA)" : "");
      if (o.textContent !== cap) o.textContent = cap;
    }
  }

  function assinar() {
    if (assinado) return;
    var ref = refUsuarios();
    if (!ref) return;
    assinado = true;
    try {
      ref.on("value", function (snap) {
        var d = snap.val() || {};
        mapa = {};
        cargos = {};
        Object.keys(d).forEach(function (k) {
          var v = d[k] || {};
          var dn = String(v.displayName || v.nomeExibicao || "").trim();
          if (dn) mapa[String(k).toLowerCase()] = dn;
          cargos[String(k).toLowerCase()] = String(v.role || "").toLowerCase();
        });
        decorar();
        decorarLinhas();
      });
    } catch (e) { assinado = false; }
  }

  function campoExibicao() {
    if (document.getElementById("new-displayname")) return;
    var alvo = document.getElementById("new-username");
    if (!alvo || !alvo.parentNode) return;
    var inp = document.createElement("input");
    inp.type = "text";
    inp.id = "new-displayname";
    inp.placeholder = "Nome de exibição (aparece no chat)";
    inp.autocomplete = "off";
    alvo.parentNode.insertBefore(inp, alvo);
  }

  function salvarExibicao() {
    var u = document.getElementById("new-username");
    var n = document.getElementById("new-displayname");
    if (!u || !n) return;
    var nome = String(u.value || "").trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    var exib = String(n.value || "").trim();
    if (!nome || !exib) return;
    var ref = refUsuarios();
    if (!ref) return;
    var tentativas = 0;
    var relogio = setInterval(function () {
      tentativas++;
      if (tentativas > 60) { clearInterval(relogio); return; }
      var mapaG = usuariosGlobais();
      if (!mapaG || !mapaG[nome]) return;
      clearInterval(relogio);
      try { ref.child(nome).update({ displayName: exib }); } catch (e) {}
      n.value = "";
    }, 400);
  }

  function montarModal() {
    if (document.getElementById("perfil-nome-back")) return;
    var back = document.createElement("div");
    back.id = "perfil-nome-back";
    back.className = "perfil-back";
    back.innerHTML =
      '<div class="perfil-modal" role="dialog" aria-modal="true">' +
        '<div class="perfil-head">' +
          '<div><strong>Nome de exibição</strong><span id="perfil-nome-user"></span></div>' +
          '<button type="button" class="perfil-x" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="perfil-corpo">' +
          '<input type="text" id="perfil-nome-input" maxlength="24" placeholder="Nome que aparece no chat" autocomplete="off">' +
          '<div class="perfil-dica">Esse nome aparece nas mensagens e na lista de online. Deixe vazio para usar o login.</div>' +
          '<div class="perfil-acoes">' +
            '<button type="button" class="perfil-cancelar" id="perfil-nome-cancelar">Cancelar</button>' +
            '<button type="button" class="perfil-salvar" id="perfil-nome-salvar">Salvar</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(back);

    back.addEventListener("click", function (e) { if (e.target === back) fecharModal(); });
    back.querySelector(".perfil-x").addEventListener("click", fecharModal);
    back.querySelector("#perfil-nome-cancelar").addEventListener("click", fecharModal);
    back.querySelector("#perfil-nome-salvar").addEventListener("click", salvarNome);
    back.querySelector("#perfil-nome-input").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); salvarNome(); }
    });
  }

  function fecharModal() {
    var b = document.getElementById("perfil-nome-back");
    if (b) b.classList.remove("open");
    alvoAtual = null;
  }

  function abrirModal(nome) {
    montarModal();
    alvoAtual = nome;
    document.getElementById("perfil-nome-user").textContent = nome;
    var inp = document.getElementById("perfil-nome-input");
    inp.value = nomeDe(nome) || "";
    document.getElementById("perfil-nome-back").classList.add("open");
    setTimeout(function () { inp.focus(); inp.select(); }, 60);
  }

  function salvarNome() {
    if (!alvoAtual) return;
    var ref = refUsuarios();
    if (!ref) { avisar("Nao foi possivel salvar", "erro"); return; }

    var nome = alvoAtual;
    var valor = String(document.getElementById("perfil-nome-input").value || "").trim();

    var tarefa;
    if (!valor) {
      tarefa = ref.child(nome).child("displayName").remove();
      delete mapa[String(nome).toLowerCase()];
    } else {
      tarefa = ref.child(nome).update({ displayName: valor });
      mapa[String(nome).toLowerCase()] = valor;
    }

    tarefa.then(function () {
      fecharModal();
      avisar(valor ? "Nome de exibição salvo" : "Nome de exibição removido");
      decorar();
      decorarLinhas();
    }).catch(function () {
      avisar("Nao foi possivel salvar", "erro");
    });
  }

  function nomeDaLinha(row) {
    var txt = (row.textContent || "").toLowerCase();
    var g = usuariosGlobais();
    var achou = null;
    Object.keys(g).forEach(function (k) {
      var kk = String(k).toLowerCase();
      if (txt.indexOf(kk) !== -1 && (!achou || kk.length > achou.length)) achou = String(k);
    });
    return achou;
  }

  function decorarLinhas() {
    if (!podeGerenciar()) return;
    var lista = document.getElementById("users-list");
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll(".user-row")).forEach(function (row) {
      if (row.dataset.perfilOk === "1") return;
      var nome = nomeDaLinha(row);
      if (!nome) return;
      row.dataset.perfilOk = "1";
      row.dataset.perfilUser = nome;

      var exib = nomeDe(nome);
      if (exib) {
        var tag = document.createElement("span");
        tag.className = "perfil-tag";
        tag.textContent = capitalizar(exib);
        row.appendChild(tag);
      }

      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn-icon perfil-btn";
      b.textContent = "Nome";
      b.title = "Editar nome de exibição";
      b.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        abrirModal(nome);
      });
      row.appendChild(b);
    });
  }

  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("#create-user-btn") : null;
    if (b) salvarExibicao();
  }, true);

  function ciclo() {
    estilos();
    campoExibicao();
    decorar();
    decorarLinhas();
  }

  function iniciar() {
    ciclo();
    assinar();

    var alvos = ["messages", "online-sidebar-list", "online-modal-list", "tab-users", "users-list", "online-setor-lista", "grupo-lista"];
    alvos.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      try { new MutationObserver(ciclo).observe(el, { childList: true, subtree: true }); } catch (e) {}
    });

    var obsGeral = new MutationObserver(function () {
      ["online-setor-lista", "grupo-lista"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el && !el.__perfilObs) {
          el.__perfilObs = true;
          try { new MutationObserver(ciclo).observe(el, { childList: true, subtree: true }); } catch (e) {}
        }
      });
    });
    try { obsGeral.observe(document.body, { childList: true, subtree: false }); } catch (e) {}

    setInterval(ciclo, 1200);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.nomeDeExibicao = nomeDe;
  window.LOGDIS.corDoCargo = function (c) { return CORES[String(c || "").toLowerCase()] || VERDE; };
  window.LOGDIS.capitalizarNome = capitalizar;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
