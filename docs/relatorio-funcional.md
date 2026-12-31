# Lizzo · Relatório funcional do Essencial e do Personalizado

> Registro anterior à integração. Consulte a [revisão atual](revisao-integrada.md) para verificar o que já foi entregue, inclusive etiquetas, caixa e recebimentos parciais.

23 de dezembro de 2026 · Revisão local sobre `6e04bea` · Sem publicação

**O dono já pode personalizar a própria empresa na versão local.** O Essencial de **R$ 140 por mês** começa com os 12 recursos de gestão ativos. Em **Personalização**, o dono escolhe o que usar, renomeia módulos, cria cadastros com campos próprios e ajusta marca, logotipo e cores. Os colaboradores só operam o que receberam em Acessos.

**O fundador precisa de autorização para personalizar uma loja.** Só o dono pode conceder ou encerrar esse acesso. A tela de Homologação fica no painel principal do fundador, separada das lojas. O site publicado continua com a versão anterior. A cobrança é simulada e a IA segue sem consultas, franquias ou consumo real de tokens.

## Do primeiro acesso ao suporte

1. **Criar a loja.** O cliente escolhe o Essencial, entra ou cria uma conta, informa a empresa e o segmento e confirma a simulação por R$ 0. Repetir a contratação com a mesma conta abre a mesma empresa. A loja começa sem produtos ou vendas de exemplo.
2. **Montar o sistema.** Em Personalização → Módulos, o dono ativa ou desativa recursos, usa o lápis para renomear e escolhe Criar módulo para montar um cadastro. Em Identidade visual, altera nome, segmento, marca, cor e logotipo. Para aplicar, escolhe Salvar alterações.
3. **Configurar a equipe.** Em Acessos → Convidar pessoa, o dono escolhe os módulos para cada pessoa. A seleção do convite começa vazia. Um profissional cadastrado em Equipe não ganha uma conta de acesso automaticamente.
4. **Autorizar ajuda.** Em Acessos → Suporte do fundador, o dono lê o alcance da permissão e confirma Autorizar por 24 horas. A concessão vale só para a empresa aberta. Ela substitui o convite ou acesso anterior do fundador nessa loja.
5. **Prestar suporte.** O fundador usa Empresas e clientes → Atualizar lista, abre a empresa com a indicação Suporte e escolhe Abrir com suporte autorizado. Pode personalizar, operar e exportar dados da loja. Não pode conceder acesso a terceiros, renovar o próprio suporte, assumir a titularidade ou alterar senhas de outras pessoas.
6. **Encerrar.** O dono usa Encerrar suporte → Confirmar encerramento. Novas requisições ficam bloqueadas, mesmo se o fundador ainda estiver com a tela aberta. A tela revalida o acesso periodicamente e ao retomar o foco. As alterações já salvas permanecem e arquivos exportados não podem ser recolhidos.

### O que mudou para a pizzaria

Na versão anterior, reproduzi o relato com uma pizzaria fictícia. O servidor recusou tanto acrescentar Cozinha e Logística quanto reduzir a loja para Vendas e Clientes. O segmento ficava salvo, mas o plano fixava cinco módulos. A versão local usa a assinatura para identificar o dono e deixa a escolha de módulos independente das permissões da equipe.

| Situação | Como ficou na versão local |
| --- | --- |
| Loja nova | Os 12 recursos começam ativos, inclusive Cozinha, Logística e Agenda. Uma pizzaria que trabalha só com retirada pode desativar Logística. |
| Loja anterior com os cinco módulos originais | Recebe o catálogo completo ao ser carregada. O teste em PostgreSQL preservou os registros. Uma escolha posterior de cinco ou até zero módulos permanece após recarregar. |
| Desativar e reativar | Os registros ficam guardados. Desativar remove a permissão correspondente de colaboradores e convites pendentes. Só o dono pode redistribuí-la. |
| Dependências | Validades usa Estoque. Comissões usa Vendas e Equipe. O editor ajusta a seleção e o servidor valida essas dependências. Estornos vinculados podem exigir reativação de módulos. |

### Quem pode fazer cada alteração

