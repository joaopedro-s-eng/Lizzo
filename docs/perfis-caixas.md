# Perfis, caixas e personalização da empresa

## Primeiro acesso do titular

1. Entre com a conta que assinou o plano. Abra **Equipe → Pessoas**. O cadastro de uma pessoa permite indicar o vendedor e calcular comissões. Para quem não precisa entrar no sistema, basta este cadastro.
2. Clique em **Criar acesso** na linha da pessoa ou em **Equipe → Perfis de acesso → Criar acesso**. Se Equipe estiver desativado, use **Perfis de acesso** no menu. O titular pode vincular um cadastro existente ou criar um perfil independente. Um cadastro da equipe só pode estar vinculado a um perfil.
3. No primeiro acesso, confirme a senha da empresa e digite duas vezes uma senha de gestão exclusiva para o código reservado `titular`. Em seguida, preencha o perfil da pessoa no mesmo formulário. Ao clicar em **Ativar e criar acesso**, o sistema valida as duas etapas e grava tudo junto. Se quiser configurar só a gestão, escolha **Configurar perfil titular**. A sessão atual continua como titular. A próxima entrada exige o perfil depois da conta da empresa.
4. Informe nome, código, cargo e senha individual. Os modelos de **Operador de caixa**, **Estoquista** e **Consulta** sugerem permissões editáveis. Em **Personalizado**, selecione cada permissão. Revise os módulos visíveis e operações permitidas antes de salvar. O caixa ainda precisa ser atribuído em **Caixa**. Sangria, suprimento e estorno são autorizações separadas.
5. Use **Trocar perfil** antes de entregar o terminal a outra pessoa. A troca bloqueia a operação da conta no navegador até o próximo login de perfil. Para dois operadores simultâneos, use terminais ou perfis de navegador independentes. Abas do mesmo navegador compartilham a sessão.

A ativação é opcional e exige uma senha local da conta. Contas que usam apenas Google precisam ter uma senha da Lizzo para fazer a confirmação. Não há senha de gestão predefinida. O fluxo de recuperação por e-mail da conta principal não redefine a senha de gestão. Não há recuperação independente do código `titular` nesta versão.

Em **Editar permissões**, deixe a nova senha em branco para manter a anterior. Salvar uma edição exige que o operador se identifique novamente. Desmarque **Perfil ativo** para bloquear o acesso. Antes de remover a permissão de caixa ou desativar um operador vinculado, feche seus turnos e retire o vínculo nos caixas.

Os códigos aceitam até 32 letras sem acentos, números, ponto, hífen ou sublinhado. Use nomes e códigos exclusivos na empresa. O login ignora diferenças entre maiúsculas e minúsculas. O vínculo com o cadastro da equipe identifica a pessoa. Para arquivar uma pessoa, desative ou desvincule seu acesso primeiro. O convite por e-mail em **Acessos** continua independente do segundo login.

## Configurações de segurança

A senha da conta de e-mail exige um link de uso único em **Meu perfil → Enviar link de redefinição** ou **Esqueci minha senha**. A redefinição encerra as sessões dessa conta. O perfil interno usa outra credencial, com 6 a 128 caracteres. Em **Configurações → Segurança**, quem está no perfil titular pode alterar a própria senha de gestão. O operador pode alterar apenas a sua senha de perfil. É preciso informar a senha atual e confirmar a nova. Os acessos anteriores daquele perfil são invalidados. Se um operador esquecer a senha, o titular pode atribuir outra em **Editar permissões**, sem consultar a anterior.

## Como conceder acesso

| Tarefa | Módulos e ações a escolher |
| --- | --- |
| Consultar e operar um caixa | Financeiro e Consultar caixa. Vincule o perfil a um caixa. Conceda separadamente Abrir caixa, Fechar caixa, Sangria e Suprimento. |
| Vender produtos do estoque no PDV | Vendas, Estoque e Registrar vendas. Com controle de caixa, inclua Financeiro, Consultar caixa e o vínculo ao caixa. |
| Receber ou estornar vendas | Vendas e a ação correspondente. Para baixas com lançamento financeiro, inclua Financeiro. Para movimentar espécie, use um caixa autorizado e aberto. |
| Gerir mercadorias | Estoque. Selecione Editar produtos, Receber mercadorias, Ajustar estoque e Criar grades conforme a função. |
| Alterar contas | Financeiro e Alterar lançamentos financeiros. A mudança de pagamento de uma venda vinculada exige a permissão correspondente de recebimento ou estorno. |
| Exportar dados | Relatórios, módulos que serão consultados e Exportar CSV. A restrição de exportação controla o botão de download. Os dados dos módulos liberados continuam visíveis. |
| Alterar outros cadastros | Módulo correspondente e Alterar demais cadastros e pedidos. |

As funções desativadas na empresa continuam indisponíveis. O acesso a **Financeiro** dá visibilidade aos lançamentos financeiros da empresa. A separação por operador restringe os caixas e seus movimentos. Apenas o titular gerencia os perfis da empresa. O atendimento e a autorização de suporte permanecem separados das permissões de operação.

## Abrir e movimentar caixas

