/* LOGDIS | ordens de reposicao: importar planilha, acompanhar itens, QR Code,
   cartao da ordem no chat e modo mini do coletor. */
"use strict";

const PRIORIDADES = { normal: "Normal", prioridade: "Prioridade", urgente: "Urgente" };
const PESO = { urgente: 0, prioridade: 1, normal: 2 };
let activeOrderId = null;
let itemEmFoco = "";

/* ---------- leitura de uma ordem ---------- */
const numeroDaOrdem = (id, ordem) => (ordem && ordem.orderNumber) || `ORD-${String(id).replace(/[^a-z0-9]/gi, "").slice(-4).toUpperCase()}`;
const dataDaOrdem = (ordem) => (ordem.createdAt ? dataHora(ordem.createdAt) : ordem.createdAtLabel || "sem data");
const destinatario = (ordem) => (ordem.targetUser === "__ALL__" ? "Todos" : ordem.targetUser ? nomeDe(ordem.targetUser) : "Sem destinatário");
const prioridadeDe = (ordem) => (PRIORIDADES[ordem && ordem.priority] ? ordem.priority : "normal");
const itensDe = (ordem) => Object.entries((ordem && ordem.items) || {});
const pendentesDe = (ordem) => itensDe(ordem).filter(([, i]) => !i.done).length;

function ordensVisiveis() {
  if (!currentUser) return [];
  return Object.entries(allBatches)
    .filter(([, o]) => pode("gerirOrdens") || o.targetUser === "__ALL__" || o.targetUser === currentUser.username)
    .sort(([, a], [, b]) => PESO[prioridadeDe(a)] - PESO[prioridadeDe(b)] || (b.createdAt || 0) - (a.createdAt || 0));
}

const selos = (ordem) => (prioridadeDe(ordem) === "normal" ? "" : `<span class="selo ${prioridadeDe(ordem)}">${PRIORIDADES[prioridadeDe(ordem)]}</span>`);

/* ---------- desenho geral ---------- */
function renderOrdens() {
  if (!currentUser) return;
  const pendentes = ordensVisiveis().reduce((n, [, o]) => n + pendentesDe(o), 0);
  $("sheets-badge").hidden = !pendentes;
  $("sheets-badge").textContent = pendentes > 99 ? "99+" : pendentes;
  renderCartoesDeOrdem();
  renderMini();
  renderDestinatarios();
  if ($("sheets-modal").hidden) return;

  if (activeOrderId && !allBatches[activeOrderId]) activeOrderId = null;
  $("orders-list-view").hidden = Boolean(activeOrderId);
  $("order-detail-view").hidden = !activeOrderId;
  if (activeOrderId) renderDetalhe(); else renderLista();
}

function renderDestinatarios() {
  const equipe = Object.keys(allUsers).filter(doRessuprimento).sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR"))
    .map((u) => [u, `${nomeDe(u)} (${rotuloCargo(cargoDe(u))})`]);
  preencherSelect("xlsx-target-user", [["", "Escolha uma pessoa"], ["__ALL__", "Todos"], ...equipe]);
  preencherSelect("task-user-filter", [["", "Todos os destinatários"], ["__ALL__", "Enviadas para todos"], ...equipe]);
}

function renderLista() {
  const filtro = $("task-user-filter").value;
  const q = norm($("task-user-search").value);
  const lista = ordensVisiveis().filter(([id, o]) => (!filtro || o.targetUser === filtro) &&
    (!q || norm(`${numeroDaOrdem(id, o)} ${o.title} ${destinatario(o)}`).includes(q)));
  const caixa = $("orders-tabs-container");
  caixa.innerHTML = "";
  $("orders-summary").textContent = lista.length ? plural(lista.length, "ordem", "ordens")
    : (filtro || q ? "Nenhuma ordem com esse filtro." : "Nenhuma ordem no momento.");
  lista.forEach(([id, o]) => {
    const total = itensDe(o).length;
    const feitos = total - pendentesDe(o);
    const pronta = total > 0 && feitos === total;
    const b = document.createElement("button");
    b.type = "button";
    b.className = `ordem ${prioridadeDe(o)} ${pronta ? "fechada" : ""}`;
    b.dataset.ordem = id;
    b.innerHTML = `<span><b>${escapeHtml(numeroDaOrdem(id, o))}</b>${pronta ? '<span class="selo ok">Concluída</span>' : selos(o)}</span>
      <div>${escapeHtml(o.title || o.sheetName)}</div>
      <small>Para ${escapeHtml(destinatario(o))}<br>${escapeHtml(dataDaOrdem(o))}</small>
      <progress max="${total || 1}" value="${feitos}"></progress><small>${feitos} de ${plural(total, "item concluído", "itens concluídos")}</small>`;
    b.addEventListener("click", () => abrirOrdem(id));
    caixa.appendChild(b);
  });
}

