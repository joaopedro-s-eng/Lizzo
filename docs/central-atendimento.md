# Central de atendimento da Lizzo

## Onde começar

| Perfil | Caminho | O que pode fazer |
| --- | --- | --- |
| Titular da empresa | Entrar → Atendimento ou Visão geral → Iniciar atendimento | Conversar com o suporte, acessar os anexos da própria empresa e avaliar um atendimento finalizado |
| Administrador da plataforma | Administração → Atendimento | Iniciar, responder e finalizar atendimentos, consultar avaliações e configurar o WhatsApp por empresa |
| Administrador em um modelo interno | Atendimento → selecionar a empresa cliente | Abrir a mesma central da administração. O modelo interno não tem caixa de mensagens própria |
| Colaborador convidado ou perfil da equipe | Sem acesso à central | A permissão de estoque, por exemplo, não dá acesso aos anexos do atendimento |

O administrador também pode abrir **Empresas e clientes**, selecionar uma empresa e clicar em **Iniciar atendimento**. Não é necessário conceder permissão para operar a loja. O acesso operacional é separado e continua dependendo de autorização do titular.

## Conversas

No computador, a lista fica à esquerda e o histórico à direita. Em telas estreitas, toque na empresa e use a seta para voltar à lista. Cada empresa tem um histórico contínuo. Os cartões de encerramento separam os atendimentos.

- Procure pelo nome da empresa ou do contato. O botão de nova conversa limpa os filtros e leva o cursor à busca.
- **Todas** inclui as empresas assinantes, inclusive as que ainda não conversaram.
- **Pendentes** mostra atendimentos abertos cuja última mensagem veio do cliente. O ponto ao lado da conversa sinaliza que falta uma resposta. Abrir o chat não remove essa indicação.
- **Novas** lista empresas sem mensagens.
- **Encerradas** mostra empresas cujo último atendimento foi finalizado. A prévia indica se falta avaliar ou exibe a nota recebida.
- A lupa no cabeçalho da conversa filtra por texto ou autor nas últimas 100 mensagens carregadas. Para consultar todo o histórico disponível na tela, feche a busca.

A lista mostra uma prévia da última mensagem e prioriza a atividade recente. Quando existe apenas um cliente, sua conversa aparece automaticamente no computador.

Os rascunhos de texto da administração ficam separados por conversa e canal enquanto a central permanece aberta. O envio com sucesso limpa o rascunho. Sair da central ou recarregar a página pode descartá-lo. Anexos não são guardados em rascunhos. No celular, use a seta no cabeçalho para voltar à lista.

## Como enviar

1. Selecione o cliente e confira o nome no cabeçalho. Na conta do titular, o destinatário é o suporte da Lizzo.
2. Digite uma descrição, anexe uma foto ou faça ambos. O sistema bloqueia mensagens vazias, inclusive quando há apenas espaços.
3. Use o clipe ou cole a imagem na caixa de texto. Cada mensagem aceita um arquivo JPG, PNG ou WebP de até 4 MB. Confira a prévia ou remova o anexo pelo X. Não envie senhas, cartões ou outros dados sensíveis.
4. Pressione **Enter** ou clique no botão de envio. **Shift + Enter** insere uma nova linha.
5. Confira o autor, a data e a hora de Brasília. A marca de verificação indica envio confirmado pelo servidor. Não há confirmação de leitura pelo destinatário.

## Encerrar e avaliar

1. Na administração, abra **Atendimento → Chat do sistema**, selecione a empresa e confira a última mensagem. Clique em **Finalizar atendimento** e confirme em **Finalizar**. No celular, use o ícone de confirmação no cabeçalho. A opção só aparece com mensagens em um atendimento aberto.
2. O titular da empresa vê o cartão **Atendimento finalizado**, com responsável e horário. Escolha de uma a cinco estrelas e clique em **Enviar avaliação**. A nota é opcional. É possível alterar a seleção antes de enviar.
3. Cada atendimento aceita uma única nota, mesmo com duas abas abertas. Apenas o titular da empresa atendida pode avaliar. O administrador vê o resultado no histórico e na prévia enquanto esse for o último atendimento.
4. Uma nova mensagem inicia outro atendimento no mesmo histórico. A avaliação anterior permanece vinculada ao encerramento original. É possível avaliar depois enquanto o cartão ainda estiver entre as 100 mensagens carregadas. A pesquisa por texto pode ocultar o cartão até que o filtro seja limpo.

Se chegar uma mensagem antes de concluir a confirmação, confira o novo conteúdo e finalize novamente. O servidor recusa encerrar uma versão antiga da conversa. O fechamento afeta somente o **Chat do sistema**. Ele preserva o acesso operacional concedido pelo titular e a conversa externa do WhatsApp.

O sistema grava data, responsável e avaliação nos dados da última mensagem do atendimento. Mensagens anteriores continuam válidas. Esta funcionalidade dispensa migração SQL.

## Áudio e gravação da tela

