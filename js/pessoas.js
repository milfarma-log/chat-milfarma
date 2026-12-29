/* LOGDIS | quem esta online, com Conversar e Derrubar para os cargos liberados. */
"use strict";

let ultimaListaOnline = "";

function renderPessoas() {
  if (!currentUser || $("online-modal").hidden) return;
  const q = norm($("online-busca").value);
  const logins = Object.keys(onlineData).filter((u) => allUsers[u]);
  $("online-modal-total").textContent = logins.length;

  /* so redesenha quando muda: senao o botao some debaixo do clique */
  const assinatura = JSON.stringify([q, logins.map((u) => [u, nomeDe(u), cargoDe(u), allUsers[u].setor])]);
  if (assinatura === ultimaListaOnline) return;
  ultimaListaOnline = assinatura;

  const caixa = $("online-lista");
  caixa.innerHTML = "";
  const grupos = {};
  logins.filter((u) => !q || norm(`${nomeDe(u)} ${u}`).includes(q)).forEach((u) => {
    const setor = rotuloSetor(allUsers[u].setor);
    (grupos[setor] = grupos[setor] || []).push(u);
  });
  const ordem = (nome) => { const i = SETORES.findIndex((s) => s.nome === nome); return i < 0 ? 99 : i; };
  Object.keys(grupos).sort((a, b) => ordem(a) - ordem(b)).forEach((setor) => {
    const g = document.createElement("section");
    g.className = "grupo";
    g.innerHTML = `<h3>${escapeHtml(setor)} <span>${grupos[setor].length}</span></h3>`;
    grupos[setor].sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR")).forEach((u) => {
      const acoes = [];
      if (pode("conversaDireta") && u !== currentUser.username) acoes.push(["Conversar", "", () => { fecharJanela("online-modal"); abrirConversaDireta(u); }]);
      if (podeDerrubar(u)) acoes.push(["Derrubar", "btn-perigo", () => derrubar(u)]);
      g.appendChild(linhaPessoa(u, rotuloCargo(cargoDe(u)), acoes));
    });
    caixa.appendChild(g);
  });
  if (!caixa.childElementCount) caixa.innerHTML = `<p class="vazio">${q ? "Ninguém online com esse nome." : "Ninguém online agora."}</p>`;
}

async function derrubar(login) {
  if (!podeDerrubar(login)) return;
  if (!await confirmar("Derrubar do chat?", `${nomeDe(login)} sai do chat agora e precisa entrar de novo com a senha.`, "Derrubar")) return;
  try {
    await kickRef.child(login).set({ kickedAt: AGORA, by: currentUser.username });
    await onlineRef.child(login).remove();
    avisar(`${nomeDe(login)} saiu do chat`);
  } catch (e) { avisar("Não foi possível derrubar essa pessoa.", "erro"); }
}

function abrirOnline() {
  $("online-busca").value = "";
  ultimaListaOnline = "";
  $("online-modal").hidden = true;
  abrirJanela("online-modal");
  renderPessoas();
}
$("online-btn").addEventListener("click", abrirOnline);
$("online-lateral").addEventListener("click", abrirOnline);
$("online-busca").addEventListener("input", renderPessoas);
