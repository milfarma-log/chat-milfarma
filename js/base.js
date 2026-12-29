/* LOGDIS | Firebase, estado compartilhado, sessao, presenca e cabecalho.
   Cada no do banco tem um unico ouvinte, criado depois do login. */
"use strict";

firebase.initializeApp({
  apiKey: "AIzaSyB1LR9reILdqG5qjx77sJAQwjLqjl_hlc0",
  authDomain: "app-de-mensagens-8e0e0.firebaseapp.com",
  databaseURL: "https://app-de-mensagens-8e0e0-default-rtdb.firebaseio.com",
  projectId: "app-de-mensagens-8e0e0",
  appId: "1:473634859861:web:d94ff39ab9d761a3511ddc"
});

const db = firebase.database();
const AGORA = firebase.database.ServerValue.TIMESTAMP;
const usersRef = db.ref("usuarios");
const roomsRef = db.ref("salas");
const msgsRef = db.ref("mensagens_salas");
const historyRef = db.ref("historico_mensagens");
const onlineRef = db.ref("online");
const kickRef = db.ref("sessoes_derrubadas");
const tasksRef = db.ref("tarefas_planilhas");
const closedOrdersRef = db.ref("ordens_encerradas");

let currentUser = null;   /* { username, role } */
let currentRoomId = null; /* null = tela de setores */
let allUsers = {};
let allRooms = {};
let allBatches = {};
let closedOrders = {};
let onlineData = {};
let saindo = false;

const falhou = (texto) => () => avisar(texto, "erro");

/* ---------- entrada no aplicativo (chamado por entrada.js) ---------- */
function loginSuccess(username, role) {
  currentUser = { username, role };
  $("login-screen").hidden = true;
  $("app-screen").hidden = false;
  aplicarPermissoes();

  usersRef.on("value", (snap) => {
    allUsers = snap.val() || {};
    const eu = allUsers[username];
    if (eu && eu.role !== currentUser.role) currentUser.role = eu.role;
    aplicarPermissoes();
    renderSalas();
    renderPessoas();
    renderContas();
    renderOrdens();
    atualizarAvatares();
    if (currentRoomId) renderMensagens(false);
  }, () => encerrarSessao("Seu acesso foi encerrado. Fale com o administrador."));

  onlineRef.on("value", (snap) => {
    const quem = JSON.stringify(Object.keys(onlineData));
    onlineData = snap.val() || {};
    renderDigitando();
    /* alguem digitando nao muda as listas: redesenhar tiraria o botao debaixo do clique */
    if (quem === JSON.stringify(Object.keys(onlineData))) return;
    renderSalas();
    renderPessoas();
  });

  roomsRef.on("value", (snap) => {
    const antes = salasSemRecibos();
    allRooms = snap.val() || {};
    marcarEntregues();
    if (antes !== salasSemRecibos()) {
      renderSalas();
      renderGestaoSalas();
    }
    atualizarRecibos();
  });

  closedOrdersRef.on("value", (snap) => {
    closedOrders = snap.val() || {};
    renderCartoesDeOrdem();
  });

  tasksRef.on("value", (snap) => {
    allBatches = snap.val() || {};
    renderOrdens();
  });

  registrarPresenca();
  ouvirDerrubada();
  if (!CELULAR) vigiarInatividade();
  abrirInicio();
}

/* recibo de leitura muda a sala toda hora, mas nao muda as listas */
const salasSemRecibos = () => JSON.stringify(Object.entries(allRooms).map(([id, { recibos, ultima, ...sala }]) => [id, sala]));

function aplicarPermissoes() {
  const { username, role } = currentUser;
  $("meu-nome").textContent = nomeDe(username);
  $("meu-cargo").textContent = rotuloCargo(role);
  pintarAvatar($("meu-avatar"), username);
  $("manage-btn").hidden = !pode("criarSalas");
  $("sheets-btn").hidden = !podeUsarPlanilhas();
  $("stab-import-btn").hidden = !pode("gerirOrdens");
  $("order-manager-actions").hidden = !pode("gerirOrdens");
  $("task-user-filter-row").hidden = !pode("gerirOrdens");
  $("foto-importar").hidden = !pode("usarFoto");
  $("nova-conta").hidden = !pode("criarContas").length;
}

/* ---------- presenca e conexao ---------- */
function registrarPresenca() {
  if (!currentUser || saindo) return;
  const ref = onlineRef.child(currentUser.username);
  ref.onDisconnect().remove();
  ref.set({ username: currentUser.username, role: currentUser.role, since: AGORA });
}