function abrirOrdem(id, codigo = "") {
  activeOrderId = id;
  itemEmFoco = codigo;
  $("task-search-input").value = codigo;
  $("task-sector-filter").value = "";
  $("task-status-filter").value = codigo ? "todos" : "pendente";
  mostrarAba("stab-list");
  abrirJanela("sheets-modal");
  renderOrdens();
  $("stab-list").scrollTop = 0;
}

/* ---------- detalhe da ordem ---------- */
function renderDetalhe() {
  const id = activeOrderId;
  const ordem = allBatches[id];
  $("active-order-title").innerHTML = `${escapeHtml(numeroDaOrdem(id, ordem))} ${selos(ordem)}`;
  $("active-order-meta").textContent = `${ordem.title || ordem.sheetName || ""}. Para ${destinatario(ordem)}, enviada por ${nomeDe(ordem.createdBy)} em ${dataDaOrdem(ordem)}`;
  $("active-order-priority").value = prioridadeDe(ordem);
  $("delete-batch-btn").hidden = !podeExcluirOrdem(ordem);

  const regioes = [...new Set(itensDe(ordem).map(([, i]) => i.sector).filter(Boolean))].sort();
  preencherSelect("task-sector-filter", [["", "Todas as regiões"], ...regioes.map((r) => [r, r])]);

  const situacao = $("task-status-filter").value;
  const regiao = $("task-sector-filter").value;
  const q = norm($("task-search-input").value);
  const lista = itensDe(ordem).filter(([, i]) =>
    (situacao === "todos" || Boolean(i.done) === (situacao === "concluido")) &&
    (!regiao || i.sector === regiao) &&
    (!q || norm(`${i.code} ${i.product} ${i.dest} ${i.pulmaoDetail} ${i.loteAtual}`).includes(q)));

  $("task-summary").textContent = lista.length ? plural(lista.length, "item", "itens")
    : (situacao === "pendente" && !regiao && !q ? "Tudo concluído nesta ordem." : "Nenhum item com esses filtros.");

  const caixa = $("tasks-container");
  const rolagem = $("stab-list").scrollTop;
  caixa.innerHTML = "";
  let foco = null;
  lista.forEach(([itemId, item]) => {
    const card = document.createElement("article");
    card.className = `item ${item.done ? "feito" : ""}`;
    if (itemEmFoco && norm(item.code) === norm(itemEmFoco)) { card.classList.add("foco"); foco = card; }
    const semPulmao = norm(item.statusPulmao).startsWith("sem pulm");
    card.innerHTML = `
      <div class="acoes"><span class="selo">${escapeHtml(item.sector || "Geral")}</span>${item.curve ? `<span class="selo">Curva ${escapeHtml(item.curve)}</span>` : ""}${item.statusPulmao ? `<span class="selo ${semPulmao ? "urgente" : "ok"}">${escapeHtml(item.statusPulmao)}</span>` : ""}</div>
      <h4>${escapeHtml([item.code, item.product].filter(Boolean).join(" · "))}</h4>
      ${dadosDoItem(item)}${blocoPulmao(item)}
      <div class="item-pe"><span class="dica">${item.done ? `Concluído por ${escapeHtml(nomeDe(item.doneBy))} às ${escapeHtml(item.doneAt)}` : ""}</span>
      <button type="button" class="btn ${item.done ? "" : "btn-principal"}">${item.done ? "Reabrir" : "Concluir"}</button></div>`;
    card.querySelector(".item-pe .btn").addEventListener("click", () => concluirItem(id, itemId, !item.done));
    ligarCodigos(card);
    caixa.appendChild(card);
  });
  $("stab-list").scrollTop = rolagem;
  if (foco) { foco.scrollIntoView({ block: "center" }); itemEmFoco = ""; }
}

