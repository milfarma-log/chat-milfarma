/* LOGDIS | avatares prontos em silhueta, para quem usa o coletor e nao tem foto.
   Cada um e uma pilha de pecas (de baixo para cima); "#cor" e a cor da roupa.
   No perfil fica gravado "chave:cor", por exemplo "colete:0". */
"use strict";

const CORES_AVATAR = [["#1f4e5f", "Petróleo"], ["#22577a", "Azul"], ["#2d5d50", "Verde"], ["#5b4636", "Marrom"], ["#4a4e69", "Roxo"], ["#6b3f4a", "Vinho"], ["#37474f", "Grafite"], ["#3a5a40", "Oliva"]];

/* chave, nome, cor de fundo inicial, pecas */
const SILHUETAS = [
  ["colete", "Colete", 0, "#c8702a cabeca curto faixa"],
  ["capacete-amarelo", "Capacete amarelo", 6, "#c8702a cabeca capaAmarelo1 faixa"],
  ["capacete-branco", "Capacete branco", 1, "#16232a cabeca capaBranco camisa"],
  ["social-com-barba", "Social com barba", 4, "#16232a cabeca curto barba camisa grav"],
  ["cabelo-longo", "Cabelo longo", 5, "#24323a cabeca longo camisa"],
  ["coque", "Coque", 2, "#c8702a cabeca coque faixa"],
  ["bone", "Boné", 3, "#24323a cabeca bone"],
  ["barba", "Barba", 7, "#c8702a cabeca barba barba0 faixa"],
  ["careca", "Careca", 0, "#16232a cabeca camisa"],
  ["careca-e-barba", "Careca e barba", 6, "#c8702a cabeca barba faixa"],
  ["grisalho", "Grisalho", 1, "#16232a cabeca ladoCinza blazer"],
  ["oculos", "Óculos", 2, "#24323a cabeca lado oculos camisa"],
  ["gravata", "Gravata", 3, "#16232a cabeca topete gravata"],
  ["bigode", "Bigode", 7, "#24323a cabeca rente bigode polo"],
  ["cavanhaque", "Cavanhaque", 4, "#c8702a cabeca topete cav faixa"],
  ["cacheado", "Cacheado", 5, "#24323a cabeca cache polo"],
  ["afro", "Afro", 0, "afro #c8702a cabeca afrof faixa"],
  ["cachos-longos", "Cachos longos", 3, "cacheL #16232a cabeca cacheLf camisa"],
  ["trancas", "Tranças", 4, "#c8702a cabeca trancaf tranca faixa"],
  ["rabo-de-cavalo", "Rabo de cavalo", 1, "rabo #24323a cabeca rabof polo"],
  ["chanel", "Chanel", 7, "#16232a cabeca chanelCastanho blazer"],
  ["cabelo-longo-loiro", "Cabelo longo loiro", 6, "#22577a cabeca longoLoiro camisa"],
  ["veu", "Véu", 2, "#24323a cabeca lenco"],
  ["coque-e-oculos", "Coque e óculos", 5, "#16232a cabeca coqueCinza oculos blazer"],
  ["oculos-de-protecao", "Óculos de proteção", 6, "#c8702a cabeca capaAmarelo protec faixa"],
  ["capacete-azul", "Capacete azul", 3, "#c8702a cabeca capaAzul barba faixa"],
  ["capacete-verde", "Capacete verde", 4, "#7fa51f cabeca capaVerde faixa"],
  ["capacete-e-cabelo-longo", "Capacete e cabelo longo", 1, "capacete_e_cabelo_longo1 #c8702a cabeca capaBranco faixa"],
  ["abafador", "Abafador", 0, "#7fa51f cabeca rente abaf faixa"],
  ["headset", "Headset", 5, "#16232a cabeca lado headset camisa"],
  ["mascara-e-touca", "Máscara e touca", 2, "#e6ecee cabeca touca masc jaleco"],
  ["jaleco-e-oculos", "Jaleco e óculos", 1, "#e6ecee cabeca topete oculos jaleco"],
  ["bone-e-barba", "Boné e barba", 7, "#24323a cabeca barba bone polo"],
  ["bone-para-tras", "Boné para trás", 4, "#24323a cabeca bone_para_tras2 bone_para_tras3"],
  ["gorro", "Gorro", 3, "#3d4e58 cabeca gorro barba polo"],
  ["cracha", "Crachá", 6, "#22577a cabeca rente cracha"],
  ["cracha-e-chanel", "Crachá e chanel", 0, "#24323a cabeca chanel cracha"],
  ["trancas-e-capacete", "Tranças e capacete", 5, "#c8702a cabeca tranca capaAmarelo faixa"],
  ["rabo-de-cavalo-castanho", "Rabo de cavalo castanho", 2, "raboCastanho #16232a cabeca rabofCastanho blazer"],
  ["capacete-vermelho", "Capacete vermelho", 7, "#7fa51f cabeca capaVermelho bigode faixa"]
];

