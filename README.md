# Chat Operacional — Milfarma

Aplicação web *single-file* (`index.html`) voltada para comunicação operacional e gestão de ordens de reposição/ressuprimento entre **PC/Mesa**, **Líderes**, **Administradores** e **Coletores Android** (com suporte a ecrã dividido via **Modo Mini**).

## 1. Arquitetura e Stack

- **Interface:** HTML5 + CSS3 nativo com variáveis de tema escuro (`--bg: #0e1513`, `--header-bg: #05382c`, `--accent-bright: #10b981`) e layout responsivo (`100dvh`).
- **Backend / Persistência em Tempo Real:** Firebase Realtime Database (SDK compat `10.12.2`) com listeners reativos (`.on("value", ...)`).
- **Leitura de Planilhas:** SheetJS (`xlsx.full.min.js` `0.20.2`) no cliente, sem envio de ficheiros brutos para servidor externo.
- **Offline / PWA:** Registo de `sw.js`, `manifest.json`, `favicon.png.png` e *badges* dinâmicos no `<link rel="icon">` e `document.title`.
- **Segurança de Credenciais:** Hash **SHA-256** via Web Crypto API (`crypto.subtle.digest`) no cliente; sessão ativa em `sessionStorage` e último utilizador de coletor em `localStorage` (nunca em `localStorage` para perfis `pc`, `lider` ou `admin`).

## 2. Modelo de Dados (Firebase Realtime Database)

| Nó | Estrutura principal | Finalidade |
| :--- | :--- | :--- |
| `usuarios/{username}` | `username`, `passHash`, `role`, `createdBy`, `createdAt` | Contas, perfis e auditoria de criação |
| `salas/{roomId}` | `name`, `members.{user}: true`, `createdBy`, `createdAt` | Salas privadas e controlo de acesso |
| `mensagens_salas/{roomId}/{msgId}` | `sender`, `role`, `text`, `time`, `timestamp`, `orderRef`, `fileData/fileName/fileType`, `systemNotice` | Mensagens ao vivo (últimas 100 por sala) |
| `historico_mensagens/{roomId}/{msgId}` | Igual a `mensagens_salas` | Arquivo consultável e exportável em CSV (Admin) |
| `online/{username}` | `username`, `role`, `since` | Presença ativa com `onDisconnect().remove()` |
| `sessoes_derrubadas/{username}` | `kickedAt`, `by` | Encerramento remoto de sessão (Admin) |
| `tarefas_planilhas/{batchId}` | `orderNumber`, `priority`, `title`, `sheetName`, `targetUser`, `status`, `chatRoomId`, `items.{itemId}` | Ordens importadas e estado item a item |
| `ordens_encerradas/{batchId}` | `orderNumber`, `title`, `status: "excluida"`, `deletedBy`, `deletedAt` | Registo de exclusão para refletir no chat |

## 3. Perfis e Permissões

- **Administrador (`admin`):** Acesso total a utilizadores (criar, trocar senha, excluir), salas, derrubar sessões online, limpar sala, pesquisar/exportar histórico CSV, importar planilhas e excluir ordens.
- **Líder (`lider`):** Gestão operacional de salas visíveis e criação de contas restritas (sem elevar a `admin`/`lider`), importação de planilhas e acompanhamento de ordens.
- **PC / Mesa (`pc`):** Importação e envio de planilhas, consulta de ordens e participação no chat.
- **Coletor (`coletor`):** Execução de tarefas atribuídas (ou para `Todos`), conclusão/reabertura de itens, envio de mensagens/fotos/áudios e uso do **Modo Mini**.

## 4. Funcionalidades Principais

### 4.1 Autenticação e Presença
- **Primeiro acesso:** Se `usuarios` estiver vazio, ativa o modo de criação da primeira conta `admin`.
- **Sessão remota:** `listenForKick()` compara `kickedAt` com `loginTimestamp` e força logout/reload quando derrubado.
- **Notificações:** Som configurável via Web Audio API (`Som: ON/OFF`), *Web Notifications* quando a aba está oculta e contador no título/favicon.

### 4.2 Chat, Menções e Multimédia
- **Menções de ordem:** Autocomplete ao digitar `@ordem` e *parser* para `@ordem5223` ou `@ordem5563 id 5839`, gerando cartão clicável (`order-chat-card`) sincronizado com o estado atual da ordem.
- **Anexos e áudio:** Compressão automática de imagens no `<canvas>` (máx. `1024px`, JPEG `0.72`), envio de ficheiros até **2 MB** e gravação de áudio via `MediaRecorder` (até 60s, máx. **1,5 MB**).
- **Respostas rápidas:** Barra superior com motivos operacionais (falta saldo, ressuprimento, lote divergente, sem etiqueta, OK/resolvido).

### 4.3 Importação de Planilhas (`.xlsx` / `.xls`)
- Ignora abas base (`consumo`, `pulmao`, `pulmão`, `base_enderecos_livres`).
- Deteta automaticamente a linha de cabeçalho e mapeia colunas de múltiplos relatórios (`REPRESSADOS`, `QUERY`, `CUBAGEM query`, `QUERY end sem cad`), inferindo o setor pelo prefixo do endereço (`AF`, `RCK`, `PLT`, `PBL`, `PRT`, `CRT`, `VLM`, etc.).
- Limita a **500 itens por lote** ao gravar em `tarefas_planilhas`.
- **Conclusão automática de ordem:** Ao concluir o último item pendente, marca o lote como `concluida` e publica aviso sistémico na sala vinculada.

### 4.4 QR Code Local para Bipagem
- `drawQrMatrix()` gera matriz visual em `<canvas>` sem dependência de API externa, com atalhos para alternar entre endereço (`End.`) e `UA` nos cartões de pulmão/origem.

### 4.5 Responsividade e Modo Mini (Coletor vs. PC)
- **Até `700px` (`max-width: 700px`):** Cabeçalho compacto, gaveta lateral (`Salas`) e suporte ao **Modo Mini** (`body.mini-mode`), que oculta o chat principal e exibe navegação item a item (`Ant.`/`Próx.`), seletor de sala (`#mini-room-select`) e modal rápido de chat (`#mini-chat-modal`).
- **Acima de `700px` (`min-width: 701px`):** Força `display: none !important` em `#mini-toggle-btn`, `#mini-room-select`, `#mini-chat-btn` e `#mini-dock`, além de `syncMiniRoomSelect()` condicionado a `mini-mode && window.innerWidth <= 700`.

## 5. Pontos de Atenção e Limitações Conhecidas

1. **Segurança no cliente:** A autenticação valida `passHash` no frontend contra `usuarios`; para ambientes com requisitos estritos de segurança, recomenda-se migrar para Firebase Auth e regras de DB mais granulares.
2. **Tamanho de payloads em RTDB:** Imagens em base64 e áudios ficam dentro do nó de mensagens; manter os limites de compressão/tamanho evita latência em redes móveis.
3. **Cache de PWA (`sw.js`):** Alterações no `index.html` podem exigir incremento de versão de cache no `sw.js` ou *Unregister* no DevTools para refletir imediatamente nos coletores.
4. **Matriz QR:** O desenho em `<canvas>` usa dispersão determinística visual (não é um codificador Reed-Solomon padrão ISO/IEC 18004), portanto vale validar com o modelo exato de coletor/leitor 2D em produção.

## 6. Como Subir no GitHub

1. Abre o repositório `milfarma-log/chat-milfarma` no GitHub.
2. Clica em **Add file** → **Create new file**.
3. Nomeia o ficheiro como `README.md`, cola o conteúdo acima e faz **Commit changes**.
