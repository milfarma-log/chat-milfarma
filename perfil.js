/* =========================================================
   LOGDIS | nome de exibicao do perfil
   - tira a tag de cargo (ADMIN) que aparecia na frente do nome
     nas mensagens;
   - mostra o nome de exibicao gravado no perfil (displayName)
     em vez do login, nas mensagens e na lista de online;
   - acrescenta o campo "Nome de exibicao" no formulario de
     criar conta do Painel do Administrador.
   ========================================================= */
(function () {
  "use strict";

  var mapa = {};
  var assinado = false;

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

  function estilos() {
    if (document.getElementById("perfil-css")) return;
    var st = document.createElement("style");
    st.id = "perfil-css";
    st.textContent = [
      ".msg .msg-meta .role-tag{display:none !important;}",
      ".online-user-item .role-tag{display:none !important;}",
      ".msg-meta strong{letter-spacing:.3px;}"
    ].join("");
    document.head.appendChild(st);
  }

  function nomeDe(u) {
    if (!u) return "";
    return mapa[String(u).toLowerCase()] || "";
  }

  function decorar() {
    var els = document.querySelectorAll(".msg .msg-meta strong");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.dataset.nomeOriginal) el.dataset.nomeOriginal = el.textContent.trim();
      var original = el.dataset.nomeOriginal;
      var novo = nomeDe(original) || original;
      if (el.textContent !== novo) el.textContent = novo;
    }

    var on = document.querySelectorAll("#online-sidebar-list .online-user-item .name, #online-modal-list .user-row strong");
    for (var j = 0; j < on.length; j++) {
      var e2 = on[j];
      if (!e2.dataset.nomeOriginal) {
        e2.dataset.nomeOriginal = e2.textContent.replace(/\s*\(voc[eê]\)\s*/i, "").trim();
      }
      var o2 = e2.dataset.nomeOriginal;
      var n2 = nomeDe(o2);
      if (!n2) continue;
      var temVoce = /\(voc[eê]\)/i.test(e2.textContent);
      var txt = temVoce ? n2 + " (voc\u00EA)" : n2;
      if (e2.textContent !== txt) e2.textContent = txt;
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
        Object.keys(d).forEach(function (k) {
          var v = d[k] || {};
          var dn = String(v.displayName || v.nomeExibicao || "").trim();
          if (dn) mapa[String(k).toLowerCase()] = dn;
        });
        decorar();
      });
    } catch (e) { assinado = false; }
  }

  /* ---------- campo de nome de exibicao no Painel do Administrador ---------- */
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
      var mapaG = (function () {
        try { if (window.allUsers) return window.allUsers; } catch (e) {}
        try { if (typeof allUsers !== "undefined" && allUsers) return allUsers; } catch (e) {}
        return {};
      })();
      if (!mapaG || !mapaG[nome]) return;
      clearInterval(relogio);
      try { ref.child(nome).update({ displayName: exib }); } catch (e) {}
      n.value = "";
    }, 400);
  }

  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("#create-user-btn") : null;
    if (b) salvarExibicao();
  }, true);

  function ciclo() {
    estilos();
    campoExibicao();
    decorar();
  }

  function iniciar() {
    ciclo();
    assinar();

    var alvos = ["messages", "online-sidebar-list", "online-modal-list", "tab-users"];
    alvos.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      try { new MutationObserver(ciclo).observe(el, { childList: true, subtree: true }); } catch (e) {}
    });

    setInterval(ciclo, 1200);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.nomeDeExibicao = nomeDe;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
