/* LOGDIS | mensagens da sala aberta: leitura, envio, anexos, audio e mencoes. */
"use strict";

const LIMITE_MENSAGENS = 50; /* cada uma pode trazer anexo; mais que isso pesa no coletor */
/* desligados para poupar o plano gratuito; true religa */
const FOTO_NA_CONVERSA = false;
const ARQUIVO_NA_CONVERSA = false; /* o clipe; a planilha de ordens entra por outro botao */
const SEGUNDOS_AUDIO = 30;
const LIMITE_AUDIO = 500 * 1024; /* em base64 cresce 1/3 e as regras do banco param em 700 mil */
const audiosOuvidos = new Map(); /* nao baixa duas vezes na mesma sessao */
const LIMITE_ARQUIVO = 1.7 * 1024 * 1024; /* em base64 cresce 1/3 e as regras do banco param em 2,5 milhoes */
let ouvinteMensagens = null;
let mensagens = [];

function pararMensagens() {
  if (ouvinteMensagens) ouvinteMensagens.off();
  ouvinteMensagens = null;
  pararDeDigitar();
  mensagens = [];
  $("messages").innerHTML = "";
  $("mention-suggestions").hidden = true;
}

function ouvirMensagens(id) {
  pararMensagens();
  let primeira = true;
  ouvinteMensagens = msgsRef.child(id).limitToLast(LIMITE_MENSAGENS);
  ouvinteMensagens.on("value", (snap) => {
    const antes = mensagens.length ? mensagens[mensagens.length - 1].id : null;
    mensagens = Object.entries(snap.val() || {}).map(([k, m]) => ({ id: k, ...m }));
    renderMensagens(primeira);
    const ultima = mensagens[mensagens.length - 1];
    if (!primeira && ultima && ultima.id > (antes || "") && ultima.sender !== currentUser.username && !ultima.systemNotice) notificar(`${nomeDe(ultima.sender)} em ${nomeDaSala(id)}`, ultima.text || ultima.fileName || "Nova mensagem", id);
    primeira = false;
  }, falhou("Não foi possível carregar as mensagens desta sala."));
}

/* ---------- desenho ---------- */
function renderMensagens(irParaFim) {
  const caixa = $("messages");
  const noFim = caixa.scrollHeight - caixa.scrollTop - caixa.clientHeight < 80;
  desenharMensagens(caixa);
  if (!$("mini-chat-modal").hidden) renderMiniChat();
  if (irParaFim || noFim) caixa.scrollTop = caixa.scrollHeight;
  marcarVisto();
}

/* Reaproveita o que ja esta na tela: tirar um audio da pagina faz ele parar. */
function desenharMensagens(caixa) {
  if (!mensagens.length) { caixa.innerHTML = '<p class="vazio">Nenhuma mensagem ainda. Escreva a primeira.</p>'; return; }
  const atuais = new Map([...caixa.children].map((el) => [el.chave, el]));
  const novos = [];
  const usar = (chave, criar) => {
    const el = atuais.get(chave) || criar();
    el.chave = chave;
    novos.push(el);
  };
  let anterior = null;
  mensagens.forEach((msg) => {
    const dia = msg.timestamp ? diaIso(msg.timestamp) : "";
    if (dia && (!anterior || anterior.dia !== dia)) {
      const rotulo = rotuloDia(msg.timestamp);
      usar(`dia ${dia} ${rotulo}`, () => {
        const el = document.createElement("div");
        el.className = "dia";
        el.textContent = rotulo;
        return el;
      });
      anterior = null;
    }
    if (msg.systemNotice) {
      usar(`aviso ${msg.id}`, () => {
        const aviso = document.createElement("p");
        aviso.className = "aviso-sistema";
        aviso.textContent = String(msg.text || "").replace(/^[^\wÀ-ÿ]+/, "");
        return aviso;
      });
      anterior = { dia };
      return;
    }
    const junto = Boolean(anterior && anterior.sender === msg.sender && msg.timestamp - anterior.ts < 5 * 60000);
    /* tudo que muda o desenho do balao; o anexo entra so pelo tamanho */
    const chave = JSON.stringify([{ ...msg, fileData: (msg.fileData || "").length }, junto, nomeDe(msg.sender), cargoDe(msg.sender), msg.excluidaPor && nomeDe(msg.excluidaPor), podeExcluirMensagem(msg)]);
    usar(chave, () => balao(msg, junto));
    anterior = { dia, sender: msg.sender, ts: msg.timestamp };
  });
  const ficam = new Set(novos);
  [...caixa.childNodes].forEach((el) => { if (!ficam.has(el)) el.remove(); });
  novos.forEach((el, i) => { if (caixa.children[i] !== el) caixa.insertBefore(el, caixa.children[i] || null); });
  renderCartoesDeOrdem();
}

