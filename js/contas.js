/* LOGDIS | gestao: contas e salas. */
"use strict";

let editingRoomId = null;
let contaEmEdicao = null;

const opcoesSetor = (vazio) => [["geral", vazio], ...SETORES.map((s) => [s.id, s.nome])];
const criadoPor = (reg) => (reg.createdBy ? `Criada por ${nomeDe(reg.createdBy)}${reg.createdAt ? ` em ${dataHora(reg.createdAt)}` : ""}` : reg.createdAt ? `Criada em ${dataHora(reg.createdAt)}` : "");

const mostrarAbaGestao = ligarAbas("admin-tabs");
$("manage-btn").addEventListener("click", () => {
  mostrarAviso("admin-user-msg", "");
  mostrarAviso("admin-room-msg", "");
  $("busca-conta").value = "";
  $("nova-conta").open = false;
  $("exigir-senhas-btn").hidden = currentUser.role !== "admin";
  preencherSelect("new-role", pode("criarContas").map((c) => [c, CARGOS[c]]));
  preencherSelect("new-setor", [...opcoesSetor("Sem setor"), ...(pode("criarContas").includes("supervisor") ? [["todos", "Todos os setores"]] : [])]);
  mostrarAbaGestao("tab-users");
  abrirJanela("admin-modal");
  renderContas();
  limparFormularioSala();
  renderGestaoSalas();
  prepararHistorico();
});

/* ---------- contas ---------- */
function renderContas() {
  if (!currentUser || $("admin-modal").hidden) return;
  const q = norm($("busca-conta").value);
  const caixa = $("users-list");
  caixa.innerHTML = "";
  Object.keys(allUsers).filter((u) => !q || norm(`${nomeDe(u)} ${u} ${rotuloCargo(cargoDe(u))} ${rotuloSetor(allUsers[u].setor)}`).includes(q))
    .sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR")).forEach((u) => {
      const acoes = [];
      if (podeEditarConta(u)) acoes.push(["Editar", "", () => editarConta(u)]);
      if (podeEditarConta(u) && u !== currentUser.username) acoes.push(["Senha", "btn-quieto", () => abrirSenhaDe(u)]);
      if (pode("excluirContas") && u !== currentUser.username) acoes.push(["Excluir", "btn-perigo", () => excluirConta(u)]);
      const linha = linhaPessoa(u, `${rotuloCargo(cargoDe(u))}, ${rotuloSetor(allUsers[u].setor)}${allUsers[u].trocarSenha ? ". Vai trocar a senha ao entrar" : ""}`, acoes);
      linha.classList.add("conta-linha");
      linha.title = criadoPor(allUsers[u]);
      caixa.appendChild(linha);
    });
  if (!caixa.childElementCount) caixa.innerHTML = '<p class="vazio">Nenhuma conta com esse nome.</p>';
}
$("busca-conta").addEventListener("input", renderContas);

function editarConta(login) {
  contaEmEdicao = login;
  const u = allUsers[login];
  $("conta-login").textContent = nomeDe(login);
  $("conta-usuario").textContent = `Usuário para entrar: ${login}`;
  $("conta-nome").value = u.displayName || "";
  const cargos = Object.entries(CARGOS).filter(([c]) => currentUser.role === "admin" || c !== "admin").reverse();
  preencherSelect("conta-cargo", cargos);
  $("conta-cargo").value = u.role;
  /* tirar o proprio cargo de admin trancaria a pessoa para fora da gestao */
  const soNome = pode("editarContas") === "setor";
  $("conta-cargo").disabled = soNome || login === currentUser.username;
  $("conta-setor").disabled = soNome;
  preencherSelect("conta-setor", [...opcoesSetor("Sem setor"), ["todos", "Todos os setores"]]);
  $("conta-setor").value = u.setor === "todos" ? "todos" : (setorPorId(u.setor) || { id: "geral" }).id;
  abrirJanela("conta-modal");
}

