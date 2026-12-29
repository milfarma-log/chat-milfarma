/* =========================================================
   LOGDIS - Chat Operacional | perfis, setores e permissoes
   ---------------------------------------------------------
   Camada injetada pelo sw.js. Nao precisa editar o index.html.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- CSS do redesign ---------- */
  if (!document.getElementById("logdis-css")) {
    var link = document.createElement("link");
    link.id = "logdis-css";
    link.rel = "stylesheet";
    link.href = "redesign.css?v=7";
    document.head.appendChild(link);
  }

  /* ---------- matriz de permissoes ---------- */
  var MATRIZ = {
    admin: {
      verTodasSalas: "todas", enviarEmSalaAlheia: true, criarSalas: true,
      criarUsuarios: ["admin", "supervisor", "lider", "pc", "coletor"],
      resetarSenha: true, derrubarUsuario: true, importarOrdens: true,
      excluirOrdem: true, alterarPrioridade: true, verOrdens: "todas",
      concluirItens: true, limparSala: true, historico: "todos"
    },
    supervisor: {
      verTodasSalas: "excetoAdmin", enviarEmSalaAlheia: false, criarSalas: true,
      criarUsuarios: [], resetarSenha: false, derrubarUsuario: true,
      importarOrdens: true, excluirOrdem: true, alterarPrioridade: true,
      verOrdens: "todas", concluirItens: true, limparSala: false,
      historico: "todosExcetoAdmin"
    },
    lider: {
      verTodasSalas: "setor", enviarEmSalaAlheia: false, criarSalas: true,
      criarUsuarios: ["pc", "coletor"], resetarSenha: false, derrubarUsuario: false,
      importarOrdens: true, excluirOrdem: true, alterarPrioridade: true,
      verOrdens: "todas", concluirItens: true, limparSala: false, historico: "setor"
    },
    pc: {
      verTodasSalas: "membro", enviarEmSalaAlheia: false, criarSalas: false,
      criarUsuarios: [], resetarSenha: false, derrubarUsuario: false,
      importarOrdens: true, excluirOrdem: true, alterarPrioridade: true,
      verOrdens: "todas", concluirItens: true, limparSala: false, historico: "nenhum"
    },
    coletor: {
      verTodasSalas: "membro", enviarEmSalaAlheia: false, criarSalas: false,
      criarUsuarios: [], resetarSenha: false, derrubarUsuario: false,
      importarOrdens: false, excluirOrdem: false, alterarPrioridade: false,
      verOrdens: "proprias", concluirItens: true, limparSala: false, historico: "nenhum"
    }
  };

  var CONVERSA = {
    admin: "todos",
    supervisor: "todos",
    lider: ["setor", "lider", "supervisor", "admin"],
    pc: ["setor", "lider", "supervisor", "admin"],
    coletor: ["liderDoSetor"]
  };

  function matriz(perfil) { return MATRIZ[perfil] || MATRIZ.coletor; }

  function normalizaSetor(v) {
    return String(v || "").trim().toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function perfilDoUsuario(nome) {
    try { if (allUsers && allUsers[nome]) return allUsers[nome].role || "coletor"; } catch (e) {}
    return "coletor";
  }

  function setorDoUsuario(nome) {
    try { if (allUsers && allUsers[nome]) return normalizaSetor(allUsers[nome].setor || "geral"); } catch (e) {}
    return "geral";
  }

  function usuarioAtual() { try { return currentUser || null; } catch (e) { return null; } }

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

  function podeVerSala(user, sala) {
    if (!user || !sala) return false;
    var m = matriz(user.role);
    if (m.verTodasSalas === "todas") return true;
    /* membro e criador vem primeiro, igual aos cartoes da home: o supervisor
       precisa ver a sala do admin em que foi colocado */
    if (eMembro(user, sala)) return true;
    if (sala.createdBy === user.username) return true;
    if (m.verTodasSalas === "excetoAdmin") {
      return String(sala.createdByRole || "").toLowerCase() !== "admin";
    }
    if (m.verTodasSalas === "setor") {
      return Boolean(sala.setor) && normalizaSetor(sala.setor) === setorDoUsuario(user.username);
    }
    return false;
  }

  function podeEnviarNaSala(user, sala) {
    if (!user) return false;
    var m = matriz(user.role);
    if (m.enviarEmSalaAlheia) return true;
    if (!sala) return true;
    return eMembro(user, sala) || sala.createdBy === user.username;
  }

  function podeLimparSala(user) { return Boolean(user && matriz(user.role).limparSala); }
  function podeCriarSala(user) { return Boolean(user && matriz(user.role).criarSalas); }
  function podeDerrubar(user) { return Boolean(user && matriz(user.role).derrubarUsuario); }
  function podeCriarUsuario(user, perfil) {
    if (!user) return false;
    var lista = matriz(user.role).criarUsuarios || [];
    return lista.indexOf(perfil) !== -1;
  }

  function podeVerHistorico(user, dono) {
    if (!user) return false;
    var h = matriz(user.role).historico;
    if (h === "todos") return true;
    if (h === "nenhum") return false;
    if (h === "todosExcetoAdmin") return dono ? perfilDoUsuario(dono) !== "admin" : true;
    if (h === "setor") return dono ? setorDoUsuario(dono) === setorDoUsuario(user.username) : true;
    return false;
  }

  function podeIniciarConversa(user, alvo) {
    if (!user || !alvo) return false;
    var regra = CONVERSA[user.role];
    if (regra === "todos") return true;
    var perfilAlvo = alvo.role || perfilDoUsuario(alvo.username);
    if (regra.indexOf("admin") !== -1 && perfilAlvo === "admin") return true;
    if (regra.indexOf("supervisor") !== -1 && perfilAlvo === "supervisor") return true;
    if (regra.indexOf("lider") !== -1 && perfilAlvo === "lider") return true;
    if (regra.indexOf("setor") !== -1) return setorDoUsuario(user.username) === setorDoUsuario(alvo.username);
    if (regra.indexOf("liderDoSetor") !== -1) {
      return perfilAlvo === "lider" && setorDoUsuario(user.username) === setorDoUsuario(alvo.username);
    }
    return false;
  }

  function podeResponder(user, alvo) {
    return Boolean(user && alvo && (podeIniciarConversa(alvo, user) || podeIniciarConversa(user, alvo)));
  }

  /* ---------- toast ---------- */
  function toast(msg, tipo) {
    var box = document.getElementById("logdis-toasts");
    if (!box) {
      box = document.createElement("div");
      box.id = "logdis-toasts";
      document.body.appendChild(box);
    }
    var el = document.createElement("div");
    el.className = "logdis-toast " + (tipo || "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 4000);
  }

  /* ---------- substitui canSeeRoom ---------- */
  if (typeof window.canSeeRoom === "function") {
    window.canSeeRoom = function (sala) {
      var u = usuarioAtual();
      return u ? podeVerSala(u, sala) : false;
    };
  }

  /* ---------- bloqueia envio em sala alheia ---------- */
  var _sendMessage = window.sendMessage;
  if (typeof _sendMessage === "function") {
    window.sendMessage = function (text, attachment, roomId, orderRef) {
      var u = usuarioAtual();
      if (!u) return;
      var alvo = roomId || currentRoomId;
      var sala = (alvo && alvo !== "geral") ? (allRooms[alvo] || null) : null;
      if (!podeEnviarNaSala(u, sala)) {
        toast("Somente leitura nesta sala.", "aviso");
        return;
      }
      return _sendMessage.apply(this, arguments);
    };
  }

  /* ---------- modo somente leitura ---------- */
  function atualizaModoLeitura() {
    var u = usuarioAtual();
    if (!u) return;
    var sala = null;
    try {
      if (currentRoomId !== "geral" && allRooms) sala = allRooms[currentRoomId] || null;
    } catch (e) {}
    document.body.classList.toggle("somente-leitura", !podeEnviarNaSala(u, sala));
  }

  var _selectRoom = window.selectRoom;
  if (typeof _selectRoom === "function") {
    window.selectRoom = function () {
      var r = _selectRoom.apply(this, arguments);
      setTimeout(atualizaModoLeitura, 0);
      return r;
    };
  }

  /* ---------- loginSuccess: ajustes por perfil ---------- */
  var _loginSuccess = window.loginSuccess;
  if (typeof _loginSuccess === "function") {
    window.loginSuccess = function (username, role) {
      var r = _loginSuccess.apply(this, arguments);
      aplicarPermissoesNaTela();
      return r;
    };
  }

  function aplicarPermissoesNaTela() {
    var u = usuarioAtual();
    if (!u) return;
    var m = matriz(u.role);
    var manageBtn = document.getElementById("manage-btn");
    var manageTitle = document.getElementById("manage-title");
    var histTab = document.getElementById("tab-history-btn");
    var clearBtn = document.getElementById("clear-btn");
    var importBtn = document.getElementById("stab-import-btn");
    var delBatch = document.getElementById("delete-batch-btn");
    var prioSel = document.getElementById("active-order-priority");
    var shareBtn = document.getElementById("share-order-chat-btn");
    var userFilterRow = document.getElementById("task-user-filter-row");
    var kickBtn = document.getElementById("online-btn");

    if (manageBtn && (m.criarSalas || m.criarUsuarios.length || m.derrubarUsuario)) {
      manageBtn.style.display = "inline-block";
      manageBtn.textContent = u.role === "admin" ? "Admin" : (u.role === "supervisor" ? "Supervisor" : "Líder");
    }
    if (manageTitle) {
      manageTitle.textContent = u.role === "admin" ? "Painel do Administrador"
        : (u.role === "supervisor" ? "Painel do Supervisor" : "Painel do Líder");
    }
    if (histTab) histTab.style.display = m.historico === "nenhum" ? "none" : "block";
    if (clearBtn) clearBtn.style.display = m.limparSala ? "inline-block" : "none";
    if (importBtn) importBtn.style.display = m.importarOrdens ? "block" : "none";
    if (delBatch) delBatch.style.display = m.excluirOrdem ? "inline-block" : "none";
    if (prioSel) prioSel.style.display = m.alterarPrioridade ? "inline-block" : "none";
    if (shareBtn) shareBtn.style.display = m.importarOrdens ? "inline-block" : "none";
    if (userFilterRow) userFilterRow.style.display = m.importarOrdens ? "grid" : "none";
    if (kickBtn) kickBtn.style.display = "inline-flex";

    atualizaModoLeitura();
  }

  /* ---------- UI: opcao supervisor + campo setor ---------- */
  var SETORES = [
    ["geral", "Geral"], ["ressuprimento", "Ressuprimento"], ["picking", "Picking"],
    ["recebimento", "Recebimento"], ["expedicao", "Expedição"]
  ];

  function montarOpcoesSetor(incluirTodos) {
    var html = incluirTodos ? '<option value="">Setor: todos</option>' : '';
    SETORES.forEach(function (s) {
      html += '<option value="' + s[0] + '">' + s[1] + '</option>';
    });
    if (!incluirTodos) html += '<option value="todos">Todos os setores</option>';
    return html;
  }

  function prepararFormularios() {
    var roleSel = document.getElementById("new-role");
    if (roleSel && !roleSel.querySelector('option[value="supervisor"]')) {
      var opt = document.createElement("option");
      opt.value = "supervisor";
      opt.textContent = "Supervisor";
      roleSel.appendChild(opt);
    }
    if (roleSel && !document.getElementById("new-setor")) {
      var sel = document.createElement("select");
      sel.id = "new-setor";
      sel.title = "Setor do usuário";
      sel.innerHTML = montarOpcoesSetor(false);
      roleSel.parentNode.insertBefore(sel, roleSel.nextSibling);
    }
    var roomName = document.getElementById("new-room-name");
    if (roomName && !document.getElementById("new-room-setor")) {
      var sel2 = document.createElement("select");
      sel2.id = "new-room-setor";
      sel2.title = "Setor da sala";
      sel2.innerHTML = montarOpcoesSetor(true);
      roomName.parentNode.insertBefore(sel2, roomName.nextSibling);
    }
  }

  /* ---------- criacao de usuario com setor ---------- */
  function ligarCriacaoUsuario() {
    var btn = document.getElementById("create-user-btn");
    if (!btn || btn.dataset.logdis) return;
    var novo = btn.cloneNode(true);
    novo.dataset.logdis = "1";
    btn.parentNode.replaceChild(novo, btn);
    novo.addEventListener("click", async function () {
      var u = usuarioAtual();
      var msgEl = document.getElementById("admin-user-msg");
      var username = window.normalizeUser(document.getElementById("new-username").value);
      var pass = document.getElementById("new-password").value;
      var role = document.getElementById("new-role").value;
      var setor = (document.getElementById("new-setor") || {}).value || "geral";
      if (!podeCriarUsuario(u, role)) {
        window.showError(msgEl, "Seu perfil não pode criar contas com este papel.");
        return;
      }
      if (!username || pass.length < 4) {
        window.showError(msgEl, "Utilizador inválido ou palavra-passe menor que 4 caracteres.");
        return;
      }
      if (allUsers[username]) { window.showError(msgEl, "Esse utilizador já existe."); return; }
      var passHash = await window.hashPassword(pass);
      await usersRef.child(username).set({
        username: username, passHash: passHash, role: role, setor: setor,
        createdBy: u.username,
        createdAt: firebase.database.ServerValue.TIMESTAMP
      });
      document.getElementById("new-username").value = "";
      document.getElementById("new-password").value = "";
      window.showError(msgEl, 'Conta "' + username + '" (' + role + ' · ' + setor + ') criada!', true);
    });
  }

  /* ---------- criacao de sala com setor ---------- */
  function ligarCriacaoSala() {
    var btn = document.getElementById("create-room-btn");
    if (!btn || btn.dataset.logdis) return;
    var novo = btn.cloneNode(true);
    novo.dataset.logdis = "1";
    btn.parentNode.replaceChild(novo, btn);
    novo.addEventListener("click", async function () {
      var u = usuarioAtual();
      var msgEl = document.getElementById("admin-room-msg");
      if (!podeCriarSala(u)) return;
      var name = document.getElementById("new-room-name").value.trim();
      var setor = (document.getElementById("new-room-setor") || {}).value || "";
      var checked = Array.prototype.slice.call(
        document.querySelectorAll("#room-participants input:checked")
      ).map(function (i) { return i.value; });
      if (!name || !checked.length) {
        window.showError(msgEl, "Informe um nome e selecione pelo menos 1 participante.");
        return;
      }
      var members = {};
      members[u.username] = true;
      checked.forEach(function (x) { members[x] = true; });
      if (typeof editingRoomId !== "undefined" && editingRoomId) {
        await roomsRef.child(editingRoomId).update({ name: name, members: members, setor: setor });
        window.showError(msgEl, 'Sala "' + name + '" atualizada!', true);
        if (currentRoomId === editingRoomId) {
          currentRoomName = name;
          document.getElementById("current-room-name").textContent = "🔒 " + name;
        }
        window.resetRoomForm();
      } else {
        var ref = roomsRef.push();
        await ref.set({
          name: name, members: members, setor: setor,
          createdBy: u.username, createdByRole: u.role,
          createdAt: firebase.database.ServerValue.TIMESTAMP
        });
        window.resetRoomForm();
        window.showError(msgEl, 'Sala "' + name + '" criada!', true);
      }
    });
  }

  /* ---------- lista de usuarios: mostra setor ---------- */
  var _renderAdminUsers = window.renderAdminUsers;
  if (typeof _renderAdminUsers === "function") {
    window.renderAdminUsers = function () {
      var r = _renderAdminUsers.apply(this, arguments);
      try {
        var linhas = document.querySelectorAll("#users-list .user-row");
        var usuarios = Object.values(allUsers || {});
        linhas.forEach(function (row, i) {
          var u = usuarios[i];
          if (!u || row.querySelector(".logdis-setor")) return;
          var tag = document.createElement("span");
          tag.className = "room-pill logdis-setor";
          tag.textContent = (u.setor || "geral").toUpperCase();
          var alvo = row.firstElementChild;
          if (alvo) alvo.appendChild(tag);
        });
      } catch (e) {}
      return r;
    };
  }

  /* ---------- historico: liberar aba e busca ---------- */
  function ligarHistorico() {
    var histTab = document.getElementById("tab-history-btn");
    if (histTab && !histTab.dataset.logdis) {
      var tabNovo = histTab.cloneNode(true);
      tabNovo.dataset.logdis = "1";
      histTab.parentNode.replaceChild(tabNovo, histTab);
      tabNovo.addEventListener("click", function () {
        var u = usuarioAtual();
        if (!u || matriz(u.role).historico === "nenhum") return;
        document.querySelectorAll("#admin-modal .modal-tab").forEach(function (t) {
          t.classList.remove("active");
        });
        tabNovo.classList.add("active");
        document.getElementById("tab-users").style.display = "none";
        document.getElementById("tab-rooms").style.display = "none";
        document.getElementById("tab-history").style.display = "flex";
      });
    }
    var btn = document.getElementById("hist-search-btn");
    if (btn && !btn.dataset.logdis) {
      var novo = btn.cloneNode(true);
      novo.dataset.logdis = "1";
      btn.parentNode.replaceChild(novo, btn);
      novo.addEventListener("click", async function () {
        var u = usuarioAtual();
        if (!u || matriz(u.role).historico === "nenhum") return;
        var selUser = document.getElementById("hist-user").value;
        var selRoom = document.getElementById("hist-room").value;
        var selDate = document.getElementById("hist-date").value;
        var box = document.getElementById("hist-results");
        var summary = document.getElementById("hist-summary");
        var expBtn = document.getElementById("hist-export-btn");
        box.innerHTML = '<span style="font-size:12px;color:var(--muted);">A carregar...</span>';
        summary.textContent = ""; expBtn.disabled = true;

        var snap = selRoom ? await historyRef.child(selRoom).once("value")
          : await historyRef.once("value");
        var raw = snap.val();
        var collected = [];
        if (raw) {
          var buckets = selRoom ? (function () { var o = {}; o[selRoom] = raw; return o; })() : raw;
          Object.keys(buckets).forEach(function (rid) {
            var msgsObj = buckets[rid];
            if (!msgsObj || typeof msgsObj !== "object") return;
            Object.values(msgsObj).forEach(function (msg) {
              if (!msg || !msg.sender) return;
              if (selUser && msg.sender !== selUser) return;
              if (selDate && window.toIsoDateLocal(msg.timestamp) !== selDate) return;
              if (!podeVerHistorico(u, msg.sender)) return;
              collected.push(Object.assign({}, msg, { roomId: rid, roomName: window.getRoomLabel(rid) }));
            });
          });
        }
        collected.sort(function (a, b) { return (a.timestamp || 0) - (b.timestamp || 0); });
        window.lastHistoryResults = collected;
        box.innerHTML = "";
        if (!collected.length) { summary.textContent = "Nenhuma mensagem encontrada."; return; }
        summary.textContent = collected.length + " mensagem(ns) encontrada(s).";
        expBtn.disabled = false;
        collected.forEach(function (msg) {
          var item = document.createElement("div");
          item.className = "history-item";
          item.innerHTML =
            '<div class="history-meta"><span style="display:flex;align-items:center;gap:6px;">' +
            '<strong style="color:' + window.getUserColor(msg.sender) + ';">' + window.escapeHtml(msg.sender) + '</strong>' +
            '<span class="room-pill">' + window.escapeHtml(msg.roomName) + '</span></span>' +
            '<span>' + window.escapeHtml(window.formatDateTimeBr(msg.timestamp, msg.time)) + '</span></div>' +
            (msg.text ? '<div>' + window.escapeHtml(msg.text) + '</div>' : '');
          box.appendChild(item);
        });
      });
    }
  }

  /* ---------- derrubar usuario (supervisor) ---------- */
  function observarOnline() {
    var lista = document.getElementById("online-modal-list");
    if (!lista || lista.dataset.logdisObs) return;
    lista.dataset.logdisObs = "1";
    var obs = new MutationObserver(function () {
      var u = usuarioAtual();
      if (!u || !podeDerrubar(u)) return;
      lista.querySelectorAll(".user-row").forEach(function (row) {
        if (row.querySelector(".logdis-kick")) return;
        var nomeEl = row.querySelector("strong");
        if (!nomeEl) return;
        var nome = nomeEl.textContent.replace(" (você)", "").trim();
        if (!nome || nome === u.username) return;
        var b = document.createElement("button");
        b.type = "button";
        b.className = "btn-icon danger logdis-kick";
        b.textContent = "Derrubar";
        b.addEventListener("click", async function () {
          if (!confirm('Derrubar "' + nome + '" da sessão online?')) return;
          await kickRef.child(nome).set({ kickedAt: Date.now(), by: u.username });
          await onlineRef.child(nome).remove();
        });
        row.appendChild(b);
      });
    });
    obs.observe(lista, { childList: true, subtree: true });
  }

  /* ---------- inicializacao ---------- */
  function iniciar() {
    prepararFormularios();
    ligarCriacaoUsuario();
    ligarCriacaoSala();
    ligarHistorico();
    observarOnline();
    aplicarPermissoesNaTela();
    setTimeout(function () {
      prepararFormularios();
      ligarCriacaoUsuario();
      ligarCriacaoSala();
      ligarHistorico();
      observarOnline();
      aplicarPermissoesNaTela();
    }, 900);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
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
    podeCriarSala: podeCriarSala,
    podeCriarUsuario: podeCriarUsuario,
    podeDerrubar: podeDerrubar,
    podeIniciarConversa: podeIniciarConversa,
    podeResponder: podeResponder,
    atualizaModoLeitura: atualizaModoLeitura,
    aplicarPermissoesNaTela: aplicarPermissoesNaTela,
    toast: toast
  };
})();
