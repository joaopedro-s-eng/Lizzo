# Lizzo · Contas, empresas e permissões

> **Documento histórico.** Esta análise antecede as entregas de equipe, PDV e migração. Consulte a [arquitetura atual](../ARCHITECTURE.md) e o [catálogo de fluxos](../specs/README.md) para trabalhar no código.

**Análise para decisão • 22 de dezembro de 2026**

Esta proposta não contém migrações para a equipe. A revisão local entregue cobre o diretório do fundador, o perfil individual, a recuperação por e-mail e o [login Google opcional](google.md). Veja também a [opção de banco sob demanda](banco-sob-demanda.md). Os [fluxos atuais](fluxos.md) e o [roteiro de testes](homologacao.md) descrevem o que já pode ser testado.

**Recomendação.** Manter uma aplicação e um PostgreSQL compartilhado por ambiente. Cada empresa terá um identificador próprio. Uma conta identifica quem entrou, o vínculo define por qual empresa essa pessoa age e a permissão limita cada operação. Proponho **um proprietário e até seis funcionários por empresa** no Essencial. A equipe é cadastrada pelo dono. A pessoa define sua própria senha. O e-mail pode servir para ativação, recuperação e relatórios autorizados, mesmo que o login diário use um nome de usuário.

Veja também a [seleção do PDV, os exemplos de fiado e o fluxo de arquivos](operacoes.md) e a [comparação de APIs, custos e limites](integracoes.md).

## 1. Diagnóstico do que roda hoje

| Evidência no projeto | Situação observada | Consequência |
| --- | --- | --- |
| [Instalação do servidor](../supabase/servidor/01_instalar.sql), [perfis](../supabase/servidor/03_perfis.sql), [recuperação](../supabase/servidor/04_recuperacao.sql) e [Google](../supabase/servidor/05_google.sql) | O Next.js usa PostgreSQL no esquema privado `lizzo_app`, com 13 tabelas. O Lizzo emite as sessões após validar a senha ou a identidade Google. A [variante de 26 tabelas](../supabase/README.md) usa outro esquema e Supabase Auth. | Aproveitar conceitos do modelo de estudo. Aplicá-lo sobre a instalação atual não conecta a aplicação nem transfere contas. |
| [Autenticação](../apps/api/src/modules/auth/login.service.ts) e [perfil](../apps/api/src/modules/auth/profile.controller.ts) | `accounts` tem e-mail único, nome, representação, sal, hash e campos de recuperação. `sessions`, `login_limits` e `stage_admin` separam sessão, limites e as permissões de fundador. A [etapa 09](../supabase/servidor/09_contas_painel.sql) grava o autor em `accounts.provisioned_by`. O prefixo `initial:` no hash bloqueia a sessão até a troca obrigatória. O cadastro com senha ainda não comprova o e-mail. O vínculo Google fica em `accounts.google_identity`. | Manter a identidade individual. O fundador e um gerente de loja têm autoridades diferentes. Verificar o endereço antes de confiar em uma associação. |
| [Assinatura](../apps/api/src/modules/commercial/commercial.controller.ts) e [plano](../packages/domain/src/companies/plans.ts) | A simulação grava empresa, assinatura e acesso do gestor juntos. `subscriptions.account` é a chave primária e `company` é único. `companies.owner` pode ser o marcador técnico `platform`. O valor é 14.000 centavos. | Uma conta só consegue contratar uma empresa hoje. A conta contratante identifica o responsável cadastrado, sem comprovar propriedade jurídica. Para permitir dois negócios do mesmo dono é preciso separar assinatura e vínculo. |
| [API principal](../apps/api/src/modules/workspace/workspace.controller.ts) e [Acessos](../apps/web/src/features/settings/members.tsx) | `access` já é uma associação muitos para muitos. Um par conta e empresa é único quando há usuário. O convite fica com usuário nulo, e-mail, resumo do token e vencimento. Após o aceite, `allowed` limita módulos. Remover acesso apaga o vínculo. | Já há seleção de empresa e revogação. Faltam estado de bloqueio, contagem de vagas, papéis e autorização por ação. Vários valores nulos permitem convites pendentes repetidos. |
| [Cadastros](../apps/web/src/features/records/records.tsx) e [operações](../packages/domain/src/operations/transact.ts) | `entries` guarda registros por empresa, tipo e ID com dados em JSON. `staff` é um profissional usado em agenda e comissão. Uma venda pode indicar um vendedor diferente do operador autenticado. O Essencial inclui os 12 recursos de gestão e a personalização. O [relatório funcional](relatorio-funcional.md) detalha a autorização temporária do fundador. | Nenhum funcionário ganha login por existir na lista de profissionais. Gerenciar acessos deve ser direito do titular do plano, independente de ativar o módulo operacional Equipe. |
| [Diretório](../apps/web/src/features/platform/directory.tsx) e [painel](../apps/web/src/features/platform/platform.tsx) | A lista do fundador exibe metadados e o responsável da assinatura. A busca e a paginação de oito linhas ocorrem no navegador. `leads` são contatos comerciais. Mercado Aurora é interno. | Contagem de funcionários, ficha detalhada, estado operacional e auditoria completa ainda dependem da nova modelagem. Levar filtros, ordenação estável e paginação ao servidor quando crescer. |
| [Histórico e gravações](../apps/api/src/modules/workspace/workspace.controller.ts) | `operations` tem autor, ação, módulo, horário, revisão e pedido único por empresa. Uma restrição de revisão detecta concorrência. Em ambientes internos aparecem 15 atividades recentes. `acceptance` guarda evidências de homologação. | Essa trilha não cobre todas as leituras, autenticações, exportações, mudanças de acesso e valores anteriores. O dono cliente ainda não tem o histórico completo da equipe. |
| [Adaptador PostgreSQL](../apps/api/src/infrastructure/database/postgres.ts) e [adaptador D1](../apps/api/src/infrastructure/database/worker.ts) | No PostgreSQL cada lote abre transação própria. Leituras isoladas e imagens seguem caminhos separados. O Worker de homologação usa D1 e R2 locais. A política `server_only` aceita qualquer linha para `lizzo_server`, dentro dos privilégios SQL. | O filtro de empresa atual depende do código. RLS ligada não significa RLS por empresa. Testar PostgreSQL com o papel real da aplicação é indispensável para validar a nova política. |

