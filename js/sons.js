/* LOGDIS | som de notificacao: opcoes, volume e escolha.
   Os sons sao gerados na hora (nao ha arquivos de audio). A escolha fica no
   aparelho, porque o coletor e o PC da mesma pessoa pedem sons diferentes. */
"use strict";

/* nota: [frequencia, inicio, duracao, forca, onda = "sine", frequencia final]
   harmonicos: [multiplo, forca, duracao relativa] somados a cada nota
   ganho: iguala a altura percebida entre os sons */
const SONS = {
  gota: { nome: "Gota", dica: "Curto e discreto", ganho: 0.8, notas: [[520, 0, 0.16, 1, "sine", 1150], [780, 0.1, 0.2, 0.5, "sine", 1500]] },
  suave: { nome: "Suave", dica: "Duas notas calmas", ganho: 0.5, notas: [[523.25, 0, 0.5, 0.9], [783.99, 0.14, 0.7, 0.8]], harmonicos: [[2, 0.12, 0.5]] },
  marimba: { nome: "Marimba", dica: "Madeira, três notas", ganho: 0.6, notas: [[523.25, 0, 0.32, 1], [659.25, 0.1, 0.32, 0.9], [783.99, 0.2, 0.45, 0.9]], harmonicos: [[3.9, 0.22, 0.25]] },
  sino: { nome: "Sino", dica: "Toque de recepção", ganho: 0.45, notas: [[1046.5, 0, 1.3, 1]], harmonicos: [[2.01, 0.35, 0.6], [2.98, 0.18, 0.4], [4.2, 0.08, 0.25]] },
  vidro: { nome: "Vidro", dica: "Agudo e leve", ganho: 0.42, notas: [[1318.5, 0, 0.5, 0.9], [1975.5, 0.09, 0.7, 0.6]], harmonicos: [[2.4, 0.12, 0.35]] },
  acorde: { nome: "Acorde", dica: "Cheio e agradável", ganho: 0.34, notas: [[392, 0, 0.9, 0.8], [493.88, 0.05, 0.85, 0.8], [587.33, 0.1, 0.85, 0.8], [783.99, 0.15, 0.9, 0.6]], harmonicos: [[2, 0.1, 0.5]] },
  toque: { nome: "Toque duplo", dica: "Fácil de reconhecer", ganho: 0.55, notas: [[880, 0, 0.14, 0.9, "triangle"], [1174.7, 0.15, 0.3, 1, "triangle"]] },
  galpao: { nome: "Galpão", dica: "Forte, para lugar com barulho", ganho: 0.95, notas: [[1396.9, 0, 0.13, 1, "square"], [1864.7, 0.15, 0.13, 1, "square"], [1396.9, 0.3, 0.13, 1, "square"], [1864.7, 0.45, 0.22, 1, "square"]] }
};
const VOLUMES = { baixo: ["Baixo", 0.25], medio: ["Médio", 0.55], alto: ["Alto", 1] };

const lerEscolha = (chave, lista, padrao) => { const v = localStorage.getItem(chave); return Object.hasOwn(lista, v) ? v : padrao; };
/* "chat_sound" = "off" ja existia: quem tinha desligado continua sem som */
let somEscolhido = localStorage.getItem("chat_sound") === "off" ? "" : lerEscolha("chat_som", SONS, "suave");
let volumeEscolhido = lerEscolha("chat_volume", VOLUMES, "medio");
let audio = null;

function montarSom(ctx, destino, som, inicio) {
  som.notas.forEach(([freq, quando, duracao, forca, onda = "sine", final]) => {
    [[1, 1, 1], ...(som.harmonicos || [])].forEach(([multiplo, peso, fracao]) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const t = inicio + quando;
      const fim = t + duracao * fracao;
      osc.type = onda;
      osc.frequency.setValueAtTime(freq * multiplo, t);
      if (final) osc.frequency.exponentialRampToValueAtTime(final * multiplo, fim);
      /* sobe em 6 ms e cai aos poucos: sem os estalos do som antigo */
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(forca * peso * som.ganho, t + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, fim);
      osc.connect(env).connect(destino);
      osc.start(t);
      osc.stop(fim + 0.02);
    });
  });
}

/* o navegador so libera audio depois de um toque ou tecla */
function prepararAudio() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    return audio.state === "running" ? Promise.resolve() : audio.resume();
  } catch (e) { return Promise.reject(e); }
}
["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, () => { if (!audio || audio.state !== "running") prepararAudio().catch(() => {}); }, { capture: true, passive: true }));

let ultimoToque = 0;
function tocarSom(chave = somEscolhido, forca = VOLUMES[volumeEscolhido][1]) {
  /* varias mensagens juntas tocam uma vez so */
  if (!chave || Date.now() - ultimoToque < 150) return;
  const pedido = ultimoToque = Date.now();
  prepararAudio().then(() => {
    if (Date.now() - pedido > 1500) return; /* liberado tarde demais: nao toca atrasado */
    const volume = audio.createGain();
    volume.gain.value = forca;
    volume.connect(audio.destination);
    montarSom(audio, volume, SONS[chave], audio.currentTime + 0.02);
  }).catch(() => {});
}

/* ---------- janela ---------- */
function renderSons() {
  $("som-lista").innerHTML = [["", { nome: "Sem som", dica: "Só o aviso na tela" }], ...Object.entries(SONS)]
    .map(([chave, s]) => `<button type="button" data-som="${chave}" aria-pressed="${chave === somEscolhido}"><b>${s.nome}</b><small>${s.dica}</small></button>`).join("");
  $("som-volume").innerHTML = Object.entries(VOLUMES)
    .map(([chave, [nome]]) => `<button type="button" data-volume="${chave}" aria-pressed="${chave === volumeEscolhido}">${nome}</button>`).join("");
}
const marcarEscolha = (id, atributo, valor) => $(id).querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset[atributo] === valor)));

$("som-lista").addEventListener("click", (e) => {
  const b = e.target.closest("[data-som]");
  if (!b) return;
  somEscolhido = b.dataset.som;
  localStorage.setItem("chat_sound", somEscolhido ? "on" : "off");
  if (somEscolhido) localStorage.setItem("chat_som", somEscolhido);
  marcarEscolha("som-lista", "som", somEscolhido);
  tocarSom();
});
$("som-volume").addEventListener("click", (e) => {
  const b = e.target.closest("[data-volume]");
  if (!b) return;
  volumeEscolhido = b.dataset.volume;
  localStorage.setItem("chat_volume", volumeEscolhido);
  marcarEscolha("som-volume", "volume", volumeEscolhido);
  tocarSom();
});
$("sound-btn").addEventListener("click", () => { renderSons(); abrirJanela("som-modal"); });