db.ref(".info/connected").on("value", (snap) => {
  const ligado = snap.val() === true;
  $("status-dot").classList.toggle("online", ligado);
  $("status-dot").textContent = ligado ? "" : "Sem conexão. Tentando de novo.";
  if (ligado) registrarPresenca();
});

/* O primeiro valor lido e so a referencia; derruba quando ele muda depois do
   login (assim nao depende do relogio de cada aparelho). */
function ouvirDerrubada() {
  let referencia = null;
  kickRef.child(currentUser.username).on("value", (snap) => {
    const val = snap.val();
    const quando = (val && val.kickedAt) || 0;
    if (referencia === null) { referencia = quando; return; }
    if (!quando || quando === referencia) return;
    referencia = quando;
    encerrarSessao(`Sua sessão foi encerrada por ${nomeDe(val.by) || "um administrador"}. Entre de novo para continuar.`);
  });
}

/* So no computador: sai depois de 1 hora sem mouse nem teclado. Compara a hora
   em vez de contar, porque o PC pode dormir; por isso o movimento que acorda o
   PC tambem confere antes de renovar o prazo. */
const INATIVIDADE_MAX = 60 * 60 * 1000;
function vigiarInatividade() {
  let ultimoUso = Date.now();
  const conferir = () => {
    if (Date.now() - ultimoUso < INATIVIDADE_MAX) return true;
    encerrarSessao("Você saiu do chat por ficar 1 hora sem usar. Entre de novo para continuar.");
    return false;
  };
  const usou = () => { if (conferir()) ultimoUso = Date.now(); };
  ["pointerdown", "pointermove", "keydown", "wheel"].forEach((ev) => document.addEventListener(ev, usou, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", conferir);
  setInterval(conferir, 30000);
}

/* Sai do Auth tambem: no celular o login fica guardado e voltaria sozinho. */
async function encerrarSessao(motivo) {
  if (saindo) return;
  saindo = true;
  try { if (motivo) sessionStorage.setItem("logdis_motivo", motivo); } catch (e) {}
  /* sem internet a remocao nunca responde: espera no maximo 3 segundos */
  try { await Promise.race([onlineRef.child(currentUser.username).remove(), new Promise((r) => setTimeout(r, 3000))]); } catch (e) {}
  try { await firebase.auth().signOut(); } catch (e) {}
  location.reload();
}

/* ---------- menu da conta ---------- */
function alternarMenu(abrir) {
  $("menu").hidden = !abrir;
  $("menu-btn").setAttribute("aria-expanded", String(abrir));
}
$("menu-btn").addEventListener("click", (e) => { e.stopPropagation(); alternarMenu($("menu").hidden); });
document.addEventListener("click", () => alternarMenu(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") alternarMenu(false); });
$("logout-btn").addEventListener("click", () => encerrarSessao());

/* ---------- som e notificacoes ---------- */
let somLigado = localStorage.getItem("chat_sound") !== "off";
let naoLidas = 0;
let audio = null;
const TITULO = document.title;

function tocarSom() {
  if (!somLigado) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const ganho = audio.createGain();
    osc.frequency.value = 880;
    ganho.gain.value = 0.15;
    osc.connect(ganho).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.15);
  } catch (e) {}
}

const rotularSom = () => { $("sound-btn").textContent = somLigado ? "Som ligado" : "Som desligado"; };
rotularSom();
$("sound-btn").addEventListener("click", () => {
  somLigado = !somLigado;
  localStorage.setItem("chat_sound", somLigado ? "on" : "off");
  rotularSom();
  tocarSom();
});

function notificar(msg) {
  tocarSom();
  if (!document.hidden) return;
  naoLidas++;
  document.title = `(${naoLidas}) ${TITULO}`;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const n = new Notification(`${nomeDe(msg.sender)} em ${nomeDaSala(currentRoomId)}`, { body: msg.text || msg.fileName || "Nova mensagem", icon: "favicon.png.png" });
    n.onclick = () => { window.focus(); n.close(); };
  } catch (e) { /* Android so aceita notificacao pelo service worker */ }
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  naoLidas = 0;
  document.title = TITULO;
});

/* so pede permissao depois do login, no primeiro clique */
document.addEventListener("click", function pedir() {
  if (!currentUser) return;
  document.removeEventListener("click", pedir);
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
