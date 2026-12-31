/* LOGDIS | aviso de privacidade e prazo de guarda das mensagens.
   O texto do aviso esta no index.html (privacidade-modal). Mudou o texto de um
   jeito que as pessoas precisam ler de novo, mude VERSAO_AVISO. */
"use strict";

const VERSAO_AVISO = "2026-12";
const PRAZO_MENSAGENS = 90 * 24 * 60 * 60 * 1000; /* 3 meses; igual nas regras do banco */
const PRAZO_AUDIOS = 30 * 24 * 60 * 60 * 1000; /* 30 dias; igual nas regras do banco */
const LOTE_LIMPEZA = 50;

/* ---------- aviso ---------- */
let responderAviso = null;

function abrirAviso(obrigatorio) {
  if (obrigatorio) $("privacidade-modal").dataset.fixa = "1"; else delete $("privacidade-modal").dataset.fixa;
  $("privacidade-lido").textContent = obrigatorio ? "Li e entendi" : "Fechar";
  abrirJanela("privacidade-modal");
  $("privacidade-modal").querySelector(".janela-corpo").scrollTop = 0;
}
["privacidade-btn", "privacidade-link"].forEach((id) => $(id).addEventListener("click", () => abrirAviso(false)));
aoFechar["privacidade-modal"] = () => { if (responderAviso) responderAviso(false); };
$("privacidade-lido").addEventListener("click", () => {
  if (responderAviso) responderAviso(true);
  fecharJanela("privacidade-modal");
});

/* No primeiro acesso. Registra que a pessoa leu; nao e pedido de consentimento. */
async function mostrarAvisoObrigatorio(username) {
  const leu = await new Promise((resolve) => { responderAviso = resolve; abrirAviso(true); });
  responderAviso = null;
  if (leu) await usersRef.child(username).child("avisoLido").set(VERSAO_AVISO);
  return leu;
}

/* ---------- limpeza ---------- */
/* Nao ha servidor: quem abre o chat apaga o que venceu, uma vez por dia. A gestao
   limpa as salas que ve; cada pessoa, as proprias conversas diretas. As regras do
   banco so aceitam apagar o que passou do prazo. */
function agendarLimpeza() {
  const limpar = async () => {
    if (saindo) return;
    const chave = `chat_limpeza_${currentUser.username}`;
    try {
      if (localStorage.getItem(chave) === diaIso(Date.now())) return;
      await limparVencidas();
      localStorage.setItem(chave, diaIso(Date.now()));
    } catch (e) { console.warn("limpeza", e); } /* tenta de novo na proxima abertura */
  };
  setTimeout(limpar, 15000);
  setInterval(limpar, 6 * 60 * 60 * 1000); /* coletor que passa dias com o chat aberto */
}

async function limparVencidas() {
  const limite = agoraNoServidor() - PRAZO_MENSAGENS;
  const limiteAudios = agoraNoServidor() - PRAZO_AUDIOS;
  const admin = currentUser.role === "admin";
  for (const [id, sala] of Object.entries(allRooms)) {
    if (podeVerSala(sala) && (sala.dm || pode("historico"))) {
      await apagarVencidas(audiosRef.child(id), limiteAudios, 10); /* apagar exige baixar: lote menor */
      await apagarVencidas(msgsRef.child(id), limite);
      await apagarVencidas(historyRef.child(id), limite);
    } else if (admin && sala.dm && (sala.ultima || sala.createdAt || Infinity) < limite) {
      /* direta parada ha mais de 3 meses: tudo nela venceu, apaga sem precisar ler */
      await apagarSala(id);
    }
  }
  if (!admin) return;
  const excluidas = (await excluidasRef.once("value")).val() || {};
  for (const id of Object.keys(excluidas)) {
    await apagarVencidas(historyRef.child(id), limite);
    if (!allRooms[id] && !(await historyRef.child(id).limitToFirst(1).once("value")).exists()) await excluidasRef.child(id).remove();
  }
}

async function apagarVencidas(ref, limite, lote = LOTE_LIMPEZA) {
  for (;;) {
    const vencidas = (await ref.orderByChild("timestamp").startAt(1).endAt(limite).limitToFirst(lote).once("value")).val();
    if (!vencidas) return;
    await ref.update(Object.fromEntries(Object.keys(vencidas).map((k) => [k, null])));
  }
}
