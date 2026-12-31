/* LOGDIS | enviado, entregue e visto; quem esta digitando; excluir mensagem.

   Recibos: salas/<id>/ultima guarda a hora da ultima mensagem e
   salas/<id>/recibos/<login> = { entregue, visto } guarda ate que hora a pessoa
   recebeu e viu. Um numero por pessoa vale para todas as mensagens anteriores.
   Nao lidas: salas/<id>/total menos recibos/<login>/lidas, sem baixar as mensagens.
   Digitando: online/<login>/digitando, que some junto com a presenca. */
"use strict";

const recibosDe = (sala) => (sala && sala.recibos) || {};
const vistoAte = (sala, login) => (recibosDe(sala)[login] || {}).visto || 0;
const entregueAte = (sala, login) => Math.max((recibosDe(sala)[login] || {}).entregue || 0, vistoAte(sala, login));

/* mensagens que ainda nao chegaram ao servidor */
const enviando = new Set();

/* ---------- marcar o que eu recebi e vi ---------- */
let marcas = {};
let marcaAgendada = null;

function marcaAtual(sala, tipo) {
  const eu = currentUser.username;
  if (tipo === "lidas") return (recibosDe(sala)[eu] || {}).lidas || 0;
  return tipo === "visto" ? vistoAte(sala, eu) : entregueAte(sala, eu);
}

function marcar(id, tipo, ate) {
  const sala = allRooms[id];
  if (!sala || !ate) return;
  const eu = currentUser.username;
  const caminho = `${id}/recibos/${eu}/${tipo}`;
  if (Math.max(marcaAtual(sala, tipo), marcas[caminho] || 0) >= ate) return;
  marcas[caminho] = ate;
  /* junta varias marcas numa gravacao so */
  if (!marcaAgendada) marcaAgendada = setTimeout(gravarMarcas, 700);
}

function gravarMarcas() {
  marcaAgendada = null;
  const mudancas = Object.fromEntries(Object.entries(marcas).filter(([caminho, ate]) => {
    const [id, , , tipo] = caminho.split("/");
    return allRooms[id] && marcaAtual(allRooms[id], tipo) < ate;
  }));
  marcas = {};
  if (currentUser && !saindo && Object.keys(mudancas).length) roomsRef.update(mudancas).catch(() => {});
}

/* entregue = o aplicativo da pessoa esta aberto e soube da mensagem, em qualquer sala dela */
function marcarEntregues() {
  Object.entries(allRooms).forEach(([id, sala]) => { if (ehMembro(sala, currentUser.username)) marcar(id, "entregue", sala.ultima); });
}

function conversaNaTela() {
  if (document.hidden || !currentRoomId) return false;
  return document.body.classList.contains("mini-mode") ? !$("mini-chat-modal").hidden : !$("conversa").hidden;
}

function marcarVisto() {
  if (!currentUser || !conversaNaTela()) return;
  const ultima = mensagens.filter((m) => m.sender !== currentUser.username && !m.systemNotice).pop();
  if (ultima) marcar(currentRoomId, "visto", ultima.timestamp);
  marcar(currentRoomId, "lidas", (allRooms[currentRoomId] || {}).total);
  atualizarNaoLidas();
}
document.addEventListener("visibilitychange", () => { marcarVisto(); atualizarNaoLidas(); });

/* ---------- nao lidas ao lado de cada sala ---------- */
function naoLidasDaSala(id) {
  const sala = allRooms[id];
  if (!sala || (id === currentRoomId && conversaNaTela())) return 0;
  const lidas = Math.max(marcaAtual(sala, "lidas"), marcas[`${id}/recibos/${currentUser.username}/lidas`] || 0);
  return Math.max(0, (sala.total || 0) - lidas);
}

/* A sala aberta avisa pela propria mensagem (mensagens.js); as outras, pelo contador. */
let naoLidasAntes = null;
function avisarOutrasSalas() {
  const agora = {};
  const novas = [];
  Object.entries(allRooms).forEach(([id, sala]) => {
    if (!ehMembro(sala, currentUser.username)) return;
    agora[id] = naoLidasDaSala(id);
    if (naoLidasAntes && id !== currentRoomId && agora[id] > (naoLidasAntes[id] || 0)) novas.push(id);
  });
  naoLidasAntes = agora;
  novas.forEach((id) => notificar(nomeDaSala(id), plural(agora[id], "mensagem não lida", "mensagens não lidas"), id));
}

