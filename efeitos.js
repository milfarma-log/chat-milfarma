/* =========================================================
   LOGDIS | efeitos de anel + avatar por setor
   v13: usa o no "usuarios" (onde o app guarda os perfis).
   Antes gravava em "users", por isso a foto importada e o
   avatar escolhido nunca ficavam salvos no perfil.
   ========================================================= */
(function () {
  "use strict";

  var BASE_AV = "https://generated-images.adapta.one/italo23henrique%40gmail.com/01a2ae6d-f9f5-718b-a1c0-963e8f9b9bcb/";
  var SUF_Q = "Z_Original_user_intent_A_perfectly_square_image_div.png";
  var SUF_R = "Z_Original_user_intent_An_image_divided_into_a_2_co.png";

  function q(hora) { return { u: BASE_AV + "2026-12-25T" + hora + SUF_Q, c: 2, r: 2 }; }
  function s6(hora) { return { u: BASE_AV + "2026-12-25T" + hora + SUF_R, c: 2, r: 3 }; }

  var FOLHAS = {
    admin: {
      m: [ q("23-24-37-200"), s6("23-35-07-737") ],
      h: [ q("23-27-09-091"), s6("23-35-07-575") ]
    },
    lider: {
      m: [ q("23-25-01-923"), s6("23-35-07-901") ],
      h: [ q("23-27-10-986"), s6("23-35-07-417") ]
    },
    supervisor: {
      m: [ q("23-25-02-876"), s6("23-35-07-256") ],
      h: [ q("23-27-10-480"), s6("23-35-54-804") ]
    },
    pc: {
      m: [ q("23-25-02-634"), s6("23-35-55-517") ],
      h: [ q("23-27-10-182"), s6("23-35-55-832") ]
    },
    coletor: {
      m: [ q("23-25-02-121"), s6("23-35-56-008") ],
      h: [ q("23-27-09-904"), s6("23-35-55-369") ]
    }
  };

  var TOTAL_AV = 20;
  var MASCARA = [2, 3, 4, 5, 9, 10, 13, 14, 19, 20, 22, 23, 26, 27, 30, 46, 47, 48];
  var POR_CARGO = { admin: 1, lider: 10, supervisor: 46, pc: 22, coletor: 27 };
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
  var PREFIXO_AV = "chat_av_";
  var PREFIXO_IMG = "chat_avi_";

  var mapa = {};
  var cargos = {};
  var mapaAv = {};
  var mapaAvImg = {};
  var atual = null;
  var meu = null;
  var meuAv = null;
  var meuAvImg = null;
  var inscrito = false;

  function db() {
    try {
      if (typeof firebase !== "undefined" && firebase.database) return firebase.database();
    } catch (e) {}
    return null;
  }

  /* no correto dos perfis: "usuarios" (o app usa esse nome) */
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
  function lerAvLocal(u) {
    try { var v = localStorage.getItem(PREFIXO_AV + u); return v ? parseInt(v, 10) : null; } catch (e) { return null; }
  }
  function gravarAvLocal(u, n) {
    try { localStorage.setItem(PREFIXO_AV + u, String(n)); } catch (e) {}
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

  function posicaoDaGrade(n, cargo) {
    var f = FOLHAS[cargo];
    if (!f) return null;
    var idx = n - 1;
    if (idx < 0 || idx >= TOTAL_AV) return null;

    var grupo = idx < 10 ? f.m : f.h;
    var local = idx % 10;

    var folha, i;
    if (local < 4) { folha = grupo[0]; i = local; }
    else { folha = grupo[1]; i = local - 4; }
    if (!folha) return null;

    var col = i % folha.c;
    var row = Math.floor(i / folha.c);

    return {
      url: folha.u,
      size: (folha.c * 100) + "% " + (folha.r * 100) + "%",
      x: (col * 100) + "%",
      y: (row * (100 / (folha.r - 1))) + "%"
    };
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
        var novosAv = {};
        var novasImgs = {};
        Object.keys(data).forEach(function (k) {
          var u = data[k];
          if (!u) return;
          var chave = String(k).toLowerCase();
          if (u.efeito) novo[chave] = parseInt(u.efeito, 10);
          if (u.avatar) novosAv[chave] = parseInt(u.avatar, 10);
          if (u.avatarImg) novasImgs[chave] = String(u.avatarImg);
          if (u.role) novosCargos[chave] = String(u.role).toLowerCase();
        });
        mapa = novo;
        cargos = novosCargos;
        mapaAv = novosAv;
        mapaAvImg = novasImgs;
        if (atual && meu === null && mapa[atual.toLowerCase()]) {
          meu = mapa[atual.toLowerCase()];
          gravarLocal(atual, meu);
        }
        if (atual && meuAv === null && mapaAv[atual.toLowerCase()]) {
          meuAv = mapaAv[atual.toLowerCase()];
          gravarAvLocal(atual, meuAv);
        }
        if (atual && meuAvImg === null && mapaAvImg[atual.toLowerCase()]) {
          meuAvImg = mapaAvImg[atual.toLowerCase()];
          gravarImgLocal(atual, meuAvImg);
        }
        decorar();
      });
    } catch (e) { inscrito = false; }
  }

  function aplicarAvatar(el, nome, cargo) {
    var chave = (nome || "").toLowerCase();
    var img = (nome && mapaAvImg[chave]) || (nome && atual && chave === atual.toLowerCase() ? meuAvImg : null);

    if (img) {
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
      return;
    }

    var n = (nome && mapaAv[chave]) || (nome && atual && chave === atual.toLowerCase() ? meuAv : null);

    if (!n) {
      if (el.dataset.av) {
        el.style.backgroundImage = "";
        el.style.backgroundSize = "";
        el.style.backgroundPosition = "";
        el.dataset.av = "";
      }
      return;
    }

    var pos = posicaoDaGrade(n, cargo);
    if (!pos) return;

    var marca = String(n) + cargo;
    var semImagem = !el.style.backgroundImage || el.style.backgroundImage === "none";

    if (el.dataset.av !== marca || semImagem) {
      el.style.backgroundImage = 'url("' + pos.url + '")';
      el.style.backgroundSize = pos.size;
      el.style.backgroundPosition = pos.x + " " + pos.y;
      el.style.backgroundRepeat = "no-repeat";
      el.style.color = "transparent";
      el.style.textShadow = "none";
      el.dataset.av = marca;
    }
  }

  function aplicar(el) {
    if (el.closest && el.closest("#fx-modal")) return;

    var nome = nomeDe(el).toLowerCase();
    var cargo = cargoDe(el) || (nome && cargos[nome]) || "";
    var n = (nome && mapa[nome]) || POR_CARGO[cargo] || 1;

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

    aplicarAvatar(el, nome, cargo);
  }

  function decorar() {
    var u = usuarioAtual();
    if (u && u !== atual) {
      atual = u;
      meu = lerLocal(u);
      meuAv = lerAvLocal(u);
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
          ref.child(u).child("avatar").once("value", function (snap) {
            var v = snap.val();
            if (v) {
              meuAv = parseInt(v, 10);
              mapaAv[u.toLowerCase()] = meuAv;
              gravarAvLocal(u, meuAv);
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

  /* ---------- avatar importado ---------- */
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

  /* ---------- painel de escolha ---------- */
  function fecharPainel() {
    var b = document.getElementById("fx-modal");
    if (b) b.classList.remove("open");
  }

  function marcarSelecionado() {
    var grid = document.getElementById("fx-grid");
    if (grid) {
      grid.querySelectorAll(".fx-opt:not(.fx-avopt)").forEach(function (o) {
        o.classList.toggle("sel", String(meu) === o.dataset.n);
      });
    }
    var avGrid = document.getElementById("fx-av-grid");
    if (avGrid) {
      avGrid.querySelectorAll(".fx-avopt").forEach(function (o) {
        o.classList.toggle("sel", !meuAvImg && String(meuAv) === o.dataset.a);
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

  function escolherAvatar(n) {
    n = parseInt(n, 10);
    if (!(n >= 1 && n <= TOTAL_AV)) return;
    meuAv = n;
    if (atual) {
      gravarAvLocal(atual, n);
      mapaAv[atual.toLowerCase()] = n;
    }
    var ref = refUsuarios();
    if (ref && atual) {
      try { ref.child(atual).child("avatar").set(n); } catch (e) {}
    }
    document.querySelectorAll(".avatar-iniciais").forEach(function (el) {
      el.dataset.av = "";
      el.style.backgroundImage = "";
    });
    decorar();
    marcarSelecionado();
    fecharPainel();
    avisar("Avatar " + n + " escolhido");
  }

  function montarGrupo(wrap, titulo, inicio, cargo, cor) {
    var t = document.createElement("div");
    t.className = "fx-avgroup-title";
    t.textContent = titulo;
    wrap.appendChild(t);

    var grid = document.createElement("div");
    grid.className = "fx-av-grid";
    wrap.appendChild(grid);

    for (var n = inicio; n < inicio + 10; n++) {
      var pos = posicaoDaGrade(n, cargo);
      if (!pos) continue;
      var op = document.createElement("button");
      op.type = "button";
      op.className = "fx-avopt";
      op.dataset.a = String(n);
      op.title = "Avatar " + n;
      op.innerHTML =
        '<span class="fx-avimg" style="background-image:url(\'' + pos.url + '\');background-size:' + pos.size + ';background-position:' + pos.x + ' ' + pos.y + ';border-color:' + cor + ';"></span>';
      grid.appendChild(op);
    }

    grid.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".fx-avopt") : null;
      if (b) escolherAvatar(b.dataset.a);
    });
  }

  function montarGradeAvatares(wrap) {
    var cargo = cargoAtual();
    var cor = corDoCargo(cargo);
    if (!FOLHAS[cargo]) return;
    montarGrupo(wrap, "Mulheres", 1, cargo, cor);
    montarGrupo(wrap, "Homens", 11, cargo, cor);
  }

  function montarPainel() {
    if (document.getElementById("fx-modal")) return;

    var back = document.createElement("div");
    back.id = "fx-modal";
    back.className = "fx-backdrop";
    back.innerHTML =
      '<div class="fx-modal" role="dialog" aria-modal="true" aria-label="Escolher avatar e efeito">' +
        '<div class="fx-head">' +
          '<div><strong>Efeito do avatar</strong><br><span>Escolha um avatar, importe uma foto ou troque o efeito do anel</span></div>' +
          '<button type="button" class="fx-close" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="fx-scroll">' +
          '<div class="fx-sec-title">Minha foto</div>' +
          '<div class="fx-import">' +
            '<input id="fx-file" class="fx-file" type="file" accept="image/*">' +
            '<button type="button" class="fx-btn-imp" id="fx-imp-btn">Importar foto</button>' +
            '<button type="button" class="fx-btn-rem" id="fx-rem-btn">Remover foto</button>' +
          '</div>' +
          '<div class="fx-sec-title">Avatar do seu perfil</div>' +
          '<div class="fx-av-wrap" id="fx-av-grid"></div>' +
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

    montarGradeAvatares(back.querySelector("#fx-av-grid"));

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
    b.textContent = "Avatar e efeito";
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
  window.LOGDIS.setAvatar = function (n) { escolherAvatar(n); return true; };
  window.LOGDIS.abrirEfeitos = abrirPainel;
  window.LOGDIS.coresPorPerfil = CORES;
  window.LOGDIS.listaEfeitos = function () { return NOMES.slice(); };
  window.LOGDIS.folhasAvatar = FOLHAS;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