function dataSimples(v) {
  const d = new Date(v);
  return /T|GMT/.test(String(v)) && !isNaN(d) ? d.toLocaleDateString("pt-BR") : v;
}

function dadosDoItem(i) {
  const campos = [["Pegar", i.pegar, "forte"], ["Destino", i.dest, "forte"], ["Qtd. atual", i.qtdAtual], ["Lote atual", i.loteAtual],
    ["Venc. pulmão", i.vencPulmao && dataSimples(i.vencPulmao)], ["Venc. consumo", i.vencConsumo && dataSimples(i.vencConsumo)], ["Área", i.macroArea]];
  return `<dl>${campos.filter(([, v]) => String(v ?? "") !== "").map(([k, v, c]) => `<div><dt>${k}</dt><dd class="${c || ""}">${escapeHtml(v)}</dd></div>`).join("")}</dl>`;
}

async function concluirItem(ordemId, itemId, feito) {
  const ordem = allBatches[ordemId];
  const quando = hora(Date.now());
  const mudancas = {
    [`items/${itemId}/done`]: feito,
    [`items/${itemId}/doneBy`]: feito ? currentUser.username : "",
    [`items/${itemId}/doneAt`]: feito ? quando : ""
  };
  const restam = itensDe(ordem).filter(([k, i]) => (k === itemId ? !feito : !i.done)).length;
  const terminou = feito && !restam && ordem.status !== "concluida";
  if (terminou) Object.assign(mudancas, { status: "concluida", completedBy: currentUser.username, completedAt: quando });
  if (!feito && ordem.status === "concluida") mudancas.status = "aberta";
  try {
    await tasksRef.child(ordemId).update(mudancas);
    if (terminou) avisarNaSala(ordemId, ordem, "concluida");
  } catch (e) { avisar("Não foi possível salvar o item. Tente de novo.", "erro"); }
}

function avisarNaSala(id, ordem, situacao) {
  const sala = ordem.chatRoomId;
  if (!allRooms[sala]) return;
  const numero = numeroDaOrdem(id, ordem);
  gravarMensagem(sala, {
    sender: "sistema", role: "admin", systemNotice: true, time: hora(Date.now()), timestamp: AGORA,
    text: `Ordem ${numero} (${ordem.title || "sem nome"}) ${situacao === "concluida" ? "concluída" : "excluída"} por ${nomeDe(currentUser.username)}`,
    orderRef: { batchId: id, orderNumber: numero, title: ordem.title || "", status: situacao, actor: currentUser.username }
  });
}

$("active-order-priority").addEventListener("change", (e) => {
  tasksRef.child(activeOrderId).update({ priority: e.target.value }).catch(falhou("Não foi possível mudar a prioridade."));
});

const resumoDaOrdem = (id, ordem) => ({
  batchId: id, orderNumber: numeroDaOrdem(id, ordem), title: ordem.title || ordem.sheetName || "Ordem",
  priority: prioridadeDe(ordem), targetUser: ordem.targetUser || "", createdAtLabel: dataDaOrdem(ordem)
});
const textoDaOrdem = (id, ordem) => `Ordem ${prioridadeDe(ordem) === "normal" ? "" : `${PRIORIDADES[prioridadeDe(ordem)].toLowerCase()} `}para ${destinatario(ordem)}`;

$("share-order-chat-btn").addEventListener("click", () => {
  const id = activeOrderId;
  const ordem = allBatches[id];
  if (!sendMessage(textoDaOrdem(id, ordem), null, currentRoomId, resumoDaOrdem(id, ordem))) return;
  tasksRef.child(id).update({ chatRoomId: currentRoomId }).catch(() => {});
  fecharJanela("sheets-modal");
});

