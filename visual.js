/* =========================================================
   LOGDIS - Chat Operacional | camada visual v4
   Inj etada pelo sw.js. Atua sobre o DOM ja renderizado.
   ========================================================= */
(function () {
  "use strict";

  function iniciais(nome) {
    var p = String(nome || "?").trim().split(/[\s._-]+/).filter(Boolean);
    if (!p.length) return "?";
    if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
    return (p[0][0] + p[1][0]).toUpperCase();
  }

  function corDe(nome) {
    try {
      if (typeof window.getUserColor === "function") return window.getUserColor(nome);
    } catch (e) {}
    return "#10b981";
  }

  function toast(msg, tipo) {
    if (window.LOGDIS && typeof window.LOGDIS.toast === "function") {
      window.LOGDIS.toast(msg, tipo);
    }
  }

  function corrigeTitulo() {
    if (document.title.indexOf("Milfarma") !== -1) {
      document.title = document.title.replace(/Milfarma/g, "LOGDIS");
    }
  }

  /* ---------- tela de login ---------- */
  function decorarLogin() {
    var card = document.querySelector("#login-screen .card");
    if (!card || card.dataset.logdisLogin) return;
    card.dataset.logdisLogin = "1";

    var marca = document.createElement("div");
    marca.className = "login-marca";
    marca.innerHTML =
      '<img class="login-logo" src="logo.png.jpeg.png" alt="LOGDIS" ' +
      'onerror="this.style.display=&quot;none&quot;">' +
      '<span>LOGDIS</span>';
    card.insertBefore(marca, card.firstChild);

    var titulo = document.getElementById("auth-title");
    if (titulo) {
      var dica = document.createElement("div");
      dica.className = "login-dica";
      dica.textContent = "Pressione Enter para entrar";
      var botao = document.getElementById("auth-submit");
      if (botao) card.insertBefore(dica, botao);
    }

    var campo = document.getElementById("auth-user");
    if (campo && !campo.value) {
      setTimeout(function () { try { campo.focus(); } catch (e) {} }, 150);
    }
  }

  /* ---------- separador de dia ---------- */
  function rotuloDia(ts) {
    if (!ts) return "";
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return "";
    var agora = new Date();
    var dia = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    var diff = Math.round((hoje - dia) / 86400000);
    if (diff === 0) return "HOJE";
    if (diff === 1) return "ONTEM";
    return d.toLocaleDateString("pt-BR");
  }

  var __ts = null;
  var __sala = null;
  var __tsRef = null;

  function assinarTimestamps() {
    try {
      if (typeof firebase === "undefined" || !firebase.database) return;
      if (typeof currentUser === "undefined" || !currentUser) return;
      var rid = (typeof currentRoomId !== "undefined" && currentRoomId) || "geral";
      if (__sala === rid) return;
      if (__tsRef) { try { __tsRef.off(); } catch (e) {} }
      __sala = rid;
      __ts = null;
      __tsRef = firebase.database().ref("mensagens_salas").child(rid).limitToLast(100);
      __tsRef.on("value", function (snap) {
        var data = snap.val() || {};
        var chaves = Object.keys(data).sort();
        __ts = chaves.map(function (k) { return data[k] && data[k].timestamp; });
        decorarMensagens();
      });
    } catch (e) {}
  }

  function timestampsAtuais() {
    if (__ts) return __ts;
    try {
      if (typeof lastRoomMessages !== "undefined" && Array.isArray(lastRoomMessages)) {
        return lastRoomMessages.map(function (m) { return m && m.timestamp; });
      }
    } catch (e) {}
    return null;
  }

  var MENU_ITENS = [
    { id: "mini-toggle-btn", rotulo: "Modo Mini" },
    { id: "online-btn", rotulo: "Quem está online" },
    { id: "pass-btn", rotulo: "Trocar senha" },
    { id: "manage-btn", rotulo: "Gestão" },
    { id: "sound-btn", rotulo: "Som" }
  ];

  function montarMenuCabecalho() {
    if (document.getElementById("logdis-menu-btn")) return;
    var acoes = document.querySelector(".header-actions");
    if (!acoes) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-icon";
    btn.id = "logdis-menu-btn";
    btn.title = "Mais ações";
    btn.setAttribute("aria-label", "Mais ações");
    btn.textContent = "\u22EF";

    var menu = document.createElement("div");
    menu.className = "logdis-menu";
    menu.id = "logdis-menu";

    MENU_ITENS.forEach(function (item) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "logdis-menu-item";
      b.dataset.alvo = item.id;
      b.textContent = item.rotulo;
      b.addEventListener("click", function () {
        var alvo = document.getElementById(item.id);
        menu.classList.remove("open");
        if (alvo) alvo.click();
      });
      menu.appendChild(b);
    });

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      menu.classList.toggle("open");
    });
    document.addEventListener("click", function () { menu.classList.remove("open"); });
    /* Esc fecha o menu "Mais acoes" (antes ficava aberto) */
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") menu.classList.remove("open");
    });

    acoes.appendChild(btn);
    acoes.appendChild(menu);

    MENU_ITENS.forEach(function (item) {
      var el = document.getElementById(item.id);
      if (el) el.classList.add("logdis-no-cabecalho");
    });
    var gerador = document.querySelector('.header-actions a[href*="Gerador"]');
    if (gerador) gerador.classList.add("logdis-no-cabecalho");

    var som = document.getElementById("sound-btn");
    if (som) {
      var itemSom = menu.querySelector('[data-alvo="sound-btn"]');
      var sync = function () {
        if (itemSom) itemSom.textContent = "Som: " + (som.textContent.indexOf("ON") !== -1 ? "ligado" : "desligado");
      };
      sync();
      new MutationObserver(sync).observe(som, { childList: true, characterData: true, subtree: true });
    }
  }

  function montarBusca() {
    if (document.getElementById("logdis-busca")) return;
    var lista = document.getElementById("room-list");
    if (!lista) return;
    var wrap = document.createElement("div");
    wrap.className = "logdis-busca-wrap";
    var input = document.createElement("input");
    input.type = "search";
    input.id = "logdis-busca";
    input.placeholder = "Buscar conversa...";
    input.setAttribute("aria-label", "Buscar conversa");
    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      var achou = 0;
      document.querySelectorAll("#room-list .room-item").forEach(function (item) {
        var ok = !q || item.textContent.toLowerCase().indexOf(q) !== -1;
        item.style.display = ok ? "" : "none";
        if (ok) achou++;
      });
      var vazio = document.getElementById("logdis-busca-vazio");
      if (!vazio) {
        vazio = document.createElement("div");
        vazio.id = "logdis-busca-vazio";
        vazio.className = "estado-vazio";
        vazio.innerHTML = "<strong>Nada encontrado</strong><span>Tente outro nome de sala.</span>";
        lista.parentNode.insertBefore(vazio, lista.nextSibling);
      }
      vazio.style.display = (q && achou === 0) ? "flex" : "none";
    });
    wrap.appendChild(input);
    lista.parentNode.insertBefore(wrap, lista);
  }

  function montarColapsoOnline() {
    var sec = document.querySelector(".online-section");
    if (!sec || sec.dataset.logdis) return;
    sec.dataset.logdis = "1";
    var header = sec.querySelector(".sidebar-header");
    if (!header) return;
    header.style.cursor = "pointer";
    header.title = "Clique para recolher";
    header.addEventListener("click", function () { sec.classList.toggle("colapsada"); });
  }

  function decorarMensagens() {
    var box = document.getElementById("messages");
    if (!box) return;

    assinarTimestamps();

    var fontes = timestampsAtuais();
    var elementos = Array.prototype.slice.call(box.querySelectorAll(".msg"));
    var anterior = null;
    var diaAnterior = null;

    elementos.forEach(function (el, idx) {
      if (el.classList.contains("system-notice")) { anterior = null; return; }

      var meta = el.querySelector(".msg-meta");
      var nome = "";
      if (meta) {
        var strong = meta.querySelector("strong");
        nome = strong ? strong.textContent.trim() : "";
      }

      if (meta && !meta.querySelector(".avatar-iniciais")) {
        var av = document.createElement("span");
        av.className = "avatar-iniciais";
        av.textContent = iniciais(nome);
        av.style.background = corDe(nome);
        av.setAttribute("aria-hidden", "true");
        meta.insertBefore(av, meta.firstChild);
      }

      if (anterior && anterior === nome) el.classList.add("agrupada");
      else el.classList.remove("agrupada");
      anterior = nome;

      var ts = fontes ? fontes[idx] : null;
      var rotulo = rotuloDia(ts);
      if (!rotulo) return;
      if (rotulo === diaAnterior) return;
      diaAnterior = rotulo;

      var anteriorEl = el.previousElementSibling;
      if (anteriorEl && anteriorEl.classList && anteriorEl.classList.contains("dia-separador")) {
        anteriorEl.textContent = rotulo;
        return;
      }
      var sep = document.createElement("div");
      sep.className = "dia-separador";
      sep.textContent = rotulo;
      el.parentNode.insertBefore(sep, el);
    });

    var temMensagem = elementos.length > 0;
    var vazio = box.querySelector(".estado-vazio");
    if (!temMensagem) {
      if (!vazio) {
        vazio = document.createElement("div");
        vazio.className = "estado-vazio";
        vazio.innerHTML = "<strong>Sem mensagens por aqui</strong><span>Comece a conversa escrevendo abaixo.</span>";
        box.appendChild(vazio);
      }
    } else if (vazio) {
      vazio.remove();
    }
  }

  /* ---------- separador de dia no historico ---------- */
  function decorarHistorico() {
    var box = document.getElementById("hist-results");
    if (!box) return;
    var itens = Array.prototype.slice.call(box.querySelectorAll(".history-item"));
    var diaAnterior = null;

    itens.forEach(function (el) {
      var meta = el.querySelector(".history-meta");
      var texto = meta ? meta.textContent : "";
      var m = String(texto).match(/(\d{2})\/(\d{2})\/(\d{4})/);
      if (!m) return;
      var rotulo = m[1] + "/" + m[2] + "/" + m[3];
      if (rotulo === diaAnterior) return;
      diaAnterior = rotulo;

      var prev = el.previousElementSibling;
      if (prev && prev.classList && prev.classList.contains("dia-separador")) {
        prev.textContent = rotulo;
        return;
      }
      var sep = document.createElement("div");
      sep.className = "dia-separador";
      sep.textContent = rotulo;
      el.parentNode.insertBefore(sep, el);
    });
  }

  function rotularPrioridades() {
    document.querySelectorAll(".room-pill").forEach(function (pill) {
      if (pill.dataset.logdis) return;
      var t = pill.textContent.trim().toUpperCase();
      if (t === "URGENTE") { pill.textContent = "\u2691 URGENTE"; pill.dataset.logdis = "1"; }
      else if (t === "PRIORIDADE") { pill.textContent = "\u25B2 PRIORIDADE"; pill.dataset.logdis = "1"; }
      else if (t === "NORMAL") { pill.textContent = "\u25CF NORMAL"; pill.dataset.logdis = "1"; }
      else if (t === "CONCLU\u00cdDA") { pill.textContent = "\u2713 CONCLU\u00cdDA"; pill.dataset.logdis = "1"; }
      else if (t === "EXCLU\u00cdDA") { pill.textContent = "\u2715 EXCLU\u00cdDA"; pill.dataset.logdis = "1"; }
    });
  }

  function observar() {
    var box = document.getElementById("messages");
    if (box && !box.dataset.logdisObs) {
      box.dataset.logdisObs = "1";
      new MutationObserver(decorarMensagens).observe(box, { childList: true });
      decorarMensagens();
    }

    var lista = document.getElementById("room-list");
    if (lista && !lista.dataset.logdisObs) {
      lista.dataset.logdisObs = "1";
      new MutationObserver(function () {
        var busca = document.getElementById("logdis-busca");
        if (busca && busca.value) busca.dispatchEvent(new Event("input"));
      }).observe(lista, { childList: true });
    }

    var hist = document.getElementById("hist-results");
    if (hist && !hist.dataset.logdisObs) {
      hist.dataset.logdisObs = "1";
      new MutationObserver(decorarHistorico).observe(hist, { childList: true });
      decorarHistorico();
    }

    var modal = document.querySelector("#sheets-modal .modal-body, #admin-modal .modal-body");
    if (modal && !modal.dataset.logdisObs) {
      modal.dataset.logdisObs = "1";
      new MutationObserver(rotularPrioridades).observe(modal, { childList: true, subtree: true });
    }
    rotularPrioridades();
  }

  function suavizarAlertas() {
    if (window.__logdisAlert) return;
    window.__logdisAlert = true;
    window.alert = function (msg) { toast(String(msg || ""), "aviso"); };
  }

  function iniciar() {
    corrigeTitulo();
    decorarLogin();
    montarMenuCabecalho();
    montarBusca();
    montarColapsoOnline();
    observar();
    suavizarAlertas();

    var titulo = document.querySelector("title");
    if (titulo) {
      new MutationObserver(corrigeTitulo).observe(titulo, { childList: true, characterData: true, subtree: true });
    }

    setTimeout(function () {
      decorarLogin();
      montarMenuCabecalho();
      montarBusca();
      montarColapsoOnline();
      observar();
      corrigeTitulo();
    }, 900);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
