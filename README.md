# Chat Operacional | LOGDIS

Chat dos setores do armazém, com ordens de reposição enviadas a partir de planilha e executadas no coletor.

Site: https://milfarma-log.github.io/chat-milfarma/

É um site estático no GitHub Pages, em HTML, CSS e JavaScript puros, sem etapa de build. Login e dados ficam no Firebase (Authentication e Realtime Database, projeto `app-de-mensagens-8e0e0`).

## O que tem

- **Conversas:** salas por setor e conversas diretas, com áudio, contador de não lidas, aviso de quem está digitando e recibos de enviado, entregue e visto.
- **Ordens:** importação de Excel, prioridade, acompanhamento item a item, QR Code de endereço e UA, e menção no chat com `@ordem1234`.
- **Chamar atenção:** faz o aparelho da equipe tocar e vibrar.
- **Gestão:** contas, salas, histórico com exportação em CSV, quem está online e derrubar sessão.
- **Modo mini:** tela reduzida para o coletor com a tela dividida. Abre pelo menu ou por `?mini=1`.
- **Personalização:** foto ou silhueta com efeito no avatar, som e volume da notificação.

## Quem pode o quê

Definido em `PERMISSOES`, no `js/regras.js`.

| | Administrador | Supervisor | Líder | PC / Mesa | Coletor |
| :-- | :-: | :-: | :-: | :-: | :-: |
| Salas que vê | todas | as que participa, as de setor e as não criadas por administrador, menos as restritas | as que participa e as do seu setor, menos as restritas | as que participa | as que participa |
| Criar, editar e excluir salas | sim | sim | sim | | |
| Escolher membros da sala | sim | sim | só ao criar ou editar a sala | | |
| Remover membro da sala | sim | sim | sim | | |
| Marcar sala como restrita | sim | | | | |
| Criar contas | todos os cargos | Líder, PC e Coletor | PC e Coletor | | |
| Editar contas e exigir senha nova | sim | menos administradores | só o nome e a senha, de PC e Coletor do seu setor | | |
| Excluir contas | sim | | | | |
| Iniciar conversa direta | sim | sim | sim | | |
| Chamar atenção | sim | sim | sim | | |
| Usar foto no avatar | sim | sim | sim | | |
| Derrubar do chat | sim | menos administradores | | | |
| Enviar ordens | sim | sim | sim | sim | |
| Excluir ordens | sim | sim | sim | só as que criou | |
| Excluir mensagem dos outros | sim | | | | |
| Limpar conversa da sala | sim | | | | |
| Pesquisar o histórico | tudo | menos mensagens de administradores | só autores do seu setor | | |

- Cada pessoa pode excluir as próprias mensagens.
- Conversa direta só aparece para as duas pessoas, e qualquer uma delas pode encerrar.
- **Planilhas** aparece para administrador, supervisor e quem é do Ressuprimento. O coletor só vê as ordens dele ou enviadas para todos.
- Administrador não conta como membro da sala, nem no "visto por 1/4".

### O que o banco garante

`database.rules.json` repete a tabela acima no servidor. Quem mudar cargos ou permissões em `js/regras.js` precisa mudar também as regras e publicá-las.

- **Mensagens:** só lê a conversa quem é membro ou tem alcance pelo cargo. Conversa direta, só as duas pessoas, nem o administrador.
- **Histórico:** só administrador, supervisor e líder, sala por sala. Ninguém altera, e só dá para apagar o que passou de 3 meses. A exceção é a conversa direta: encerrar apaga o histórico dela.
- **Envio:** cada um só envia no próprio nome, com o próprio cargo e a hora do servidor.
- **Ordens:** o coletor só marca itens das ordens dele ou enviadas para todos. PC / Mesa muda e conclui qualquer ordem, mas só exclui as que criou.

Continuam visíveis para qualquer login ativo, por fora da tela: o cadastro das pessoas (`usuarios`), quem está online, as ordens e a ficha das salas (`salas`: nome, membros, recibos e contadores, inclusive quem conversa com quem nas diretas). O conteúdo das conversas não. O filtro do histórico por **autor** (líder só vê autores do seu setor, supervisor não vê administradores) também é só da tela.

## Mexer no código

### Publicar

Envie para a `main`. O GitHub Pages publica em cerca de um minuto e não há número de versão para trocar: o `sw.js` busca a versão nova a cada abertura. Quem está com o chat aberto precisa recarregar.

As regras do banco **não** vão junto. Publique em Firebase > Realtime Database > Regras, colando o `database.rules.json`.

### Testar no computador

```
python3 -m http.server 8000
```

Abra http://localhost:8000. **Atenção:** a cópia local usa o mesmo banco do site publicado.

### Arquivos