$("conta-modal").querySelector("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const login = contaEmEdicao;
  const setor = $("conta-setor").value;
  try {
    const nome = { displayName: $("conta-nome").value.trim() || null };
    if (pode("editarContas") === "setor") await usersRef.child(login).update(nome);
    else {
      await usersRef.child(login).update({ ...nome, role: $("conta-cargo").value, setor });
      await entrarNaSalaDoSetor(login, setor);
    }
    fecharJanela("conta-modal");
    avisar(`Conta de ${nomeDe(login)} salva`);
  } catch (erro) { avisar("Não foi possível salvar a conta.", "erro"); }
});

/* Entra na sala do setor e sai da sala do outro turno do mesmo setor. */
function entrarNaSalaDoSetor(login, setorId) {
  const setor = setorPorId(setorId);
  if (!setor) return Promise.resolve();
  /* ninguem se inclui sozinho em sala que nao ve: outra pessoa da gestao inclui */
  if (login === currentUser.username && currentUser.role !== "admin") return Promise.resolve();
  const mudancas = {};
  Object.entries(allRooms).forEach(([id, sala]) => {
    if (sala.dm || !sala.setor || setorBase(sala.setor) !== setor.base) return;
    const daSala = setorPorId(setorIdDaSala(sala));
    const mesmoTurno = !setor.turno || (daSala ? daSala.turno : norm(sala.turno)) === setor.turno;
    if (mesmoTurno && !ehMembro(sala, login)) { mudancas[`${id}/members/${login}`] = true; comecarLida(mudancas, id, login); }
    if (!mesmoTurno && ehMembro(sala, login)) tirarDaSala(mudancas, id, login);
  });
  return Object.keys(mudancas).length ? roomsRef.update(mudancas) : Promise.resolve();
}

/* ---------- senhas ---------- */
/* Ninguem troca a senha de outra pessoa: a troca e exigida quando ela abrir o chat. */
let senhaDe = null;
function abrirSenhaDe(login) {
  senhaDe = login;
  $("senha-conta-nome").textContent = nomeDe(login);
  $("senha-exigir").textContent = allUsers[login].trocarSenha ? "Cancelar a exigência" : "Exigir senha nova";
  abrirJanela("senha-conta-modal");
}
$("senha-exigir").addEventListener("click", async () => {
  const exigir = !allUsers[senhaDe].trocarSenha;
  try {
    await usersRef.child(senhaDe).child("trocarSenha").set(exigir || null);
    fecharJanela("senha-conta-modal");
    avisar(exigir ? `${nomeDe(senhaDe)} vai trocar a senha quando abrir o chat` : "Exigência cancelada");
  } catch (e) { avisar("Não foi possível salvar. Tente de novo.", "erro"); }
});
$("senha-esqueceu").addEventListener("click", () => { fecharJanela("senha-conta-modal"); explicarSenha(senhaDe); });

$("exigir-senhas-btn").addEventListener("click", async () => {
  const todos = Object.keys(allUsers);
  if (!await confirmar("Exigir senha nova de todos?", `As ${plural(todos.length, "conta", "contas")}, incluindo a sua, só entram de novo depois de criar uma senha diferente da atual.`, "Exigir de todos")) return;
  try {
    await usersRef.update(Object.fromEntries(todos.map((u) => [`${u}/trocarSenha`, true])));
    avisar("Todos vão trocar a senha quando abrirem o chat");
  } catch (e) { avisar("Não foi possível salvar. Tente de novo.", "erro"); }
});

function explicarSenha(login) {
  mostrarAviso("admin-user-msg", !pode("excluirContas") ? `Peça a um administrador para refazer a conta de ${nomeDe(login)}. Só ele exclui e cria de novo com o mesmo usuário.` : `Para dar uma senha nova a ${nomeDe(login)}: 1) exclua a conta aqui; 2) no Firebase, em Authentication, Usuários, exclua ${login}@logdis.app; 3) crie a conta de novo com o mesmo usuário.`, true);
  $("tab-users").scrollTop = 0;
}