## 2. Decisões de arquitetura

| Alternativa | Benefício | Custo e decisão sugerida |
| --- | --- | --- |
| Colocar `company_id` em `accounts` | Simples para uma conta restrita para sempre a um negócio. | Duplica contas quando alguém trabalha em duas lojas, mistura desligamento e exclusão e conflita com os vínculos atuais. Descartar. |
| Evoluir `access` para um vínculo explícito, equivalente a `CompanyMembership` | Preserva o relacionamento existente, permite vários negócios e papéis independentes. | Exige migrar convites e tratar vínculos legados. É a opção recomendada. Evitar manter duas tabelas concorrentes como fonte de autorização. |
| Criar usuário e senha diferentes em cada empresa | Login exclusivamente local à empresa e desligamento simples. | Várias caixas de recuperação, duplicidade de identidade e migração difícil. Só adotaria para um cliente que exija identidades isoladas contratualmente. |
| Um esquema ou banco por empresa | Pode ajudar quando há exigência contratual, backup ou restauração individual. | Multiplica migrações, conexões, monitoramento e suporte. Para o Essencial, manter o banco compartilhado com controles em duas camadas e ambientes de teste e produção independentes. |
| Reescrever em Java agora | Pode aproveitar experiência prévia da equipe com Spring. | Duplica autenticação, testes e implantação durante a transição. Manter TypeScript com módulos internos bem separados. Avaliar um serviço Java só se processamento ou manutenção justificarem. |

### Modelo relacional proposto

Os nomes são referências para discutir decisões. Não há SQL desta proposta para executar.

