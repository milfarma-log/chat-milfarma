# Chat Operacional | LOGDIS

Chat dos setores do armazém com envio e acompanhamento de ordens de reposição.
Site estático no GitHub Pages, com Firebase Authentication e Realtime Database.

Publicado em https://milfarma-log.github.io/chat-milfarma/

## Publicar uma mudança

Envie para a `main`. O GitHub Pages publica em cerca de um minuto e o `sw.js` confere a versão nova a cada abertura. **Não existe número de versão para trocar.**

## Arquivos

| Arquivo | O que faz |
| :-- | :-- |
| `index.html` | Todas as telas e janelas |
| `css/app.css` | Todo o visual. As cores ficam em `:root`, no começo |
| `css/efeitos-avatar.css` | Efeitos do avatar. A lista de nomes fica em `js/avatar.js` |
| `js/util.js` | Textos, datas, ícones, avisos, janelas e confirmação |
| `js/regras.js` | Cargos, setores e **quem pode fazer o quê** (`PERMISSOES`) |
| `js/base.js` | Firebase, estado, presença, derrubada e menu |
| `js/sons.js` | Sons de notificação e volume |
| `js/conversas.js` | Lista de salas, tela de setores, membros e conversas diretas |
| `js/mensagens.js` | Mensagens, anexos, áudio e menção `@ordem` |
| `js/recibos.js` | Enviado, entregue e visto; digitando; excluir mensagem |
| `js/chamado.js` | Chamar atenção: toca e vibra (líder ou acima) |
| `js/ordens.js` | Planilhas, ordens, QR Code e modo mini |
| `js/pessoas.js` | Quem está online: Conversar e Derrubar |
| `js/contas.js` | Gestão de contas e salas |
| `js/historico.js` | Pesquisa e exportação do histórico |
| `js/avatar.js` | Avatar: foto, desenho e efeito |
| `js/silhuetas.js` | Os 40 desenhos prontos de avatar e as cores de fundo |
| `js/entrada.js` | Login, criação de acesso e troca de senha |
| `js/qrcode.js` | Biblioteca qrcode-generator 2.0.4 (MIT, Kazuhiko Arase) |
| `sw.js` | Uso sem internet |
| `manifest.json`, `icones/` | Nome e ícone do app instalado. Não mude o `id`: ele faz quem já instalou receber a atualização |
| `database.rules.json` | Regras do banco. Publicar em Firebase > Realtime Database > Regras |
| `Gerador_Universal-v6.html` | Gerador avulso de códigos de barras e QR |

Os scripts dividem o mesmo escopo e a ordem no fim do `index.html` importa: `entrada.js` é sempre o último.

## Dados

| Nó | Conteúdo |
| :-- | :-- |
| `usuarios/{login}` | `username`, `role`, `setor`, `uid`, `displayName`, `avatarImg`, `silhueta`, `efeito` |
| `salas/{id}` | `name`, `setor`, `turno`, `members`, `dm` (conversa direta), `createdBy`, `createdByRole`, `ultima`, `recibos/{login}` (`entregue`, `visto`, `lidas`), `total` (contador de mensagens), `chamado` (último chamado de atenção) |
| `mensagens_salas/{sala}/{id}` | Mensagens visíveis (o chat lê as últimas 50) |
| `historico_mensagens/{sala}/{id}` | Cópia para a pesquisa; "Limpar conversa" não apaga |
| `online/{login}` | Quem está conectado e em qual sala está digitando |
| `sessoes_derrubadas/{login}` | Última derrubada |
| `tarefas_planilhas/{id}` | Ordens e seus itens |
| `ordens_encerradas/{id}` | Ordens excluídas |

O acesso de cada pessoa é `login@logdis.app` no Authentication. Só entra quem também tem perfil em `usuarios` com o mesmo `uid`.

## Sessão

No computador, a pessoa sai ao fechar ou recarregar a página e depois de 1 hora sem mexer no mouse nem no teclado (`INATIVIDADE_MAX` em `js/base.js`). No celular e no coletor o login fica guardado.

## Senha esquecida

Firebase > Authentication > Usuários, ou a action **LOGDIS trocar senha de usuario** (precisa do secret `FIREBASE_SERVICE_ACCOUNT`).
