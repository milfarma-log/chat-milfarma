/* LOGDIS | avatar: iniciais, foto ou desenho pronto, com efeito opcional.
   Tudo fica no perfil da pessoa (usuarios/<login>). */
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
  /* o desenho vem antes da foto: a foto continua guardada e volta se ele for tirado */
  const imagem = imagemSilhueta(u.silhueta) || (/^data:image\//.test(u.avatarImg || "") ? `url("${u.avatarImg}")` : "");
  const grande = el.classList.contains("grande") ? "grande" : "";
  el.className = `avatar ${grande} cargo-${cargoDe(login)} ${imagem ? "com-foto" : ""}`;
  el.style.backgroundImage = imagem;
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

/* ---------- desenhos prontos ---------- */
let corEscolhida = ""; /* vazio = cada desenho na propria cor */
const minhaSilhueta = () => { const v = (allUsers[currentUser.username] || {}).silhueta; return imagemSilhueta(v) ? v : ""; };

function renderSilhuetas() {
  $("silhueta-cores").innerHTML = CORES_AVATAR.map(([hex, nome], n) => `<button type="button" data-cor="${n}" style="--cor:${hex}" aria-label="${nome}" title="${nome}"></button>`).join("");
  $("silhueta-lista").innerHTML = [["", "Sem desenho: usa a foto ou as iniciais"], ...SILHUETAS].map(([chave, nome]) => `<button type="button" data-silhueta="${chave}" aria-label="${nome}" title="${nome}"><span class="avatar com-foto" aria-hidden="true"></span></button>`).join("");
  marcarSilhueta();
}

/* so troca cores e marcacao: a rolagem e o foco ficam onde estavam */
function marcarSilhueta(valor = minhaSilhueta()) {
  const eu = currentUser.username;
  const [atual] = valor.split(":");
  $("silhueta-cores").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cor === corEscolhida)));
  $("silhueta-lista").querySelectorAll("button").forEach((b) => {
    const chave = b.dataset.silhueta;
    b.setAttribute("aria-pressed", String(chave === atual));
    if (chave) b.firstChild.style.backgroundImage = imagemSilhueta(`${chave}:${corDoDesenho(chave)}`);
    else {
      const foto = (allUsers[eu] || {}).avatarImg;
      b.firstChild.className = `avatar cargo-${cargoDe(eu)} ${foto ? "com-foto" : ""}`;
      b.firstChild.style.backgroundImage = foto ? `url("${foto}")` : "";
      b.firstChild.textContent = iniciais(nomeDe(eu));
    }
  });
}

const corDoDesenho = (chave) => corEscolhida || String(SILHUETAS.find(([k]) => k === chave)[2]);

function salvarSilhueta(chave) {
  const valor = chave ? `${chave}:${corDoDesenho(chave)}` : "";
  usersRef.child(currentUser.username).child("silhueta").set(valor || null)
    .then(() => { marcarSilhueta(valor); avisar(chave ? "Avatar trocado" : "Desenho removido"); })
    .catch(falhou("Não foi possível salvar o avatar."));
}

$("silhueta-lista").addEventListener("click", (e) => {
  const b = e.target.closest("[data-silhueta]");
  if (b) salvarSilhueta(b.dataset.silhueta);
});
$("silhueta-cores").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cor]");
  if (!b) return;
  corEscolhida = b.dataset.cor;
  const [chave] = minhaSilhueta().split(":");
  if (chave) salvarSilhueta(chave); else marcarSilhueta();
});

/* ---------- efeitos ---------- */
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

/* ---------- janela ---------- */
const mostrarAbaAvatar = ligarAbas("avatar-abas", (aba) => { if (aba === "avatar-efeitos") renderEfeitos(); });
$("avatar-btn").addEventListener("click", () => {
  pintarAvatar($("avatar-previa"), currentUser.username);
  atualizarAvatares();
  corEscolhida = minhaSilhueta().split(":")[1] || "";
  renderSilhuetas();
  mostrarAbaAvatar("avatar-desenhos");
  abrirJanela("avatar-modal");
});
$("foto-importar").addEventListener("click", () => $("foto-arquivo").click());
$("foto-arquivo").addEventListener("change", async (e) => {
  const arquivo = e.target.files[0];
  e.target.value = "";
  if (!arquivo || !pode("usarFoto")) return;
  try {
    const foto = await reduzirImagem(arquivo, { maximo: 160, quadrada: true, qualidade: 0.82 });
    await usersRef.child(currentUser.username).update({ avatarImg: foto, silhueta: null });
    marcarSilhueta("");
    avisar("Foto salva");
  } catch (erro) {
    avisar("Não foi possível usar essa imagem. Tente uma foto JPG ou PNG.", "erro");
  }
});
$("foto-remover").addEventListener("click", () => {
  usersRef.child(currentUser.username).child("avatarImg").remove()
    .then(() => { marcarSilhueta(); avisar("Foto removida"); }).catch(falhou("Não foi possível remover a foto."));
});
