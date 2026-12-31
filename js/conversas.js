/* LOGDIS | salas: lista lateral, tela de setores, membros e conversas diretas. */
"use strict";

const nomeDaSala = (id) => {
  const sala = allRooms[id];
  if (!sala) return salasExcluidas[id] ? `${salasExcluidas[id].name} (excluída)` : "Sala excluída";
  if (!sala.dm) return sala.name;
  const outro = Object.keys(sala.members || {}).find((u) => u !== currentUser.username);
  return outro ? nomeDe(outro) : sala.name;
};

const estaOnline = (login) => Boolean(onlineData[login]);
const onlineNaSala = (sala) => membrosDaSala(sala).filter(estaOnline).length;

/* setores na ordem de SETORES, depois as outras salas em ordem alfabetica */
function salasVisiveis() {
  const ordem = (sala) => { const i = SETORES.findIndex((s) => norm(s.nome) === norm(sala.name)); return i < 0 ? 99 : i; };
  const lista = Object.entries(allRooms).filter(([, s]) => podeVerSala(s)).map(([id, sala]) => ({ id, sala, nome: nomeDaSala(id) }));
  lista.sort((a, b) => ordem(a.sala) - ordem(b.sala) || a.nome.localeCompare(b.nome, "pt-BR"));
  return { setores: lista.filter((s) => !s.sala.dm), diretas: lista.filter((s) => s.sala.dm) };
}

/* ---------- telas ---------- */
function abrirInicio() {
  pararMensagens();
  currentRoomId = null;
  $("conversa").hidden = true;
  $("inicio").hidden = false;
  renderSalas();
}

function selectRoom(id) {
  if (!podeVerSala(allRooms[id])) { abrirInicio(); return; }
  currentRoomId = id;
  $("inicio").hidden = true;
  $("conversa").hidden = false;
  renderSalas();
  ouvirMensagens(id);
  renderDigitando();
}

function renderSalas() {
  if (!currentUser) return;
  /* a sala aberta foi excluida, ou a pessoa saiu dela */
  if (currentRoomId && !podeVerSala(allRooms[currentRoomId])) { abrirInicio(); return; }

  const { setores, diretas } = salasVisiveis();
  renderLateral(setores, diretas);
  if (currentRoomId) renderTopoDaSala(); else renderInicio(setores, diretas);
  $("online-total").textContent = Object.keys(onlineData).length;

  const opcoes = [...setores, ...diretas].map((s) => [s.id, s.nome]);
  preencherSelect("mini-room-select", [["", "Escolha a sala"], ...opcoes]);
  $("mini-room-select").value = currentRoomId || "";
  preencherSelect("xlsx-chat-room", [["", "Não avisar"], ...opcoes]);
  if (!$("membros-modal").hidden) renderMembros();
  atualizarNaoLidas();
}

function renderLateral(setores, diretas) {
  const q = norm($("busca-sala").value);
  const caixa = $("room-list");
  caixa.innerHTML = "";
  let achou = 0;
  [["Setores", setores], ["Conversas diretas", diretas]].forEach(([titulo, lista]) => {
    const itens = lista.filter((s) => !q || norm(s.nome).includes(q));
    if (!itens.length) return;
    achou += itens.length;
    caixa.insertAdjacentHTML("beforeend", `<div class="grupo-titulo">${titulo}</div>`);
    itens.forEach(({ id, sala, nome }) => {
      const on = onlineNaSala(sala);
      const b = document.createElement("button");
      b.type = "button";
      b.className = `room-item ${id === currentRoomId ? "active" : ""}`;
      b.dataset.room = id;
      b.innerHTML = `${iconeSetor(sala.name, sala.dm)}<span>${escapeHtml(nome)}</span>` +
        (sala.dm ? "" : `<small class="${on ? "tem" : ""}" title="${on} online">${on ? `<i class="ponto on"></i>${on}` : ""}</small>`) +
        `<strong class="contador" data-nao-lidas="${id}" hidden></strong>`;
      b.addEventListener("click", () => selectRoom(id));
      caixa.appendChild(b);
    });
  });
  if (!achou) caixa.innerHTML = `<p class="vazio">${q ? "Nenhuma conversa com esse nome." : "Nenhuma sala ainda."}</p>`;
}