| Entidade | Chaves e dados essenciais | Responsabilidade e motivo |
| --- | --- | --- |
| `accounts` existente | ID, e-mail normalizado único, `email_verified_at` e estado de segurança global | Uma pessoa, uma credencial. O e-mail de recuperação é controlado pela pessoa. Um dono de empresa jamais altera a identidade global do funcionário. |
| `companies` existente | ID, código público único da empresa, nome, segmento e estado operacional | O código ajuda a entrar como funcionário. Suspensão do negócio é separada da situação comercial. Manter personalizações em JSON e normalizar apenas campos pesquisados ou controlados. |
| `memberships`, evolução de `access` | ID estável, empresa, conta, papel, estado, login local normalizado, criador e datas de ativação, bloqueio e encerramento | Conta 1 para N vínculos e empresa 1 para N vínculos. Garantir unicidade do par empresa e conta e do login por empresa. Preservar o ID ao desativar. A autorização vem deste registro. |
| `activations` | Vínculo, finalidade, destinatário pendente, resumo único, prazo, uso e cancelamento | Separar os links temporários do acesso permanente. Enquanto a identidade ainda não foi confirmada, reservar o vínculo pendente sem conceder acesso. Impedir duas ativações pendentes do mesmo endereço na mesma empresa. |
| `plans` e `subscriptions` | Plano, limite de funcionários, módulos e versão. Assinatura com ID próprio, empresa, contratante, plano, preço contratado, estado e vigência | Permitir várias empresas por conta, manter histórico de preço e impedir duas assinaturas vigentes por empresa. O pagador pode ser diferente do dono. |
| `membership_permissions` | Empresa, vínculo, ação e efeito permitir ou negar | Começar com papéis fixos e catálogo versionado. Gravar apenas exceções. A negativa vence e a exceção não pode superar o plano nem delegar atos exclusivos do dono. |
| Profissional de `staff` | Associação opcional única por empresa entre profissional e vínculo | Profissionais sem acesso continuam existindo. Só criar tabela de profissionais se as referências, consultas ou comissões exigirem. Evitar duplicar CPF ou outros dados sem finalidade. |
| `audit_events` | Empresa, ator, vínculo, instante, ação, recurso, resultado, correlação e alterações filtradas | Consultar atividade e preservar evidências após desligamento. Manter eventos globais de segurança separados. |
| `platform_roles` e `support_grants`, em etapa posterior | Conta administrativa, escopo de suporte, empresa, justificativa, aprovador, início e fim | Separar acesso comercial de suporte. Os fundadores ativos de `stage_admin` já aceitam suporte temporário por pessoa. Avaliar funções adicionais se a equipe crescer. |

**Restrições.** Uma empresa cliente ativa precisa de um proprietário ativo. Um índice único parcial impede dois. A transferência exige transação que bloqueia a empresa, confirma o novo responsável, troca os vínculos e impede ficar sem dono. Reservar essa ação ao fluxo específico de transferência. Chaves estrangeiras compostas por empresa e ID impedem associar venda, equipe, cliente ou arquivo de empresas diferentes. Indexar por empresa e estado, empresa e data, e por conta para listar os vínculos. Evitar excluir em cascata o histórico financeiro ou de auditoria.

**Exemplo.** Marina é dona da empresa A. Rafa opera o caixa de A e futuramente poderá cuidar do estoque de B. Existem duas contas e três vínculos. Entrar em A dá a Rafa apenas os direitos do caixa. Desativar Rafa em A mantém o histórico dessa loja e preserva B. Um vínculo de funcionário jamais autoriza contratar, listar ou administrar outras empresas. O acesso ao fluxo de contratação deve exigir um contexto próprio de proprietário, inclusive em chamadas diretas à API.

### Limite no plano Essencial

Proponho contar por empresa **seis funcionários além do proprietário**. Um acesso pendente reserva vaga até expirar. Um bloqueio temporário mantém a vaga, um desligamento a libera. Profissionais sem login, o proprietário e suporte temporário aprovado ficam fora. Um gerente da empresa também ocupa uma vaga.

No PostgreSQL, criar, reativar, transferir ou reduzir o plano passa pela mesma transação. Bloquear a linha estável da empresa, reler plano e vínculos, descontar pendências vencidas, conferir duplicidade, validar o limite e gravar vínculo e auditoria. Com cinco ocupadas e dois cadastros simultâneos, só um deve entrar. Em D1, usar escrita condicional atômica com controle de revisão e testar a corrida. Em redução de plano, preservar dados e bloquear novas ativações até o dono regularizar o excesso. Aplicar a regra a todos os caminhos, inclusive convites antigos e importações.