function balao(msg, junto) {
  const minha = msg.sender === currentUser.username;
  const div = document.createElement("div");
  div.className = `msg ${minha ? "mine" : "other"} ${junto ? "junto" : ""}`;
  div.appendChild(criarAvatar(msg.sender));
  div.insertAdjacentHTML("beforeend", `<div class="msg-meta cargo-${escapeHtml(cargoDe(msg.sender) || msg.role)}"><strong>${escapeHtml(nomeDe(msg.sender))}</strong></div>`);
  if (msg.chamado) div.classList.add("chamado");
  if (msg.excluida) {
    const por = msg.excluidaPor && msg.excluidaPor !== msg.sender ? ` por ${nomeDe(msg.excluidaPor)}` : "";
    div.classList.add("excluida");
    div.insertAdjacentHTML("beforeend", `<span class="msg-texto">Mensagem excluída${escapeHtml(por)}</span>`);
  }
  if (msg.text) {
    const texto = document.createElement("span");
    texto.className = "msg-texto";
    texto.innerHTML = escapeHtml(msg.text).replace(/@ordem[-_\s]?\d+(?:\s+id\s+[a-z0-9._-]+)?/gi, '<span class="mencao">$&</span>');
    div.appendChild(texto);
  }
  if (msg.orderRef) div.appendChild(cartaoDeOrdem(msg.orderRef));
  if (msg.audio) div.appendChild(tocador(msg, currentRoomId));
  if (/^data:/.test(msg.fileData || "")) div.appendChild(anexo(msg));
  div.insertAdjacentHTML("beforeend", `<span class="msg-pe"><time>${msg.timestamp ? hora(msg.timestamp) : escapeHtml(msg.time)}</time></span>`);
  if (minha && !msg.excluida) div.lastChild.appendChild(criarRecibo(msg));
  if (podeExcluirMensagem(msg)) div.appendChild(botaoExcluir(msg));
  return div;
}

function anexo(msg) {
  const tipo = String(msg.fileType || "");
  if (tipo.startsWith("image/")) {
    const img = document.createElement("img");
    img.className = "msg-img";
    img.src = msg.fileData;
    img.alt = msg.fileName || "Imagem";
    img.addEventListener("click", () => { $("img-preview-src").src = msg.fileData; abrirJanela("img-preview-modal"); });
    return img;
  }
  if (tipo.startsWith("audio/")) {
    const audio = document.createElement("audio");
    audio.src = msg.fileData;
    audio.controls = true;
    return audio;
  }
  const a = document.createElement("a");
  a.className = "msg-arquivo";
  a.href = msg.fileData;
  a.download = msg.fileName || "arquivo";
  a.textContent = msg.fileName || "Baixar arquivo";
  return a;
}

/* O som so e baixado quando a pessoa toca: abrir a sala nao gasta o plano. */
function tocador(msg, sala) {
  const vencido = () => {
    const aviso = document.createElement("span");
    aviso.className = "audio-vencido";
    aviso.textContent = "Áudio apagado depois de 30 dias";
    return aviso;
  };
  if (msg.timestamp && msg.timestamp < agoraNoServidor() - PRAZO_AUDIOS) return vencido();
  const b = document.createElement("button");
  b.type = "button";
  b.className = "audio-ouvir";
  b.innerHTML = `${icone("tocar")}<span>Ouvir áudio${msg.segundos ? ` (${Number(msg.segundos)} s)` : ""}</span>`;
  b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      const chave = `${sala}/${msg.id}`;
      const dados = audiosOuvidos.get(chave) || (await audiosRef.child(chave).child("dados").once("value")).val();
      if (!/^data:audio\//.test(dados || "")) { b.replaceWith(vencido()); return; }
      audiosOuvidos.set(chave, dados);
      const audio = document.createElement("audio");
      audio.src = dados;
      audio.controls = true;
      b.replaceWith(audio);
      audio.play().catch(() => {}); /* se o navegador barrar, fica o botao do proprio tocador */
    } catch (e) { b.disabled = false; avisar("Não foi possível baixar o áudio. Tente de novo.", "erro"); }
  });
  return b;
}