function renderInicio(setores, diretas) {
  const caixa = $("inicio-lista");
  caixa.innerHTML = "";
  const linha = ({ id, sala, nome }) => {
    const on = onlineNaSala(sala);
    const outro = sala.dm && Object.keys(sala.members || {}).find((u) => u !== currentUser.username);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "inicio-sala";
    b.dataset.room = id;
    b.innerHTML = `${iconeSetor(sala.name, sala.dm)}<span><b>${escapeHtml(nome)}</b><small>${sala.dm ? escapeHtml(rotuloCargo(cargoDe(outro))) : plural(membrosDaSala(sala).length, "membro", "membros")}</small></span>` +
      (sala.dm ? `<em><i class="ponto ${estaOnline(outro) ? "on" : ""}"></i>${estaOnline(outro) ? "Online" : "Offline"}</em>`
        : `<em><i class="ponto ${on ? "on" : ""}"></i>${on ? `${on} online` : "Ninguém online"}</em>`)
      .replace("</em>", `<strong class="contador" data-nao-lidas="${id}" hidden></strong></em>`);
    b.addEventListener("click", () => selectRoom(id));
    caixa.appendChild(b);
  };
  setores.forEach(linha);
  if (diretas.length) {
    caixa.insertAdjacentHTML("beforeend", "<h2>Conversas diretas</h2>");
    diretas.forEach(linha);
  }
  if (!setores.length && !diretas.length) {
    caixa.innerHTML = `<p class="vazio">${pode("criarSalas") ? "Nenhuma sala ainda. Crie a primeira em Gestão, na aba Salas." : "Você ainda não está em nenhuma sala. Peça ao administrador para incluir você."}</p>`;
  }
}

function renderTopoDaSala() {
  const sala = allRooms[currentRoomId];
  const total = membrosDaSala(sala).length;
  $("sala-icone").innerHTML = iconeSetor(sala.name, sala.dm);
  $("current-room-name").textContent = nomeDaSala(currentRoomId);
  $("sala-resumo").textContent = sala.dm ? "Conversa direta" : `${plural(total, "membro", "membros")}, ${onlineNaSala(sala)} online`;
  $("clear-btn").hidden = !(sala.dm || pode("limparSala"));
  $("clear-btn").textContent = sala.dm ? "Encerrar conversa" : "Limpar conversa";
  $("chamar-btn").hidden = !podeChamar(sala);
  $("chat-form").hidden = !podeEnviarNaSala(sala);
  $("so-leitura").hidden = podeEnviarNaSala(sala);
}

$("voltar-btn").innerHTML = icone("voltar");
$("voltar-btn").addEventListener("click", abrirInicio);
$("busca-sala").addEventListener("input", renderSalas);
$("mini-room-select").addEventListener("change", (e) => { if (e.target.value) selectRoom(e.target.value); else abrirInicio(); });

$("clear-btn").addEventListener("click", async () => {
  const id = currentRoomId;
  const sala = allRooms[id];
  if (sala.dm) {
    if (!await confirmar("Encerrar conversa?", `As mensagens com ${nomeDaSala(id)} serão apagadas para os dois.`, "Encerrar conversa")) return;
    apagarSala(id).then(() => avisar("Conversa encerrada")).catch(falhou("Não foi possível encerrar a conversa."));
    return;
  }
  if (!await confirmar("Limpar conversa?", `As mensagens de ${sala.name} somem para todos. O histórico continua guardado por até 3 meses.`, "Limpar conversa")) return;
  db.ref().update({ [`mensagens_salas/${id}`]: null, [`audios/${id}`]: null }).catch(falhou("Não foi possível limpar a conversa."));
});

async function apagarSala(id) {
  const sala = allRooms[id];
  const apagar = { [`mensagens_salas/${id}`]: null, [`audios/${id}`]: null, [`salas/${id}`]: null };
  if (sala.dm) apagar[`historico_mensagens/${id}`] = null;
  /* sem este registro ninguem acharia mais o historico da sala, nem para apagar no prazo */
  else await excluidasRef.child(id).set({ name: sala.name, por: currentUser.username, em: AGORA }).catch(() => {}); /* ja registrada numa tentativa anterior */
  await db.ref().update(apagar);
}

/* ---------- conversa direta ---------- */
async function abrirConversaDireta(login) {
  if (!pode("conversaDireta") || login === currentUser.username) return;
  const eu = currentUser.username;
  let id = Object.keys(allRooms).find((k) => allRooms[k].dm && ehMembro(allRooms[k], eu) && ehMembro(allRooms[k], login));
  if (!id) {
    const sala = {
      name: `${eu} e ${login}`, dm: true, members: { [eu]: true, [login]: true },
      createdBy: eu, createdByRole: currentUser.role, createdAt: AGORA
    };
    const ref = roomsRef.push();
    try { await ref.set(sala); } catch (e) { avisar("Não foi possível abrir a conversa.", "erro"); return; }
    id = ref.key;
    allRooms[id] = allRooms[id] || sala;
  }
  selectRoom(id);
}

/* ---------- membros da sala ---------- */
let editandoMembros = false;

$("sala-titulo").addEventListener("click", () => {
  if (allRooms[currentRoomId].dm) return;
  editandoMembros = false;
  $("membros-busca").value = "";
  renderMembros();
  abrirJanela("membros-modal");
});