$("delete-batch-btn").addEventListener("click", async () => {
  const id = activeOrderId;
  const ordem = allBatches[id];
  const numero = numeroDaOrdem(id, ordem);
  if (!await confirmar(`Excluir ${numero}?`, `A ordem e os ${plural(itensDe(ordem).length, "item", "itens")} dela são apagados. Não dá para desfazer.`, "Excluir ordem")) return;
  try {
    await closedOrdersRef.child(id).set({ batchId: id, orderNumber: numero, title: ordem.title || "", chatRoomId: ordem.chatRoomId || "", status: "excluida", deletedBy: currentUser.username, deletedAt: AGORA });
    await tasksRef.child(id).remove();
    avisarNaSala(id, ordem, "excluida");
    avisar(`${numero} excluída`);
  } catch (e) { avisar("Não foi possível excluir a ordem.", "erro"); }
});

/* ---------- cartao da ordem dentro da conversa ---------- */
function ordemMencionada(texto) {
  const m = texto.match(/@ordem[-_\s]?(\d+)(?:\s+id\s+([a-z0-9._-]+))?/i);
  if (!m) return null;
  const achada = Object.entries(allBatches).find(([id, o]) => numeroDaOrdem(id, o).replace(/\D/g, "") === m[1]);
  if (!achada) return { batchId: "", orderNumber: `ORD-${m[1]}`, notFound: true };
  return { ...resumoDaOrdem(...achada), itemCode: m[2] || "" };
}

function cartaoDeOrdem(ref) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "ordem";
  b.dataset.ref = JSON.stringify(ref);
  return b;
}

function renderCartoesDeOrdem() {
  document.querySelectorAll(".ordem[data-ref]").forEach((el) => {
    const ref = JSON.parse(el.dataset.ref);
    const ordem = allBatches[ref.batchId];
    const fim = closedOrders[ref.batchId];
    const dados = ordem || ref;
    let situacao = ref.itemCode ? `Item ${ref.itemCode}` : "";
    let selo = selos(dados);
    if (!ordem) {
      situacao = ref.notFound ? "Ordem não encontrada" : `Excluída${fim && fim.deletedBy ? ` por ${nomeDe(fim.deletedBy)}` : ""}`;
      selo = "";
    } else if (ordem.status === "concluida") {
      situacao = `Concluída${ordem.completedBy ? ` por ${nomeDe(ordem.completedBy)}` : ""}`;
      selo = '<span class="selo ok">Concluída</span>';
    } else if (!situacao) situacao = `${itensDe(ordem).length - pendentesDe(ordem)} de ${plural(itensDe(ordem).length, "item concluído", "itens concluídos")}`;
    el.className = `ordem ${prioridadeDe(dados)} ${!ordem || ordem.status === "concluida" ? "fechada" : ""}`;
    el.disabled = !ordem;
    el.innerHTML = `<span><b>${escapeHtml(ref.orderNumber)}</b>${selo}</span><div>${escapeHtml(dados.title || "")}</div><small>${escapeHtml(situacao)}</small>`;
    el.onclick = () => abrirOrdem(ref.batchId, ref.itemCode);
  });
}

/* ---------- QR Code ---------- */
function codigosDoItem(item) {
  const texto = String(item.pulmaoDetail || "");
  const enderecos = texto.match(/\b[A-Z]{1,4}\d{1,3}(?:[.-]\d{1,3}){1,4}\b/g) || [];
  const uas = [item.ua, ...[...texto.matchAll(/UA\s*([A-Z0-9_-]+)/gi)].map((m) => m[1])].filter(Boolean);
  return [...[...new Set(enderecos)].map((v) => ["Endereço", v]), ...[...new Set(uas.map(String))].map((v) => ["UA", v])];
}

function blocoPulmao(item) {
  const codigos = codigosDoItem(item);
  if (!codigos.length && !item.pulmaoDetail) return "";
  return `<div class="pulmao"><p>${escapeHtml(item.pulmaoDetail || "")}</p>${codigos.length ? `<div class="acoes">${codigos.map(([t, v]) => `<button type="button" class="btn" data-tipo="${t}" data-codigo="${escapeHtml(v)}">${t === "UA" ? "UA " : ""}${escapeHtml(v)}</button>`).join("")}</div>` : ""}</div>`;
}

function ligarCodigos(raiz) {
  const botoes = [...raiz.querySelectorAll("[data-codigo]")];
  const codigos = botoes.map((b) => [b.dataset.tipo, b.dataset.codigo]);
  botoes.forEach((b) => b.addEventListener("click", () => abrirQr(b.dataset.tipo, b.dataset.codigo, codigos)));
}

