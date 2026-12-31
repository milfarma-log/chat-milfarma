/* LOGDIS | cargos, setores e quem pode fazer o que.
   As regras do banco (database.rules.json) repetem estes limites no servidor.
   Mudou aqui, mude la tambem: a tela esconde, quem barra e o banco. */
"use strict";

const CARGOS = { admin: "Administrador", supervisor: "Supervisor", lider: "Líder", pc: "PC / Mesa", coletor: "Coletor" };

const SETORES = [
  { id: "ressuprimento_manha", nome: "Ressuprimento (Manhã)", base: "ressuprimento", turno: "manha" },
  { id: "ressuprimento_tarde", nome: "Ressuprimento (Tarde)", base: "ressuprimento", turno: "tarde" },
  { id: "checkout", nome: "Checkout", base: "checkout", turno: "" },
  { id: "picking", nome: "Picking", base: "picking", turno: "" },
  { id: "recebimento", nome: "Recebimento", base: "recebimento", turno: "" },
  { id: "expedicao", nome: "Expedição", base: "expedicao", turno: "" }
];

const VISUAL_SETOR = [
  [/checkout/, "#b8a9f0", "etiqueta"],
  [/picking/, "#f08a7b", "carrinho"],
  [/ressuprimento|reposicao|abastecimento/, "#e8b15c", "caixas"],
  [/recebimento|entrada|descarga/, "#d3a07a", "entrada"],
  [/expedicao|saida|carregamento/, "#7fbde8", "caminhao"]
];

const PERMISSOES = {
  admin: { salas: "todas", enviarEmTodas: true, criarSalas: true, criarContas: ["coletor", "pc", "lider", "supervisor", "admin"], editarContas: "todas", excluirContas: true, escolherMembros: true, removerMembros: true, derrubar: true, conversaDireta: true, gerirOrdens: true, excluirOrdens: true, usarFoto: true, chamarAtencao: true, limparSala: true, excluirMensagens: true, historico: "todos" },
  supervisor: { salas: "setores", criarSalas: true, criarContas: ["coletor", "pc", "lider"], editarContas: "semAdmin", escolherMembros: true, removerMembros: true, derrubar: true, conversaDireta: true, gerirOrdens: true, excluirOrdens: true, usarFoto: true, chamarAtencao: true, historico: "semAdmin" },
  lider: { salas: "setor", criarSalas: true, criarContas: ["coletor", "pc"], editarContas: "setor", removerMembros: true, conversaDireta: true, gerirOrdens: true, excluirOrdens: true, usarFoto: true, chamarAtencao: true, historico: "setor" },
  pc: { salas: "membro", criarContas: [], gerirOrdens: true },
  coletor: { salas: "membro", criarContas: [] }
};

function pode(acao) {
  return currentUser ? (PERMISSOES[currentUser.role] || PERMISSOES.coletor)[acao] : false;
}

/* ---------- pessoas ---------- */
const cargoDe = (login) => (allUsers[login] && allUsers[login].role) || "";
const rotuloCargo = (cargo) => CARGOS[cargo] || cargo || "Sem cargo";
const nomeDe = (login) => String((allUsers[login] && allUsers[login].displayName) || login || "").replace(/(^|[\s\-'.])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());

function iniciais(nome) {
  const p = String(nome || "?").trim().split(/[\s._-]+/).filter(Boolean);
  return ((p[0] || "?")[0] + (p[1] ? p[1][0] : (p[0] || "").slice(1, 2))).toUpperCase();
}

/* ---------- setores ---------- */
function setorPorId(id) {
  const v = norm(id).replace(/\s+/g, "_");
  return SETORES.find((s) => s.id === v) || null;
}

function rotuloSetor(id) {
  if (id === "todos") return "Todos os setores";
  const s = setorPorId(id);
  return s ? s.nome : (id && id !== "geral" ? id : "Sem setor");
}

const setorBase = (id) => (setorPorId(id) || { base: norm(id) }).base;
/* a sala guarda setor e turno separados */
const setorIdDaSala = (sala) => { const s = SETORES.find((x) => x.base === setorBase(sala.setor) && x.turno === norm(sala.turno)) || setorPorId(sala.setor); return s ? s.id : ""; };

function iconeSetor(nomeSala, dm = false) {
  const achou = !dm && VISUAL_SETOR.find(([re]) => re.test(norm(nomeSala)));
  const [, cor, ic] = achou || [null, "#a0b2b6", dm ? "pessoa" : "chat"];
  return `<span class="icone-setor" style="--cor:${cor}">${icone(ic)}</span>`;
}

/* ---------- salas ---------- */
const ehMembro = (sala, login) => Boolean(sala && sala.members && sala.members[login]);

function podeVerSala(sala) {
  if (!currentUser || !sala || !sala.name || /^(chat |sala )?geral$/.test(norm(sala.name))) return false;
  const eu = currentUser.username;
  if (sala.dm) return ehMembro(sala, eu);
  if (ehMembro(sala, eu) || sala.createdBy === eu) return true;
  const alcance = pode("salas");
  if (alcance === "todas") return true;
  if (sala.restrita) return false; /* marcada pelo administrador: so membros */
  if (alcance === "setores") return sala.createdByRole !== "admin" || Boolean(sala.setor);
  if (alcance === "setor") return Boolean(sala.setor) && setorIdDaSala(sala) === (allUsers[eu] || {}).setor;
  return false;
}

function podeEnviarNaSala(sala) {
  return Boolean(sala) && (pode("enviarEmTodas") || ehMembro(sala, currentUser.username) || sala.createdBy === currentUser.username);
}

/* administradores veem tudo e nao contam como membros do setor */
const membrosDaSala = (sala) => Object.keys((sala && sala.members) || {}).filter((u) => sala.members[u] && allUsers[u] && (sala.dm || cargoDe(u) !== "admin"));

/* ---------- planilhas ---------- */
const doRessuprimento = (login) => setorBase((allUsers[login] || {}).setor).includes("ressuprimento");
const podeUsarPlanilhas = () => Boolean(currentUser) && (["admin", "supervisor"].includes(currentUser.role) || doRessuprimento(currentUser.username));

const podeExcluirOrdem = (ordem) => Boolean(ordem) && (pode("excluirOrdens") || (pode("gerirOrdens") && ordem.createdBy === currentUser.username));

/* ---------- gestao ---------- */
const podeDerrubar = (login) => pode("derrubar") && login !== currentUser.username && (currentUser.role === "admin" || cargoDe(login) !== "admin");
/* o lider so corrige nome e exige senha nova de PC e Coletor do proprio setor */
function podeEditarConta(login) {
  const alcance = pode("editarContas");
  if (alcance === "setor") return ["pc", "coletor"].includes(cargoDe(login)) && Boolean(setorPorId(allUsers[login].setor)) && allUsers[login].setor === (allUsers[currentUser.username] || {}).setor;
  return alcance === "todas" || (alcance === "semAdmin" && cargoDe(login) !== "admin");
}

function podeVerHistorico(autor) {
  const h = pode("historico");
  if (h === "todos") return true;
  if (h === "semAdmin") return cargoDe(autor) !== "admin";
  if (h === "setor") return (allUsers[autor] || {}).setor === (allUsers[currentUser.username] || {}).setor;
  return false;
}