## 3. Como o funcionário entra sem o dono conhecer a senha

1. O dono abre **Minha empresa → Acessos**. Digita identificador local, e-mail individual, função e permissões. O servidor reserva a vaga e registra quem fez o cadastro. Um rótulo interno escolhido pelo dono não altera o nome pessoal da conta.
2. O sistema entrega o código da empresa, o login e um link curto de primeiro acesso. A empresa já definiu o vínculo. Não há busca de empresas nem etapa separada para aceitar um convite. O link comprova acesso à caixa e só serve para aquela ativação.
3. Para conta nova, a pessoa define a senha. Para conta existente, exigir autenticação da mesma identidade e confirmação do endereço antes de ativar. Nunca substituir uma senha existente por uma ativação. Se o endereço já for usado, dar resposta neutra ao dono sem revelar outras empresas. A proteção contra cadastro antecipado com e-mail de terceiros precisa estar pronta antes disso.
4. O funcionário entra com **código da empresa, usuário e senha**. O servidor resolve a conta pelo vínculo e revalida seu estado a cada requisição. O e-mail pode ficar restrito à recuperação e às notificações. Para reduzir atrito no primeiro piloto, também é possível usar o login atual com e-mail e senha e entrar automaticamente na única empresa permitida.
5. O funcionário recupera a senha pela caixa individual verificada. Redefinir a senha global encerra as sessões de todas as empresas da pessoa. Desligar de uma empresa invalida apenas o acesso, links, tarefas e permissões dessa empresa. Trocar e-mail exige nova verificação e confirmação do titular. O dono não pode redirecionar a recuperação.
6. Se o envio falhar, permitir reenvio com limite, invalidar o token anterior e conservar o estado pendente. Se a pessoa perder o e-mail, exigir recuperação assistida com verificação independente. Uma caixa coletiva de relatórios nunca deve recuperar contas de funcionários.

Não enviar senha em texto puro nem dar ao proprietário um segredo temporário que funcione como login. Guardar somente hash com sal individual e parâmetros versionados. Separar tokens de ativação, convite de suporte e recuperação. A primeira ativação comprova controle da caixa, sem atestar vínculo trabalhista ou identidade civil. A [orientação da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) fundamenta os controles de recuperação.

## 4. Painéis e controle de ações

| Perfil | Visão e operações propostas | Limites |
| --- | --- | --- |
| Fundador | Diretório comercial, contato necessário do titular, plano, quantidade de vagas, estado da empresa e da assinatura, criação e eventos administrativos | Sem vendas ou dados pessoais de funcionários por padrão. Consulta nominal da equipe exige escopo específico, finalidade registrada, prazo e trilha visível ao dono. |
| Proprietário | Gerencia vínculos, permissões, dados da empresa, relatórios, integrações, faturamento e auditoria da empresa | Pode bloquear e desligar. Não vê senhas nem modifica nomes ou credenciais pessoais de terceiros. |
| Gerente | Operação e aprovações expressamente delegadas, como estorno com motivo | Sem transferência de titularidade, segredos fiscais ou ampliação dos próprios direitos. |
| Caixa e vendedor | Preços, disponibilidade, abertura do próprio turno, venda e recebimento autorizado | Bloquear custo, margem, exportação em massa e alteração de preços por padrão. |
| Estoquista | Produtos, recebimento e movimentos permitidos | Não recebe extratos nem liquida contas. |
| Financeiro | Contas e recebimentos, conciliação e relatórios autorizados | Visualizar, exportar e enviar a terceiros são ações distintas. |

**Regra do servidor.** A permissão efetiva exige sessão válida, vínculo ativo da empresa solicitada, plano e módulo disponíveis, ação permitida e escopo do recurso. Aplicar condições como turno próprio, teto de desconto e aprovação de outra pessoa. Uma venda pode baixar estoque e registrar o recebimento por uma operação interna limitada, sem conceder ao caixa edição geral de estoque ou leitura dos saldos financeiros. O ator vem da sessão. O vendedor atribuído à venda é um campo separado.