| Perfil | Alcance |
| --- | --- |
| Dono da loja | Controla a própria empresa, configura o sistema, concede permissões e autoriza ou encerra o suporte. Ser dono de uma empresa não dá os mesmos direitos em outra. |
| Colaborador | Consulta e opera os módulos concedidos. Fica sem Personalização, gestão de acessos e Homologação. |
| Fundador sem autorização | Vê o diretório e o responsável cadastrado. Um convite comum pode liberar a operação de módulos específicos, sem poder de configuração. |
| Fundador autorizado | Personaliza e opera a loja durante o prazo. O dono vê até dez eventos recentes do fundador e das autorizações. |
| Fundador no painel principal | Abre Homologação, escolhe a amostra ou um modelo interno, registra os oito cenários e exporta resultados. O seletor exclui as empresas clientes, inclusive as que autorizaram suporte. |

## O que já funciona e onde estão os limites

**Testado** indica um fluxo exercitado em ambiente isolado. **No código** indica que a função foi localizada, sem validação completa de uso nesta revisão. **Parcial** identifica o trecho disponível e a etapa que ainda falta.

| Área | Situação na versão analisada |
| --- | --- |
| Conta e perfil | **Testado.** Login por senha, saída e edição do próprio nome e cargo. Cada pessoa altera somente o próprio perfil. O cadastro por senha ainda não comprova a posse do e-mail. |
| Google e recuperação | **Parcial.** Login, vínculo, expiração e redefinição por link único passaram com serviços simulados. O site indica Google disponível. Faltou concluir o consentimento real e conferir a entrega do e-mail em uma caixa real. |
| Aparência | **No código.** Claro e escuro nas áreas públicas e internas. A preferência fica no navegador. |
| Fundador | **Testado.** Vê empresas e responsáveis cadastrados. O Mercado Aurora é interno. O diretório não abre as vendas do cliente. Acesso operacional exige concessão da loja. Em [Contas](segundo-fundador.md), cada fundador pode criar contas comuns e outros fundadores com confirmação da própria senha. A troca da senha inicial é obrigatória e a autorização de suporte é individual. |
| Empresas e equipe | **Parcial.** Convite ligado ao e-mail, acesso por módulo e revogação funcionam. Faltam cadastro direto com ativação individual, limite de seis funcionários, permissões por ação e histórico completo para o dono. |
| Isolamento | **Testado na API.** Os casos de acesso cruzado e revogação foram bloqueados. A política de banco usada pelo servidor aceita linhas de várias empresas. O filtro por empresa ainda depende da aplicação. |

### Recursos disponíveis para operar a loja

| Grupo | O que existe hoje | Limite atual |
| --- | --- | --- |
| Vendas e Estoque | Venda com vários itens, conferência de preço, baixa de produto, movimentação e estorno com reposição. O teste de disputa pela última unidade passou. | Faltam abertura e fechamento de caixa por operador, troco e comprovante com reimpressão. |
| Financeiro e Clientes | Contas a pagar e receber, cliente associado à venda, vencimento, pendência e baixa integral. | O fiado ainda precisa de cliente obrigatório, pagamentos parciais, saldo por venda e recibo. Registrar Pix ou cartão não confirma o recebimento no banco. |
| Relatórios | O código permite filtrar períodos, ver indicadores e baixar CSV. | Faltam importação validada, XLSX, PDF, agendamento e entrega de relatórios por e-mail. |
| Cozinha e Logística | É possível enviar pedidos para preparo e entrega, atualizar estados e cancelar registros vinculados no estorno. | O pedido precisa indicar se exige preparo ou entrega. Não há roteirização automática. |
| Agenda, Equipe e Comissões | Os testes cobriram conflito de horários e comissão vinculada ao profissional da venda. | Atribuir uma comissão ao vendedor não identifica automaticamente quem registrou a venda. |
| Fornecedores e Validades | O sistema tem cadastro de fornecedores e campos de lote e validade no estoque. | Ainda falta controlar vários lotes do mesmo produto. |

Os **12 recursos de gestão** incluem Validades e Comissões, que complementam outras telas. O catálogo lista também o **Assistente IA**. É possível exibir a tela do assistente, mas o servidor bloqueia as consultas e ainda não mede tokens.

### O que impede vender a assinatura como um serviço completo

