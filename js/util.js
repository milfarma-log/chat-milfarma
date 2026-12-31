/* LOGDIS | funcoes de uso geral: DOM, textos, janelas, avisos e icones. */
"use strict";

const $ = (id) => document.getElementById(id);

function escapeHtml(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* minusculo, sem acento: para comparar e buscar */
function norm(v) {
  return String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/* login valido: o mesmo formato usado como chave no banco. O Firebase nao aceita
   ponto na chave, entao ele vira sublinhado, tanto ao criar quanto ao entrar. */
function normalizarLogin(v) { return norm(v).replace(/\./g, "_").replace(/[^a-z0-9_-]/g, ""); }

function plural(n, um, varios) { return `${n} ${n === 1 ? um : varios}`; }

/* ---------- datas ---------- */
const hora = (ts) => new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dataHora = (ts) => new Date(ts).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

function diaIso(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function rotuloDia(ts) {
  const dia = diaIso(ts);
  if (dia === diaIso(Date.now())) return "Hoje";
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);
  if (dia === diaIso(ontem)) return "Ontem";
  return new Date(ts).toLocaleDateString("pt-BR");
}

/* ---------- icones ---------- */
const ICONES = {
  caixas: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  carrinho: '<path d="M3 4h2l2.6 10.4h10.2L20 7H6"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>',
  entrada: '<path d="M12 3v11M8 10.5l4 4 4-4M4 17v3h16v-3"/>',
  caminhao: '<path d="M2 6h11v10H2zM13 9h4l4 3.5V16h-8z"/><circle cx="6.5" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  etiqueta: '<path d="M4 6h16v12H4zM7 9v6M10 9v6M13 9v6M17 9v6"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0115 0"/>',
  clipe: '<path d="M20.5 11.5l-8.4 8.4a5 5 0 01-7.1-7.1l8.6-8.6a3.4 3.4 0 014.8 4.8l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.7-7.7"/>',
  camera: '<path d="M3 8.5h3.2L7.8 6h8.4l1.6 2.5H21v10.5H3z"/><circle cx="12" cy="13.8" r="3.4"/>',
  microfone: '<rect x="9" y="3" width="6" height="10" rx="3"/><path d="M5.6 11.2a6.4 6.4 0 0012.8 0M12 17.6V21M8.6 21h6.8"/>',
  tocar: '<path d="M8 5.5v13l10.5-6.5z"/>',
  parar: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
  certo: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  certos: '<path d="M1.5 12.5L6 17l9.5-10M11 15.5l1.5 1.5L22 7"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  sino: '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15zM10 21h4M2.5 9.5A9 9 0 015 4.5M21.5 9.5A9 9 0 0019 4.5"/>',
  lixeira: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>'
};
const icone = (nome) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`;

/* ---------- avisos curtos no canto da tela ---------- */
function avisar(texto, tipo = "") {
  const el = document.createElement("div");
  el.className = tipo;
  el.textContent = texto;
  $("avisos").replaceChildren(el); /* um por vez: empilhados cobriam os botoes */
  setTimeout(() => el.remove(), 5000);
}

/* aviso fixo dentro de um formulario; texto vazio esconde */
function mostrarAviso(id, texto, ok = false) {
  const el = $(id);
  el.textContent = texto || "";
  el.classList.toggle("ok", ok);
  el.hidden = !texto;
}

/* ---------- janelas ---------- */
const aoFechar = {};

function abrirJanela(id) {
  const fundo = $(id);
  if (!fundo.hidden) return;
  fundo.dataset.volta = document.activeElement && document.activeElement.id || "";
  fundo.hidden = false;
  /* no celular o foco automatico abriria o teclado por cima da janela */
  if (window.innerWidth > 700) {
    const alvo = fundo.querySelector("input:not([type=file]):not([type=checkbox]), select, button:not(.fechar)");
    if (alvo && alvo.offsetParent) alvo.focus();
  }
}

function fecharJanela(id) {
  const fundo = $(id);
  if (fundo.hidden) return;
  fundo.hidden = true;
  if (aoFechar[id]) aoFechar[id]();
  const volta = fundo.dataset.volta && $(fundo.dataset.volta);
  if (volta && volta.offsetParent) volta.focus();
}

document.querySelectorAll(".fundo").forEach((fundo) => {
  fundo.addEventListener("mousedown", (e) => { if (e.target === fundo && !fundo.dataset.fixa) fecharJanela(fundo.id); });
  fundo.querySelectorAll(".fechar").forEach((b) => {
    b.innerHTML = icone("fechar");
    b.addEventListener("click", () => fecharJanela(fundo.id));
  });
});
$("img-preview-modal").addEventListener("click", () => fecharJanela("img-preview-modal"));

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const abertas = [...document.querySelectorAll(".fundo:not([hidden])")];
  abertas.sort((a, b) => getComputedStyle(a).zIndex - getComputedStyle(b).zIndex);
  const topo = abertas.pop();
  if (topo && !topo.dataset.fixa) fecharJanela(topo.id); /* fixa: so sai pelos botoes dela */
});

/* ---------- abas (data-aba = id do painel) ---------- */
function ligarAbas(id, aoTrocar) {
  const botoes = [...$(id).querySelectorAll("[data-aba]")];
  const mostrar = (aba) => {
    botoes.forEach((b) => {
      b.classList.toggle("ativa", b.dataset.aba === aba);
      $(b.dataset.aba).hidden = b.dataset.aba !== aba;
    });
    if (aoTrocar) aoTrocar(aba);
  };
  botoes.forEach((b) => b.addEventListener("click", () => mostrar(b.dataset.aba)));
  return mostrar;
}

/* ---------- confirmacao: devolve true ou false ---------- */
let responderConfirmacao = null;

function confirmar(titulo, texto, botao) {
  $("confirmar-titulo").textContent = titulo;
  $("confirmar-texto").textContent = texto;
  $("confirmar-sim").textContent = botao;
  abrirJanela("confirmar-modal");
  $("confirmar-nao").focus();
  return new Promise((resolve) => { responderConfirmacao = resolve; });
}

function encerrarConfirmacao(resposta) {
  const responder = responderConfirmacao;
  responderConfirmacao = null;
  fecharJanela("confirmar-modal");
  if (responder) responder(resposta);
}
aoFechar["confirmar-modal"] = () => { if (responderConfirmacao) encerrarConfirmacao(false); };
$("confirmar-sim").addEventListener("click", () => encerrarConfirmacao(true));
$("confirmar-nao").addEventListener("click", () => encerrarConfirmacao(false));

/* ---------- listas <select> ---------- */
/* itens: [valor, texto]. Mantem a escolha atual quando ela continua existindo. */
function preencherSelect(id, itens) {
  const sel = $(id);
  const atual = sel.value;
  const html = itens.map(([v, t]) => `<option value="${escapeHtml(v)}">${escapeHtml(t)}</option>`).join("");
  if (sel.dataset.html === html) return;
  sel.dataset.html = html;
  sel.innerHTML = html;
  if (itens.some(([v]) => v === atual)) sel.value = atual;
}

/* ---------- imagens ---------- */
/* Reduz antes de gravar: a imagem vai dentro do banco, em base64. */
function reduzirImagem(arquivo, { maximo, quadrada = false, qualidade }) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const { width: w, height: h } = img;
      if (quadrada) {
        const lado = Math.min(w, h);
        canvas.width = canvas.height = maximo;
        ctx.drawImage(img, (w - lado) / 2, (h - lado) / 2, lado, lado, 0, 0, maximo, maximo);
      } else {
        const escala = Math.min(1, maximo / Math.max(w, h));
        canvas.width = Math.round(w * escala);
        canvas.height = Math.round(h * escala);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      resolve(canvas.toDataURL("image/jpeg", qualidade));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("imagem")); };
    img.src = url;
  });
}
