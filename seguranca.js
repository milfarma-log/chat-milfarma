/* =========================================================
   LOGDIS | Autenticação (Firebase Auth) — sem Cloud Functions
   v4: tudo roda no cliente (plano Spark).
   v5: no computador a sessão NÃO persiste — cada recarga da
   página exige login de novo. No celular continua guardada.
   ========================================================= */
(function () {
  "use strict";

  var DOMINIO = "@logdis.app";
  var URL_AUTH = "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js";
  var sdkPronto = null;
  var entrando = false;
  var restaurado = false;
  var persistenciaAplicada = null;

  function emailDe(u) { return String(u) + DOMINIO; }

  /* PC = qualquer coisa que não seja celular/tablet */
  function ehComputador() {
    try {
      var ua = navigator.userAgent || "";
      if (/Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua)) return false;
      return true;
    } catch (e) { return true; }
  }

  function carregarSDK() {
    if (sdkPronto) return sdkPronto;
    sdkPronto = new Promise(function (resolve, reject) {
      try {
        if (window.firebase && typeof firebase.auth === "function") return resolve();
      } catch (e) {}
      var s = document.createElement("script");
      s.src = URL_AUTH;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("sdk")); };
      document.head.appendChild(s);
    });
    return sdkPronto;
  }

  /* No PC: sessão só na memória (recarregou, pede login). */
  async function aplicarPersistencia(auth) {
    try {
      var alvo = ehComputador()
        ? firebase.auth.Auth.Persistence.NONE
        : firebase.auth.Auth.Persistence.LOCAL;
      if (persistenciaAplicada === alvo) return;
      await auth.setPersistence(alvo);
      persistenciaAplicada = alvo;
    } catch (e) {}
  }

  function limparSessaoAntiga() {
    try {
      sessionStorage.removeItem("chat_session");
      localStorage.removeItem("chat_session");
      localStorage.removeItem("last_coletor_user");
    } catch (e) {}
  }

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

  /* ---------- hash antigo (só para migrar contas existentes) ---------- */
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

  /* ---------- app secundário (cria conta sem derrubar a sessão) ---------- */
  async function appSecundario() {
    var nome = "sec" + Date.now() + Math.floor(Math.random() * 1000);
    var app = firebase.initializeApp(firebaseConfig, nome);
    try { await app.auth().setPersistence(firebase.auth.Auth.Persistence.NONE); } catch (e) {}
    return app;
  }

  async function criarNoAuth(user, pass) {
    var app = await appSecundario();
    try {
      var cred = await app.auth().createUserWithEmailAndPassword(emailDe(user), pass);
      return { uid: cred.user.uid };
    } finally {
      try { await app.delete(); } catch (e) {}
    }
  }

  async function entrarNoAuth(user, pass) {
    var app = await appSecundario();
    try {
      var cred = await app.auth().signInWithEmailAndPassword(emailDe(user), pass);
      return { uid: cred.user.uid };
    } finally {
      try { await app.delete(); } catch (e) {}
    }
  }

  /* ---------- migração de conta antiga ---------- */
  async function tentarMigracao(user, pass) {
    try {
      var snap = await refUsuarios().child(user).once("value");
      if (!snap.exists()) return false;
      var dados = snap.val() || {};
      if (!dados.passHash) return false;

      var confere = await verificar(pass, dados.passHash);
      if (!confere) return false;

      try {
        await criarNoAuth(user, pass);
      } catch (e) {
        if (!e || e.code !== "auth/email-already-in-use") return false;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- concluir login ---------- */
  async function concluirLogin(user) {
    var u = firebase.auth().currentUser;
    var elErr = document.getElementById("auth-error");
    if (!u) { erro(elErr, "Não foi possível entrar agora."); return; }

    if (u.displayName !== user) {
      try { await u.updateProfile({ displayName: user }); } catch (e) {}
    }

    var snap = await refUsuarios().child(user).once("value");
    if (!snap.exists()) {
      try { await firebase.auth().signOut(); } catch (e) {}
      erro(elErr, "Conta sem perfil no sistema. Fale com o administrador.");
      return;
    }

    var dados = snap.val() || {};
    var patch = {};
    if (dados.uid !== u.uid) patch.uid = u.uid;
    if (dados.passHash) patch.passHash = null;
    if (Object.keys(patch).length) {
      try { await refUsuarios().child(user).update(patch); } catch (e) {}
    }

    restaurado = true;
    window.loginSuccess(user, dados.role);
  }

  /* ---------- login ---------- */
  async function fazerLogin() {
    if (entrando) return;
    entrando = true;

    var elErr = document.getElementById("auth-error");
    var inpUser = document.getElementById("auth-user");
    var inpPass = document.getElementById("auth-pass");

    try {
      await carregarSDK();
      var auth = firebase.auth();
      await aplicarPersistencia(auth);

      var user = normalizar(inpUser ? inpUser.value : "");
      var pass = inpPass ? inpPass.value : "";

      if (elErr) elErr.style.display = "none";
      if (!user || pass.length < 4) {
        erro(elErr, "Informe um utilizador válido e palavra-passe com pelo menos 4 caracteres.");
        return;
      }

      var raiz = await refUsuarios().once("value");
      if (!raiz.exists()) {
        var cred = await auth.createUserWithEmailAndPassword(emailDe(user), pass);
        await cred.user.updateProfile({ displayName: user });
        await refUsuarios().child(user).set({
          username: user,
          role: "admin",
          uid: cred.user.uid,
          createdBy: "sistema",
          createdAt: firebase.database.ServerValue.TIMESTAMP
        });
        restaurado = true;
        window.loginSuccess(user, "admin");
        return;
      }

      try {
        await auth.signInWithEmailAndPassword(emailDe(user), pass);
        await concluirLogin(user);
        return;
      } catch (err) {
        var cod = (err && err.code) || "";

        if (cod === "auth/too-many-requests") {
          erro(elErr, "Muitas tentativas. Aguarde um pouco e tente de novo.");
          return;
        }
        if (cod === "auth/network-request-failed") {
          erro(elErr, "Sem ligação. Verifique a internet e tente de novo.");
          return;
        }

        var migrou = await tentarMigracao(user, pass);
        if (migrou) {
          await auth.signInWithEmailAndPassword(emailDe(user), pass);
          await concluirLogin(user);
          return;
        }

        erro(elErr, "Utilizador ou palavra-passe incorretos.");
      }
    } catch (e) {
      erro(elErr, "Não foi possível entrar agora. Tente novamente.");
    } finally {
      entrando = false;
    }
  }

  /* ---------- trocar a própria senha ---------- */
  async function trocarSenha() {
    var cur = document.getElementById("my-current-pass");
    var nova = document.getElementById("my-new-pass");
    var conf = document.getElementById("my-confirm-pass");
    var msg = document.getElementById("my-pass-msg");

    try {
      await carregarSDK();
      var u = firebase.auth().currentUser;
      if (!u) { erro(msg, "Sessão expirada. Entre novamente."); return; }
      if (nova.value.length < 6) { erro(msg, "A nova palavra-passe deve ter pelo menos 6 caracteres."); return; }
      if (nova.value !== conf.value) { erro(msg, "A confirmação não coincide com a nova palavra-passe."); return; }

      var cred = firebase.auth.EmailAuthProvider.credential(u.email, cur.value);
      await u.reauthenticateWithCredential(cred);
      await u.updatePassword(nova.value);

      cur.value = ""; nova.value = ""; conf.value = "";
      erro(msg, "A sua palavra-passe foi alterada com sucesso!", true);
    } catch (e) {
      var cod = (e && e.code) || "";
      if (cod === "auth/wrong-password" || cod === "auth/invalid-credential") {
        erro(msg, "Palavra-passe atual incorreta.");
      } else if (cod === "auth/weak-password") {
        erro(msg, "Palavra-passe fraca. Use pelo menos 6 caracteres.");
      } else {
        erro(msg, "Não foi possível alterar a palavra-passe.");
      }
    }
  }

  /* ---------- criar conta ---------- */
  async function criarConta() {
    var msg = document.getElementById("admin-user-msg");
    var inpUser = document.getElementById("new-username");
    var inpPass = document.getElementById("new-password");
    var selRole = document.getElementById("new-role");
    var selSetor = document.getElementById("new-setor");
    var inpExib = document.getElementById("new-displayname");
    var eu = usuarioAtual();

    try {
      await carregarSDK();
      if (!eu) { erro(msg, "Sessão expirada. Entre novamente."); return; }

      var username = normalizar(inpUser ? inpUser.value : "");
      var pass = inpPass ? inpPass.value : "";
      var role = selRole ? selRole.value : "coletor";
      var setor = selSetor ? selSetor.value : "geral";
      var exib = inpExib ? String(inpExib.value || "").trim() : "";

      if (eu.role === "lider" && (role === "admin" || role === "supervisor" || role === "lider")) {
        role = "coletor";
      }

      if (!username || pass.length < 4) {
        erro(msg, "Utilizador inválido ou palavra-passe menor que 4 caracteres.");
        return;
      }
      if (pass.length < 6) {
        erro(msg, "Use uma palavra-passe com pelo menos 6 caracteres.");
        return;
      }

      var existente = await refUsuarios().child(username).once("value");
      if (existente.exists()) { erro(msg, "Esse utilizador já existe."); return; }

      var uid = null;
      try {
        var criado = await criarNoAuth(username, pass);
        uid = criado.uid;
      } catch (e) {
        if (!e || e.code !== "auth/email-already-in-use") {
          erro(msg, "Não foi possível criar a conta de acesso.");
          return;
        }
        try {
          var antigo = await entrarNoAuth(username, pass);
          uid = antigo.uid;
        } catch (e2) {
          erro(msg, "Esse utilizador já existe na autenticação com outra senha.");
          return;
        }
      }

      var dados = {
        username: username,
        role: role,
        uid: uid,
        setor: setor,
        createdBy: eu.username,
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
      if (exib) dados.displayName = exib;

      await refUsuarios().child(username).set(dados);

      if (inpUser) inpUser.value = "";
      if (inpPass) inpPass.value = "";
      if (inpExib) inpExib.value = "";
      erro(msg, 'Conta "' + username + '" (' + role + ') criada!', true);
    } catch (e) {
      erro(msg, "Não foi possível criar a conta.");
    }
  }

  /* ---------- excluir utilizador ---------- */
  async function excluirUsuario(username) {
    try {
      await refUsuarios().child(username).remove();
      try { await firebase.database().ref("online/" + username).remove(); } catch (e) {}
      alert('Acesso de "' + username + '" bloqueado e perfil removido.');
    } catch (e) {
      alert("Não foi possível excluir o utilizador.");
    }
  }

  /* ---------- interceptar botões ---------- */
  function interceptar(seletor, acao) {
    document.addEventListener("click", function (e) {
      var alvo = e.target && e.target.closest ? e.target.closest(seletor) : null;
      if (!alvo) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      acao(alvo);
    }, true);
  }

  interceptar("#auth-submit", function () { fazerLogin(); });
  interceptar("#save-my-pass-btn", function () { trocarSenha(); });
  interceptar("#create-user-btn", function () { criarConta(); });

  interceptar("#users-list button", function (b) {
    var txt = String(b.textContent || "").trim();
    if (txt !== "Trocar Senha" && txt !== "Excluir") return;

    var row = b.closest(".user-row");
    var nome = row && row.dataset ? row.dataset.perfilUser : null;
    if (!nome) {
      var g = (window.allUsers || {});
      var conteudo = row ? String(row.textContent || "").toLowerCase() : "";
      Object.keys(g).forEach(function (k) {
        if (!nome && conteudo.indexOf(String(k).toLowerCase()) !== -1) nome = k;
      });
    }
    if (!nome) return;

    if (txt === "Trocar Senha") {
      alert('A troca de senha de outra pessoa precisa do plano Blaze do Firebase. Peça a "' + nome + '" para entrar e usar o menu Senha, ou redefina no Console: Authentication → Usuários.');
      return;
    }

    if (!confirm('Excluir o utilizador "' + nome + '"? O acesso dele será bloqueado.')) return;
    excluirUsuario(nome);
  });

  interceptar("#logout-btn", async function () {
    try { await carregarSDK(); await firebase.auth().signOut(); } catch (e) {}
    limparSessaoAntiga();
    location.reload();
  });

  /* ---------- sessão ---------- */
  try { window.getSavedSession = function () { return null; }; } catch (e) {}

  function restaurarSessao() {
    return carregarSDK().then(function () {
      var auth = firebase.auth();

      /* No PC: nenhuma sessão é restaurada — recarregou, volta para o login. */
      if (ehComputador()) {
        limparSessaoAntiga();
        return auth.setPersistence(firebase.auth.Auth.Persistence.NONE)
          .then(function () {
            persistenciaAplicada = firebase.auth.Auth.Persistence.NONE;
            return auth.signOut().catch(function () {});
          })
          .catch(function () {});
      }

      return auth.onAuthStateChanged(async function (u) {
        if (!u || restaurado) return;

        var user = u.displayName || "";
        if (!user) {
          try {
            var raiz = await refUsuarios().once("value");
            var todos = raiz.val() || {};
            Object.keys(todos).forEach(function (k) {
              if (!user && todos[k] && todos[k].uid === u.uid) user = k;
            });
          } catch (e) {}
        }
        if (!user) return;

        try {
          var snap = await refUsuarios().child(user).once("value");
          if (!snap.exists()) {
            try { await firebase.auth().signOut(); } catch (e) {}
            return;
          }
          var dados = snap.val() || {};
          var patch = {};
          if (dados.uid !== u.uid) patch.uid = u.uid;
          if (dados.passHash) patch.passHash = null;
          if (Object.keys(patch).length) {
            try { await refUsuarios().child(user).update(patch); } catch (e) {}
          }
          restaurado = true;
          window.loginSuccess(user, dados.role);
        } catch (e) {}
      });
    }).catch(function () {});
  }

  window.hashPassword = criarHash;
  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.authEmail = emailDe;
  window.LOGDIS.senhaHash = criarHash;
  window.LOGDIS.verificarSenha = verificar;
  window.LOGDIS.restaurarSessao = restaurarSessao;
  window.LOGDIS.exigirLoginAoRecarregar = ehComputador;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", restaurarSessao);
  } else {
    restaurarSessao();
  }
})();
