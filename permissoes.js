/* =========================================================
   LOGDIS - Chat Operacional | perfis, setores e permissoes
   ---------------------------------------------------------
   Como usar: adicionar UMA linha no index.html, logo antes
   de </body>, depois do <script> principal:
       <script src="permissoes.js"></script>
   Este arquivo carrega tambem o redesign.css.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- CSS do redesign (injetado aqui para nao
     precisar mexer no <head> do index.html) ---------- */
  if (!document.getElementById("logdis-css")) {
    var link = document.createElement("link");
    link.id = "logdis-css";
    link.rel = "stylesheet";
    link.href = "redesign.css?v=1";
    document.head.appendChild(link);
  }

  /* ---------- matriz de permissoes ----------
     verTodasSalas:  "todas" | "excetoAdmin" | "setor" | "membro"
     verOrdens:      "todas" | "proprias"
     historico:      "todos" | "todosExcetoAdmin" | "setor" | "nenhum
  */
  var MATRIZ = {
    admin: {
      verTodasSalas: "todas",
      enviarEmSalaAlheia: true,
      criarSalas: true,
      criarUsuarios: ["admin", "supervisor", "lider", "pc", "coletor"],
      resetarSenha: true,
      derrubarUsuario: true,
      importarOrdens: true,
      excluirOrdem: true,
      alterarPrioridade: true,
      verOrdens: "todas",
      concluirItens: true,
      limparSala: true,
      historico: "todos"
    },
    supervisor: {
      verTodasSalas: "excetoAdmin",
      enviarEmSalaAlheia: false,
      criarSalas: true,
      criarUsuarios: [],
      resetarSenha: false,
      derrubarUsuario: true,
      importarOrdens: true,
      excluirOrdem: true,
      alterarPrioridade: true,
      verOrdens: "todas",
      concluirItens: true,
      limparSala: false,
      historico: "todosExcetoAdmin"
    },
    lider: {
      verTodasSalas: "setor",
      enviarEmSalaAlheia: false,
      criarSalas: true,
      criarUsuarios: ["pc", "coletor"],
      resetarSenha: false,
      derrubarUsuario: false,
      importarOrdens: true,
      excluirOrdem: true,
      alterarPrioridade: true,
      verOrdens: "todas",
      concluirItens: true,
      limparSala: false,
      historico: "setor"
    },
    pc: {
      verTodasSalas: "membro",
      enviarEmSalaAlheia: false,
      criarSalas: false,
      criarUsuarios: [],
      resetarSenha: false,
      derrubarUsuario: false,
      importarOrdens: true,
      excluirOrdem: true,
      alterarPrioridade: true,
      verOrdens: "todas",
      concluirItens: true,
      limparSala: false,
      historico: "nenhum"
    },
    coletor: {
      verTodasSalas: "membro",
      enviarEmSalaAlheia: false,
      criarSalas: false,
      criarUsuarios: [],
      resetarSenha: false,
      derrubarUsuario: false,
      importarOrdens: false,
      excluirOrdem: false,
      alterarPrioridade: false,
      verOrdens: "proprias",
      concluirItens: true,
      limparSala: false,
      historico: "nenhum"
    }
  };

  /* Quem pode INICIAR conversa com quem (regra por perfil). */
  var CONVERSA = {
    admin: "todos",
    supervisor: "todos",
    lider: ["setor", "lider", "supervisor", "admin"],
    pc: ["setor", "lider", "supervisor", "admin"],
    coletor: ["liderDoSetor"]
  };

  function matriz(perfil) {
    return MATRIZ[perfil] || MATRIZ.coletor;
  }

  function normalizaSetor(v) {
    return String(v || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function perfilDoUsuario(nome) {
    try {
      if (typeof allUsers !== "undefined" && allUsers && allUsers[nome]) {
        return allUsers[nome].role || "coletor";
      }
    } catch (e) {}
    return "coletor";
  }

  function setorDoUsuario(nome) {
    try {
      if (typeof allUsers !== "undefined" && allUsers && allUsers[nome]) {
        return normalizaSetor(allUsers[nome].setor || "geral");
      }
    } catch (e) {}
    return "geral";
  }

  function usuarioAtual() {
    try {
      if (typeof currentUser !== "undefined" && currentUser) return currentUser;
    } catch (e) {}
    return null;
  }

  /* Sala "do admin" = criada por alguem com perfil admin. */
  function salaDoAdmin(sala) {
    if (!sala) return false;
    if (sala.createdByRole === "admin") return true;
    if (sala.createdBy && perfilDoUsuario(sala.createdBy) === "admin") return true;
    return false;
  }

  function eMembro(user, sala) {
    if (!user || !sala) return false;
    return Boolean(sala.members && sala.members[user.username]);
  }

  /* ---------- regras de leitura de sala ---------- */
  function podeVerSala(user, sala) {
    if (!user || !sala) return false;
    var m = matriz(user.role);
    if (m.verTodasSalas === "todas") return true;
    if (m.verTodasSalas === "excetoAdmin") return !salaDoAdmin(sala);
    if (eMembro(user, sala)) return true;
    if (sala.createdBy === user.username) return true;
    if (m.verTodasSalas === "setor") {
      return Boolean(sala.setor) && normalizaSetor(sala.setor) === setorDoUsuario(user.username);
    }
    return false;
  }

  /* ---------- regras de escrita em sala ---------- */
  function podeEnviarNaSala(user, sala) {
    if (!user) return false;
    var m = matriz(user.role);
    if (m.enviarEmSalaAlheia) return true;
    if (!sala) return true; /* sala "geral" sem registro */
    return eMembro(user, sala) || sala.createdBy === user.username;
  }

  function podeLimparSala(user) {
    return Boolean(user && matriz(user.role).limparSala);
  }

  /* ---------- historico ---------- */
  function podeVerHistorico(user, donoDaMensagem) {
    if (!user) return false;
    var h = matriz(user.role).historico;
    if (h === "todos") return true;
    if (h === "nenhum") return false;
    if (h === "todosExcetoAdmin") {
      return donoDaMensagem ? perfilDoUsuario(donoDaMensagem) !== "admin" : true;
    }
    if (h === "setor") {
      return donoDaMensagem
        ? setorDoUsuario(donoDaMensagem) === setorDoUsuario(user.username)
        : true;
    }
    return false;
  }

  /* ---------- ordens ---------- */
  function podeVerOrdens(user) {
    return Boolean(user && matriz(user.role).verOrdens === "todas");
  }

  function podeImportarOrdens(user) {
    return Boolean(user && matriz(user.role).importarOrdens);
  }

  function podeExcluirOrdem(user) {
    return Boolean(user && matriz(user.role).excluirOrdem);
  }

  function podeAlterarPrioridade(user) {
    return Boolean(user && matriz(user.role).alterarPrioridade);
  }

  /* ---------- administracao ---------- */
  function podeCriarSala(user) {
    return Boolean(user && matriz(user.role).criarSalas);
  }

  function podeCriarUsuario(user, perfilAlvo) {
    if (!user) return false;
    var lista = matriz(user.role).criarUsuarios || [];
    return lista.indexOf(perfilAlvo) !== -1;
  }

  function podeDerrubar(user) {
    return Boolean(user && matriz(user.role).derrubarUsuario);
  }

  function podeResetarSenha(user) {
    return Boolean(user && matriz(user.role).resetarSenha);
  }

  /* ---------- conversa direta: quem inicia com quem ---------- */
  function podeIniciarConversa(user, alvo) {
    if (!user || !alvo) return false;
    var regra = CONVERSA[user.role];
    if (regra === "todos") return true;
    var perfilAlvo = alvo.role || perfilDoUsuario(alvo.username);
    if (regra.indexOf("admin") !== -1 && perfilAlvo === "admin") return true;
    if (regra.indexOf("supervisor") !== -1 && perfilAlvo === "supervisor") return true;
    if (regra.indexOf("lider") !== -1 && perfilAlvo === "lider") return true;
    if (regra.indexOf("setor") !== -1) {
      return setorDoUsuario(user.username) === setorDoUsuario(alvo.username);
    }
    if (regra.indexOf("liderDoSetor") !== -1) {
      return perfilAlvo === "lider" && setorDoUsuario(user.username) === setorDoUsuario(alvo.username);
    }
    return false;
  }

  /* Resposta: quem foi chamado responde, mesmo sem poder iniciar. */
  function podeResponder(user, alvo) {
    if (!user || !alvo) return false;
    return podeIniciarConversa(alvo, user) || podeIniciarConversa(user, alvo);
  }

  /* ---------- ligacao com o app atual ---------- */
  /* Substitui a checagem global de visibilidade de sala, se existir. */
  if (typeof window.canSeeRoom === "function") {
    window.canSeeRoom = function (sala) {
      var u = usuarioAtual();
      if (!u) return false;
      return podeVerSala(u, sala);
    };
  }

  /* Marca o corpo quando a sala atual e somente leitura, para o CSS
     esconder a barra de entrada e mostrar o selo. */
  function atualizaModoLeitura() {
    var u = usuarioAtual();
    if (!u) return;
    var sala = null;
    try {
      if (typeof currentRoomId !== "undefined" && currentRoomId !== "geral" && typeof allRooms !== "undefined") {
        sala = allRooms[currentRoomId] || null;
      }
    } catch (e) {}
    var pode = podeEnviarNaSala(u, sala);
    document.body.classList.toggle("somente-leitura", !pode);
  }

  var _selectRoom = window.selectRoom;
  if (typeof _selectRoom === "function") {
    window.selectRoom = function (id, nome) {
      var r = _selectRoom.apply(this, arguments);
      setTimeout(atualizaModoLeitura, 0);
      return r;
    };
  }

  /* ---------- API publica ---------- */
  window.LOGDIS = {
    matriz: MATRIZ,
    perfis: ["admin", "supervisor", "lider", "pc", "coletor"],
    perfilDoUsuario: perfilDoUsuario,
    setorDoUsuario: setorDoUsuario,
    salaDoAdmin: salaDoAdmin,
    podeVerSala: podeVerSala,
    podeEnviarNaSala: podeEnviarNaSala,
    podeLimparSala: podeLimparSala,
    podeVerHistorico: podeVerHistorico,
    podeVerOrdens: podeVerOrdens,
    podeImportarOrdens: podeImportarOrdens,
    podeExcluirOrdem: podeExcluirOrdem,
    podeAlterarPrioridade: podeAlterarPrioridade,
    podeCriarSala: podeCriarSala,
    podeCriarUsuario: podeCriarUsuario,
    podeDerrubar: podeDerrubar,
    podeResetarSenha: podeResetarSenha,
    podeIniciarConversa: podeIniciarConversa,
    podeResponder: podeResponder,
    atualizaModoLeitura: atualizaModoLeitura
  };

  document.addEventListener("DOMContentLoaded", atualizaModoLeitura);
  setTimeout(atualizaModoLeitura, 800);
})();
