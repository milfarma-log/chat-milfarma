/* =========================================================
   LOGDIS | Cloud Functions (Admin SDK)
   - criarUsuario: cria conta no Auth + perfil no banco
   - redefinirSenha: admin/supervisor troca a senha de alguém
   - excluirUsuario: remove do Auth, do banco e do online
   - sincronizarPerfil: grava cargo/setor nas claims do token
   - definirPapel: admin muda cargo/setor
   ========================================================= */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getDatabase } = require("firebase-admin/database");

setGlobalOptions({ region: "us-central1", maxInstances: 10 });

initializeApp({
  databaseURL: "https://app-de-mensagens-8e0e0-default-rtdb.firebaseio.com"
});

const DOMINIO = "@logdis.app";
const ROLES = ["admin", "supervisor", "lider", "pc", "coletor"];

function emailDe(u) { return String(u) + DOMINIO; }

function normalizar(v) {
  return String(v || "").trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "");
}

async function perfilDoChamador(request) {
  const uid = request.auth.uid;
  const db = getDatabase();

  const nome = request.auth.token && request.auth.token.name;
  if (nome) {
    const snap = await db.ref("usuarios/" + nome).once("value");
    if (snap.exists()) {
      const dados = snap.val() || {};
      return Object.assign({ username: nome }, dados);
    }
  }

  const todos = await db.ref("usuarios").once("value");
  const mapa = todos.val() || {};
  for (const k of Object.keys(mapa)) {
    const p = mapa[k] || {};
    if (p.uid === uid) return Object.assign({ username: k }, p);
  }
  return null;
}

async function exigir(request, papeis) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Faça login para continuar.");
  }
  const perfil = await perfilDoChamador(request);
  if (!perfil) {
    throw new HttpsError("permission-denied", "Perfil não encontrado.");
  }
  const cargo = String(perfil.role || "").toLowerCase();
  if (papeis && papeis.indexOf(cargo) === -1) {
    throw new HttpsError("permission-denied", "Sem permissão para esta ação.");
  }
  return perfil;
}

/* ---------------- criar conta ---------------- */
exports.criarUsuario = onCall(async (request) => {
  const chamador = await exigir(request, ["admin", "supervisor", "lider"]);
  const d = request.data || {};

  const username = normalizar(d.username);
  const password = String(d.password || "");
  let role = String(d.role || "coletor").toLowerCase();
  const setor = String(d.setor || "geral").trim();
  const displayName = String(d.displayName || "").trim();

  if (chamador.role === "lider" && ["admin", "supervisor", "lider"].indexOf(role) !== -1) {
    role = "coletor";
  }

  if (!username || username.length > 40) {
    throw new HttpsError("invalid-argument", "Utilizador inválido.");
  }
  if (ROLES.indexOf(role) === -1) {
    throw new HttpsError("invalid-argument", "Cargo inválido.");
  }
  if (password.length < 6) {
    throw new HttpsError("invalid-argument", "A palavra-passe precisa de pelo menos 6 caracteres.");
  }

  const db = getDatabase();
  const existente = await db.ref("usuarios/" + username).once("value");
  if (existente.exists()) {
    throw new HttpsError("already-exists", "Esse utilizador já existe.");
  }

  const auth = getAuth();
  let user;
  try {
    user = await auth.createUser({
      email: emailDe(username),
      password: password,
      displayName: username
    });
  } catch (e) {
    if (e && e.code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "Esse utilizador já existe na autenticação.");
    }
    throw new HttpsError("internal", "Não foi possível criar a conta de acesso.");
  }

  try { await auth.setCustomUserClaims(user.uid, { role: role, setor: setor }); } catch (e) {}

  const perfil = {
    username: username,
    role: role,
    uid: user.uid,
    setor: setor,
    createdBy: chamador.username,
    createdAt: Date.now()
  };
  if (displayName) perfil.displayName = displayName;

  await db.ref("usuarios/" + username).set(perfil);

  return { ok: true, uid: user.uid, username: username, role: role };
});