/* quem entra numa sala nao recebe como nao lido o que veio antes */
const comecarLida = (mudancas, id, login) => { mudancas[`${id}/recibos/${login}/lidas`] = (allRooms[id] && allRooms[id].total) || 0; };

/* so o numero muda, no lugar: a lista nao e redesenhada a cada mensagem */
function atualizarNaoLidas() {
  if (!currentUser) return;
  $("mini-nao-lidas").dataset.naoLidas = currentRoomId || "";
  document.querySelectorAll("[data-nao-lidas]").forEach((el) => {
    const n = naoLidasDaSala(el.dataset.naoLidas);
    el.hidden = !n;
    el.textContent = n > 99 ? "99+" : n || "";
    el.title = n ? plural(n, "mensagem não lida", "mensagens não lidas") : "";
    const dono = el.closest("[data-room]");
    if (dono) dono.classList.toggle("com-nao-lidas", n > 0);
  });
}

/* ---------- mostrar nas minhas mensagens ---------- */
function situacaoDaMensagem(msg) {
  const sala = allRooms[currentRoomId];
  const outros = (lista) => lista.filter((u) => u !== msg.sender && allUsers[u]);
  let pessoas = outros(membrosDaSala(sala));
  if (!pessoas.length) pessoas = outros(Object.keys((sala && sala.members) || {}));
  const viram = pessoas.filter((u) => vistoAte(sala, u) >= msg.timestamp);
  const receberam = pessoas.filter((u) => entregueAte(sala, u) >= msg.timestamp);
  /* quem abriu a sala sem ser membro (administrador, por exemplo) */
  const deFora = outros(Object.keys(recibosDe(sala))).filter((u) => !pessoas.includes(u) && vistoAte(sala, u) >= msg.timestamp);
  let estado = "enviado";
  if (enviando.has(msg.id)) estado = "enviando";
  else if (pessoas.length && viram.length === pessoas.length) estado = "visto";
  else if (pessoas.length && receberam.length === pessoas.length) estado = "entregue";
  return { estado, pessoas, viram, receberam, deFora };
}

const NOMES_ESTADO = { enviando: "Enviando", enviado: "Enviado", entregue: "Entregue", visto: "Visto" };

function pintarRecibo(el, msg) {
  const { estado, pessoas, viram } = situacaoDaMensagem(msg);
  const parcial = estado !== "visto" && viram.length;
  const texto = parcial ? `Visto por ${viram.length} de ${pessoas.length}` : NOMES_ESTADO[estado];
  el.className = `recibo ${estado}`;
  el.title = texto;
  el.setAttribute("aria-label", `${texto}. Ver quem recebeu`);
  el.innerHTML = icone(parcial ? "certos" : { enviando: "relogio", enviado: "certo" }[estado] || "certos") + (parcial ? `${viram.length}/${pessoas.length}` : "");
}

function criarRecibo(msg) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.recibo = msg.id;
  pintarRecibo(b, msg);
  b.addEventListener("click", () => { mensagemAberta = msg.id; renderDadosMensagem(); abrirJanela("dados-modal"); });
  return b;
}

/* so os sinais mudam: redesenhar a conversa pararia um audio tocando */
function atualizarRecibos() {
  document.querySelectorAll("[data-recibo]").forEach((el) => {
    const msg = mensagens.find((m) => m.id === el.dataset.recibo);
    if (msg) pintarRecibo(el, msg);
  });
  if (!$("dados-modal").hidden) renderDadosMensagem();
}

let mensagemAberta = null;
function renderDadosMensagem() {
  const msg = mensagens.find((m) => m.id === mensagemAberta);
  if (!msg || msg.excluida) { fecharJanela("dados-modal"); return; }
  const { pessoas, viram, receberam, deFora } = situacaoDaMensagem(msg);
  const caixa = $("dados-lista");
  caixa.innerHTML = "";
  [["Visto por", [...viram, ...deFora]], ["Entregue a", receberam.filter((u) => !viram.includes(u))], ["Ainda não recebeu", pessoas.filter((u) => !receberam.includes(u))]].forEach(([titulo, lista]) => {
    if (!lista.length) return;
    caixa.insertAdjacentHTML("beforeend", `<div class="grupo-titulo">${titulo}</div>`);
    lista.forEach((u) => caixa.appendChild(linhaPessoa(u, rotuloCargo(cargoDe(u)))));
  });
  if (!caixa.childElementCount) caixa.innerHTML = '<p class="vazio">Não há outras pessoas nesta sala.</p>';
}