function desenharQr(canvas, valor) {
  const qr = qrcode(0, "M");
  qr.addData(String(valor));
  qr.make();
  const n = qr.getModuleCount();
  const margem = 4; /* area branca que o leitor exige */
  const escala = 8;
  canvas.width = canvas.height = (n + margem * 2) * escala;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (qr.isDark(l, c)) ctx.fillRect((c + margem) * escala, (l + margem) * escala, escala, escala);
}

function abrirQr(tipo, valor, codigos) {
  $("qr-modal-title").textContent = tipo === "UA" ? "QR Code da UA" : "QR Code do endereço";
  $("qr-value-label").textContent = valor;
  desenharQr($("qr-canvas"), valor);
  const caixa = $("qr-variants-row");
  caixa.innerHTML = "";
  codigos.filter(([, v]) => v !== valor).forEach(([t, v]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.textContent = t === "UA" ? `UA ${v}` : v;
    b.addEventListener("click", () => abrirQr(t, v, codigos));
    caixa.appendChild(b);
  });
  abrirJanela("qr-modal");
}

/* ---------- importar planilha ---------- */
const LEITOR_XLSX = "https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js";
const ABAS_IGNORADAS = new Set(["consumo", "pulmao", "base_enderecos_livres"]);
const LIMITE_ITENS = 500;
let planilha = null;
let linhasDaAba = [];

/* so baixa o leitor de Excel quando alguem vai importar */
function carregarLeitor() {
  if (window.XLSX) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = LEITOR_XLSX;
    s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error("leitor")); };
    document.head.appendChild(s);
  });
}

function linhaDoCabecalho(linhas) {
  const i = linhas.slice(0, 6).findIndex((l) => {
    const cheias = (l || []).filter((c) => String(c ?? "").trim() !== "");
    return cheias.length >= 3 && /cod|id|endereco|produto/.test(norm(cheias.join(" ")));
  });
  return Math.max(0, i);
}

function regiaoDoEndereco(endereco) {
  const m = String(endereco).toUpperCase().match(/^(AF|RCK|PLT|PBL|PRT|CRT|VLM|P\d+|C\d+)/);
  return m ? m[1] : String(endereco).slice(0, 3).toUpperCase();
}

function itemDaLinha(linha, aba) {
  const campo = (...nomes) => {
    for (const n of nomes) { const v = linha[n.toLowerCase()]; if (String(v ?? "").trim() !== "") return String(v).trim(); }
    return "";
  };
  const code = campo("Cód.", "Código", "CODPRO", "ID");
  const produto = campo("Produto", "DESPRO");
  const dest = campo("Endereço", "Endereço picking", "END_CONSUMO", "Endereco_Livre_Sugerido", "Etiqueta Endereço");
  if (!code && !produto && !dest) return null;
  const ua = campo("UA", "UA pulmão");
  const qtdPulmao = campo("Qtd. Pulmão", "QTD_PULMAO", "Qtd. Pulmao");
  let pulmaoDetail = campo("Pegar de (end · lote × qtd)", "Enderecos_Pulmao", "END_PULMAO", "Endereço pulmão", "PULMAO");
  if (!pulmaoDetail) pulmaoDetail = [ua && `UA ${ua}`, qtdPulmao && `Qtd ${qtdPulmao}`].filter(Boolean).join(" · ");
  else if (ua && !pulmaoDetail.includes("UA")) pulmaoDetail += ` · UA ${ua}`;
  return {
    sheetName: aba, code, dest, ua, qtdPulmao, pulmaoDetail, done: false,
    sector: campo("Setor", "Regiao", "Tipo / Prefixo") || regiaoDoEndereco(dest) || "GERAL",
    product: produto || (dest ? `Endereço livre: ${dest}` : "Item"),
    statusPulmao: campo("Status Pulmão", "Situação do lote"), curve: campo("Curva"),
    pegar: campo("PEGAR", "Total a pegar", "Qtd a pegar", "Pegar no pulmão", "Capacidade_Sugerida"),
    qtdAtual: campo("Qtd. Atual", "Qtd Atual", "SALDO_CONSUMO", "Reposicao_Sugerida"),
    loteAtual: campo("Lote Atual", "Lote", "LOTE_PULMAO"),
    vencPulmao: campo("VENC_PULMAO", "VENCIMENTO"), vencConsumo: campo("MENOR_VENC_CONSUMO", "LOTES_VENC_CONSUMO"),
    macroArea: campo("Macro Área", "Rua / Módulo")
  };
}

