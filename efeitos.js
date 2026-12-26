/* =========================================================
   LOGDIS | efeitos de anel + foto de perfil
   v14: sem grade de avatares prontos. O avatar e so a foto
   importada (opcional) ou as iniciais; os efeitos do anel
   continuam. Le e grava no no "usuarios".
   ========================================================= */
(function () {
  "use strict";

  var MASCARA = [2, 3, 4, 5, 9, 10, 13, 14, 19, 20, 22, 23, 26, 27, 30, 46, 47, 48];
  var CORES = { admin: "#f5c542", lider: "#38bdf8", supervisor: "#7c3aed", pc: "#22d3ee", coletor: "#4ade80" };
  var COR_PADRAO = "#2dd4a7";
  var NOMES = [
    "Pulso radial", "Arco unico", "Arcos opostos", "Tres arcos", "Pontilhado andando",
    "Espessura pulsante", "Encolher e voltar", "Anel duplo", "Setores piscando", "Faixa clara",
    "Tremor de contorno", "Contorno organico", "Arco de 300 graus", "Falhas girando", "Duas cores",
    "Espessura em degraus", "Brilho interno", "Aura externa", "Degrade diagonal", "Oito tracos",
    "Feixe diagonal", "Reflexo girando", "Luzes opostas", "Neon falhando", "Flash duplo",
    "Canto iluminado", "Luz com cauda", "Scanner horizontal", "Scanner vertical", "Luz quicando",
    "Pendulo", "Flutuacao", "Respiracao", "Inclinacao 3D", "Vira ao contrario",
    "Tremor de entrada", "Zoom de foco", "Salto", "Vibracao sutil", "Orbita",
    "Holograma", "Chuva de pixels", "Ruido", "Glitch", "Estatica de TV",
    "Radar", "Eclipse", "Anel de energia", "Particulas orbitando", "Sinal de notificacao"
  ];
  var PREFIXO = "chat_fx_";
  var PREFIXO_IMG = "chat_avi_";

  var mapa = {};
  var cargos = {};
  var mapaAvImg = {};
  var atual = null;
  var meu = null;
  var meuAvImg = null;
  var inscrito = false;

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
    if (!d) return null;
    return d.ref("usuarios");
  }

  function usuarioAtual() {
    try {
      if (typeof currentUser !== "undefined" && currentUser && currentUser.username) {
        return String(currentUser.username);
      }
    } catch (e) {}
    return null;
  }

  function cargoAtual() {
    try {
      if (typeof currentUser !== "undefined" && currentUser && currentUser.role) {
        return String(currentUser.role).toLowerCase();
      }
    } catch (e) {}
    return "";
  }

  function lerLocal(u) {
    try { var v = localStorage.getItem(PREFIXO + u); return v ? parseInt(v, 10) : null; } catch (e) { return null; }
  }
  function gravarLocal(u, n) {
    try { localStorage.setItem(PREFIXO + u, String(n)); } catch (e) {}
  }
  function lerImgLocal(u) {
    try { return localStorage.getItem(PREFIXO_IMG + u) || null; } catch (e) { return null; }
  }
  function gravarImgLocal(u, v) {
    try {
      if (v) localStorage.setItem(PREFIXO_IMG + u, v);
      else localStorage.removeItem(PREFIXO_IMG + u);
    } catch (e) {}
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

  function corDoCargo(c) { return CORES[c] || COR_PADRAO; }
  function textoDoCargo(c) { return c === "supervisor" ? "#ffffff" : "#04241c"; }

  function nomeDe(el) {
    if (!el.closest) return "";
    var raiz = el.closest(".msg") || el.closest(".msg-meta");
    if (!raiz) return "";
    var s = raiz.querySelector("strong");
    return s ? s.textContent.trim() : "";
  }

  function cargoDe(el) {
    if (!el.closest) return "";
    var raiz = el.closest(".msg") || el.closest(".msg-meta");
    if (!raiz) return "";
    var tag = raiz.querySelector(".role-tag");
    return tag ? tag.textContent.trim().toLowerCase() : "";
  }

  function assinarUsuarios() {
    if (inscrito) return;
    var ref = refUsuarios();
    if (!ref) return;
    inscrito = true;
    try {
      ref.on("value", function (snap) {
        var data = snap.val() || {};
        var novo = {};
        var novosCargos = {};
        var novasImgs = {};
        Object.keys(data).forEach(function (k) {
          var u = data[k];
          if (!u) return;
          var chave = String(k).toLowerCase();
          if (u.efeito) novo[chave] = parseInt(u.efeito, 10);
          if (u.avatarImg) novasImgs[chave] = String(u.avatarImg);
          if (u.role) novosCargos[chave] = String(u.role).toLowerCase();
        });
        mapa = novo;
        cargos = novosCargos;
        mapaAvImg = novasImgs;
        if (atual && meu === null && mapa[atual.toLowerCase()]) {
          meu = mapa[atual.toLowerCase()];
          gravarLocal(atual, meu);
        }
        if (atual && meuAvImg === null && mapaAvImg[atual.toLowerCase()]) {
          meuAvImg = mapaAvImg[atual.toLowerCase()];
          gravarImgLocal(atual, meuAvImg);
        }
        decorar();
      });
    } catch (e) { inscrito = false; }
  }

  function aplicarFoto(el, nome) {
    var chave = (nome || "").toLowerCase();
    var img = (nome && mapaAvImg[chave]) || (nome && atual && chave === atual.toLowerCase() ? meuAvImg : null);

    if (!img) {
      if (el.dataset.av) {
        el.style.backgroundImage = "";
        el.style.backgroundSize = "";
        el.style.backgroundPosition = "";
        el.dataset.av = "";
      }
      return;
    }

    var marcaImg = "img" + img.length + img.slice(-16);
    if (el.dataset.av !== marcaImg || !el.style.backgroundImage || el.style.backgroundImage === "none") {
      el.style.backgroundImage = 'url("' + img + '")';
      el.style.backgroundSize = "cover";
      el.style.backgroundPosition = "center";
      el.style.backgroundRepeat = "no-repeat";
      el.style.color = "transparent";
      el.style.textShadow = "none";
      el.dataset.av = marcaImg;
    }
  }

  function aplicar(el) {
    if (el.closest && el.closest("#fx-modal")) return;

    var nome = nomeDe(el).toLowerCase();
    var cargo = cargoDe(el) || (nome && cargos[nome]) || "";
    var n = (nome && mapa[nome]) || 1;

    if (el.dataset.fx !== String(n)) {
      el.classList.remove("fx-m");
      for (var i = 1; i <= 50; i++) el.classList.remove("fx-" + i);
      el.classList.add("fx-" + n);
      if (MASCARA.indexOf(n) !== -1) el.classList.add("fx-m");
      el.dataset.fx = String(n);
    }

    var cor = corDoCargo(cargo);
    el.style.setProperty("--c", cor);
    el.style.backgroundColor = cor;
    el.style.color = textoDoCargo(cargo);

    aplicarFoto(el, nome);
  }

  function decorar() {
    var u = usuarioAtual();
    if (u && u !== atual) {
      atual = u;
      meu = lerLocal(u);
      meuAvImg = lerImgLocal(u);
      assinarUsuarios();
      try {
        var ref = refUsuarios();
        if (ref) {
          ref.child(u).child("efeito").once("value", function (snap) {
            var v = snap.val();
            if (v) {
              meu = parseInt(v, 10);
              mapa[u.toLowerCase()] = meu;
              gravarLocal(u, meu);
              decorar();
            }
          });
          ref.child(u).child("avatarImg").once("value", function (snap) {
            var v = snap.val();
            if (v) {
              meuAvImg = String(v);
              mapaAvImg[u.toLowerCase()] = meuAvImg;
              gravarImgLocal(u, meuAvImg);
              decorar();
            }
          });
        }
      } catch (e) {}
    }
    document.querySelectorAll(".avatar-iniciais").forEach(aplicar);
  }

  /* ---------- foto de perfil ---------- */
  function redimensionar(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var lado = 160;
        var canvas = document.createElement("canvas");
        canvas.width = lado;
        canvas.height = lado;
        var ctx = canvas.getContext("2d");
        var escala = Math.max(lado / img.width, lado / img.height);
        var w = Math.round(img.width * escala);
        var h = Math.round(img.height * escala);
        ctx.drawImage(img, Math.round((lado - w) / 2), Math.round((lado - h) / 2), w, h);
        var data = reader.result;
        try { data = canvas.toDataURL("image/jpeg", 0.82); } catch (e) {}
        cb(data);
      };
      img.onerror = function () { avisar("Nao foi possivel ler a imagem", "erro"); };
      img.src = reader.result;
    };
    reader.onerror = function () { avisar("Nao foi possivel ler o arquivo", "erro"); };
    reader.readAsDataURL(file);
  }

  function salvarImagem(data) {
    meuAvImg = data;
    var ref = refUsuarios();
    if (atual) {
      gravarImgLocal(atual, data);
      mapaAvImg[atual.toLowerCase()] = data;
      if (ref) {
        try {
          ref.child(atual).child("avatarImg").set(data).then(function () {
            avisar("Foto salva no seu perfil");
          }).catch(function () {
            avisar("Foto aplicada aqui, mas nao salvou no perfil", "erro");
          });
        } catch (e) {}
      }
    }
    document.querySelectorAll(".avatar-iniciais").forEach(function (el) {
      el.dataset.av = "";
    });
    decorar();
    marcarSelecionado();
  }

  function removerImagem() {
    meuAvImg = null;
    var ref = refUsuarios();
    if (atual) {
      gravarImgLocal(atual, null);
      delete mapaAvImg[atual.toLowerCase()];
      if (ref) {
        try { ref.child(atual).child("avatarImg").remove(); } catch (e) {}
      }
    }
    document.querySelectorAll(".avatar-iniciais").forEach(function (el) {
      el.dataset.av = "";
      el.style.backgroundImage = "";
    });
    decorar();
    marcarSelecionado();
    avisar("Foto removida");
  }

  /* ---------- painel ---------- */
  function fecharPainel() {
    var b = document.getElementById("fx-modal");
    if (b) b.classList.remove("open");
  }

  function marcarSelecionado() {
    var grid = document.getElementById("fx-grid");
    if (grid) {
      grid.querySelectorAll(".fx-opt").forEach(function (o) {
        o.classList.toggle("sel", String(meu) === o.dataset.n);
      });
    }
    var imp = document.getElementById("fx-imp-btn");
    if (imp) imp.classList.toggle("sel", !!meuAvImg);
    var rem = document.getElementById("fx-rem-btn");
    if (rem) rem.style.display = meuAvImg ? "inline-flex" : "none";
  }

  function escolher(n) {
    n = parseInt(n, 10);
    if (!(n >= 1 && n <= 50)) return;
    meu = n;
    if (atual) {
      gravarLocal(atual, n);
      mapa[atual.toLowerCase()] = n;
    }
    var ref = refUsuarios();
    if (ref && atual) {
      try { ref.child(atual).child("efeito").set(n); } catch (e) {}
    }
    decorar();
    marcarSelecionado();
    fecharPainel();
    avisar("Efeito " + n + " escolhido: " + NOMES[n - 1]);
  }

  function montarPainel() {
    if (document.getElementById("fx-modal")) return;

    var back = document.createElement("div");
    back.id = "fx-modal";
    back.className = "fx-backdrop";
    back.innerHTML =
      '<div class="fx-modal" role="dialog" aria-modal="true" aria-label="Foto e efeito do avatar">' +
        '<div class="fx-head">' +
          '<div><strong>Foto e efeito do avatar</strong><br><span>Importe uma foto (opcional) e escolha o efeito do anel</span></div>' +
          '<button type="button" class="fx-close" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="fx-scroll">' +
          '<div class="fx-sec-title">Minha foto</div>' +
          '<div class="fx-import">' +
            '<input id="fx-file" class="fx-file" type="file" accept="image/*">' +
            '<button type="button" class="fx-btn-imp" id="fx-imp-btn">Importar foto</button>' +
            '<button type="button" class="fx-btn-rem" id="fx-rem-btn">Remover foto</button>' +
          '</div>' +
          '<div class="fx-dica">Sem foto, o avatar mostra as suas iniciais.</div>' +
          '<div class="fx-sec-title">Efeito do anel</div>' +
          '<div class="fx-busca-wrap"><input id="fx-busca" class="fx-busca" type="search" placeholder="Buscar efeito..." aria-label="Buscar efeito"></div>' +
          '<div class="fx-grid" id="fx-grid"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(back);

    var grid = back.querySelector("#fx-grid");
    var cargo = cargoAtual();
    var cor = corDoCargo(cargo);
    var corTexto = textoDoCargo(cargo);

    for (var i = 1; i <= 50; i++) {
      var op = document.createElement("button");
      op.type = "button";
      op.className = "fx-opt";
      op.dataset.n = String(i);
      op.innerHTML =
        '<span class="avatar-iniciais fx-av fx-' + i + (MASCARA.indexOf(i) !== -1 ? ' fx-m' : '') + '">IT</span>' +
        '<b>' + i + '</b><i>' + NOMES[i - 1] + '</i>';
      var av = op.querySelector(".avatar-iniciais");
      av.style.backgroundColor = cor;
      av.style.color = corTexto;
      av.style.setProperty("--c", cor);
      grid.appendChild(op);
    }

    grid.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".fx-opt") : null;
      if (b) escolher(b.dataset.n);
    });

    var input = back.querySelector("#fx-file");
    var botaoImp = back.querySelector("#fx-imp-btn");
    var botaoRem = back.querySelector("#fx-rem-btn");

    botaoImp.addEventListener("click", function () { input.value = ""; input.click(); });
    botaoRem.addEventListener("click", removerImagem);
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { avisar("Escolha um arquivo de imagem", "erro"); return; }
      redimensionar(file, salvarImagem);
    });

    back.addEventListener("click", function (e) { if (e.target === back) fecharPainel(); });
    back.querySelector(".fx-close").addEventListener("click", fecharPainel);

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") fecharPainel();
    });

    var busca = back.querySelector("#fx-busca");
    busca.addEventListener("input", function () {
      var q2 = busca.value.trim().toLowerCase();
      grid.querySelectorAll(".fx-opt").forEach(function (o) {
        var txt = (o.textContent || "").toLowerCase();
        o.style.display = (!q2 || txt.indexOf(q2) !== -1) ? "" : "none";
      });
    });
  }

  function abrirPainel() {
    montarPainel();
    marcarSelecionado();
    var b = document.getElementById("fx-modal");
    if (b) b.classList.add("open");
  }

  function pendurarNoMenu() {
    var menu = document.getElementById("logdis-menu");
    if (!menu || document.getElementById("fx-menu-btn")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "logdis-menu-item";
    b.id = "fx-menu-btn";
    b.textContent = "Foto e efeito do avatar";
    b.addEventListener("click", function () {
      menu.classList.remove("open");
      abrirPainel();
    });
    menu.appendChild(b);
  }

  function iniciar() {
    decorar();
    pendurarNoMenu();

    var box = document.getElementById("messages");
    if (box) {
      new MutationObserver(decorar).observe(box, { childList: true, subtree: true });
    }

    setTimeout(function () { decorar(); pendurarNoMenu(); }, 700);
    setTimeout(function () { decorar(); pendurarNoMenu(); }, 1800);
    setInterval(function () { decorar(); pendurarNoMenu(); }, 2500);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.setEfeito = function (n) { escolher(n); return true; };
  window.LOGDIS.abrirEfeitos = abrirPainel;
  window.LOGDIS.coresPorPerfil = CORES;
  window.LOGDIS.listaEfeitos = function () { return NOMES.slice(); };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
