/* LOGDIS | chamar atencao: lider ou acima faz o aparelho da equipe tocar e vibrar.
   O chamado fica em salas/<id>/chamado = { por, para, texto, em } ("para" vazio =
   todos da sala) e tambem vira mensagem, para ficar registrado quem chamou.
   Na tela, a pagina vibra; escondida, quem vibra e a notificacao do sistema. */
"use strict";

const VALIDADE_CHAMADO = 10 * 60 * 1000; /* quem entrar ate 10 minutos depois ainda recebe */
const INTERVALO_CHAMADO = 20 * 1000;
const VIBRACAO = [500, 150, 500, 150, 800];
const REPETICAO = 2600;
const VEZES = 12; /* cerca de 30 segundos */

let diferencaRelogio = 0;
db.ref(".info/serverTimeOffset").on("value", (snap) => { diferencaRelogio = Number(snap.val()) || 0; });
const agoraNoServidor = () => Date.now() + diferencaRelogio;

/* ---------- chamar ---------- */
const podeChamar = (sala) => Boolean(sala) && pode("chamarAtencao") && podeEnviarNaSala(sala);

function abrirChamar() {
  const sala = allRooms[currentRoomId];
  if (!podeChamar(sala)) return;
  const pessoas = Object.keys(sala.members || {}).filter((u) => u !== currentUser.username && allUsers[u])
    .sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR"));
  mostrarAviso("chamar-msg", pessoas.length ? "" : "Não há outras pessoas nesta sala.");
  const rotulo = (u) => `${nomeDe(u)}${estaOnline(u) ? "" : " (offline)"}`;
  const on = pessoas.filter(estaOnline).length;
  preencherSelect("chamar-quem", [...(sala.dm ? [] : [["", `Todos da sala (${on} online)`]]), ...pessoas.map((u) => [u, rotulo(u)])]);
  $("chamar-quem").value = sala.dm ? pessoas[0] || "" : "";
  $("chamar-texto").value = "";
  $("chamar-enviar").disabled = !pessoas.length;
  abrirJanela("chamar-modal");
}

$("chamar-btn").innerHTML = icone("sino");
$("chamar-btn").addEventListener("click", abrirChamar);
$("chamar-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const id = currentRoomId;
  const sala = allRooms[id];
  if (!podeChamar(sala)) return;
  const anterior = sala.chamado;
  if (anterior && anterior.por === currentUser.username && agoraNoServidor() - anterior.em < INTERVALO_CHAMADO) {
    mostrarAviso("chamar-msg", "Você acabou de chamar esta sala. Espere alguns segundos para chamar de novo.");
    return;
  }
  const para = $("chamar-quem").value;
  const texto = $("chamar-texto").value.trim();
  const msg = { sender: currentUser.username, role: currentUser.role, chamado: true, time: hora(Date.now()), timestamp: AGORA,
    text: `Atenção, ${para ? nomeDe(para) : "todos"}${texto ? `: ${texto}` : ". Veja o chat."}` };
  gravarMensagem(id, msg, { [`salas/${id}/chamado`]: { por: currentUser.username, para, texto, em: AGORA } });
  fecharJanela("chamar-modal");
  avisar(para && !estaOnline(para) ? `${nomeDe(para)} está offline e só recebe se entrar em até 10 minutos` : "Chamado enviado");
});

/* ---------- receber ---------- */
/* por pessoa: o mesmo coletor passa por varias no dia */
const chaveAtendidos = () => `chat_chamados_${currentUser.username}`;
function chamadosAtendidos() { try { return JSON.parse(localStorage.getItem(chaveAtendidos())) || {}; } catch (e) { return {}; } }

function conferirChamados() {
  const eu = currentUser.username;
  const atendidos = chamadosAtendidos();
  let novo = null;
  Object.entries(allRooms).forEach(([id, sala]) => {
    const c = sala.chamado;
    if (!c || !c.em || c.por === eu || (c.para && c.para !== eu) || !ehMembro(sala, eu)) return;
    if (!(PERMISSOES[cargoDe(c.por)] || {}).chamarAtencao) return;
    if (c.em <= (atendidos[id] || 0) || vistoAte(sala, eu) >= c.em || agoraNoServidor() - c.em > VALIDADE_CHAMADO) return;
    atendidos[id] = c.em;
    if (!novo || c.em > novo.c.em) novo = { id, c };
  });
  if (!novo) return;
  localStorage.setItem(chaveAtendidos(), JSON.stringify(atendidos));
  alertar(novo.id, novo.c);
}

let salaDoChamado = null;
let repeticao = null;

function alertar(id, { por, texto }) {
  pararAlerta();
  salaDoChamado = id;
  $("chamado-titulo").textContent = `${nomeDe(por)} está chamando`;
  $("chamado-texto").textContent = texto || "Veja o chat.";
  $("chamado-sala").textContent = allRooms[id].dm ? "Conversa direta" : nomeDaSala(id);
  abrirJanela("chamado-modal");
  $("chamado-modal").classList.add("tocando");
  let n = 0;
  const bater = () => {
    if (n >= VEZES) { pararToque(); return; }
    /* ignora o "sem som" e o volume escolhidos: e um chamado do lider */
    tocarSom("galpao", 1);
    if (navigator.vibrate) navigator.vibrate(VIBRACAO);
    if (!document.hasFocus() && n % 2 === 0) notificarChamado(id, n);
    n++;
  };
  bater();
  repeticao = setInterval(bater, REPETICAO);
}

function pararToque() {
  clearInterval(repeticao);
  repeticao = null;
  $("chamado-modal").classList.remove("tocando");
}

function pararAlerta() {
  if (repeticao && navigator.vibrate) navigator.vibrate(0);
  pararToque();
  if (comServiceWorker()) navigator.serviceWorker.getRegistration().then((r) => r && r.getNotifications({ tag: "chamado" }).then((l) => l.forEach((x) => x.close()))).catch(() => {});
}

const comServiceWorker = () => "serviceWorker" in navigator && "Notification" in window && Notification.permission === "granted";

function notificarChamado(id) {
  if (!comServiceWorker()) return;
  navigator.serviceWorker.getRegistration().then((r) => {
    /* a pessoa pode ter fechado o aviso enquanto isto esperava */
    if (r && repeticao) r.showNotification($("chamado-titulo").textContent, { body: $("chamado-texto").textContent, tag: "chamado", renotify: true, requireInteraction: true, vibrate: VIBRACAO, icon: "icones/app-192.png", data: { sala: id } });
  }).catch(() => {});
}

function abrirSalaDoChamado(id) {
  document.querySelectorAll(".fundo:not([hidden])").forEach((f) => fecharJanela(f.id));
  if (!podeVerSala(allRooms[id])) return;
  selectRoom(id);
  if (document.body.classList.contains("mini-mode")) $("mini-chat-btn").click();
}

aoFechar["chamado-modal"] = pararAlerta;
$("chamado-abrir").addEventListener("click", () => abrirSalaDoChamado(salaDoChamado));
$("chamado-fechar").addEventListener("click", () => fecharJanela("chamado-modal"));
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => { if (currentUser && e.data && e.data.abrirSala) abrirSalaDoChamado(e.data.abrirSala); });