async function excluirConta(login) {
  if (!await confirmar(`Excluir ${nomeDe(login)}?`, "A pessoa perde o acesso agora e sai de todas as salas. As mensagens dela continuam.", "Excluir conta")) return;
  try {
    const nome = nomeDe(login);
    await usersRef.child(login).remove();
    await onlineRef.child(login).remove();
    const saidas = {};
    const vazias = [];
    Object.entries(allRooms).forEach(([id, sala]) => {
      if (!ehMembro(sala, login)) return;
      /* conversa direta em que o outro ja saiu: nao sobra ninguem para ver */
      if (sala.dm && Object.keys(sala.members).length === 1) vazias.push(id); else tirarDaSala(saidas, id, login);
    });
    await Promise.all(vazias.map(apagarSala));
    if (Object.keys(saidas).length) await roomsRef.update(saidas);
    avisar(`Conta de ${nome} excluída`);
  } catch (e) { avisar("Não foi possível excluir a conta.", "erro"); }
}

$("create-user-btn").addEventListener("click", async () => {
  const username = normalizarLogin($("new-username").value);
  const senha = $("new-password").value;
  const role = $("new-role").value;
  const setor = $("new-setor").value;
  if (!username || username.length > 40) { mostrarAviso("admin-user-msg", "Informe um usuário com letras, números, hífen ou sublinhado."); return; }
  if (senha.length < 6) { mostrarAviso("admin-user-msg", "A senha precisa de pelo menos 6 caracteres."); return; }
  if (allUsers[username]) { mostrarAviso("admin-user-msg", `Já existe uma conta com o usuário ${username}.`); return; }
  if (!pode("criarContas").includes(role)) { mostrarAviso("admin-user-msg", "Seu cargo não cria contas deste tipo."); return; }
  $("create-user-btn").disabled = true;
  try {
    const uid = await criarAcesso(username, senha);
    const conta = { username, role, uid, setor, createdBy: currentUser.username, createdAt: AGORA };
    if ($("new-displayname").value.trim()) conta.displayName = $("new-displayname").value.trim();
    await usersRef.child(username).set(conta);
    /* a conta ja existe daqui em diante: falha na sala nao pode dizer que ela nao foi criada */
    const naSala = await entrarNaSalaDoSetor(username, setor).then(() => true, () => false);
    ["new-username", "new-password", "new-displayname"].forEach((id) => { $(id).value = ""; });
    $("nova-conta").open = false;
    mostrarAviso("admin-user-msg", `Conta criada. ${nomeDe(username)} entra com o usuário ${username}.${naSala ? "" : " Não foi possível incluir na sala do setor: inclua pela sala, em Escolher membros."}`, true);
  } catch (e) {
    mostrarAviso("admin-user-msg", ["auth/invalid-credential", "auth/wrong-password", "auth/invalid-login-credentials"].includes(e.code)
      ? `O usuário ${username} já existiu com outra senha. Use outro nome, ou exclua ${username}@logdis.app no Firebase, em Authentication, Usuários.` : "Não foi possível criar a conta. Tente de novo.");
  }
  $("create-user-btn").disabled = false;
});

/* ---------- salas ---------- */
function renderGestaoSalas() {
  if (!currentUser || $("admin-modal").hidden) return;
  const caixa = $("admin-rooms-list");
  caixa.innerHTML = "";
  salasVisiveis().setores.forEach(({ id, sala }) => {
    const div = document.createElement("div");
    div.className = "linha";
    div.innerHTML = `${iconeSetor(sala.name)}<span class="quem"><b>${escapeHtml(sala.name)}</b><small>${plural(membrosDaSala(sala).length, "membro", "membros")}. ${escapeHtml(criadoPor(sala))}</small></span><span class="acoes"><button type="button" class="btn">Editar</button><button type="button" class="btn btn-perigo">Excluir</button></span>`;
    const [editar, excluir] = div.querySelectorAll("button");
    editar.addEventListener("click", () => editarSala(id));
    excluir.addEventListener("click", () => excluirSala(id));
    caixa.appendChild(div);
  });
  if (!caixa.childElementCount) caixa.innerHTML = '<p class="vazio">Nenhuma sala ainda.</p>';
}