Na aba **Chat do sistema**, use o microfone para gravar até 60 segundos de áudio ou o monitor para gravar até 40 segundos de tela sem som. O navegador pede autorização. A captura requer HTTPS ou ambiente local e suporte aos recursos de gravação do navegador. A disponibilidade de compartilhamento de tela varia por dispositivo.

1. Feche notificações e oculte dados de clientes, senhas, cartões e outras informações sensíveis. Compartilhe somente a janela necessária.
2. Pare a captura ou descarte a gravação. O sistema também pode interromper a gravação antes do limite de tempo para manter o arquivo dentro de 4 MB. Se a gravação exceder o limite, repita com um trecho mais curto.
3. Revise a prévia. Remova o arquivo se necessário. Na primeira mensagem do cliente em uma conversa vazia, inclua uma descrição ao anexar uma gravação. Uma foto sozinha também abre o atendimento.
4. Confirme o envio pelo chat. Cada mensagem comporta um anexo. A outra parte pode reproduzir a gravação no histórico se o navegador reconhecer o formato. Os formatos de gravação aceitos são WebM e MP4.

Na base D1 local os arquivos usam o armazenamento de objetos configurado. Em PostgreSQL já instalado, confira a [etapa 06 para mídias](../supabase/servidor/06_midias_atendimento.sql) antes de liberar gravações. O instalador atualizado já inclui os tipos.

## Avisos no canto da tela

Com o sistema aberto, o titular e a administração recebem um aviso no canto inferior direito para novas mensagens recebidas. Quando a conversa está visível, a mensagem entra no histórico sem sobrepor a digitação. O aviso pode ser dispensado ou usado para abrir a conversa. O sistema consulta o servidor a cada seis segundos e usa a última mensagem recebida. Mensagens próximas podem aparecer agrupadas em um só aviso. O aviso desaparece após nove segundos. Não há envio de notificações com o navegador fechado.

O aviso de mensagem recebida vem com um som breve. Clique ou pressione uma tecla na página para que o navegador possa liberar o áudio. O botão de alto-falante no chat permite **Silenciar avisos do chat** ou **Ativar som do chat**. A preferência fica neste navegador. Histórico carregado, mensagens próprias e uma conversa já visível não devem disparar novo som. Se o áudio for bloqueado, o pop-up continua funcionando.

## WhatsApp Business dentro do painel

No painel administrativo, entre em **Atendimento → WhatsApp Business**. A aba é separada do **Chat do sistema**. A integração atende um número da plataforma. A lista é formada por remetentes que escrevem para esse número, inclusive pessoas sem cadastro na Lizzo. A API não importa a agenda do telefone. A lista mostra até 250 contatos recentes e a conversa mostra as últimas 100 mensagens. A pesquisa aceita nome ou número.

Depois da conexão, selecione o contato, digite o texto e confirme o envio. A API acrescenta o nome do administrador autenticado. O sistema libera resposta livre por 24 horas desde a última mensagem recebida. Após esse intervalo aguarde uma nova mensagem. Para anexos externos, a conversa exibe uma indicação e orienta a consultar o WhatsApp Business. Não há importação de conversas antigas, modelos de mensagem, transmissão em massa, sincronização das respostas dadas no celular nem confirmação de leitura implementados nesta versão.

### Configuração técnica do número de suporte

1. Prepare um aplicativo na [plataforma oficial da Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview), com acesso ao número comercial, permissões de gestão e envio. A conexão de um número existente pelo fluxo de coexistência depende da elegibilidade do aplicativo, da conta e do número. Um QR Code pode ser apresentado pela Meta durante esse fluxo. A Lizzo não solicita o QR de uma sessão do WhatsApp Web.
2. No servidor, configure `WA_APP_SECRET` e `WA_VERIFY_TOKEN`. Use um valor aleatório e privado para o token de verificação. Configure a URL pública HTTPS com o caminho `/api/whatsapp` e assine os eventos `messages`. O endereço local da homologação não recebe webhooks externos.
3. Escolha um dos modos de conexão.
   - **Cadastro integrado**. Configure `WA_APP_ID`, `WA_CONFIG_ID` da configuração de Embedded Signup e `WA_TOKEN_KEY` com 32 bytes aleatórios codificados em 64 caracteres hexadecimais. Libere a origem do sistema na configuração da Meta. Clique em **Conectar pela Meta** e confirme o processo na conta comercial. O servidor troca o código pelo token, confere o número, solicita a inscrição da conta e armazena o token cifrado. Proteja a chave e o backup separadamente. Trocar ou perder a chave impede a leitura do token existente.
   - **Número já habilitado na Cloud API**. Configure `WA_PHONE_NUMBER_ID` e `WA_ACCESS_TOKEN` no servidor e confirme a inscrição do aplicativo na conta do WhatsApp Business. Não inclua credenciais no código ou em variáveis públicas.
