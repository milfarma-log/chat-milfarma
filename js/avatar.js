/* LOGDIS | avatar: iniciais ou foto, com efeito opcional.
   Foto e efeito ficam no perfil da pessoa (usuarios/<login>). */
"use strict";

/* grupo > [chave gravada no perfil, nome na tela, classes de base em efeitos-avatar.css] */
const EFEITOS = {
  Discretos: [["contorno", "Contorno"], ["marca", "LOGDIS", "fx-anel"], ["respiro", "Respiro", "fx-anel"], ["cometa", "Cometa", "fx-anel"], ["orbita", "Órbita"], ["sonar", "Sonar"]],
  Cores: [["aurora", "Aurora", "fx-anel fx-cor"], ["poente", "Pôr do sol", "fx-anel fx-cor"], ["espectro", "Arco-íris", "fx-anel fx-cor"], ["ouro", "Ouro", "fx-anel fx-cor"], ["cromo", "Cromado", "fx-anel fx-cor"], ["neon", "Neon"]],
  Especiais: [["brasa", "Fogo", "fx-anel"], ["gelo", "Gelo", "fx-desenho"], ["raio", "Raio", "fx-desenho"], ["onda", "Água", "fx-anel"], ["estrelas", "Estrelas", "fx-desenho"], ["mira", "Mira", "fx-anel"], ["louros", "Louros", "fx-desenho"], ["flores", "Flores", "fx-desenho"]]
};
const CLASSES_EFEITO = Object.fromEntries(Object.values(EFEITOS).flat().map(([chave, , base = ""]) => [chave, `fx ${base} fx-${chave}`]));

/* a fase acompanha o relogio da pagina: redesenhar a lista nao faz o efeito pular */
function camadaEfeito(chave) {
  if (!Object.hasOwn(CLASSES_EFEITO, chave)) return "";
  return `<i class="${CLASSES_EFEITO[chave]}" style="--fase:-${(performance.now() / 1000).toFixed(2)}s"></i>`;
}

function pintarAvatar(el, login) {
  const u = allUsers[login] || {};
  const foto = /^data:image\//.test(u.avatarImg || "") ? u.avatarImg : "";
  const grande = el.classList.contains("grande") ? "grande" : "";
  el.className = `avatar ${grande} cargo-${cargoDe(login)} ${foto ? "com-foto" : ""}`;
  el.style.backgroundImage = foto ? `url("${foto}")` : "";
  const letras = iniciais(nomeDe(login));
  if (el.dataset.desenho !== `${letras} ${u.efeito}`) {
    el.dataset.desenho = `${letras} ${u.efeito}`;
    el.innerHTML = escapeHtml(letras) + camadaEfeito(u.efeito);
  }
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
  const eu = currentUser.username;
  const meu = Object.hasOwn(CLASSES_EFEITO, (allUsers[eu] || {}).efeito) ? allUsers[eu].efeito : "";
  const opcao = ([chave, nome]) => `<button type="button" data-efeito="${chave}" aria-pressed="${chave === meu}"><span class="avatar" data-exemplo="${chave}"></span>${nome}</button>`;
  $("efeitos-lista").innerHTML = Object.entries({ "": [["", "Sem efeito"]], ...EFEITOS })
    .map(([grupo, itens]) => `${grupo ? `<h3>${grupo}</h3>` : ""}<div class="efeitos">${itens.map(opcao).join("")}</div>`).join("");
  $("efeitos-lista").querySelectorAll("[data-exemplo]").forEach((el) => {
    pintarAvatar(el, eu);
    delete el.dataset.login; /* exemplo: nao acompanha a troca do efeito */
    el.innerHTML = escapeHtml(iniciais(nomeDe(eu))) + camadaEfeito(el.dataset.exemplo);
  });
}

$("efeitos-lista").addEventListener("click", (e) => {
  const b = e.target.closest("[data-efeito]");
  if (!b) return;
  usersRef.child(currentUser.username).child("efeito").set(b.dataset.efeito || null)
    .then(() => {
      $("efeitos-lista").querySelectorAll("[data-efeito]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
      avisar(b.dataset.efeito ? `Efeito ${b.textContent.slice(b.firstChild.textContent.length)} aplicado` : "Efeito removido");
    })
    .catch(falhou("Não foi possível salvar o efeito."));
});

$("avatar-btn").addEventListener("click", () => {
  pintarAvatar($("avatar-previa"), currentUser.username);
  atualizarAvatares();
  renderEfeitos();
  abrirJanela("avatar-modal");
});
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
