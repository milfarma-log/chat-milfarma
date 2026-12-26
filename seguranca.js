/* =========================================================
   LOGDIS | Seguranca de senhas
   - hashes novos: PBKDF2-SHA256 com sal aleatorio (150k iteracoes)
   - contas antigas (SHA-256 sem sal) sao migradas no primeiro
     login, sem pedir nada a pessoa
   ========================================================= */
(function () {
  "use strict";

  var ITER = 150000;
  var PREFIXO = "pbkdf2$";
  var TEM_SUBTLE = false;
  try { TEM_SUBTLE = Boolean(window.crypto && crypto.subtle && crypto.getRandomValues); } catch (e) {}

  function bytes(s) { return new TextEncoder().encode(s); }

  function b64(u8) {
    var s = "";
    for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }

  function deB64(s) {
    var bin = atob(s);
    var u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }

  async function sha256Hex(str) {
    var dig = await crypto.subtle.digest("SHA-256", bytes(str));
    return Array.from(new Uint8Array(dig)).map(function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("");
  }

  async function derivar(pass, salt, iter) {
    var chave = await crypto.subtle.importKey("raw", bytes(pass), "PBKDF2", false, ["deriveBits"]);
    var bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" },
      chave,
      256
    );
    return new Uint8Array(bits);
  }

  async function criarHash(pass) {
    if (!TEM_SUBTLE) return sha256Hex(pass);
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var h = await derivar(pass, salt, ITER);
    return PREFIXO + ITER + "$" + b64(salt) + "$" + b64(h);
  }

  async function verificar(pass, guardado) {
    var g = String(guardado || "");
    if (!g) return false;
    if (g.indexOf(PREFIXO) === 0) {
      if (!TEM_SUBTLE) return false;
      var p = g.split("$");
      var iter = parseInt(p[1], 10) || ITER;
      var salt = deB64(p[2] || "");
      var h = await derivar(pass, salt, iter);
      return b64(h) === p[3];
    }
    return (await sha256Hex(pass)) === g;
  }

  function ehLegado(guardado) {
    return String(guardado || "").indexOf(PREFIXO) !== 0;
  }

  /* ---------- utilitarios do app ---------- */
  function normalizar(v) {
    return String(v || "").trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "");
  }

  function refUsuarios() {
    try { if (typeof usersRef !== "undefined" && usersRef) return usersRef; } catch (e) {}
    try { if (window.usersRef) return window.usersRef; } catch (e) {}
    return firebase.database().ref("usuarios");
  }

  function usuarioAtual() {
    try { if (typeof currentUser !== "undefined" && currentUser) return currentUser; } catch (e) {}
    return window.currentUser || null;
  }

  function erro(el, msg, ok) {
    if (!el) return;
    el.textContent = msg;
    el.style.display = "block";
    el.style.color = ok ? "#86efac" : "#fca5a5";
    el.style.borderColor = ok ? "#14532d" : "#7f1d1d";
    el.style.background = ok ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)";
  }

  function salvarSessao(user, role, hash) {
    try { saveSession(user, role, hash); return; } catch (e) {}
    try {
      sessionStorage.setItem("chat_session", JSON.stringify({ username: user, passHash: hash }));
    } catch (e) {}
  }

  function entrar(user, role) {
    try { loginSuccess(user, role); return; } catch (e) {}
    location.reload();
  }

  /* ---------- login ---------- */
  var entrando = false;

  async function fazerLogin() {
    if (entrando) return;
    entrando = true;
    try {
      var inpUser = document.getElementById("auth-user");
      var inpPass = document.getElementById("auth-pass");
      var elErr = document.getElementById("auth-error");
      var user = normalizar(inpUser ? inpUser.value : "");
      var pass = inpPass ? inpPass.value : "";

      if (elErr) elErr.style.display = "none";
      if (!user || pass.length < 4) {
        erro(elErr, "Informe um utilizador válido e palavra-passe com pelo menos 4 caracteres.");
        return;
      }

      var ref = refUsuarios();
      var raiz = await ref.once("value");

      if (!raiz.exists()) {
        var hashAdmin = await criarHash(pass);
        await ref.child(user).set({
          username: user,
          passHash: hashAdmin,
          role: "admin",
          createdBy: "sistema",
          createdAt: firebase.database.ServerValue.TIMESTAMP
        });
        salvarSessao(user, "admin", hashAdmin);
        entrar(user, "admin");
        return;
      }

      var snap = await ref.child(user).once("value");
      if (!snap.exists()) { erro(elErr, "Utilizador não encontrado."); return; }

      var dados = snap.val() || {};
      var confere = await verificar(pass, dados.passHash);
      if (!confere) { erro(elErr, "Palavra-passe incorreta."); return; }

      var hashFinal = dados.passHash;
      if (ehLegado(dados.passHash)) {
        var novo = await criarHash(pass);
        try {
          await ref.child(user).update({ passHash: novo });
          hashFinal = novo;
        } catch (e) { hashFinal = dados.passHash; }
      }

      salvarSessao(user, dados.role, hashFinal);
      entrar(user, dados.role);
    } catch (e) {
      erro(document.getElementById("auth-error"), "Não foi possível entrar agora. Tente novamente.");
    } finally {
      entrando = false;
    }
  }

  /* ---------- trocar a propria senha ---------- */
  async function trocarSenha() {
    var cur = document.getElementById("my-current-pass");
    var nova = document.getElementById("my-new-pass");
    var conf = document.getElementById("my-confirm-pass");
    var msg = document.getElementById("my-pass-msg");
    var u = usuarioAtual();

    if (!u) { erro(msg, "Sessão expirada. Entre novamente."); return; }
    if (nova.value.length < 4) { erro(msg, "A nova palavra-passe deve ter pelo menos 4 caracteres."); return; }
    if (nova.value !== conf.value) { erro(msg, "A confirmação não coincide com a nova palavra-passe."); return; }

    try {
      var ref = refUsuarios();
      var snap = await ref.child(u.username).once("value");
      if (!snap.exists()) { erro(msg, "Conta não encontrada."); return; }

      var dados = snap.val() || {};
      var confere = await verificar(cur.value, dados.passHash);
      if (!confere) { erro(msg, "Palavra-passe atual incorreta."); return; }

      var novoHash = await criarHash(nova.value);
      await ref.child(u.username).update({ passHash: novoHash });
      salvarSessao(u.username, u.role, novoHash);

      cur.value = ""; nova.value = ""; conf.value = "";
      erro(msg, "A sua palavra-passe foi alterada com sucesso!", true);
    } catch (e) {
      erro(msg, "Não foi possível alterar a palavra-passe.");
    }
  }

  function interceptar(idBotao, acao) {
    document.addEventListener("click", function (e) {
      var alvo = e.target && e.target.closest ? e.target.closest(idBotao) : null;
      if (!alvo) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      acao();
    }, true);
  }

  window.hashPassword = criarHash;

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.hashSenha = criarHash;
  window.LOGDIS.verificarSenha = verificar;

  interceptar("#auth-submit", fazerLogin);
  interceptar("#save-my-pass-btn", trocarSenha);
})();
