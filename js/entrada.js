/* LOGDIS | entrada pelo Firebase Auth (login vira login@logdis.app).
   No computador a sessao dura so enquanto a pagina esta aberta; no celular
   fica guardada. Carregado por ultimo: depois dele o aplicativo pode abrir. */
"use strict";

const DOMINIO = "@logdis.app";
const auth = firebase.auth();
const CELULAR = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const sessaoPronta = auth.setPersistence(firebase.auth.Auth.Persistence[CELULAR ? "LOCAL" : "NONE"]).catch(() => {});

/* Perfil lido depois do login: as regras do banco so liberam a quem tem perfil. */
async function abrirComPerfil(senha = "") {
  const username = auth.currentUser.email.replace(DOMINIO, "");
  let perfil = null;
  try { perfil = (await usersRef.child(username).once("value")).val(); } catch (e) {
    if (!/permission/i.test(e.code + e.message)) throw e;
  }
  if (!perfil) {
    await auth.signOut();
    mostrarAviso("auth-error", "Este usuário não tem mais acesso ao chat. Fale com o administrador.");
    return;
  }
  if ((perfil.trocarSenha && !await exigirSenhaNova(username, senha)) || (perfil.avisoLido !== VERSAO_AVISO && !await mostrarAvisoObrigatorio(username))) {
    await auth.signOut();
    return;
  }
  loginSuccess(username, perfil.role);
}

$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = normalizarLogin($("auth-user").value);
  const senha = $("auth-pass").value;
  if (!username || !senha) { mostrarAviso("auth-error", "Preencha o usuário e a senha."); return; }
  mostrarAviso("auth-error", "");
  $("auth-submit").disabled = true;
  $("auth-submit").textContent = "Entrando";
  try {
    await sessaoPronta;
    await auth.signInWithEmailAndPassword(username + DOMINIO, senha);
    $("auth-pass").value = "";
    await abrirComPerfil(senha);
  } catch (erro) {
    console.error(erro);
    const textos = {
      "auth/invalid-credential": "Usuário ou senha incorretos.",
      "auth/wrong-password": "Usuário ou senha incorretos.",
      "auth/user-not-found": "Usuário ou senha incorretos.",
      "auth/invalid-login-credentials": "Usuário ou senha incorretos.",
      "auth/too-many-requests": "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
      "auth/network-request-failed": "Sem conexão. Verifique a internet e tente de novo."
    };
    /* erro que nao e de senha aparece como tal: nao culpar a senha certa */
    mostrarAviso("auth-error", textos[erro.code] || "O chat não abriu. Recarregue a página e tente de novo.");
  }
  $("auth-submit").disabled = false;
  $("auth-submit").textContent = "Entrar";
});

/* celular: volta para a sessao guardada */
sessaoPronta.then(() => {
  const parar = auth.onAuthStateChanged((u) => {
    parar();
    if (u && !currentUser) abrirComPerfil().catch(() => mostrarAviso("auth-error", "Sem conexão. Verifique a internet e entre de novo."));
  });
});

try {
  const motivo = sessionStorage.getItem("logdis_motivo");
  sessionStorage.removeItem("logdis_motivo");
  if (motivo) mostrarAviso("auth-error", motivo);
} catch (e) {}
if (!CELULAR) $("auth-user").focus();

/* ---------- criar acesso para outra pessoa sem sair da propria conta ---------- */
async function criarAcesso(username, senha) {
  const app = firebase.initializeApp(firebase.app().options, `novo-${Date.now()}`);
  try {
    const outro = app.auth();
    await outro.setPersistence(firebase.auth.Auth.Persistence.NONE);
    try {
      return (await outro.createUserWithEmailAndPassword(username + DOMINIO, senha)).user.uid;
    } catch (e) {
      /* conta excluida antes: o acesso continua no Auth, reaproveita se a senha bater */
      if (e.code !== "auth/email-already-in-use") throw e;
      return (await outro.signInWithEmailAndPassword(username + DOMINIO, senha)).user.uid;
    }
  } finally { app.delete().catch(() => {}); }
}

/* ---------- trocar a propria senha ---------- */
let aoTrocarSenha = null;    /* so quando a troca foi exigida */

function abrirTrocaDeSenha(atual, motivo) {
  $("pass-modal").querySelector("form").reset();
  $("my-current-pass").value = atual;
  $("my-current-pass").parentElement.hidden = Boolean(atual); /* acabou de digitar para entrar */
  $("pass-motivo").hidden = !motivo;
  if (motivo) $("pass-modal").dataset.fixa = "1"; else delete $("pass-modal").dataset.fixa;
  mostrarAviso("my-pass-msg", "");
  abrirJanela("pass-modal");
}
$("pass-btn").addEventListener("click", () => abrirTrocaDeSenha("", false));
aoFechar["pass-modal"] = () => {
  $("pass-modal").querySelector("form").reset();
  if (aoTrocarSenha) aoTrocarSenha(false);
};

/* Devolve true quando a senha foi trocada, false quando a pessoa desistiu. */
async function exigirSenhaNova(username, atual) {
  const trocou = await new Promise((resolve) => { aoTrocarSenha = resolve; abrirTrocaDeSenha(atual, true); });
  aoTrocarSenha = null;
  if (trocou) await usersRef.child(username).child("trocarSenha").remove();
  return trocou;
}
$("pass-modal").querySelector("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nova = $("my-new-pass").value;
  if (nova.length < 6) { mostrarAviso("my-pass-msg", "A senha nova precisa de pelo menos 6 caracteres."); return; }
  if (nova !== $("my-confirm-pass").value) { mostrarAviso("my-pass-msg", "As duas senhas novas estão diferentes."); return; }
  if (nova === $("my-current-pass").value) { mostrarAviso("my-pass-msg", "A senha nova precisa ser diferente da atual."); return; }
  try {
    const u = auth.currentUser;
    await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, $("my-current-pass").value));
    await u.updatePassword(nova);
    if (aoTrocarSenha) aoTrocarSenha(true);
    fecharJanela("pass-modal");
    avisar("Senha trocada");
  } catch (erro) {
    const senhaErrada = ["auth/wrong-password", "auth/invalid-credential", "auth/invalid-login-credentials"].includes(erro.code);
    mostrarAviso("my-pass-msg", senhaErrada ? "A senha atual está incorreta." : "Não foi possível trocar a senha. Tente de novo.");
  }
});
