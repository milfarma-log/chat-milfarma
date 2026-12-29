/* =========================================================
   LOGDIS | Online agora agrupado por setor
   v2: NÃO cria mais ouvintes próprios em "online" e "usuarios".
   Lê onlineData / allUsers, que o index já mantém com um único
   ouvinte por nó (antes eram três).
   v3: botões Conversar e Derrubar em cada pessoa, só para os
   cargos liberados.
   ========================================================= */
(function () {
  "use strict";

  var ORDEM = [
    "ressuprimento_manha",
    "ressuprimento_tarde",
    "checkout",
    "picking",
    "recebimento",
    "expedicao",
    "geral",
    "todos",
    "sem_setor"
  ];

  var ROTULOS = {
    ressuprimento_manha: "Ressuprimento (Manhã)",
    ressuprimento_tarde: "Ressuprimento (Tarde)",
    checkout: "Checkout",
    picking: "Picking",
    recebimento: "Recebimento",
    expedicao: "Expedição",
    geral: "Geral",
    todos: "Todos os setores",
    sem_setor: "Sem setor"
  };

  var CORES = {
    admin: "#f5c542",
    supervisor: "#a78bfa",
    lider: "#38bdf8",
    pc: "#22d3ee",
    coletor: "#39ff9c"
  };

  var recolhidos = {};
  var filtro = "";
  var indice = {};
  var ultimoHtml = null;

  var ICONE_CONVERSA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 3z"/></svg>';

  /* ---------- dados vindos do index (sem ouvinte próprio) ---------- */
  function dadosOnline() {
    try { if (typeof onlineData !== "undefined" && onlineData) return onlineData; } catch (e) {}
    return {};
  }

  function dadosUsuarios() {
    try { if (typeof allUsers !== "undefined" && allUsers) return allUsers; } catch (e) {}
    try { if (window.allUsers) return window.allUsers; } catch (e) {}
    return {};
  }

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function escapar(s) {
    return String(s).replace(/[&<>\"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function chaveSetor(valor) {
    var v = norm(valor).replace(/\s+/g, "_");
    return v || "sem_setor";
  }

  function rotulo(chave) {
    if (ROTULOS[chave]) return ROTULOS[chave];
    return chave.replace(/_/g, " ").replace(/^\w/, function (c) { return c.toUpperCase(); });
  }

  function usuarioAtual() {
    try {
      if (window.currentUser) return window.currentUser.username;
      if (typeof currentUser !== "undefined" && currentUser) return currentUser.username;
    } catch (e) {}
    return null;
  }

  function euCompleto() {
    try { if (typeof currentUser !== "undefined" && currentUser) return currentUser; } catch (e) {}
    return window.currentUser || null;
  }

  function avisar(msg, tipo) {
    try { window.LOGDIS.toast(msg, tipo); } catch (e) { console.log(msg); }
  }

  /* ---------- quem pode o quê ---------- */
  function podeConversar(pessoa) {
    var u = euCompleto();
    if (!u || !pessoa || pessoa.nome === u.username) return false;
    var L = window.LOGDIS || {};
    return Boolean(L.abrirConversaDireta && L.podeIniciarConversa && L.podeIniciarConversa());
  }

  function podeDerrubar(pessoa) {
    var u = euCompleto();
    if (!u || !pessoa || pessoa.nome === u.username) return false;
    var L = window.LOGDIS || {};
    if (!L.podeDerrubar || !L.podeDerrubar(u)) return false;
    return u.role === "admin" || pessoa.role !== "admin";
  }

  function acharPessoa(nome) {
    return montarLista().filter(function (p) { return p.nome === nome; })[0] || null;
  }

  function conversar(nome) {
    var p = acharPessoa(nome);
    if (!p) { avisar("Essa pessoa saiu do chat.", "aviso"); return; }
    if (!podeConversar(p)) return;
    fechar();
    window.LOGDIS.abrirConversaDireta(p.nome);
  }

  async function derrubar(nome) {
    var p = acharPessoa(nome);
    if (!p) { avisar("Essa pessoa já saiu do chat.", "aviso"); return; }
    if (!podeDerrubar(p)) return;
    if (!confirm('Derrubar "' + p.exib + '"? A pessoa sai do chat e precisa entrar de novo.')) return;
    try {
      await kickRef.child(p.nome).set({
        kickedAt: firebase.database.ServerValue.TIMESTAMP,
        by: euCompleto().username
      });
      await onlineRef.child(p.nome).remove();
      avisar(p.exib + " foi derrubado(a).");
    } catch (e) {
      avisar("Não foi possível derrubar essa pessoa.", "erro");
    }
  }

  function montarIndice() {
    indice = {};
    var users = dadosUsuarios();
    Object.keys(users || {}).forEach(function (k) {
      indice[String(k).toLowerCase()] = users[k] || {};
    });
  }

  function montarLista() {
    var online = dadosOnline();
    var lista = [];
    Object.keys(online || {}).forEach(function (k) {
      var o = online[k] || {};
      var nome = o.username || k;
      var u = indice[String(nome).toLowerCase()] || {};
      lista.push({
        nome: nome,
        exib: String(u.displayName || u.nomeExibicao || "").trim() || nome,
        role: String(u.role || o.role || "").toLowerCase(),
        chave: chaveSetor(u.setor || "")
      });
    });
    return lista;
  }

  function agrupar(lista) {
    var grupos = {};
    lista.forEach(function (p) {
      if (!grupos[p.chave]) grupos[p.chave] = [];
      grupos[p.chave].push(p);
    });

    var chaves = Object.keys(grupos).sort(function (a, b) {
      var ia = ORDEM.indexOf(a);
      var ib = ORDEM.indexOf(b);
      if (ia === -1) ia = 99;
      if (ib === -1) ib = 99;
      if (ia !== ib) return ia - ib;
      return a.localeCompare(b);
    });

    chaves.forEach(function (c) {
      grupos[c].sort(function (a, b) { return a.exib.localeCompare(b.exib, "pt-BR"); });
    });

    return chaves.map(function (c) { return { chave: c, itens: grupos[c] }; });
  }

  function render() {
    var online = dadosOnline();
    var total = Object.keys(online || {}).length;
    var c1 = document.getElementById("online-setor-total");
    if (c1) c1.textContent = total;
    var c2 = document.getElementById("online-menu-count");
    if (c2) c2.textContent = total;

    var box = document.getElementById("online-setor-lista");
    if (!box) return;

    montarIndice();
    var q = norm(filtro);
    var lista = montarLista().filter(function (p) {
      if (!q) return true;
      return norm(p.exib + " " + p.nome).indexOf(q) !== -1;
    });

    if (!lista.length) {
      ultimoHtml = null;
      box.innerHTML = '<div class="online-vazio">' +
        (q ? "Ninguém encontrado com esse nome." : "Ninguém online agora.") + '</div>';
      return;
    }

    var eu = String(usuarioAtual() || "").toLowerCase();
    var grupos = agrupar(lista);
    var html = "";

    grupos.forEach(function (g) {
      var fechado = Boolean(recolhidos[g.chave]) && !q;
      html += '<div class="online-grupo' + (fechado ? " fechado" : "") + '" data-grupo="' + g.chave + '">' +
        '<button type="button" class="online-grupo-head">' +
          '<span class="online-grupo-nome">' + escapar(rotulo(g.chave)) + '</span>' +
          '<span class="online-grupo-qtd">' + g.itens.length + '</span>' +
          '<span class="online-grupo-seta">&#9662;</span>' +
        '</button>' +
        '<div class="online-grupo-itens">';

      g.itens.forEach(function (p) {
        var cor = CORES[p.role] || "#7f9d95";
        var voce = String(p.nome).toLowerCase() === eu;
        html += '<div class="online-pessoa">' +
          '<span class="online-dot"></span>' +
          '<strong style="color:' + cor + '">' + escapar(p.exib) + (voce ? " (você)" : "") + '</strong>' +
          (podeConversar(p)
            ? '<button type="button" class="online-acao" data-acao="conversar" data-nome="' + escapar(p.nome) +
              '" aria-label="Conversar com ' + escapar(p.exib) + '">' + ICONE_CONVERSA + '<span>Conversar</span></button>'
            : "") +
          (podeDerrubar(p)
            ? '<button type="button" class="online-acao perigo" data-acao="derrubar" data-nome="' + escapar(p.nome) +
              '" aria-label="Derrubar ' + escapar(p.exib) + '">Derrubar</button>'
            : "") +
        '</div>';
      });

      html += '</div></div>';
    });

    /* so redesenha quando muda: senao o botao some debaixo do clique */
    if (html === ultimoHtml && box.firstChild) return;
    ultimoHtml = html;
    box.innerHTML = html;

    Array.prototype.slice.call(box.querySelectorAll(".online-grupo-head")).forEach(function (b) {
      b.addEventListener("click", function () {
        var g = b.parentNode;
        var chave = g.getAttribute("data-grupo");
        g.classList.toggle("fechado");
        recolhidos[chave] = g.classList.contains("fechado");
      });
    });
  }

  function estilos() {
    if (document.getElementById("online-css")) return;
    var st = document.createElement("style");
    st.id = "online-css";
    st.textContent = [
      ".online-section{display:none !important;}",
      ".online-menu{padding:8px;border-top:1px solid rgba(255,255,255,.08);}",
      ".online-menu-btn{width:100%;display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:10px;background:rgba(57,255,156,.06);border:1px solid rgba(57,255,156,.35);color:#39ff9c;font-size:12.5px;font-weight:700;cursor:pointer;}",
      ".online-menu-btn:hover{background:rgba(57,255,156,.12);}",
      ".online-menu-dot{width:8px;height:8px;border-radius:50%;background:#39ff9c;box-shadow:0 0 8px #39ff9c;flex:0 0 8px;}",
      ".online-menu-count{margin-left:auto;min-width:20px;height:18px;line-height:16px;text-align:center;padding:0 5px;border-radius:999px;border:1px solid #ff3b3b;color:#ff3b3b;font-size:11px;font-weight:800;background:transparent;}",
      ".online-back{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(3,8,7,.72);backdrop-filter:blur(4px);z-index:760;}",
      ".online-back.open{display:flex;}",
      ".online-modal{width:min(430px,100%);max-height:86dvh;display:flex;flex-direction:column;background:linear-gradient(180deg,#131f1d,#0d1615);border:1px solid rgba(255,255,255,.09);border-top:3px solid #39ff9c;border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;}",
      ".online-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 16px;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.03);}",
      ".online-head strong{font-size:14px;color:#39ff9c;}",
      ".online-head span{margin-left:6px;padding:1px 7px;border-radius:999px;border:1px solid rgba(57,255,156,.5);font-size:11px;font-weight:800;}",
      ".online-x{width:30px;height:30px;border-radius:9px;background:transparent;border:1px solid rgba(255,255,255,.12);color:#39ff9c;font-size:17px;line-height:1;cursor:pointer;}",
      ".online-body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:10px;overflow:hidden;}",
      "#online-setor-busca{height:40px;border-radius:11px;background:rgba(6,12,11,.75);border:1px solid rgba(57,255,156,.35);color:#39ff9c;padding:0 12px;font-size:13.5px;outline:none;}",
      "#online-setor-busca::placeholder{color:rgba(57,255,156,.5);}",
      "#online-setor-lista{overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px;}",
      ".online-grupo{border:1px solid rgba(57,255,156,.22);border-radius:12px;overflow:hidden;background:rgba(255,255,255,.02);}",
      ".online-grupo-head{width:100%;display:flex;align-items:center;gap:8px;padding:9px 11px;background:rgba(57,255,156,.07);border:none;color:#39ff9c;font-size:12.5px;font-weight:800;letter-spacing:.3px;text-transform:uppercase;cursor:pointer;}",
      ".online-grupo-qtd{margin-left:auto;padding:1px 7px;border-radius:999px;border:1px solid rgba(57,255,156,.45);font-size:11px;font-weight:800;}",
      ".online-grupo-seta{transition:transform .15s;font-size:11px;}",
      ".online-grupo.fechado .online-grupo-seta{transform:rotate(-90deg);}",
      ".online-grupo.fechado .online-grupo-itens{display:none;}",
      ".online-grupo-itens{display:flex;flex-direction:column;}",
      ".online-pessoa{display:flex;align-items:center;gap:8px;padding:8px 11px;border-top:1px solid rgba(255,255,255,.05);font-size:13px;}",
      ".online-pessoa strong{font-weight:700;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
      ".online-acao{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:5px;height:30px;padding:0 10px;border-radius:9px;border:1px solid rgba(45,212,167,.4);background:rgba(45,212,167,.14);color:#b9f7e6;font-size:12px;font-weight:700;cursor:pointer;}",
      ".online-acao:hover{background:rgba(45,212,167,.3);border-color:#2dd4a7;}",
      ".online-acao.perigo{border-color:rgba(239,68,68,.45);background:rgba(239,68,68,.12);color:#fca5a5;}",
      ".online-acao.perigo:hover{background:rgba(239,68,68,.28);border-color:#ef4444;color:#fff;}",
      ".online-acao svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}",
      ".online-dot{width:8px;height:8px;border-radius:50%;background:#39ff9c;box-shadow:0 0 8px #39ff9c;flex:0 0 8px;}",
      ".online-vazio{font-size:12.5px;color:#86a39b;text-align:center;padding:16px;}",
      "@media (max-width:700px){.online-modal{max-height:88dvh;}.online-acao{height:38px;min-width:38px;}.online-acao span{display:none;}}"
    ].join("");
    document.head.appendChild(st);
  }

  function montarModal() {
    if (document.getElementById("online-setor-back")) return;
    var back = document.createElement("div");
    back.id = "online-setor-back";
    back.className = "online-back";
    back.innerHTML =
      '<div class="online-modal" role="dialog" aria-modal="true">' +
        '<div class="online-head">' +
          '<strong>Online agora <span id="online-setor-total">0</span></strong>' +
          '<button type="button" class="online-x" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="online-body">' +
          '<input type="text" id="online-setor-busca" placeholder="Buscar pessoa..." autocomplete="off">' +
          '<div id="online-setor-lista"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(back);

    back.addEventListener("click", function (e) { if (e.target === back) fechar(); });
    back.querySelector(".online-x").addEventListener("click", fechar);
    back.querySelector("#online-setor-lista").addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest(".online-acao") : null;
      if (!b) return;
      var nome = b.getAttribute("data-nome");
      if (b.getAttribute("data-acao") === "conversar") conversar(nome);
      else derrubar(nome);
    });
    back.querySelector("#online-setor-busca").addEventListener("input", function (e) {
      filtro = e.target.value;
      render();
    });
  }

  function abrir() {
    montarModal();
    var back = document.getElementById("online-setor-back");
    if (!back) return;
    back.classList.add("open");
    montarIndice();
    render();
    setTimeout(function () {
      var b = document.getElementById("online-setor-busca");
      if (b) b.focus();
    }, 60);
  }

  function fechar() {
    var b = document.getElementById("online-setor-back");
    if (b) b.classList.remove("open");
  }

  function botaoLateral() {
    if (document.getElementById("online-menu-btn")) return;
    var sec = document.querySelector(".online-section");
    if (!sec || !sec.parentNode) return;
    var wrap = document.createElement("div");
    wrap.className = "online-menu";
    wrap.innerHTML =
      '<button type="button" id="online-menu-btn" class="online-menu-btn">' +
        '<span class="online-menu-dot"></span>' +
        '<span>Online agora</span>' +
        '<span class="online-menu-count" id="online-menu-count">0</span>' +
      '</button>';
    sec.parentNode.insertBefore(wrap, sec);
    wrap.querySelector("#online-menu-btn").addEventListener("click", abrir);
  }

  function guardarBotaoTopo() {
    var b = document.getElementById("online-btn");
    if (!b || b.dataset.onlineOk === "1") return;
    b.dataset.onlineOk = "1";
    b.addEventListener("click", function () {
      var antigo = document.getElementById("online-modal");
      if (antigo) antigo.classList.remove("open");
      abrir();
    });
  }

  function ciclo() {
    estilos();
    botaoLateral();
    guardarBotaoTopo();
    montarModal();
    render();
  }

  function iniciar() {
    ciclo();
    setInterval(ciclo, 1200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
