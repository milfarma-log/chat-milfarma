/* LOGDIS | pesquisa e exportacao do historico de mensagens. */
"use strict";

const LIMITE_NA_TELA = 300;
let resultados = [];

function prepararHistorico() {
  preencherSelect("hist-user", [["", "Todas as pessoas"], ...Object.keys(allUsers).filter(podeVerHistorico).sort().map((u) => [u, nomeDe(u)])]);
  preencherSelect("hist-room", [["", "Todas as salas"], ...salasVisiveis().setores.map((s) => [s.id, s.nome])]);
}

$("hist-search-btn").addEventListener("click", async () => {
  const pessoa = $("hist-user").value;
  const sala = $("hist-room").value;
  const dia = $("hist-date").value;
  $("hist-summary").textContent = "Pesquisando";
  $("hist-results").innerHTML = "";
  $("hist-export-btn").disabled = true;
  $("hist-search-btn").disabled = true;
  try {
    const snap = await (sala ? historyRef.child(sala) : historyRef).once("value");
    const porSala = sala ? { [sala]: snap.val() || {} } : snap.val() || {};
    resultados = Object.entries(porSala)
      /* conversa direta de outras pessoas nao aparece na pesquisa */
      .filter(([id]) => !(allRooms[id] && allRooms[id].dm && !podeVerSala(allRooms[id])))
      .flatMap(([id, msgs]) => Object.values(msgs || {}).map((m) => ({ ...m, sala: id })))
      .filter((m) => m.sender && (!pessoa || m.sender === pessoa) && (!dia || (m.timestamp && diaIso(m.timestamp) === dia)) && podeVerHistorico(m.sender))
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    renderResultados();
  } catch (e) { $("hist-summary").textContent = "Não foi possível pesquisar agora. Tente de novo."; }
  $("hist-search-btn").disabled = false;
});

function renderResultados() {
  const n = resultados.length;
  $("hist-export-btn").disabled = !n;
  $("hist-summary").textContent = !n ? "Nenhuma mensagem com esses filtros."
    : plural(n, "mensagem", "mensagens") + (n > LIMITE_NA_TELA ? `. Mostrando as ${LIMITE_NA_TELA} mais recentes; o CSV leva todas.` : "");
  $("hist-results").innerHTML = resultados.slice(-LIMITE_NA_TELA).map((m) => `<div class="linha"><span class="quem"><small>${escapeHtml(nomeDe(m.sender))} em ${escapeHtml(nomeDaSala(m.sala))}, ${m.timestamp ? dataHora(m.timestamp) : escapeHtml(m.time)}</small>${escapeHtml(m.text || (m.fileName ? `Anexo: ${m.fileName}` : ""))}</span></div>`).join("");
}

$("hist-export-btn").addEventListener("click", () => {
  /* aspa simples na frente impede o Excel de executar o texto como formula */
  const celula = (v) => { const t = String(v ?? ""); return `"${(/^[=+\-@\t]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
  const linhas = [["Data e hora", "Sala", "Pessoa", "Cargo", "Mensagem", "Anexo"],
    ...resultados.map((m) => [m.timestamp ? dataHora(m.timestamp) : m.time, nomeDaSala(m.sala), nomeDe(m.sender), rotuloCargo(m.role), m.text, m.fileName])];
  const url = URL.createObjectURL(new Blob(["\uFEFF" + linhas.map((l) => l.map(celula).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `historico-chat-${diaIso(Date.now())}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
