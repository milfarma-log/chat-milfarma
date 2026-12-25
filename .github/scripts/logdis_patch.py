#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Aplica o patch LOGDIS no index.html de forma idempotente."""
import re
import pathlib

ARQ = pathlib.Path("index.html")
html = ARQ.read_text(encoding="utf-8")
original = html
rel = []

def conta(rotulo, antes, depois):
    rel.append(rotulo + ": " + ("OK" if antes != depois else "sem alteracao"))

# 1) tags do redesign e das permissoes
antes = html
if "permissoes.js" not in html:
    html = html.replace("</head>", '  <link rel="stylesheet" href="redesign.css?v=1">\n</head>', 1)
    html = html.replace("</body>", '  <script src="permissoes.js?v=1"></script>\n</body>', 1)
conta("tags", antes, html)

# 2) opcao supervisor no select de perfil
antes = html
if 'value="supervisor"' not in html:
    m = re.search(r'(<select id="new-role">)(.*?)(</select>)', html, flags=re.S)
    if m:
        html = html[:m.end(2)] + '\n          <option value="supervisor">Supervisor</option>\n        ' + html[m.end(2):]
conta("perfil supervisor", antes, html)

# 3) campo setor no cadastro de usuario
antes = html
if 'id="new-setor"' not in html:
    m = re.search(r'<select id="new-role">.*?</select>', html, flags=re.S)
    if m:
        campo = (
            '\n        <select id="new-setor" title="Setor do usuario">'
            '<option value="geral">Setor: Geral</option>'
            '<option value="ressuprimento">Ressuprimento</option>'
            '<option value="picking">Picking</option>'
            '<option value="recebimento">Recebimento</option>'
            '<option value="expedicao">Expedicao</option>'
            '<option value="todos">Todos os setores (supervisor)</option>'
            '</select>'
        )
        html = html[:m.end()] + campo + html[m.end():]
conta("campo setor", antes, html)

# 4) gravar setor ao criar usuario
antes = html
if 'document.getElementById("new-setor")' not in html:
    m = re.search(r'(usersRef\.child\(username\)\.set\(\{)(.*?)(\}\))', html, flags=re.S)
    if m:
        html = (
            html[:m.end(2)]
            + '\n          setor: (document.getElementById("new-setor") || {}).value || "geral",'
            + html[m.end(2):]
        )
conta("setor no usuario", antes, html)

# 5) campo setor na criacao de sala
antes = html
if 'id="new-room-setor"' not in html:
    m = re.search(r'<input type="text" id="new-room-name"[^>]*>', html)
    if m:
        campo = (
            '\n        <select id="new-room-setor" title="Setor da sala">'
            '<option value="">Setor: todos</option>'
            '<option value="ressuprimento">Ressuprimento</option>'
            '<option value="picking">Picking</option>'
            '<option value="recebimento">Recebimento</option>'
            '<option value="expedicao">Expedicao</option>'
            '</select>'
        )
        html = html[:m.end()] + campo + html[m.end():]
conta("campo setor da sala", antes, html)

# 6) gravar setor na sala nova
antes = html
if 'document.getElementById("new-room-setor")' not in html:
    m = re.search(r'(newRoomRef\.set\(\{)(.*?)(\}\))', html, flags=re.S)
    if m:
        html = (
            html[:m.end(2)]
            + '\n          setor: (document.getElementById("new-room-setor") || {}).value || "",'
            + html[m.end(2):]
        )
conta("setor na sala", antes, html)

# 7) loginSuccess: reconhecer supervisor
antes = html
html = html.replace(
    'const isAdmin = role === "admin";',
    'const isAdmin = role === "admin";\n      const isSupervisor = role === "supervisor";',
)
html = html.replace(
    'const canManage = isAdmin || isLeader;',
    'const canManage = isAdmin || isLeader || isSupervisor;',
)
html = html.replace(
    'const canImport = isAdmin || isLeader || role === "pc";',
    'const canImport = isAdmin || isLeader || isSupervisor || role === "pc";',
)
html = html.replace(
    'manageBtn.textContent = isAdmin ? "Admin" : "Líder";',
    'manageBtn.textContent = isAdmin ? "Admin" : (isSupervisor ? "Supervisor" : "Líder");',
)
conta("supervisor no login", antes, html)

# 8) css do selo supervisor
antes = html
if '.role-tag.supervisor' not in html:
    html = html.replace(
        '.role-tag.lider { background: var(--leader-badge); color: #062033; }',
        '.role-tag.lider { background: var(--leader-badge); color: #062033; }\n    .role-tag.supervisor { background: #7c3aed; color: #fff; }',
    )
conta("css supervisor", antes, html)

if html != original:
    ARQ.write_text(html, encoding="utf-8")

for linha in rel:
    print(linha)
print("alterado" if html != original else "sem alteracoes")
