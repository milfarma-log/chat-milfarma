/* =========================================================
   LOGDIS | Membros da sala (estilo grupo do WhatsApp)
   Clicar no nome da sala no topo do chat abre um painel com a
   lista de membros; admin, supervisor e lider podem remover.
   ========================================================= */
(function () {
  "use strict";

  var VERDE = "#39ff9c";
  var CORES = {
    admin: "#f5c542",
    supervisor: "#a78bfa",
    lider: "#38bdf8",
    pc: "#22d3ee",
    coletor: "#39ff9c"
  };

  var salaAtualId = null;
  var sala = null;
  var listenerSala = null;
  var assinadoUsuarios = false;
  var aberto = false;

  function db() {
    try {
      if (typeof firebase !== "undefined" && firebase.database) return firebase.database();
    } catch (e) {}
    return null;
  }

  function refSalas() {
    try { if (window.roomsRef) return window.roomsRef; } catch (e) {}
    try { if (typeof roomsRef !== "undefined" && roomsRef) return roomsRef; } catch (e) {}
    var d = db();
    return d ? d.ref("salas") : null;
  }

  function refUsuarios() {
    try { if (window.usersRef) return window.usersRef; } catch (e) {}
    try { if (typeof usersRef !== "undefined" && usersRef) return usersRef; } catch (e) {}
    var d = db();
    return d ? d.ref("usuarios") : null;
  }

  function usuarioAtual() {
    try {
      if (window.currentUser) return window.currentUser;
      if (typeof currentUser !== "undefined" && currentUser) return currentUser;
    } catch (e) {}
    return null;
  }

  function podeGerenciar() {
    var u = usuarioAtual();
    if (!u) return false;
    var r = String(u.role || "").toLowerCase();
    return r === "admin" || r === "supervisor" || r === "lider";
  }

  function usuarios() {
    try { if (window.allUsers) return window.allUsers; } catch (e) {}
    try { if (typeof allUsers !== "undefined" && allUsers) return allUsers; } catch (e) {}
    return {};
  }

  function idSala() {
    try { if (window.currentRoomId) return window.currentRoomId; } catch (e) {}
    try { if (typeof currentRoomId !== "undefined" && currentRoomId) return currentRoomId; } catch (e) {}
    return "geral";
  }

  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function escapar(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function estilos() {
    if (document.getElementById("grupo-css")) return;
    var st = document.createElement("style");
    st.id = "grupo-css";
    st.textContent = [
      "#current-room-name{cursor:pointer;}",
      "#current-room-name:hover{text-decoration:underline;}",
      ".grupo-back{position:fixed;inset:0;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(3,8,7,.72);backdrop-filter:blur(4px);z-index:770;}",
      ".grupo-back.open{display:flex;}",
      ".grupo-modal{width:min(430px,100%);max-height:86dvh;display:flex;flex-direction:column;background:linear-gradient(180deg,#131f1d,#0d1615);border:1px solid rgba(255,255,255,.09);border-top:3px solid " + VERDE + ";border-radius:16px;box-shadow:0 24px 60px rgba(0,0,0,.55);overflow:hidden;}",
      ".grupo-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 16px;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.03);}",
      ".grupo-head strong{display:block;font-size:14px;color:" + VERDE + ";}",
      ".grupo-head span{display:block;font-size:11.5px;color:#86a39b;margin-top:2px;}",
      ".grupo-x{width:30px;height:30px;border-radius:9px;background:transparent;border:1px solid rgba(255,255,255,.12);color:" + VERDE + ";font-size:17px;line-height:1;cursor:pointer;flex-shrink:0;}",
      ".grupo-corpo{padding:12px 14px 14px;display:flex;flex-direction:column;gap:10px;overflow:hidden;}",
      "#grupo-busca{height:40px;border-radius:11px;background:rgba(6,12,11,.75);border:1px solid rgba(57,255,156,.35);color:" + VERDE + ";padding:0 12px;font-size:13.5px;outline:none;}",
      "#grupo-busca::placeholder{color:rgba(57,255,156,.5);}",
      "#grupo-lista{overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding-right:2px;}",
      ".grupo-membro{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid rgba(57,255,156,.18);border-radius:10px;background:rgba(57,255,156,.04);}",
      ".grupo-dot{width:8px;height:8px;border-radius:50%;flex:0 0 8px;}",
      ".grupo-quem{display:flex;flex-direction:column;min-width:0;flex:1;}",
      ".grupo-quem strong{font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".grupo-quem span{font-size:10.5px;color:#86a39b;text-transform:uppercase;letter-spacing:.3px;}",
      ".grupo-remover{border:1px solid " + VERDE + ";background:transparent;color:" + VERDE + ";font-size:11px;font-weight:700;border-radius:8px;padding:5px 9px;cursor:pointer;flex-shrink:0;}",
      ".grupo-remover:hover{border-color:#ff6b6b;color:#ff6b6b;}",
      ".grupo-voce{font-size:10.5px;color:#86a39b;}",
      ".grupo-vazio{font-size:12.5px;color:#86a39b;text-align:center;padding:16px;}"
    ].join("");
    document.head.appendChild(st);
  }

  function montarModal() {
    if (document.getElementById("grupo-back")) return;
    var back = document.createElement("div");
    back.id = "grupo-back";
    back.className = "grupo-back";
    back.innerHTML =
      '<div class="grupo-modal" role="dialog" aria-modal="true">' +
        '<div class="grupo-head">' +
          '<div><strong id="grupo-nome">Sala</strong><span id="grupo-qtd"></span></div>' +
          '<button type="button" class="grupo-x" aria-label="Fechar">&times;</button>' +
        '</div>' +
        '<div class="grupo-corpo">' +
          '<input type="text" id="grupo-busca" placeholder="Buscar membro..." autocomplete="off">' +
          '<div id="grupo-lista"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(back);

    back.addEventListener("click", function (e) { if (e.target === back) fechar(); });
    back.querySelector(".grupo-x").addEventListener("click", fechar);
    back.querySelector("#grupo-busca").addEventListener("input", render);
  }

  function render() {
    var lista = document.getElementById("grupo-lista");
    var nomeEl = document.getElementById("grupo-nome");
    var qtdEl = document.getElementById("grupo-qtd");
    if (!lista || !nomeEl || !qtdEl) return;

    if (salaAtualId === "geral") {
      nomeEl.textContent = "# Geral";
      qtdEl.textContent = "Sala aberta a todos";
      lista.innerHTML = '<div class="grupo-vazio">A sala Geral é aberta a todos os utilizadores.</div>';
      return;
    }

    if (!sala) {
      nomeEl.textContent = "Sala";
      qtdEl.textContent = "";
      lista.innerHTML = '<div class="grupo-vazio">Sala não encontrada.</div>';
      return;
    }

    nomeEl.textContent = sala.name || "Sala";
    var membros = sala.members ? Object.keys(sala.members) : [];
    qtdEl.textContent = membros.length + (membros.length === 1 ? " membro" : " membros");

    var eu = usuarioAtual() ? String(usuarioAtual().username || "").toLowerCase() : "";
    var g = usuarios();
    var busca = norm((document.getElementById("grupo-busca") || {}).value || "");

    var linhas = membros.map(function (nome) {
      var u = g[nome] || {};
      return {
        nome: nome,
        exib: String(u.displayName || u.nomeExibicao || "").trim() || nome,
        role: String(u.role || "").toLowerCase()
      };
    }).filter(function (m) {
      if (!busca) return true;
      return norm(m.exib + " " + m.nome).indexOf(busca) !== -1;
    }).sort(function (a, b) {
      return a.exib.localeCompare(b.exib, "pt-BR");
    });

    if (!linhas.length) {
      lista.innerHTML = '<div class="grupo-vazio">' + (busca ? "Nenhum membro encontrado." : "Esta sala ainda não tem membros.") + '</div>';
      return;
    }

    var html = "";
    var podeRemover = podeGerenciar();

    linhas.forEach(function (m) {
      var cor = CORES[m.role] || "#7f9d95";
      var souEu = String(m.nome).toLowerCase() === eu;
      html += '<div class="grupo-membro">' +
        '<span class="grupo-dot" style="background:' + cor + ';box-shadow:0 0 8px ' + cor + ';"></span>' +
        '<div class="grupo-quem">' +
          '<strong style="color:' + cor + ';">' + escapar(m.exib) + (souEu ? " (você)" : "") + '</strong>' +
          '<span>' + escapar(m.role || "") + '</span>' +
        '</div>' +
        (podeRemover && !souEu
          ? '<button type="button" class="grupo-remover" data-nome="' + escapar(m.nome) + '">Remover</button>'
          : (souEu ? '<span class="grupo-voce">você</span>' : "")) +
      '</div>';
    });

    lista.innerHTML = html;

    Array.prototype.slice.call(lista.querySelectorAll(".grupo-remover")).forEach(function (b) {
      b.addEventListener("click", function () {
        var nome = b.getAttribute("data-nome");
        if (!nome || !salaAtualId) return;
        if (!confirm('Remover "' + nome + '" da sala ' + (sala.name || "") + '?')) return;
        var ref = refSalas();
        if (!ref) return;
        ref.child(salaAtualId).child("members").child(nome).remove().then(function () {
          render();
        }).catch(function () {
          alert("Não foi possível remover o membro.");
        });
      });
    });
  }

  function abrir() {
    montarModal();
    salaAtualId = idSala();
    sala = null;
    var back = document.getElementById("grupo-back");
    if (!back) return;
    back.classList.add("open");
    aberto = true;
    render();

    if (salaAtualId && salaAtualId !== "geral") {
      var ref = refSalas();
      if (ref) {
        listenerSala = ref.child(salaAtualId).on("value", function (snap) {
          sala = snap.val();
          render();
        });
      }
    }
  }

  function fechar() {
    var back = document.getElementById("grupo-back");
    if (back) back.classList.remove("open");
    aberto = false;
    var ref = refSalas();
    if (ref && salaAtualId && salaAtualId !== "geral") {
      try { ref.child(salaAtualId).off("value", listenerSala); } catch (e) {}
    }
    listenerSala = null;
    salaAtualId = null;
    sala = null;
  }

  function assinarUsuarios() {
    if (assinadoUsuarios) return;
    try { if (!currentUser) return; } catch (e) { return; }
    var ref = refUsuarios();
    if (!ref) return;
    assinadoUsuarios = true;
    try {
      ref.on("value", function () {
        if (aberto) render();
      });
    } catch (e) { assinadoUsuarios = false; }
  }

  function tornarClicavel() {
    var el = document.getElementById("current-room-name");
    if (!el || el.dataset.grupoOk === "1") return;
    el.dataset.grupoOk = "1";
    el.title = "Ver membros da sala";
    el.addEventListener("click", abrir);
  }

  function ciclo() {
    estilos();
    montarModal();
    tornarClicavel();
    assinarUsuarios();
  }

  function iniciar() {
    ciclo();
    setInterval(ciclo, 1000);
  }

  window.LOGDIS = window.LOGDIS || {};
  window.LOGDIS.abrirMembrosDaSala = abrir;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