function lerAba() {
  const aba = $("xlsx-sheet-select").value;
  const linhas = XLSX.utils.sheet_to_json(planilha.livro.Sheets[aba], { header: 1, defval: "" });
  const topo = linhaDoCabecalho(linhas);
  const nomes = (linhas[topo] || []).map((h) => String(h || "").toLowerCase().trim());
  linhasDaAba = linhas.slice(topo + 1).map((l) => itemDaLinha(Object.fromEntries(nomes.map((n, i) => [n, l[i]]).filter(([n]) => n)), aba)).filter(Boolean);
  $("xlsx-batch-title").value = `${planilha.nome.replace(/\.xlsx?$/i, "")} - ${aba}`;
  const regioes = [...new Set(linhasDaAba.map((i) => i.sector))].sort();
  preencherSelect("xlsx-sector-filter", [["", `Todas (${linhasDaAba.length})`], ...regioes.map((r) => [r, `${r} (${linhasDaAba.filter((i) => i.sector === r).length})`])]);
  resumirEnvio();
}

const itensParaEnviar = () => linhasDaAba.filter((i) => !$("xlsx-sector-filter").value || i.sector === $("xlsx-sector-filter").value);

function resumirEnvio() {
  const n = itensParaEnviar().length;
  $("xlsx-preview-summary").textContent = n > LIMITE_ITENS ? `${n} itens. O limite é ${LIMITE_ITENS} por ordem: filtre por região para enviar todos.` : plural(n, "item nesta ordem", "itens nesta ordem");
}

$("xlsx-file-input").addEventListener("change", async (e) => {
  const arquivo = e.target.files[0];
  mostrarAviso("xlsx-msg", "");
  $("xlsx-options").hidden = true;
  if (!arquivo) return;
  try { await carregarLeitor(); } catch (erro) { mostrarAviso("xlsx-msg", "Não foi possível carregar o leitor de planilhas. Verifique a internet e escolha o arquivo de novo."); return; }
  try {
    planilha = { nome: arquivo.name, livro: XLSX.read(new Uint8Array(await arquivo.arrayBuffer()), { type: "array", cellDates: true }) };
    const abas = planilha.livro.SheetNames.filter((n) => !ABAS_IGNORADAS.has(norm(n)));
    if (!abas.length) { mostrarAviso("xlsx-msg", "Esta planilha só tem abas de base. Escolha uma com a lista de itens."); return; }
    preencherSelect("xlsx-sheet-select", abas.map((a) => [a, a]));
    lerAba();
    $("xlsx-options").hidden = false;
  } catch (erro) { mostrarAviso("xlsx-msg", "Não foi possível ler esta planilha. Confira se é um arquivo .xlsx ou .xls."); }
});
$("xlsx-sheet-select").addEventListener("change", lerAba);
$("xlsx-sector-filter").addEventListener("change", resumirEnvio);

function novoNumero() {
  const usados = new Set([...Object.values(allBatches), ...Object.values(closedOrders)].map((o) => o.orderNumber));
  let n;
  do n = `ORD-${Math.floor(1000 + Math.random() * 9000)}`; while (usados.has(n) && usados.size < 8000);
  return n;
}