- **Cobrança mensal.** A simulação cria empresa, assinatura e vínculo do gestor, sem movimentar dinheiro. Faltam confirmação do provedor, renovação, tratamento de atraso, cancelamento e conciliação. A cobrança do plano Lizzo é separada do pagamento das vendas da loja.
- **Pagamentos e notas da loja.** O registro financeiro é interno. Confirmação bancária automática, integração fiscal e emissão autorizada de notas ainda não estão disponíveis.
- **Segurança e continuidade.** Há registros de operações, com uma lista de até 15 eventos recentes nos ambientes internos. A área de suporte cobre alterações recentes. Ainda falta auditar toda a equipe, incluindo consultas e exportações. Antes de usar dados reais, validar isolamento no banco, recuperação de backup no ambiente hospedado, retenção e procedimentos de privacidade. Os testes atuais não certificam conformidade com a LGPD.

## O que muda entre os planos

**Os dois planos têm o mesmo catálogo e a mesma liberdade de personalização.** O Personalizado se diferencia apenas pela eficiência das ferramentas e pela quantidade de tokens de IA. A página comercial local reflete essa definição. O formulário ainda registra uma solicitação no painel Comercial, sem ativar um segundo plano ou mudar a empresa.

| Oferta | Essencial · R$ 140/mês | Personalizado · sob consulta |
| --- | --- | --- |
| Módulos e identidade | Todos os recursos de gestão, criação de cadastros, campos e marca. | Mesmos recursos e editor. |
| Acessos e suporte | O dono controla equipe e suporte. | Mesmas permissões e limites de segurança. |
| Eficiência prevista | Fluxos normais com as regras automáticas da operação. | Executar as mesmas tarefas com menos etapas manuais, processamento em lote e maior frequência de automação. |
| Franquia prevista | Cota mensal de IA por empresa, a definir. | Mais tokens para as mesmas ferramentas de IA. |

O preço do Personalizado, as franquias e as metas de eficiência continuam em aberto. A regra de até seis funcionários além do dono permanece uma proposta para a equipe, sem limite implementado nem diferenciação de pessoal entre os planos.

### Como reduzir o trabalho manual

Uma venda já pode baixar estoque e gerar lançamento financeiro. Com os módulos ativos, também pode encaminhar o pedido para cozinha e entrega. Essas regras são previsíveis e podem continuar funcionando mesmo se a franquia de IA acabar.

| Rotina proposta | O que o sistema faria | O que fica com a pessoa |
| --- | --- | --- |
| Reposição | Comparar saldo e mínimo, agrupar itens por fornecedor e preparar uma sugestão de compra. | Revisar quantidades e aprovar a compra. |
| Fechamento diário | Somar vendas, baixas e pendências por regra. A IA aponta possíveis causas com links para os registros autorizados. | Conferir divergências e confirmar correções. |
| Cobranças em atraso | Separar títulos vencidos, conferir se já foram pagos e preparar mensagens. | Aprovar texto e destinatários antes do envio. |
| Relatório semanal | Gerar o relatório, resumir variações e entregar a usuários autorizados pela loja. | Definir frequência e destinatários. Tratar exceções de entrega. |

**Controle de consumo.** Medir tokens de entrada e saída por empresa, modelo e rotina. Exibir saldo, renovação e alertas. No limite, pausar as chamadas de IA, manter a operação manual e impedir cobrança extra sem autorização. Restringir as consultas aos dados permitidos à pessoa que iniciou a rotina. Registrar execuções e evitar ações duplicadas em novas tentativas.

**Como decidir o tamanho da franquia.** No piloto, comparar uma semana de operação manual com outra de volume semelhante usando as rotinas. Medir minutos por tarefa, quantidade de intervenções por 100 vendas, erros, custo de IA por empresa e custo por tarefa concluída. Definir as franquias com esses dados. A redução de trabalho é uma hipótese a medir.

## O que falta implementar