| Arquivo | O que faz |
| :-- | :-- |
| `index.html` | Todas as telas e janelas |
| `css/app.css` | Todo o visual. As cores ficam em `:root`, no começo |
| `css/efeitos-avatar.css` | Desenho dos efeitos do avatar |
| `js/util.js` | Textos, datas, ícones, avisos, janelas, abas, confirmação e redução de imagem |
| `js/regras.js` | Cargos, setores e permissões |
| `js/base.js` | Firebase, estado compartilhado, entrada no aplicativo, presença, inatividade, menu e notificações |
| `js/sons.js` | Sons de notificação e volume |
| `js/silhuetas.js` | As 40 silhuetas e as 8 cores de fundo |
| `js/avatar.js` | Avatar: foto, silhueta e lista de efeitos |
| `js/conversas.js` | Lista de salas, tela de setores, membros e conversa direta |
| `js/mensagens.js` | Leitura e envio de mensagens, anexos, áudio e chat do modo mini |
| `js/recibos.js` | Recibos, não lidas, digitando e excluir mensagem |
| `js/chamado.js` | Chamar atenção |
| `js/ordens.js` | Importação, ordens, cartão no chat, QR Code e modo mini |
| `js/pessoas.js` | Quem está online, Conversar e Derrubar |
| `js/contas.js` | Gestão de contas e salas |
| `js/historico.js` | Pesquisa e exportação do histórico |
| `js/privacidade.js` | Aviso de privacidade e limpeza do que passou de 3 meses |
| `js/entrada.js` | Login, criação de acesso e troca da própria senha |
| `js/qrcode.js` | Biblioteca qrcode-generator 2.0.4 (MIT, Kazuhiko Arase) |
| `sw.js` | Abre o chat sem internet e trata o toque nas notificações |
| `manifest.json`, `icones/` | Nome e ícone do aplicativo instalado |
| `fontes/` | IBM Plex Sans |
| `database.rules.json` | Regras do banco |
| `firebase.json`, `.firebaserc` | Ligam a pasta ao projeto, para quem usa a linha de comando do Firebase |
| `favicon.png.png` | Logo usada na página |
| `Gerador_Universal-v6.html` | Página avulsa que gera Code 128 e QR Code. Não faz parte do chat |

De fora vêm só o SDK do Firebase 10.12.2 e o leitor de Excel (SheetJS 0.20.2), baixado apenas quando alguém importa uma planilha.

### Cuidados

- Os scripts dividem o mesmo escopo e são carregados na ordem do fim do `index.html`. Depois das bibliotecas vêm `util.js`, `regras.js` e `base.js`; `entrada.js` é sempre o último.
- Cada nó do banco tem um único ouvinte, criado em `loginSuccess` (`js/base.js`). As telas leem de `allUsers`, `allRooms`, `allBatches` e `onlineData`.
- Texto vindo de pessoas passa por `escapeHtml` ou `textContent` antes de ir para a tela.
- Não apague o comentário do `index.html` que cita `seguranca.js` e `efeitos.css`: aparelhos com o service worker antigo dependem dele.
- Não mude o `id` do `manifest.json`: quem já instalou deixaria de receber a atualização.

## Dados

| Nó | Conteúdo |
| :-- | :-- |
| `usuarios/{login}` | `username`, `role`, `setor`, `uid`, `displayName`, `avatarImg`, `silhueta`, `efeito`, `createdBy`, `createdAt`, `trocarSenha` (exigir senha nova), `avisoLido` (versão do aviso de privacidade) |
| `salas/{id}` | `name`, `setor`, `turno`, `members`, `dm` (conversa direta), `createdBy`, `createdByRole`, `createdAt` |
| `salas/{id}/ultima`, `total` | Hora da última mensagem e contador de mensagens |
| `salas/{id}/recibos/{login}` | `entregue`, `visto` e `lidas`. Não lidas = `total` menos `lidas` |
| `salas/{id}/chamado` | Último chamado: `por`, `para` (vazio = todos), `msg` (a mensagem com o texto), `em` |
| `salas_excluidas/{id}` | Nome, autor e data das salas excluídas que ainda têm histórico |
| `mensagens_salas/{sala}/{id}` | Mensagens da conversa |
| `audios/{sala}/{id}` | O som de cada mensagem de áudio, com o mesmo id dela; só é baixado quando alguém toca |
| `historico_mensagens/{sala}/{id}` | Cópia de cada mensagem, sem o conteúdo do anexo, usada na pesquisa |
| `online/{login}` | Quem está conectado e, em `digitando`, em qual sala escreve |
| `sessoes_derrubadas/{login}` | Última derrubada |
| `tarefas_planilhas/{id}` | Ordens e seus `items` |
| `ordens_encerradas/{id}` | Registro das ordens excluídas |

**O que fica no histórico:** limpar a conversa, excluir a sala ou excluir uma mensagem não apaga a cópia do histórico. Só **encerrar uma conversa direta** apaga também o histórico dela.