$("xlsx-send-btn").addEventListener("click", async () => {
  const itens = itensParaEnviar().slice(0, LIMITE_ITENS);
  const targetUser = $("xlsx-target-user").value;
  if (!itens.length) { mostrarAviso("xlsx-msg", "Nenhum item encontrado nesta aba."); return; }
  if (!targetUser) { mostrarAviso("xlsx-msg", "Escolha o destinatário da ordem antes de enviar."); $("xlsx-target-user").focus(); return; }
  const sala = $("xlsx-chat-room").value;
  const aba = $("xlsx-sheet-select").value;
  const ordem = {
    orderNumber: novoNumero(), priority: $("xlsx-priority").value, title: $("xlsx-batch-title").value.trim() || aba,
    fileName: planilha.nome, sheetName: aba, sectorFilter: $("xlsx-sector-filter").value || "TODOS", targetUser,
    createdBy: currentUser.username, createdAt: AGORA, createdAtLabel: dataHora(Date.now()), status: "aberta", chatRoomId: sala,
    total: itens.length, items: Object.fromEntries(itens.map((i, n) => [`i_${n}`, { ...i, id: `i_${n}` }]))
  };
  const ref = tasksRef.push();
  $("xlsx-send-btn").disabled = true;
  try {
    await ref.set(ordem);
    if (sala) sendMessage(textoDaOrdem(ref.key, ordem), null, sala, { ...resumoDaOrdem(ref.key, { ...ordem, createdAt: 0 }) });
    avisar(`${ordem.orderNumber} enviada com ${plural(itens.length, "item", "itens")}`);
    $("xlsx-file-input").value = "";
    $("xlsx-options").hidden = true;
    mostrarAviso("xlsx-msg", "");
    abrirOrdem(ref.key);
  } catch (e) { mostrarAviso("xlsx-msg", "A ordem não foi enviada. Verifique a internet e tente de novo."); }
  $("xlsx-send-btn").disabled = false;
});

/* ---------- janela ---------- */
const mostrarAba = ligarAbas("sheets-tabs", () => renderOrdens());
$("sheets-btn").addEventListener("click", () => { abrirJanela("sheets-modal"); renderOrdens(); });
$("back-to-orders-btn").addEventListener("click", () => { activeOrderId = null; renderOrdens(); });
["task-user-filter", "task-status-filter", "task-sector-filter"].forEach((id) => $(id).addEventListener("change", renderOrdens));
["task-user-search", "task-search-input"].forEach((id) => $(id).addEventListener("input", renderOrdens));

/* ---------- modo mini (coletor com a tela dividida) ---------- */
let miniItem = 0;

function renderMini() {
  if (!currentUser || !document.body.classList.contains("mini-mode")) return;
  const ordens = ordensVisiveis();
  preencherSelect("mini-order-select", ordens.map(([id, o]) => [id, `${numeroDaOrdem(id, o)} ${o.title || ""}`]));
  const id = $("mini-order-select").value;
  const ordem = allBatches[id];
  const lista = itensDe(ordem).filter(([, i]) => $("mini-filter-select").value === "todos" || !i.done);
  const caixa = $("mini-card-slot");
  $("mini-counter").textContent = lista.length ? `${(miniItem = (miniItem + lista.length) % lista.length) + 1} / ${lista.length}` : "0 / 0";
  if (!lista.length) { caixa.innerHTML = `<p class="vazio">${ordem ? "Tudo concluído nesta ordem." : "Nenhuma ordem para você no momento."}</p>`; return; }
  const [itemId, item] = lista[miniItem];
  caixa.innerHTML = `<article class="item"><h4>${escapeHtml([item.code, item.product].filter(Boolean).join(" · "))}</h4>${dadosDoItem(item)}${blocoPulmao(item)}
    <button type="button" class="btn ${item.done ? "" : "btn-principal"}" id="mini-done-btn">${item.done ? "Reabrir" : "Concluir"}</button></article>`;
  ligarCodigos(caixa);
  $("mini-done-btn").addEventListener("click", () => concluirItem(id, itemId, !item.done));
}

const irPara = (n) => () => { miniItem = n === null ? 0 : miniItem + n; renderMini(); };
$("mini-order-select").addEventListener("change", irPara(null));
$("mini-filter-select").addEventListener("change", irPara(null));
$("mini-prev-btn").addEventListener("click", irPara(-1));
$("mini-next-btn").addEventListener("click", irPara(1));

function alternarMini(ligar) {
  document.body.classList.toggle("mini-mode", ligar);
  $("mini-toggle-btn").textContent = ligar ? "Sair do modo mini" : "Modo mini";
  renderMini();
}
$("mini-toggle-btn").addEventListener("click", () => alternarMini(!document.body.classList.contains("mini-mode")));
if (new URLSearchParams(location.search).get("mini") === "1") alternarMini(true);