### Backend atual e alternativa Spring

| Camada | Evolução no Next.js | Equivalente em Java e Spring |
| --- | --- | --- |
| Entrada | Rotas finas, DTOs validados com Zod, cabeçalhos de origem e sessão. O ID da empresa é uma solicitação a validar. | `SecurityFilterChain`, proteção CSRF para sessão em cookie, autenticação e filtro de contexto após autenticação. `@RestController`, DTOs e Bean Validation. |
| Autorização | Função central resolve conta, vínculo e permissões. Negar por padrão. | `@EnableMethodSecurity` e `@PreAuthorize` com política por ação e empresa nos serviços. Revalidar o recurso dentro da transação. |
| Serviço | Casos de uso de equipe, vendas, recebimentos e relatórios. Abrir uma transação que inclua leitura, escrita e auditoria. | Serviços Spring com `@Transactional`, política de rollback explícita para falhas relevantes, validação do estado e bloqueio quando necessário. |
| Dados | Repositórios exigem empresa e identificador. Retornar só as colunas liberadas. | Spring Data JPA ou JDBC com consultas delimitadas por empresa, projeções e restrições compostas. Evitar consultas globais por ID. |
| Tarefas | Uma fila durável para relatórios, mensagens e fiscal. Revalidar a empresa e a autorização do trabalho. | Spring Batch para lotes reiniciáveis e consumidores com contexto explícito. Nenhum trabalhador herda implicitamente uma sessão HTTP. |