**Prazo de guarda:** 3 meses (90 dias) para mensagens, anexos e histórico, e 30 dias para o som dos áudios; depois são apagados de vez. Não há servidor, então quem apaga é o próprio chat, uma vez por dia em cada aparelho aberto: administrador, supervisor e líder limpam as salas que veem, e cada pessoa limpa as próprias conversas diretas. Conversa direta parada há mais de 3 meses é apagada inteira quando um administrador abre o chat. Se ninguém abrir, a limpeza espera a próxima abertura. Ordens e contas não têm prazo. Para mudar, altere `PRAZO_MENSAGENS` ou `PRAZO_AUDIOS` (`js/privacidade.js`), o número `7776000000` ou `2592000000` nas regras e o texto do aviso.

**Só no aparelho** (`localStorage`): som (`chat_sound`, `chat_som`), volume (`chat_volume`) chamados já atendidos (`chat_chamados_{login}`) e dia da última limpeza (`chat_limpeza_{login}`).

### Limites

| O quê | Limite |
| :-- | :-- |
| Mensagens carregadas por conversa | as últimas 50 |
| Texto da mensagem | 5.000 letras |
| Áudio | até 30 segundos (`SEGUNDOS_AUDIO`) |
| Arquivo na conversa (clipe) | desligado para poupar o plano gratuito; religa em `ARQUIVO_NA_CONVERSA`, no `js/mensagens.js` (até 1,7 MB) |
| Foto na conversa | desligada para poupar o plano gratuito; religa em `FOTO_NA_CONVERSA`, no `js/mensagens.js` (vai reduzida para 1000 px) |
| Foto no avatar | reduzida para 160 px |
| Itens por ordem | 500; acima disso, filtre por região |
| Resultado do histórico na tela | 300; o CSV leva todos |
| Chamar atenção | toca por cerca de 30 segundos, vale por 10 minutos para quem entrar depois, e a mesma pessoa espera 20 segundos para repetir na sala |

## Avisos de mensagem nova

O som toca para a sala aberta e para as outras salas de que a pessoa participa. Com o chat em segundo plano, aparece também uma notificação do sistema, que abre a sala ao ser tocada. Com o chat fechado nada chega: não há servidor enviando notificação.

## Contas e sessão

O acesso é `login@logdis.app` no Authentication, e só entra quem também tem perfil em `usuarios` com o mesmo `uid`. O login vira minúsculo, sem acento, e ponto vira sublinhado: `Lucas.Silva` entra como `lucas_silva`.

- **Computador:** sai ao fechar ou recarregar a página, e depois de 1 hora sem mouse nem teclado (`INATIVIDADE_MAX`, em `js/base.js`).
- **Celular e coletor:** o login fica guardado.
- **Conta criada ou com setor alterado:** entra na sala do setor e sai da sala do outro turno.
- **Conta excluída:** perde o perfil e as salas, mas o login continua no Authentication, sem acesso. Para liberar o nome com outra senha, apague-o também lá.

### Exigir senha nova

Em **Gestão > Contas**, quem pode editar a conta usa **Senha > Exigir senha nova**. O administrador também tem **Exigir senha nova de todos**. Na próxima vez que abrir o chat, a pessoa só entra depois de criar uma senha diferente da atual. Quem já está com o chat aberto não é interrompido.

### Aviso de privacidade

Aparece no primeiro acesso e fica no menu da conta e na tela de login. O texto está no `index.html` (`privacidade-modal`). Se ele mudar de um jeito que todos precisem ler de novo, troque `VERSAO_AVISO` em `js/privacidade.js`.

### Senha esquecida

Quem lembra a senha atual troca em **menu da conta > Trocar senha**. Quem esqueceu precisa ter a conta refeita por um administrador, porque `@logdis.app` não recebe e-mail de redefinição:

1. No chat, em **Gestão > Contas**, anote nome, cargo e setor e exclua a conta.
2. No Firebase, em **Authentication > Usuários**, exclua `login@logdis.app`.
3. No chat, crie a conta de novo com o mesmo usuário.

As mensagens continuam. Avatar e salas fora do setor precisam ser refeitos.

## Importar planilha

Aceita `.xlsx` e `.xls`. O cabeçalho pode estar em qualquer uma das 6 primeiras linhas, e as abas `consumo`, `pulmao` e `base_enderecos_livres` são ignoradas. Cada linha precisa de pelo menos código, produto ou endereço.

| Campo | Colunas reconhecidas |
| :-- | :-- |
| Código | Cód., Código, CODPRO, ID |
| Produto | Produto, DESPRO |
| Destino | Endereço, Endereço picking, END_CONSUMO, Endereco_Livre_Sugerido, Etiqueta Endereço |
| Quantidade a pegar | PEGAR, Total a pegar, Qtd a pegar, Pegar no pulmão, Capacidade_Sugerida |
| Origem no pulmão | Pegar de (end · lote × qtd), Enderecos_Pulmao, END_PULMAO, Endereço pulmão, PULMAO |
| Região | Setor, Regiao, Tipo / Prefixo; sem elas, sai do começo do endereço |

A lista completa está em `itemDaLinha`, no `js/ordens.js`.
