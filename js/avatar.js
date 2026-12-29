/* LOGDIS | avatar: iniciais ou foto, com anel animado opcional.
   Foto e efeito ficam no perfil da pessoa (usuarios/<login>). */
"use strict";

const EFEITOS = [
  "Pulso radial", "Arco único", "Arcos opostos", "Três arcos", "Pontilhado andando",
  "Espessura pulsante", "Encolher e voltar", "Anel duplo", "Setores piscando", "Faixa clara",
  "Tremor de contorno", "Contorno orgânico", "Arco de 300 graus", "Falhas girando", "Duas cores",
  "Espessura em degraus", "Brilho interno", "Aura externa", "Degradê diagonal", "Oito traços",
  "Feixe diagonal", "Reflexo girando", "Luzes opostas", "Neon falhando", "Flash duplo",
  "Canto iluminado", "Luz com cauda", "Leitor horizontal", "Leitor vertical", "Luz quicando",
  "Pêndulo", "Flutuação", "Respiração", "Inclinação 3D", "Vira ao contrario",
  "Tremor de entrada", "Zoom de foco", "Salto", "Vibração sutil", "Órbita",
  "Holograma", "Chuva de pixels", "Ruído", "Glitch", "Estática de TV",
  "Radar", "Eclipse", "Anel de energia", "Partículas orbitando", "Sinal de notificação"
];
/* efeitos desenhados com gradiente precisam da mascara de anel */
const COM_MASCARA = new Set([2, 3, 4, 5, 9, 10, 13, 14, 19, 20, 22, 23, 26, 27, 30, 46, 47, 48]);

const classeEfeito = (n) => (n >= 1 && n <= EFEITOS.length ? `fx-${n}${COM_MASCARA.has(n) ? " fx-m" : ""}` : "");

function pintarAvatar(el, login) {
  const u = allUsers[login] || {};
  const foto = /^data:image\//.test(u.avatarImg || "") ? u.avatarImg : "";
  const grande = el.classList.contains("grande") ? "grande" : "";
  el.className = `avatar ${grande} cargo-${cargoDe(login)} ${classeEfeito(Number(u.efeito))} ${foto ? "com-foto" : ""}`;
  el.style.backgroundImage = foto ? `url("${foto}")` : "";
  el.textContent = iniciais(nomeDe(login));
  el.dataset.login = login;
  el.setAttribute("aria-hidden", "true");
}

function criarAvatar(login) {
  const el = document.createElement("span");
  el.className = "avatar";
  pintarAvatar(el, login);
  return el;
}

function atualizarAvatares() {
  document.querySelectorAll(".avatar[data-login]").forEach((el) => pintarAvatar(el, el.dataset.login));
  $("foto-remover").hidden = !(allUsers[currentUser.username] || {}).avatarImg;
}

/* ---------- janela ---------- */
function renderEfeitos() {
  const meu = Number((allUsers[currentUser.username] || {}).efeito) || 0;
  const q = norm($("efeito-busca").value);
  const grade = $("efeitos-grade");
  grade.innerHTML = "";
  ["Sem efeito", ...EFEITOS].forEach((nome, n) => {
    if (q && !norm(nome).includes(q)) return;
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", String(n === meu));
    b.innerHTML = `<span class="avatar cargo-${currentUser.role} ${classeEfeito(n)}">${escapeHtml(iniciais(nomeDe(currentUser.username)))}</span>${escapeHtml(nome)}`;
    b.addEventListener("click", () => {
      usersRef.child(currentUser.username).child("efeito").set(n || null)
        .then(() => { renderEfeitos(); avisar(n ? `Efeito "${nome}" aplicado` : "Efeito removido"); })
        .catch(falhou("Não foi possível salvar o efeito."));
    });
    grade.appendChild(b);
  });
  if (!grade.childElementCount) grade.innerHTML = '<p class="vazio">Nenhum efeito com esse nome.</p>';
}

$("avatar-btn").addEventListener("click", () => {
  $("efeito-busca").value = "";
  pintarAvatar($("avatar-previa"), currentUser.username);
  atualizarAvatares();
  renderEfeitos();
  abrirJanela("avatar-modal");
});
$("efeito-busca").addEventListener("input", renderEfeitos);
$("foto-importar").addEventListener("click", () => $("foto-arquivo").click());
$("foto-arquivo").addEventListener("change", async (e) => {
  const arquivo = e.target.files[0];
  e.target.value = "";
  if (!arquivo) return;
  try {
    const foto = await reduzirImagem(arquivo, { maximo: 160, quadrada: true, qualidade: 0.82 });
    await usersRef.child(currentUser.username).child("avatarImg").set(foto);
    avisar("Foto salva");
  } catch (erro) {
    avisar("Não foi possível usar essa imagem. Tente uma foto JPG ou PNG.", "erro");
  }
});
$("foto-remover").addEventListener("click", () => {
  usersRef.child(currentUser.username).child("avatarImg").remove()
    .then(() => avisar("Foto removida")).catch(falhou("Não foi possível remover a foto."));
});