/* ---------- excluir ---------- */
const podeExcluirMensagem = (msg) => !msg.excluida && !msg.systemNotice && (msg.sender === currentUser.username || (pode("excluirMensagens") && !(allRooms[currentRoomId] || {}).dm));

function botaoExcluir(msg) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "msg-excluir";
  b.title = "Excluir mensagem";
  b.setAttribute("aria-label", "Excluir mensagem");
  b.innerHTML = icone("lixeira");
  b.addEventListener("click", () => excluirMensagem(currentRoomId, msg));
  return b;
}

async function excluirMensagem(sala, msg) {
  const minha = msg.sender === currentUser.username;
  if (!await confirmar("Excluir mensagem?", `A mensagem${minha ? "" : ` de ${nomeDe(msg.sender)}`} some da conversa para todos. No lugar fica o aviso "Mensagem excluída". ${msg.audio ? "O áudio é apagado de vez." : "Uma cópia continua no histórico da gestão por até 3 meses."}`, "Excluir mensagem")) return;
  const marca = { sender: msg.sender, role: msg.role || "", time: msg.time || "", timestamp: msg.timestamp, excluida: true, excluidaPor: currentUser.username };
  db.ref().update({ [`mensagens_salas/${sala}/${msg.id}`]: marca, ...(msg.audio && { [`audios/${sala}/${msg.id}`]: null }) })
    .catch(falhou("Não foi possível excluir a mensagem."));
}

/* ---------- digitando: enviar o meu ---------- */
const PAUSA_DIGITANDO = 4000;
let digitandoEm = null;
let ultimoSinal = 0;
let inicioDigitacao = null;
let fimDigitacao = null;

const meuDigitando = () => onlineRef.child(currentUser.username).child("digitando");

function sinalizarDigitando() {
  inicioDigitacao = null;
  if (!currentRoomId || saindo) return;
  digitandoEm = currentRoomId;
  ultimoSinal = Date.now();
  meuDigitando().set({ sala: currentRoomId, em: AGORA }).catch(() => {});
}

function pararDeDigitar() {
  clearTimeout(inicioDigitacao);
  clearTimeout(fimDigitacao);
  inicioDigitacao = null;
  if (!digitandoEm) return;
  digitandoEm = null;
  if (currentUser && !saindo) meuDigitando().remove().catch(() => {});
}

["msg-input", "mini-chat-input"].forEach((id) => $(id).addEventListener("input", (e) => {
  if (!e.target.value.trim()) { pararDeDigitar(); return; }
  clearTimeout(fimDigitacao);
  fimDigitacao = setTimeout(pararDeDigitar, PAUSA_DIGITANDO);
  if (inicioDigitacao) return;
  /* a espera curta evita avisar a cada codigo bipado, que chega inteiro e ja e enviado */
  if (!digitandoEm) inicioDigitacao = setTimeout(sinalizarDigitando, 400);
  else if (Date.now() - ultimoSinal > PAUSA_DIGITANDO) sinalizarDigitando();
}));

/* ---------- digitando: mostrar os outros ---------- */
/* conta o prazo pela chegada do sinal, sem depender do relogio dos aparelhos */
const VALIDADE_DIGITANDO = 10000;
const sinais = {};
let limparSinais = null;

function renderDigitando() {
  if (!currentUser) return;
  const agora = Date.now();
  const nomes = [];
  Object.entries(onlineData).forEach(([login, dados]) => {
    const d = dados.digitando;
    if (!d || login === currentUser.username || !allUsers[login]) return;
    if (!sinais[login] || sinais[login].em !== d.em || sinais[login].sala !== d.sala) sinais[login] = { em: d.em, sala: d.sala, chegou: agora };
    if (d.sala === currentRoomId && agora - sinais[login].chegou < VALIDADE_DIGITANDO) nomes.push(nomeDe(login));
  });
  const quem = nomes.length > 3 ? `${nomes.slice(0, 2).join(", ")} e mais ${nomes.length - 2}` : nomes.join(", ").replace(/, ([^,]*)$/, " e $1");
  const texto = nomes.length ? `${quem} ${nomes.length > 1 ? "estão" : "está"} digitando` : "";
  document.querySelectorAll(".digitando").forEach((el) => {
    if (el.dataset.texto === texto) return;
    el.dataset.texto = texto;
    el.innerHTML = texto ? `<i></i><i></i><i></i><span>${escapeHtml(texto)}</span>` : "";
  });
  clearTimeout(limparSinais);
  if (nomes.length) limparSinais = setTimeout(renderDigitando, 1000);
}