1. **Revisar o piloto com duas empresas.** Validar migração em uma cópia da base hospedada, login real pelo Google, entrega do link de recuperação, restauração e isolamento no banco. Proteger contas administrativas com segundo fator. Confirmar que a assistência termina em todas as sessões.
2. **Equipe e auditoria.** Permitir cadastro direto pelo dono com ativação individual, sem revelar senhas. Aplicar o limite definido no servidor e testar duas admissões simultâneas na última vaga. Separar ver, lançar, estornar e exportar. Registrar autor, empresa, momento e resultado.
3. **Caixa, fiado e documentos.** Atribuir o operador pela sessão, fechar turnos, registrar recebimentos parciais e reconciliar saldos. Começar a importação por produtos, com prévia de erros e duplicados. Validar totais do CSV, XLSX e PDF com os mesmos filtros.
4. **Cobrança e integrações.** Testar assinatura em ambiente do provedor. Uma confirmação repetida não deve duplicar a empresa ou o pagamento. Exercitar renovação, atraso e cancelamento. Validar em separado a confirmação de pagamentos recebidos pela loja e a emissão fiscal do segmento.
5. **IA e eficiência.** Começar com um resumo diário em modo de leitura. Medir o custo e o tempo economizado antes de fixar franquias. Na troca de plano, preservar empresa, dados, equipe, módulos e configurações. Testar o esgotamento da cota sem interromper vendas.

## Como a revisão foi verificada

**Versão local.** Passaram 29 verificações com Worker e D1, 30 com Next.js e PostgreSQL 16 e duas de configuração. Há cenários repetidos entre as suítes. As duas compilações e a verificação de tipos passaram. O lint apontou cinco avisos sobre imagens e nenhum erro.

**Navegador.** Duas contas fictícias em sessões independentes percorreram a contratação, a mudança de módulo, a autorização do fundador, a edição de marca, o encerramento do suporte e o registro de um resultado no painel de Homologação. O dono conseguiu encerrar o suporte sem precisar atualizar sua tela depois da edição do fundador.

**Site publicado.** Na consulta pública, a página inicial ainda anunciava cinco recursos e contratação simulada. As páginas de acesso responderam e as APIs privadas recusaram consultas sem sessão. A jornada autenticada foi testada localmente. Nenhuma alteração foi enviada ao GitHub, à Netlify ou ao banco hospedado.

**Como repetir.** Execute `npm run homologar` na raiz do projeto. Abra uma janela para o dono e outra privada para o fundador. Siga os passos da primeira seção, confira a marca depois de recarregar e tente abrir a empresa após encerrar o suporte. Use dados fictícios. Não é necessário executar uma migração SQL para esta revisão em uma instalação já atualizada.

### Referências para a equipe técnica

- **Oferta e contratação** — [Página inicial](../apps/web/src/features/commercial/landing.tsx), [resumo do plano](../apps/web/src/features/commercial/signup.tsx), [catálogo padrão e preço](../packages/domain/src/companies/plans.ts) e [criação da empresa e do vínculo](../apps/api/src/modules/commercial/commercial.controller.ts).
- **Permissões** — [Menus por perfil](../apps/web/src/features/workspace/navigation.tsx), [configuração dos modelos](../apps/web/src/features/settings/configuration.tsx) e [autorização da API](../apps/api/src/modules/workspace/workspace.controller.ts). O servidor identifica o dono pela assinatura e exige vínculo na empresa. Para colaboradores, cruza os módulos ativos com as permissões concedidas. A [autorização temporária](../apps/api/src/modules/companies/support-access.service.ts) usa um vínculo reservado em `access` e registra a decisão em `operations`.
- **Operações** — [Catálogo e dependências](../packages/contracts/src/companies/config.ts), [vendas e estornos](../packages/domain/src/operations/transact.ts), [registros](../apps/web/src/features/records/records.tsx) e [relatórios](../apps/web/src/features/reports/dashboard.tsx).
- **Verificação** — [Testes de fluxo](../tests/operations.mjs), [teste PostgreSQL](../tests/postgres/netlify.mjs) e [política de acesso do servidor](../supabase/servidor/01_instalar.sql). O [roteiro de testes](../apps/web/src/features/acceptance/acceptance.tsx) fica no [painel da plataforma](../apps/web/src/features/platform/platform.tsx).
- **Documentação complementar** — [Fluxos atuais](fluxos.md), [equipe e arquitetura](arquitetura.md), [PDV e arquivos](operacoes.md), [integrações](integracoes.md), [privacidade](privacidade.md) e [homologação](homologacao.md).