function renderMembros() {
  const sala = allRooms[currentRoomId];
  if (!sala) { fecharJanela("membros-modal"); return; }
  $("membros-nome").textContent = sala.name;
  $("membros-editar").hidden = editandoMembros || !pode("escolherMembros");
  $("membros-acoes").hidden = !editandoMembros;
  $("membros-resumo").textContent = editandoMembros ? "Marque quem participa desta sala" : `${plural(membrosDaSala(sala).length, "membro", "membros")}, ${onlineNaSala(sala)} online`;

  const caixa = $("membros-lista");
  const q = norm($("membros-busca").value);
  if (editandoMembros) {
    /* so filtra: redesenhar perderia o que ja foi marcado */
    if (!caixa.querySelector("input")) {
      caixa.innerHTML = "";
      Object.keys(allUsers).filter((u) => cargoDe(u) !== "admin").sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR")).forEach((u) => {
        const l = document.createElement("label");
        l.className = "linha";
        l.dataset.busca = norm(`${nomeDe(u)} ${u}`);
        l.innerHTML = `<input type="checkbox" value="${escapeHtml(u)}" ${ehMembro(sala, u) ? "checked" : ""}><span class="quem"><b>${escapeHtml(nomeDe(u))}</b><small>${escapeHtml(rotuloCargo(cargoDe(u)))}, ${escapeHtml(rotuloSetor(allUsers[u].setor))}</small></span>`;
        caixa.appendChild(l);
      });
    }
    caixa.querySelectorAll("label").forEach((l) => { l.hidden = Boolean(q) && !l.dataset.busca.includes(q); });
    return;
  }

  caixa.innerHTML = "";
  const membros = membrosDaSala(sala).filter((u) => !q || norm(`${nomeDe(u)} ${u}`).includes(q));
  membros.sort((a, b) => estaOnline(b) - estaOnline(a) || nomeDe(a).localeCompare(nomeDe(b), "pt-BR"));
  if (!membros.length) caixa.innerHTML = `<p class="vazio">${q ? "Ninguém com esse nome nesta sala." : "Esta sala ainda não tem membros."}</p>`;
  membros.forEach((u) => {
    const acoes = pode("removerMembros") && u !== currentUser.username
      ? [["Remover", "btn-quieto", () => removerMembro(currentRoomId, u)]] : [];
    caixa.appendChild(linhaPessoa(u, `${rotuloCargo(cargoDe(u))}, ${estaOnline(u) ? "online" : "offline"}`, acoes));
  });
}

/* As regras do banco recusam sala sem nenhum membro: no lugar do ultimo entra quem
   criou a sala, que ja tem acesso a ela, ou quem esta tirando. */
function tirarDaSala(mudancas, id, login) {
  mudancas[`${id}/members/${login}`] = null;
  if (Object.keys(allRooms[id].members).length > 1) return;
  const criador = allRooms[id].createdBy;
  const fica = allUsers[criador] && criador !== login ? criador : currentUser.username;
  if (fica !== login) mudancas[`${id}/members/${fica}`] = true;
}

async function removerMembro(id, login) {
  if (!await confirmar("Remover da sala?", `${nomeDe(login)} deixa de ver ${allRooms[id].name}.`, "Remover")) return;
  const mudancas = {};
  tirarDaSala(mudancas, id, login);
  roomsRef.update(mudancas)
    .then(() => avisar(`${nomeDe(login)} saiu da sala`)).catch(falhou("Não foi possível remover essa pessoa."));
}

$("membros-busca").addEventListener("input", renderMembros);
const editarMembros = (ligar) => { editandoMembros = ligar; $("membros-lista").innerHTML = ""; renderMembros(); };
$("membros-editar").addEventListener("click", () => editarMembros(true));
$("membros-cancelar").addEventListener("click", () => editarMembros(false));
$("membros-salvar").addEventListener("click", async () => {
  const sala = allRooms[currentRoomId];
  const membros = {};
  /* administradores nao aparecem na lista: quem ja era membro continua */
  Object.keys(sala.members || {}).filter((u) => cargoDe(u) === "admin").forEach((u) => { membros[u] = true; });
  $("membros-lista").querySelectorAll("input:checked").forEach((i) => { membros[i.value] = true; });
  if (!Object.keys(membros).length) membros[currentUser.username] = true;
  try {
    const id = currentRoomId;
    const mudancas = { [`${id}/members`]: membros };
    Object.keys(membros).filter((u) => !ehMembro(sala, u)).forEach((u) => comecarLida(mudancas, id, u));
    await roomsRef.update(mudancas);
    editarMembros(false);
    avisar("Membros salvos");
  } catch (e) { avisar("Não foi possível salvar os membros.", "erro"); }
});

/* linha padrao de pessoa, usada em membros, online e contas */
function linhaPessoa(login, detalhe, acoes = []) {
  const div = document.createElement("div");
  div.className = "linha";
  div.dataset.login = login;
  div.appendChild(criarAvatar(login));
  div.insertAdjacentHTML("beforeend", `<span class="quem"><b>${escapeHtml(nomeDe(login))}${login === currentUser.username ? " (você)" : ""}</b><small>${escapeHtml(detalhe)}</small></span>`);
  if (acoes.length) {
    const caixa = document.createElement("span");
    caixa.className = "acoes";
    acoes.forEach(([texto, classe, acao]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `btn ${classe}`;
      b.textContent = texto;
      b.setAttribute("aria-label", `${texto} ${nomeDe(login)}`);
      b.addEventListener("click", acao);
      caixa.appendChild(b);
    });
    div.appendChild(caixa);
  }
  return div;
}