/* ---------- envio ---------- */
/* extra: outras gravacoes que vao junto, a partir do id da mensagem */
function gravarMensagem(sala, msg, extra = () => ({})) {
  if (!allRooms[sala]) return Promise.resolve();
  const id = msgsRef.child(sala).push().key;
  enviando.add(id);
  /* a minha mensagem soma no total da sala e no que eu ja li: nao vira nao lida para mim */
  const mais1 = firebase.database.ServerValue.increment(1);
  const contagem = msg.systemNotice ? {} : { [`salas/${sala}/total`]: mais1, [`salas/${sala}/recibos/${currentUser.username}/lidas`]: mais1 };
  const { fileData, ...copia } = msg; /* o historico mostra so o nome do anexo: gravar o conteudo de novo gastaria o dobro */
  /* tudo ou nada, e com a mesma hora: e ela que os recibos comparam */
  return db.ref().update({ [`mensagens_salas/${sala}/${id}`]: msg, [`historico_mensagens/${sala}/${id}`]: copia, [`salas/${sala}/ultima`]: AGORA, ...contagem, ...extra(id) })
    .catch(falhou("A mensagem não foi enviada. Tente de novo."))
    .finally(() => { enviando.delete(id); atualizarRecibos(); });
}

function sendMessage(texto, arquivo = null, sala = currentRoomId, ordem = null) {
  const limpo = String(texto || "").trim();
  if (!limpo && !arquivo && !ordem) return false;
  if (!sala || !allRooms[sala]) { avisar("Abra uma sala antes de enviar.", "erro"); return false; }
  if (!podeEnviarNaSala(allRooms[sala])) { avisar("Só membros enviam mensagens nesta sala.", "erro"); return false; }
  if (limpo.length > 5000) { avisar("A mensagem passa de 5.000 letras. Divida em partes menores.", "erro"); return false; }
  const msg = { sender: currentUser.username, role: currentUser.role, text: limpo, time: hora(Date.now()), timestamp: AGORA };
  const ref = ordem || ordemMencionada(limpo);
  if (ref) msg.orderRef = ref;
  if (arquivo) Object.assign(msg, { fileData: arquivo.data, fileName: arquivo.name, fileType: arquivo.type });
  gravarMensagem(sala, msg);
  pararDeDigitar();
  return true;
}

function enviarAudio(sala, dados, formato, segundos) {
  if (!allRooms[sala] || !podeEnviarNaSala(allRooms[sala])) { avisar("Só membros enviam mensagens nesta sala.", "erro"); return; }
  const msg = { sender: currentUser.username, role: currentUser.role, text: "", time: hora(Date.now()), timestamp: AGORA, audio: true, segundos, fileName: "Áudio", fileType: formato };
  gravarMensagem(sala, msg, (id) => { audiosOuvidos.set(`${sala}/${id}`, dados); return { [`audios/${sala}/${id}`]: { dados, timestamp: AGORA } }; });
}

$("chat-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (sendMessage($("msg-input").value)) $("msg-input").value = "";
  $("mention-suggestions").hidden = true;
  $("msg-input").focus();
});

/* ---------- anexos ---------- */
function enviarComTexto(arquivo, sala) {
  if (sendMessage($("msg-input").value, arquivo, sala)) $("msg-input").value = "";
}

async function escolherArquivo(e) {
  const arquivo = e.target.files[0];
  const sala = currentRoomId;
  e.target.value = "";
  if (!arquivo) return;
  const ehImagem = arquivo.type.startsWith("image/") || /\.(jpe?g|png|gif|webp|bmp|heic|heif|avif|svg)$/i.test(arquivo.name);
  if (ehImagem && !FOTO_NA_CONVERSA) { avisar("O envio de fotos está desligado. Use texto ou áudio.", "erro"); return; }
  if (!ehImagem && !ARQUIVO_NA_CONVERSA) { avisar("O envio de arquivos está desligado. Use texto ou áudio.", "erro"); return; }
  if (ehImagem) {
    try {
      enviarComTexto({ data: await reduzirImagem(arquivo, { maximo: 1000, qualidade: 0.65 }), name: arquivo.name, type: "image/jpeg" }, sala);
    } catch (erro) { avisar("Não foi possível abrir essa imagem.", "erro"); }
    return;
  }
  if (arquivo.size > LIMITE_ARQUIVO) { avisar("O arquivo passa de 1,7 MB. Envie um menor.", "erro"); return; }
  const leitor = new FileReader();
  leitor.onload = () => enviarComTexto({ data: leitor.result, name: arquivo.name, type: arquivo.type || "application/octet-stream" }, sala);
  leitor.readAsDataURL(arquivo);
}