/* ---------------- redefinir senha ---------------- */
exports.redefinirSenha = onCall(async (request) => {
  await exigir(request, ["admin", "supervisor"]);
  const d = request.data || {};
  const username = normalizar(d.username);
  const nova = String(d.password || "");

  if (!username) throw new HttpsError("invalid-argument", "Utilizador inválido.");
  if (nova.length < 6) {
    throw new HttpsError("invalid-argument", "A nova palavra-passe precisa de pelo menos 6 caracteres.");
  }

  const db = getDatabase();
  const snap = await db.ref("usuarios/" + username).once("value");
  if (!snap.exists()) throw new HttpsError("not-found", "Utilizador não encontrado.");

  const perfil = snap.val() || {};
  const auth = getAuth();
  let uid = perfil.uid;

  if (!uid) {
    try {
      const u = await auth.getUserByEmail(emailDe(username));
      uid = u.uid;
    } catch (e) {
      uid = null;
    }
  }

  if (!uid) {
    throw new HttpsError("not-found", "Conta de acesso não encontrada. Peça ao utilizador para entrar uma vez.");
  }

  await auth.updateUser(uid, { password: nova });

  if (perfil.uid !== uid) {
    try { await db.ref("usuarios/" + username).update({ uid: uid }); } catch (e) {}
  }

  return { ok: true };
});

/* ---------------- excluir utilizador ---------------- */
exports.excluirUsuario = onCall(async (request) => {
  const chamador = await exigir(request, ["admin"]);
  const d = request.data || {};
  const username = normalizar(d.username);

  if (!username) throw new HttpsError("invalid-argument", "Utilizador inválido.");
  if (username === chamador.username) {
    throw new HttpsError("failed-precondition", "Não é possível excluir a própria conta.");
  }

  const db = getDatabase();
  const snap = await db.ref("usuarios/" + username).once("value");
  const perfil = snap.val() || {};
  const auth = getAuth();

  let uid = perfil.uid;
  if (!uid) {
    try {
      const u = await auth.getUserByEmail(emailDe(username));
      uid = u.uid;
    } catch (e) {
      uid = null;
    }
  }

  if (uid) {
    try {
      await auth.deleteUser(uid);
    } catch (e) {
      if (!e || e.code !== "auth/user-not-found") {
        throw new HttpsError("internal", "Não foi possível excluir a conta de acesso.");
      }
    }
  }

  await db.ref("usuarios/" + username).remove();
  try { await db.ref("online/" + username).remove(); } catch (e) {}

  return { ok: true };
});

/* ---------------- sincronizar claims ---------------- */
exports.sincronizarPerfil = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Faça login para continuar.");
  }

  const perfil = await perfilDoChamador(request);
  if (!perfil) throw new HttpsError("not-found", "Perfil não encontrado.");

  const role = String(perfil.role || "coletor").toLowerCase();
  const setor = String(perfil.setor || "geral");

  await getAuth().setCustomUserClaims(request.auth.uid, { role: role, setor: setor });

  return { ok: true, role: role, setor: setor };
});

/* ---------------- mudar cargo / setor ---------------- */
exports.definirPapel = onCall(async (request) => {
  await exigir(request, ["admin"]);
  const d = request.data || {};
  const username = normalizar(d.username);
  const role = String(d.role || "").toLowerCase();
  const setor = String(d.setor || "").trim();

  if (!username) throw new HttpsError("invalid-argument", "Utilizador inválido.");
  if (ROLES.indexOf(role) === -1) throw new HttpsError("invalid-argument", "Cargo inválido.");

  const db = getDatabase();
  const snap = await db.ref("usuarios/" + username).once("value");
  if (!snap.exists()) throw new HttpsError("not-found", "Utilizador não encontrado.");

  const perfil = snap.val() || {};
  const patch = { role: role };
  if (setor) patch.setor = setor;
  await db.ref("usuarios/" + username).update(patch);

  if (perfil.uid) {
    try {
      await getAuth().setCustomUserClaims(perfil.uid, { role: role, setor: setor || perfil.setor || "geral" });
    } catch (e) {}
  }

  return { ok: true };
});