const PECAS = {
  cabeca: "<path d='M41 56H59V69Q50 78 41 69z' fill='#b4c1c7'/><ellipse cx='50' cy='43' rx='16.5' ry='19.5' fill='#e6ecee'/>",
  curto: "<path d='M32 42Q29 19 50 19Q71 19 68 42Q66 33 60 31Q46 33 38 30Q34 34 32 42z' fill='#16232a'/>",
  faixa: "<path d='M31 71L37 69 41 104 31 104zM69 71L63 69 59 104 69 104z' fill='#cfd8dc'/><rect x='10' y='90' width='80' height='6' fill='#cfd8dc'/>",
  capaAmarelo1: "<path d='M29 36Q29 14 50 14Q71 14 71 36z' fill='#d9a62b'/><rect x='25' y='34' width='50' height='5' rx='2.5' fill='#d9a62b'/><rect x='25' y='37' width='50' height='3' rx='1.5' fill='#00000030'/><rect x='46.5' y='11.5' width='7' height='23' rx='3' fill='#00000022'/>",
  capaBranco: "<path d='M29 36Q29 14 50 14Q71 14 71 36z' fill='#ffffff'/><rect x='25' y='34' width='50' height='5' rx='2.5' fill='#ffffff'/><rect x='25' y='37' width='50' height='3' rx='1.5' fill='#8fa0a9'/><rect x='46.5' y='11.5' width='7' height='23' rx='3' fill='#00000022'/>",
  camisa: "<path d='M41 67L50 78 40 86 34 70zM59 67L50 78 60 86 66 70z' fill='#e6ecee'/>",
  barba: "<path d='M33.5 41L36.5 41Q37 51 42 52.5Q50 50 58 52.5Q63 51 63.5 41L66.5 41Q68 64.5 50 64.5Q32 64.5 33.5 41z' fill='#16232a'/>",
  grav: "<path d='M46.5 78H53.5L52 84 55 100 45 100 48 84z' fill='#16232a'/>",
  longo: "<path d='M50 17Q27 17 28 45Q28 62 25 70L42 72 40 56Q33 48 35 36Q48 36 58 28Q66 34 65.5 46Q66 54 60 58L58 72 75 70Q72 62 72 45Q73 17 50 17z' fill='#16232a'/>",
  coque: "<circle cx='50' cy='15' r='8.5' fill='#16232a'/><path d='M32.5 42Q30 20 50 20Q70 20 67.5 42Q64 30 50 29Q36 30 32.5 42z' fill='#16232a'/>",
  bone: "<path d='M31 37Q31 17 50 17Q69 17 69 37z' fill='#16232a'/><path d='M31 34H70Q82 35 83 39Q66 41 31 38z' fill='#16232a'/>",
  barba0: "<path d='M33 42Q32 21 50 21Q68 21 67 42L64.5 42Q64 32 58 31H42Q36 32 35.5 42z' fill='#16232a'/>",
  ladoCinza: "<path d='M32.5 43Q28 18 50 18Q73 18 67.5 43L65 37Q62 33 57 28Q46 35 35.5 35z' fill='#8b979e'/>",
  blazer: "<path d='M41 67L50 80 38 100H20L34 70zM59 67L50 80 62 100H80L66 70z' fill='#2f3d45'/><path d='M41 67L50 80 59 67L57 66 50 74 43 66z' fill='#e6ecee'/><path d='M42 70L50 82 58 70 58 100H42z' fill='#e6ecee'/><path d='M34 70L41 67 50 88 44 100zM66 70L59 67 50 88 56 100z' fill='#3d4e58'/>",
  lado: "<path d='M32.5 43Q28 18 50 18Q73 18 67.5 43L65 37Q62 33 57 28Q46 35 35.5 35z' fill='#16232a'/>",
  oculos: "<g fill='none' stroke='#16232a' stroke-width='2'><rect x='36' y='39' width='12' height='8.5' rx='3'/><rect x='52' y='39' width='12' height='8.5' rx='3'/><path d='M48 42H52M36 42L33.5 41M64 42L66.5 41'/></g>",
  topete: "<path d='M32.5 42Q31 30 34 25Q36 15 52 15Q68 15 67.5 42L65 34Q60 30 50 30Q40 30 35 34z' fill='#16232a'/>",
  gravata: "<path d='M41 67L50 78 40 86 34 70zM59 67L50 78 60 86 66 70z' fill='#ffffff'/><path d='M47 77H53L55.5 100H44.5z' fill='#a8433f'/>",
  rente: "<path d='M33 41Q32 21.5 50 21.5Q68 21.5 67 41L65.5 34Q60 28 50 28Q40 28 34.5 34z' fill='#16232a'/>",
  bigode: "<path d='M41 53.5Q46 49.5 50 52Q54 49.5 59 53.5Q54 56 50 54.5Q46 56 41 53.5z' fill='#16232a'/>",
  polo: "<path d='M40 68L50 82 43 86 34 71zM60 68L50 82 57 86 66 71z' fill='#ffffff40'/><path d='M50 82V92' fill='none' stroke='#ffffff40' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/>",
  cav: "<path d='M42 54Q50 49.5 58 54L57.5 60Q55 65 50 65Q45 65 42.5 60zM45.5 55.5Q50 53.5 54.5 55.5Q54 58 50 58Q46 58 45.5 55.5z' fill='#16232a' fill-rule='evenodd'/>",
  cache: "<ellipse cx='33' cy='37' rx='6.4' ry='6.4' fill='#16232a'/><ellipse cx='32.5' cy='28' rx='6.4' ry='6.4' fill='#16232a'/><ellipse cx='38' cy='21' rx='6.4' ry='6.4' fill='#16232a'/><ellipse cx='46' cy='17.5' rx='6.4' ry='6.4' fill='#16232a'/><ellipse cx='55' cy='17.5' rx='6.4' ry='6.4' fill='#16232a'/><ellipse cx='62.5' cy='21.5' rx='6.4' ry='6.4' fill='#16232a'/><ellipse cx='67.5' cy='28.5' rx='6.4' ry='6.4' fill='#16232a'/><ellipse cx='67' cy='37' rx='6.4' ry='6.4' fill='#16232a'/><path d='M33 34Q40 28 50 29Q60 28 67 34L64 22H36z' fill='#16232a'/>",
  afro: "<ellipse cx='50' cy='33' rx='25' ry='22' fill='#16232a'/>",
  afrof: "<path d='M32.6 42Q36 30 50 30Q64 30 67.4 42L68 20H32z' fill='#16232a'/>",
  cacheL: "<ellipse cx='30' cy='36' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='28' cy='46' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='27' cy='56' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='30' cy='65' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='33' cy='26' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='41' cy='19' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='50' cy='17' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='59' cy='19' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='67' cy='26' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='70' cy='36' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='72' cy='46' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='73' cy='56' rx='7.6' ry='7.6' fill='#16232a'/><ellipse cx='70' cy='65' rx='7.6' ry='7.6' fill='#16232a'/>",
  cacheLf: "<path d='M33 36Q38 28 50 28Q62 28 67 36L64 22H36z' fill='#16232a'/>",
  trancaf: "<path d='M32.5 44Q30 20 50 20Q70 20 67.5 44Q64 31 50 25Q36 31 32.5 44z' fill='#16232a'/>",
  tranca: "<path d='M31 40Q26 60 32 80Q36 84 38 78Q34 60 36 44zM69 40Q74 60 68 80Q64 84 62 78Q66 60 64 44z' fill='#16232a'/><path d='M30.5 54L36 57M30.5 63L36 66M31.5 72L37 75M69.5 54L64 57M69.5 63L64 66M68.5 72L63 75' fill='none' stroke='#3d4e58' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/>",
  rabo: "<path d='M64 24Q82 24 78 46Q76 58 70 64Q72 48 66 38z' fill='#16232a'/>",
  rabof: "<path d='M32.5 42Q30 20 50 20Q70 20 67.5 42Q64 30 50 28Q36 30 32.5 42z' fill='#16232a'/>",
  chanelCastanho: "<path d='M50 17Q27 17 28 42L29 60Q36 63 38 58L35 40Q50 38 59 28Q65 34 65 42L62 58Q64 63 71 60L72 42Q73 17 50 17z' fill='#5a3a28'/>",
  longoLoiro: "<path d='M50 17Q27 17 28 45Q28 62 25 70L42 72 40 56Q33 48 35 36Q48 36 58 28Q66 34 65.5 46Q66 54 60 58L58 72 75 70Q72 62 72 45Q73 17 50 17z' fill='#b58a4a'/>",
  lenco: "<path d='M50 17Q25 17 27 46Q27 64 20 76Q36 88 50 82Q64 88 80 76Q73 64 73 46Q75 17 50 17zM50 27Q63 27 63 44Q63 60 50 61Q37 60 37 44Q37 27 50 27z' fill='#7d8f99' fill-rule='evenodd'/>",
  coqueCinza: "<circle cx='50' cy='15' r='8.5' fill='#8b979e'/><path d='M32.5 42Q30 20 50 20Q70 20 67.5 42Q64 30 50 29Q36 30 32.5 42z' fill='#8b979e'/>",
  capaAmarelo: "<path d='M29 36Q29 14 50 14Q71 14 71 36z' fill='#d9a62b'/><rect x='25' y='34' width='50' height='5' rx='2.5' fill='#d9a62b'/><rect x='25' y='37' width='50' height='3' rx='1.5' fill='#8a6512'/><rect x='46.5' y='11.5' width='7' height='23' rx='3' fill='#00000022'/>",
  protec: "<rect x='34.5' y='37.5' width='31' height='10.5' rx='4.5' fill='#5fa8b8'/><rect x='37' y='39.5' width='26' height='3' rx='1.5' fill='#cdeaf0'/><path d='M34.5 42L33 41M65.5 42L67 41' fill='none' stroke='#16232a' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/>",
  capaAzul: "<path d='M29 36Q29 14 50 14Q71 14 71 36z' fill='#3f7fb0'/><rect x='25' y='34' width='50' height='5' rx='2.5' fill='#3f7fb0'/><rect x='25' y='37' width='50' height='3' rx='1.5' fill='#22506f'/><rect x='46.5' y='11.5' width='7' height='23' rx='3' fill='#00000022'/>",
  capaVerde: "<path d='M29 36Q29 14 50 14Q71 14 71 36z' fill='#4f9168'/><rect x='25' y='34' width='50' height='5' rx='2.5' fill='#4f9168'/><rect x='25' y='37' width='50' height='3' rx='1.5' fill='#2c5a3f'/><rect x='46.5' y='11.5' width='7' height='23' rx='3' fill='#00000022'/>",
  capacete_e_cabelo_longo1: "<path d='M29 36Q27 60 25 72L42 74 58 74 75 72Q73 60 71 36z' fill='#16232a'/>",
  abaf: "<path d='M31.5 40Q30 12 50 12Q70 12 68.5 40' fill='none' stroke='#2b3237' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/><rect x='26.5' y='35' width='9' height='16' rx='4' fill='#c8702a'/><rect x='64.5' y='35' width='9' height='16' rx='4' fill='#c8702a'/>",
  headset: "<path d='M32 42Q31 15 50 15Q69 15 68 42' fill='none' stroke='#2b3237' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/><rect x='28.5' y='37' width='7' height='13' rx='3' fill='#2b3237'/><rect x='64.5' y='37' width='7' height='13' rx='3' fill='#2b3237'/><path d='M32 50Q34 58 44 57.5' fill='none' stroke='#2b3237' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/><rect x='43' y='55.6' width='6' height='3.6' rx='1.8' fill='#2b3237'/>",
  touca: "<path d='M31 35Q30 13 50 13Q70 13 69 35z' fill='#dfe7ea'/><rect x='30' y='32' width='40' height='5' rx='2.5' fill='#a9b8c0'/>",
  masc: "<path d='M34 47Q50 43 66 47L64.5 56Q60 63.5 50 63.5Q40 63.5 35.5 56z' fill='#8fb4c4'/><path d='M38 51.5H62M39.5 56H60.5' fill='none' stroke='#6b93a5' stroke-width='1.3' stroke-linecap='round' stroke-linejoin='round'/>",
  jaleco: "<path d='M34 70L42 67 50 84 58 67 66 70 58 100H42z' fill='#b9c7cd'/><path d='M42 67L50 84 58 67 56 66 50 73 44 66z' fill='#22577a'/><path d='M50 84V100' fill='none' stroke='#8fa0a9' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/>",
  bone_para_tras2: "<path d='M31 38Q31 16 50 16Q69 16 69 38Q60 33 50 33Q40 33 31 38z' fill='#a8433f'/>",
  bone_para_tras3: "<path d='M42 33Q50 25 58 33Q50 31.5 42 33z' fill='#e6ecee'/>",
  gorro: "<path d='M32 34Q32 14 50 14Q68 14 68 34z' fill='#37474f'/><rect x='30.5' y='29' width='39' height='8' rx='3' fill='#24323a'/>",
  cracha: "<path d='M40 68L50 88M60 68L50 88' fill='none' stroke='#2bb3a0' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/><rect x='44' y='86' width='12' height='14' rx='1.5' fill='#f1f5f6'/><rect x='46.5' y='89' width='7' height='5' rx='1' fill='#8fa0a9'/>",
  chanel: "<path d='M50 17Q27 17 28 42L29 60Q36 63 38 58L35 40Q50 38 59 28Q65 34 65 42L62 58Q64 63 71 60L72 42Q73 17 50 17z' fill='#16232a'/>",
  raboCastanho: "<path d='M64 24Q82 24 78 46Q76 58 70 64Q72 48 66 38z' fill='#5a3a28'/>",
  rabofCastanho: "<path d='M32.5 42Q30 20 50 20Q70 20 67.5 42Q64 30 50 28Q36 30 32.5 42z' fill='#5a3a28'/>",
  capaVermelho: "<path d='M29 36Q29 14 50 14Q71 14 71 36z' fill='#a8433f'/><rect x='25' y='34' width='50' height='5' rx='2.5' fill='#a8433f'/><rect x='25' y='37' width='50' height='3' rx='1.5' fill='#6b2926'/><rect x='46.5' y='11.5' width='7' height='23' rx='3' fill='#00000022'/>"
};

const desenhosProntos = {};

/* devolve o desenho como imagem de fundo, ou "" se a chave nao existir */
function imagemSilhueta(valor) {
  if (typeof valor !== "string") return "";
  if (Object.hasOwn(desenhosProntos, valor)) return desenhosProntos[valor];
  const [chave, cor] = valor.split(":");
  const item = SILHUETAS.find(([k]) => k === chave);
  if (!item || !Object.hasOwn(CORES_AVATAR, cor)) return "";
  const corpo = item[3].split(" ").map((p) => (p[0] === "#" ? `<path d='M10 104Q12 73 38 69L50 73 62 69Q88 73 90 104z' fill='${p}'/>` : PECAS[p])).join("");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='${CORES_AVATAR[cor][0]}'/>${corpo}</svg>`;
  return (desenhosProntos[valor] = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
}