Consulte a documentação oficial sobre [filtros do Spring Security](https://docs.spring.io/spring-security/reference/servlet/architecture.html), [segurança de métodos](https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html) e [transações](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html). Migrar o backend também exigiria hospedar a JVM, migrar cookies e sessões ou manter compatibilidade, testar os dois ambientes e definir um único responsável por cada escrita.

### Isolamento também no PostgreSQL

- Obter a identidade da sessão no servidor. Permitir consulta mínima dos vínculos do próprio usuário para escolher empresa. Usar rota e projeção separadas para o diretório comercial. Nem a consulta de vínculos nem o diretório precisam liberar todas as linhas operacionais.
- Fixar conta e empresa validadas na **mesma conexão e transação** de cada caso de uso, com parâmetros locais como `set_config(..., true)`. A ausência de contexto deve negar acesso. O [pooler transacional](https://supabase.com/docs/guides/database/connecting-to-postgres) pode reutilizar conexões. Nunca depender de estado global da conexão ou da seleção salva no navegador.
- Substituir a política ampla nas tabelas operacionais. Adicionar outra política permissiva ao lado de `USING (true)` manteria a abertura. Usar `USING` para linhas visíveis e `WITH CHECK` para impedir escrita em outra empresa. Validar a associação ativa sem políticas recursivas. O papel da aplicação deve continuar sem propriedade das tabelas, sem superusuário e sem `BYPASSRLS`. Ver [políticas do PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) e [duração de SET LOCAL](https://www.postgresql.org/docs/current/sql-set.html).
- Rever consultas isoladas, imagens, downloads, agregados, tarefas, webhooks e chaves de cache. Hoje definir o contexto apenas em um lote não cobre a consulta seguinte nem o acesso direto às imagens. D1 não executa essas políticas do PostgreSQL. Manter os filtros da aplicação e testes equivalentes nos dois ambientes.
- Um contexto configurável pelo servidor é uma defesa contra consultas mal delimitadas. Uma credencial de servidor comprometida continua crítica. Separar papéis de migração, autenticação, administração cadastral e operação, usar SQL parametrizado e segredos restritos.

## 5. Auditoria e privacidade

O dono deve poder filtrar por operador, data, ação, módulo, resultado e registro. Para cada ação de negócio, registrar ID do evento, empresa, conta e vínculo estáveis, papel no momento, horário UTC, tipo e ID do recurso, resultado, motivo, identificador da requisição e somente os campos alterados permitidos. Exemplo de alteração de preço — produto P42, de R$ 12,00 para R$ 13,50, por Rafa, com horário e motivo. O desligamento não apaga esse evento.

Registrar inclusão, alteração, arquivamento, estoque, venda, desconto, estorno, baixa, permissão, bloqueio, consulta sensível, importação, exportação, download, envio, acesso de suporte e tentativas negadas. Ações automáticas precisam identificar o serviço e o solicitante original. Não registrar senha, token, chave, certificado, planilha completa, texto livre confidencial ou dados de outra empresa. Ações pessoais de outra empresa e logins globais não aparecem ao empregador.

Gravar o evento de sucesso na transação da operação. Para recusas e falhas que exigem rollback, usar canal de segurança separado com correlação. Conceder somente inserção ao escritor de auditoria, leitura por empresa ao gestor e nenhum direito de editar ou excluir pelo aplicativo. Exportar cópias protegidas contra alteração e monitorar falhas de gravação. Arquivamento e descarte ficam com função segregada e política documentada. Não prometer imutabilidade absoluta contra um administrador de infraestrutura.

A finalidade é apurar atos de trabalho no Lizzo. Explicar aos funcionários o que é registrado e por quanto tempo, limitar acessos, rever contratos, bases legais e operadores, definir atendimento aos titulares e testar incidentes e restauração. A [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), em particular os arts. 6º, 37 e 46, e o [guia de logs da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) orientam essa revisão. A arquitetura por si só não comprova conformidade.

## 6. Ordem de entrega proposta

| Etapa | Entrega após aprovação | Condição para avançar |
| --- | --- | --- |
| 1. Identidade | Inventariar vínculos da homologação com backup e restauração ensaiada. Validar e-mail, primeiro acesso e segundo fator administrativo. | Uma conta antecipadamente cadastrada ou um link usado não toma outro perfil. Recuperação real chega à caixa controlada. |
| 2. Isolamento | Criar transação por caso de uso, repositórios delimitados, novos vínculos, papéis, política de banco e auditoria básica. | Testes com dois clientes e um fundador bloqueiam acesso cruzado até por ID, imagem, relatório e conexão reutilizada. |
| 3. Equipe | Painel do dono, seis vagas, ativação sem convite manual, bloqueio e histórico. No diretório geral, vínculos agregados e suporte com prazo. | Dois cadastros simultâneos disputando a sexta vaga geram exatamente uma ativação possível. Revogação interrompe as requisições seguintes. |
| 4. Arquivos e PDV | Catálogo, importação validada, relatórios, caixa por turno, recebimentos e estornos. Acrescentar fiado somente quando os saldos forem conciliáveis. | Importação repetida não duplica estoque. A mesma venda ou baixa repetida não duplica lançamentos. |
| 5. Integrações | Escolher UF e município piloto, simular emissão com um provedor. Avaliar integrações do Google Workspace e IA por empresa em etapas separadas. | Homologar rejeição, reenvio, revogação de credencial e falha do fornecedor antes de habilitar cada integração. Resolver obrigações fiscais aplicáveis antes de vendas reais. |

**Migração sem perder dados.** Criar estruturas aditivas em uma cópia de homologação. Vincular o gestor somente quando assinatura, conta e acesso coincidirem. Separar marcadores internos, assinaturas ausentes e duplicidades para revisão. Não inferir propriedade por nome ou e-mail. Converter os módulos antigos para a menor permissão compatível e revisar ações sensíveis. Identificar empresas acima do limite sem remover ninguém automaticamente. Comparar contagens, permissões, saldos e respostas antes do corte por empresa. Na transição, escolher uma única fonte de verdade para cada escrita. Manter dados legados até a validação. Em caso de falha, interromper gravações afetadas, reconciliar eventos recentes e restaurar a versão compatível sem reabrir uma política ampla.

**Pontos para aprovação.** Confirmar se as seis vagas excluem o dono, se bloqueios reservam vaga e se o login diário usa código da empresa e usuário ou o e-mail já existente. Escolher a primeira operação fiscal por UF, município, regime e volume. Até a aprovação, estas são propostas.