function montarFormularioSala(id) {
  editingRoomId = id;
  const sala = id ? allRooms[id] : { name: "", members: {} };
  $("nova-sala").open = Boolean(id);
  $("nova-sala-titulo").textContent = id ? `Editar ${sala.name}` : "Nova sala";
  $("create-room-btn").textContent = id ? "Salvar sala" : "Criar sala";
  $("cancel-edit-room").hidden = !id;
  $("new-room-name").value = sala.name;
  preencherSelect("new-room-setor", opcoesSetor("Nenhum"));
  $("new-room-setor").value = setorIdDaSala(sala) || "geral";
  $("sala-restrita").checked = Boolean(sala.restrita);
  $("sala-restrita").parentElement.hidden = currentUser.role !== "admin";
  $("room-participants").innerHTML = Object.keys(allUsers).filter((u) => cargoDe(u) !== "admin").sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR"))
    .map((u) => `<label><input type="checkbox" value="${escapeHtml(u)}" ${ehMembro(sala, u) ? "checked" : ""}>${escapeHtml(nomeDe(u))}</label>`).join("");
}
const limparFormularioSala = () => montarFormularioSala(null);

function editarSala(id) {
  mostrarAviso("admin-room-msg", "");
  montarFormularioSala(id);
  $("tab-rooms").scrollTop = 0;
}

$("cancel-edit-room").addEventListener("click", limparFormularioSala);
const marcarTodos = (v) => $("room-participants").querySelectorAll("input").forEach((i) => { i.checked = v; });
$("select-all-btn").addEventListener("click", () => marcarTodos(true));
$("select-none-btn").addEventListener("click", () => marcarTodos(false));

$("create-room-btn").addEventListener("click", async () => {
  const name = $("new-room-name").value.trim();
  if (!name) { mostrarAviso("admin-room-msg", "Dê um nome para a sala."); return; }
  if (Object.entries(allRooms).some(([id, s]) => id !== editingRoomId && !s.dm && norm(s.name) === norm(name))) { mostrarAviso("admin-room-msg", `Já existe uma sala chamada ${name}.`); return; }
  const members = {};
  $("room-participants").querySelectorAll("input:checked").forEach((i) => { members[i.value] = true; });
  const setor = setorPorId($("new-room-setor").value);
  const dados = { name, members, setor: setor ? setor.base : "", turno: setor ? setor.turno : "" };
  if (currentUser.role === "admin") dados.restrita = $("sala-restrita").checked || null;
  try {
    if (editingRoomId) {
      Object.keys(allRooms[editingRoomId].members || {}).filter((u) => cargoDe(u) === "admin").forEach((u) => { members[u] = true; });
      if (!Object.keys(members).length) members[currentUser.username] = true;
      const mudancas = Object.fromEntries(Object.entries(dados).map(([campo, v]) => [`${editingRoomId}/${campo}`, v]));
      Object.keys(members).filter((u) => !ehMembro(allRooms[editingRoomId], u)).forEach((u) => comecarLida(mudancas, editingRoomId, u));
      await roomsRef.update(mudancas);
    } else {
      members[currentUser.username] = true;
      await roomsRef.push({ ...dados, createdBy: currentUser.username, createdByRole: currentUser.role, createdAt: AGORA });
    }
    mostrarAviso("admin-room-msg", editingRoomId ? "Sala salva." : `Sala ${name} criada.`, true);
    limparFormularioSala();
  } catch (e) { mostrarAviso("admin-room-msg", "Não foi possível salvar a sala. Tente de novo."); }
});

async function excluirSala(id) {
  const nome = allRooms[id].name;
  if (!await confirmar(`Excluir ${nome}?`, "A sala e as mensagens dela somem para todos. O histórico continua guardado por até 3 meses.", "Excluir sala")) return;
  if (editingRoomId === id) limparFormularioSala();
  apagarSala(id).then(() => avisar(`Sala ${nome} excluída`)).catch(falhou("Não foi possível excluir a sala."));
}