- Em **Caixa**, use **Novo caixa** ou **Editar caixa e responsável**. Escolha um nome exclusivo e, se desejar, um operador ativo. Um operador pode responder por vários caixas. Um caixa tem no máximo um responsável fixo por vez. Feche o turno antes de mudar o nome ou a atribuição.
- O titular pode operar todos os caixas. Os perfis da equipe operam somente os caixas atribuídos. Convidados por e-mail com acesso financeiro podem operar os caixas sem responsável fixo. O suporte com autorização temporária continua sujeito aos limites da empresa.
- Selecione o caixa, clique em **Abrir caixa** e informe o fundo em espécie. Cada caixa admite um turno aberto por vez. Caixas diferentes podem trabalhar ao mesmo tempo.
- Para **Suprimento**, confira o **Caixa de destino**. Para **Sangria**, confira o **Caixa de origem**. Em ambos, confira o responsável, o saldo e o valor previsto depois do lançamento. Digite um valor positivo e o motivo. Trocar o caixa limpa os dois campos. Um caixa fechado ou uma sangria acima do saldo impede a confirmação.
- Cada operação movimenta um único caixa. Para passar dinheiro entre caixas, registre a sangria na origem e o suprimento no destino com a mesma referência no motivo. São dois lançamentos independentes.
- Em vendas, baixas e estornos em dinheiro, confira o caixa selecionado antes de confirmar. Uma venda mantém a referência ao caixa de registro. O movimento em espécie pertence ao caixa escolhido na baixa ou no estorno. Pix, cartões e lançamentos financeiros avulsos não alteram o saldo em dinheiro.
- Com vários caixas e controle de caixa ativo, abra o caixa selecionado antes de vender. No caixa principal único sem responsável, a operação anterior à primeira abertura continua disponível para lojas que ainda não começaram a controlar o dinheiro.
- Para fechar, conte o dinheiro e informe o valor em **Fechar caixa**. A diferença é o valor contado menos o esperado. Um fechamento não encerra os outros caixas. Feche todos antes de desligar o caixa ou o Financeiro.

## Rastreabilidade e relatórios

Em **Perfis de acesso → Histórico de ações**, consulte as últimas 150 ações registradas e filtre por operador. O histórico de operações inclui data e hora, nome e código de quem atuou, ação, detalhe e caixa quando aplicável. O responsável cadastrado pode ser diferente da pessoa que fez a operação. O autor da venda também pode ser diferente do vendedor indicado para comissão.

Os detalhes dos registros mostram a autoria e a última alteração quando disponíveis. Os lançamentos antigos sem identificador de caixa pertencem ao caixa principal. Não há atribuição retroativa de autoria. O histórico operacional não registra cada leitura, download ou tentativa de login.

Em **Relatórios**, filtre por período, assunto, detalhamento e, para vendas, movimentações de caixa e fechamentos, pelo caixa desejado. O filtro afeta o CSV. Os gráficos continuam mostrando o período geral.

## Escolher o visual

Em **Configurações → Personalização**, escolha um modelo. Use a prévia para ajustar a posição do menu, a posição dos botões em relação ao título, o formato dos botões e a cor. No computador, o menu pode ficar à esquerda, à direita ou no topo. Em telas estreitas o menu recolhe. O titular usa **Salvar alterações** para definir o padrão da empresa. O operador usa **Salvar meu layout** para guardar sua própria preferência.

| Modelo | Aparência |
| --- | --- |
| Original | Verde e menu clássico |
| Oceano | Menu no topo, azul-marinho e ações abaixo do título |
| Violeta | Menu à direita e botões em pílula |
| Grafite | Ações à esquerda, botões retos e tabelas compactas |

## Manutenção e teste

A rota `/api/operador` bloqueia e desbloqueia o perfil vinculado à sessão da empresa. [team.ts](../apps/api/src/modules/team/team.service.ts) valida credenciais, vínculos e permissões. [A API de gestão](../apps/api/src/modules/workspace/workspace.controller.ts) verifica a revisão da empresa e grava o histórico junto com a operação. [operations.ts](../packages/domain/src/operations/transact.ts) calcula os movimentos. As chaves `team-private`, `seat-session` e `staff-log` em `entries` são reservadas e excluídas dos registros operacionais. Os dados privados incluem hashes com sal individual. Proteja os backups da base.

Para reproduzir a verificação local, execute `npm run typecheck`, `npm run build` e `npm run test:hml`. A homologação cria uma base isolada. [Os testes](../tests/operations.mjs) usam credenciais fictícias e conferem o bloqueio após login, nomes e códigos, restrições de perfil, preferência visual, movimentações com dois turnos, saldo, autoria e fechamento.

Para conferir manualmente, abra o caixa A com R$ 50 e o B com R$ 10. No B, lance R$ 3 de suprimento e R$ 2 de sangria. Confira R$ 11 no B e R$ 50 no A. Tente retirar R$ 12 do B. O sistema deve bloquear a operação. Feche apenas o B e confira o saldo do A e o histórico por operador.

Consulte também a [central de atendimento](central-atendimento.md) e o [guia do PDV](pdv-atendimento.md).