4. A rota verifica o desafio de cadastro e a assinatura do corpo do webhook. Os eventos são filtrados pelo identificador de linha. Eventos repetidos usam o mesmo identificador. A visualização e o envio exigem a conta administrativa. As mensagens de texto permanecem na tabela `wa_inbox`. Restrinja acesso, defina retenção e preveja revogação do token pela Meta antes do uso real.
5. A integração precisa de validação de ponta a ponta com uma conta comercial habilitada antes de entrar em produção. A indicação de configuração no painel depende dos parâmetros disponíveis. Ela não comprova que um token continua válido.

Arquivos principais incluem [rota do WhatsApp](../apps/api/src/modules/support/whatsapp.controller.ts), [validação de eventos](../apps/api/src/infrastructure/whatsapp/webhook.ts) e [caixa de entrada e avisos](../apps/web/src/features/support/whatsapp-desk.tsx). A migração para PostgreSQL é [07_whatsapp.sql](../supabase/servidor/07_whatsapp.sql).

## Atalho externo e contatos por empresa

Na conta administrativa, abra a conversa, selecione **Contatos** e confira a empresa. Informe os números com DDI, DDD e telefone, usando apenas dígitos. Clique em **Salvar contatos**. Para remover um destino, limpe o campo correspondente e salve novamente.

- **WhatsApp do cliente** é o destino usado pelo administrador ao responder a empresa. Só a administração recebe esse campo.
- **WhatsApp do suporte para esta empresa** é o destino que o titular vê para falar com o suporte.

O usuário pode redigir uma mensagem opcional e selecionar **Abrir WhatsApp**. O endereço wa.me inclui o número e o rascunho e abre em outra janela. O usuário confere o destinatário e confirma o envio no WhatsApp. A conta remetente é a conectada naquela sessão de WhatsApp. Este atalho manual não encaminha anexos ou mensagens automaticamente para o histórico interno. Respostas enviadas para o número comercial integrado chegam na caixa de entrada WhatsApp Business.

## Manutenção

| Componente | Responsabilidade |
| --- | --- |
| [support-chat.tsx](../apps/web/src/features/support/support-chat.tsx) | Lista, busca, filtros, anexos, edição do número e envio |
| [capture.tsx](../apps/web/src/features/support/capture.tsx) | Permissões, captura, temporizador, descarte e encerramento dos dispositivos |
| [support-chat.css](../apps/web/src/features/support/support-chat.css) | Colunas, balões, controles, temas e adaptação a telas estreitas |
| [Rota de atendimento](../apps/api/src/modules/support/chat.controller.ts) | Autenticação, permissões, prévias, histórico, validação e gravação |
| [Testes de operações](../tests/operations.mjs) | Cenários de acesso, autor das respostas, anexos e isolamento |

A central consulta a lista a cada 10 segundos e a conversa a cada 6 segundos. As mensagens e o contato ficam em registros separados por empresa, com tipos `chat` e `contact-channel`. A consulta operacional exclui ambos. Fotos são recuperadas pela rota do atendimento com autenticação. O servidor obtém o nome de quem enviou a partir da sessão.

## Roteiro de verificação

Na verificação local, a compilação, a checagem de tipos e a homologação passaram. No Chrome, com dados simulados, foram conferidos os botões de gravação e os destinos distintos de WhatsApp para o administrador e o cliente. A API recusou um anexo de vídeo inválido. As páginas de entrada e administração responderam com HTTP 200 e a consulta ao atendimento sem sessão retornou HTTP 401. A verificação não capturou o microfone ou a tela nem enviou mensagens pelo WhatsApp. A gravação e a reprodução em dispositivos reais ainda precisam de validação.

Use somente contas fictícias. No ambiente de testes local, abra a área administrativa e a do cliente em perfis de navegador separados.

1. Envie uma descrição como titular e confirme que a empresa aparece em Pendentes.
2. Responda como administrador. Verifique o nome do atendente, o horário e a saída do filtro Pendentes.
3. Anexe uma foto, remova a prévia e tente enviar em branco. Em seguida, envie somente uma foto e confira o acesso pelas duas contas.
4. Confira a pesquisa por empresa, a busca no histórico e a navegação de volta em tela estreita.
5. Cadastre dois números fictícios distintos e confira os destinos em cada conta sem enviar nada pelo WhatsApp. Apague os números e salve novamente.
6. Em navegador compatível e ambiente de teste autorizado, confira recusa de permissão, interrupção da captura, descarte e prévia. Use uma janela que contenha somente dados fictícios. Confira o bloqueio de gravação sem descrição na abertura pelo cliente e a reprodução de anexos válidos.
7. Finalize pelo administrador. Confira o filtro **Encerradas**, avalie como titular e atualize a tela. A mesma nota deve aparecer nos dois perfis, sem opção de votar novamente.
8. Envie outra mensagem pelo titular. Confira a volta a **Pendentes**, finalize essa nova conversa e verifique se a nota anterior permaneceu no primeiro cartão.

Para a verificação automatizada, execute `npm run typecheck`, `npm run build` e `npm run test:hml` na raiz. A homologação cria uma base temporária. Pare o servidor de testes antes de recompilar se o Windows mantiver a pasta dist em uso.