$("attach-btn").innerHTML = icone("clipe");
$("camera-btn").innerHTML = icone("camera");
$("camera-btn").hidden = !FOTO_NA_CONVERSA;
$("attach-btn").hidden = !ARQUIVO_NA_CONVERSA;
if (!FOTO_NA_CONVERSA) $("file-input").accept = $("file-input").accept.replace("image/*,", "");
$("attach-btn").addEventListener("click", () => $("file-input").click());
$("camera-btn").addEventListener("click", () => $("camera-input").click());
$("file-input").addEventListener("change", escolherArquivo);
$("camera-input").addEventListener("change", escolherArquivo);

/* ---------- audio ---------- */
let gravador = null;
let limiteGravacao = null;

function mostrarGravacao(ligada) {
  $("record-btn").classList.toggle("gravando", ligada);
  $("record-btn").innerHTML = icone(ligada ? "parar" : "microfone");
  $("record-btn").title = ligada ? "Parar e enviar" : "Gravar áudio";
  $("record-btn").setAttribute("aria-label", $("record-btn").title);
  $("msg-input").placeholder = ligada ? `Gravando, até ${SEGUNDOS_AUDIO} segundos` : "Escreva ou bipe um código";
}
mostrarGravacao(false);

$("record-btn").addEventListener("click", async () => {
  if (gravador) { gravador.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) { avisar("Este navegador não grava áudio.", "erro"); return; }
  const sala = currentRoomId;
  let fluxo;
  try { fluxo = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) {
    avisar("Sem acesso ao microfone. Libere nas permissões do navegador.", "erro");
    return;
  }
  const tipo = ["audio/webm;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
  const partes = [];
  gravador = new MediaRecorder(fluxo, { ...(tipo && { mimeType: tipo }), audioBitsPerSecond: 24000 });
  gravador.ondataavailable = (e) => partes.push(e.data);
  gravador.onstop = () => {
    clearTimeout(limiteGravacao);
    fluxo.getTracks().forEach((t) => t.stop());
    const segundos = Math.min(SEGUNDOS_AUDIO, Math.max(1, Math.round((Date.now() - inicio) / 1000)));
    const formato = gravador.mimeType || "audio/webm";
    gravador = null;
    mostrarGravacao(false);
    const blob = new Blob(partes, { type: formato });
    if (blob.size < 500 || blob.size > LIMITE_AUDIO) { avisar("O áudio não foi enviado. Grave de novo.", "erro"); return; }
    const leitor = new FileReader();
    leitor.onload = () => enviarAudio(sala, leitor.result, formato, segundos);
    leitor.readAsDataURL(blob);
  };
  const inicio = Date.now();
  gravador.start();
  mostrarGravacao(true);
  limiteGravacao = setTimeout(() => { if (gravador) gravador.stop(); }, SEGUNDOS_AUDIO * 1000);
});

/* ---------- sugestoes ao digitar @ordem ---------- */
$("msg-input").addEventListener("input", () => {
  const caixa = $("mention-suggestions");
  const m = $("msg-input").value.match(/@ordem[-_\s]?(\d*)$/i);
  const achadas = m ? Object.entries(allBatches).filter(([id, b]) => numeroDaOrdem(id, b).replace(/\D/g, "").includes(m[1])).slice(0, 6) : [];
  caixa.innerHTML = "";
  caixa.hidden = !achadas.length;
  achadas.forEach(([id, b]) => {
    const digitos = numeroDaOrdem(id, b).replace(/\D/g, "");
    const botao = document.createElement("button");
    botao.type = "button";
    botao.innerHTML = `<b>@ordem${digitos}</b><span>${escapeHtml(b.title)}</span>`;
    botao.addEventListener("click", () => {
      $("msg-input").value = $("msg-input").value.replace(/@ordem[-_\s]?\d*$/i, `@ordem${digitos} `);
      caixa.hidden = true;
      $("msg-input").focus();
    });
    caixa.appendChild(botao);
  });
});

/* ---------- chat rapido do modo mini ---------- */
function renderMiniChat() {
  $("mini-chat-title").textContent = currentRoomId ? nomeDaSala(currentRoomId) : "Chat";
  const caixa = $("mini-chat-messages");
  if (currentRoomId) desenharMensagens(caixa); else caixa.innerHTML = '<p class="vazio">Escolha uma sala na lista do topo.</p>';
  caixa.scrollTop = caixa.scrollHeight;
  marcarVisto();
}
$("mini-chat-btn").addEventListener("click", () => { abrirJanela("mini-chat-modal"); renderMiniChat(); });
$("mini-chat-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (sendMessage($("mini-chat-input").value)) $("mini-chat-input").value = "";
});
