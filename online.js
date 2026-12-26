/* =========================================================
   LOGDIS | Online agora agrupado por setor
   - tira a lista "Online agora" da barra lateral e a troca
     por um botao compacto;
   - o botao da lateral e o botao Online do cabecalho abrem um
     painel com as pessoas online agrupadas por setor, com
     busca e grupos recolhiveis.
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

  var online = {};
  var users = {};
  var indice = {};
  var recolhidos = {};
  var filtro = "";
  var assinado = false;

  function db() {
    try {
      if (typeof firebase !== "undefined" && firebase.database) return firebase.database();
    } catch (e) {}
    return null;
  }

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function escapar(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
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

  function montarIndice() {
    indice = {};
    Object.keys(users || {}).forEach(function (k) {
      indice[String(k).toLowerCase()] = users[k] || {};
    });
  }

  function montarLista() {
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
    var total = Object.keys(online || {}).length;
    var c1 = document.getElementById("online-setor-total");
    if (c1) c1.textContent = total;
    var c2 = document.getElementById("online-menu-count");
    if (c2) c2.textContent = total;

    var box = document.getElementById("online-setor-lista");
    if (!box) return;

    var q = norm(filtro);
    var lista = montarLista().filter(function (p) {
      if (!q) return true;
      return norm(p.exib + " " + p.nome).indexOf(q) !== -1;
    });

    if (!lista.length) {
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
        '</div>';
      });

      html += '</div></div>';
    });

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
      ".online-pessoa strong{font-weight:700;}",
      ".online-dot{width:8px;height:8px;border-radius:50%;background:#39ff9c;box-shadow:0 0 8px #39ff9c;flex:0 0 8px;}",
      ".online-vazio{font-size:12.5px;color:#86a39b;text-align:center;padding:16px;}",
      "@media (max-width:700px){.online-modal{max-height:88dvh;}}"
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

  function assinar() {
    if (assinado) return;
    var d = db();
    if (!d) return;
    assinado = true;
    try {
      d.ref("online").on("value", function (snap) {
        online = snap.val() || {};
        render();
      });
      d.ref("usuarios").on("value", function (snap) {
        users = snap.val() || {};
        montarIndice();
        render();
      });
    } catch (e) { assinado = false; }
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
    assinar();
    setInterval(ciclo, 1200);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.abrirOnlinePorSetor = abrir;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
