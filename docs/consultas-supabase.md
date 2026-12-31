# Manual de consultas e manutenção do Lizzo no Supabase

**68 consultas de leitura e 3 ensaios reversíveis.** Referência para os colaboradores que administram o PostgreSQL do Lizzo. Cobre as 14 tabelas da instalação até a etapa 09 e mostra como adaptar as consultas a novas perguntas. As possibilidades de combinação de filtros e relatórios são abertas.

[Instalação do servidor](../supabase/servidor/README.md) · [Privacidade](privacidade.md) · [Arquitetura](../ARCHITECTURE.md) · [Validação dos exemplos](../tests/postgres/consultas.mjs) · [Procedimento de correção](#corrigir)

## Primeiro acesso

1. Abra o projeto correto no painel do Supabase, entre em **SQL Editor → New query** e selecione o banco de homologação para praticar. Execute um bloco completo de cada vez com **Run**. Comece pela [Q01](#q01) e [Q02](#q02).
2. Para investigar uma empresa autorizada, procure o nome na [Q09](#q09), confirme o titular na [Q10](#q10) e copie o ID da loja. Substitua apenas o texto entre aspas simples em `'ID_DA_EMPRESA'`. Preserve as aspas. O ID da conta é outro valor.
3. Use o índice ou procure a palavra com **Ctrl + F**. Por exemplo, para conferir um fiado, consulte [Q42](#q42), copie o ID do cliente para [Q43](#q43), localize a venda e veja [Q44](#q44) e [Q45](#q45). Confira a consistência na [Q47](#q47).
4. Guarde resultados apenas no ambiente autorizado. O SQL Editor pode registrar o texto consultado. Prefira identificadores a dados pessoais. Nunca coloque senhas, chaves, cookies ou tokens em consultas de diagnóstico, issues ou ferramentas de IA.

> **Escopo de acesso.** Uma conexão administrativa pode ver várias empresas. O SQL Editor não passa pela autenticação nem pela autorização temporária do Lizzo. Ser fundador do produto não autoriza a consulta dos dados de uma loja. Confirme autorização e finalidade antes de acessar dados operacionais. As consultas globais são destinadas à administração técnica ou comercial autorizada. Leia a [política de acesso do projeto](../supabase/servidor/01_instalar.sql) e a [documentação oficial de RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Como ler os resultados

| Elemento | Como interpretar |
| --- | --- |
| `lizzo_app` | Esquema privado do projeto. Use sempre o nome completo. O modo local com D1 tem outro banco. Rodar o SQL aqui afeta apenas o PostgreSQL selecionado. |
| `company` e `id` | Os IDs são texto. Para relacionar registros operacionais, compare também a empresa nas junções. Filtrar só o ID de uma venda é insuficiente. |
| `data`, `config` e `allowed` | Colunas de texto contendo JSON. `::jsonb` permite ler a estrutura, `->` conserva JSON, `->>` retorna texto e `#>>` acessa um caminho. Extraia só os campos necessários. |
| `created`, `expires`, `at` | Milissegundos desde a época Unix. Divida por 1000 e converta para o fuso de São Paulo. As datas de negócio em `date`, `due` e `expiry` usam ano-mês-dia. |
| Valores e quantidades | Montantes ficam em centavos. Divida por 100 para obter reais. Quantidades já estão na unidade do item. Um campo percentual segue sua regra própria. |
| Vazio, zero ou `NULL` | Sem linhas pode significar ID incorreto, perfil sem permissão ou fluxo ainda não utilizado. Zero é uma contagem ou valor. `NULL` indica campo ausente, uma relação inexistente ou um agregado sem valores. |
| `LIMIT` | Restringe as linhas exibidas. Não transforme um recorte das últimas linhas em total de todo o período. |
| Marcadores | Substitua `ID_DA_CONTA`, `ID_DO_OPERADOR`, `ID_DO_PRODUTO`, `ID_DO_CLIENTE`, `ID_DA_VENDA` e `ID_DA_SOLICITACAO` conforme cada pergunta. Os textos de busca, datas e e-mails são fictícios. Não cole entrada desconhecida no SQL. Em código, use parâmetros. |

## Mapa das tabelas

| Área | Tabelas e responsabilidade |
| --- | --- |
| Identidade | `accounts` guarda a identidade da plataforma. `stage_admin` identifica fundadores. `sessions`, `login_limits` e `oauth_requests` guardam estados temporários. |
| Empresas | `companies` contém configurações e revisão. `subscriptions` relaciona o titular ao plano e à loja. `access` mantém vínculos, convites e suporte temporário. |
| Operações | `entries` separa produtos, vendas, operadores, conversas e outros tipos por `kind`. `operations` identifica a conta, a ação, a requisição e a revisão gravada. |
| Arquivos e testes | `images` contém mídias binárias. `acceptance` guarda a última avaliação de cada cenário de homologação. |
| Plataforma | `leads` reúne solicitações comerciais. `wa_inbox` guarda mensagens externas e registros privados da integração. Ambas são globais. |

<a id="indice"></a>
## Índice de perguntas

**[1. Instalação e segurança](#grupo-1)**

- [Q01 · Estou no banco e no esquema corretos?](#q01)
- [Q02 · Quais das 14 tabelas existem e têm RLS?](#q02)
- [Q03 · Quais são as colunas e os tipos?](#q03)
- [Q04 · Até onde vão os sinais de atualização do banco?](#q04)
- [Q05 · Quais políticas de acesso a dados estão ativas?](#q05)
- [Q06 · Quais papéis podem ler ou alterar cada tabela?](#q06)
- [Q07 · Quais chaves e restrições protegem os registros?](#q07)
- [Q08 · Quais índices existem?](#q08)

**[2. Empresas, planos e cadastro comercial](#grupo-2)**

- [Q09 · Como encontro o ID da loja pelo nome?](#q09)
- [Q10 · Quem é o titular da empresa?](#q10)
- [Q11 · Quantas assinaturas há por estado e preço?](#q11)
- [Q12 · Como confiro as mensalidades da loja?](#q12)
- [Q13 · Que módulos e restrições foram salvos?](#q13)
- [Q14 · Quais módulos personalizados e campos foram criados?](#q14)
- [Q15 · Quantas solicitações chegaram pela página comercial?](#q15)
- [Q16 · Como encontro uma solicitação comercial específica?](#q16)

**[3. Contas, autenticação e permissões](#grupo-3)**

- [Q17 · Uma conta existe e ainda precisa trocar a senha inicial?](#q17)
- [Q18 · Quais contas são fundadoras?](#q18)
- [Q19 · Quem criou a conta e qual é o seu vínculo?](#q19)
- [Q20 · Quantas sessões ainda estão dentro da validade?](#q20)
- [Q21 · Existe um pedido válido de recuperação de senha?](#q21)
- [Q22 · Há solicitações de login Google em andamento?](#q22)
- [Q23 · Há contadores de limite de requisições ativos?](#q23)
- [Q24 · Quem tem vínculo comum ou convite pendente na loja?](#q24)
- [Q25 · Qual fundador recebeu permissão temporária de suporte?](#q25)
- [Q26 · Quais operadores existem e o que podem fazer?](#q26)
- [Q27 · Quais caixas foram configurados para a equipe?](#q27)

**[4. Estoque, cadastros e personalização](#grupo-4)**

- [Q28 · Que tipos de registro há nessa empresa?](#q28)
- [Q29 · Como descobrir quais campos existem em um módulo?](#q29)
- [Q30 · Como localizar um produto por SKU, GTIN ou nome?](#q30)
- [Q31 · Quais itens chegaram ao estoque mínimo?](#q31)
- [Q32 · Quais lotes venceram ou vencem nos próximos 30 dias?](#q32)
- [Q33 · Quanto vale o estoque a custo e a preço de venda?](#q33)
- [Q34 · Quais variações pertencem a uma grade?](#q34)
- [Q35 · Há códigos repetidos no catálogo?](#q35)
- [Q36 · O que entrou e saiu de um produto?](#q36)
- [Q37 · Quais unidades, modelos de etiqueta e promoções a loja salvou?](#q37)
- [Q38 · Quantos clientes, fornecedores e profissionais estão ativos?](#q38)

**[5. Vendas, fiado, financeiro e caixa](#grupo-5)**

- [Q39 · Quantas vendas foram registradas em um período?](#q39)
- [Q40 · Como localizo uma venda, seu cliente, vendedor e operador?](#q40)
- [Q41 · Quais itens e preços compuseram a venda?](#q41)
- [Q42 · Quanto cada cliente ainda deve no fiado?](#q42)
- [Q43 · Como vejo o histórico de compras de um cliente?](#q43)
- [Q44 · Em que momento cada parcela foi recebida ou estornada?](#q44)
- [Q45 · Quais lançamentos financeiros, entregas e pedidos estão ligados à venda?](#q45)
- [Q46 · Quais contas do financeiro ainda estão a pagar ou a receber?](#q46)
- [Q47 · Há divergência entre o saldo de fiado e os títulos pendentes?](#q47)
- [Q48 · Quais turnos de caixa continuam abertos e com qual saldo?](#q48)
- [Q49 · O caixa fechou com falta ou sobra?](#q49)
- [Q50 · Quantas ordens Pix têm referência de uso registrada?](#q50)
- [Q51 · Qual foi a movimentação financeira realizada no período?](#q51)

**[6. Operação, auditoria e atendimento](#grupo-6)**

- [Q52 · O que falta entregar, preparar ou atender?](#q52)
- [Q53 · Quais ações foram gravadas e por qual conta?](#q53)
- [Q54 · Como conferir a atividade de um operador específico?](#q54)
- [Q55 · Quando o suporte foi concedido, usado ou revogado?](#q55)
- [Q56 · A revisão atual acompanha a última operação?](#q56)
- [Q57 · Uma importação de cadastros realmente gravou alterações?](#q57)
- [Q58 · Quantas mensagens foram enviadas por cada lado?](#q58)
- [Q59 · A última conversa precisa de resposta?](#q59)
- [Q60 · Quantos atendimentos foram finalizados e qual a nota média?](#q60)
- [Q61 · Quanto espaço ocupam as mídias da empresa?](#q61)
- [Q62 · Qual foi o volume de mensagens de WhatsApp da plataforma?](#q62)
- [Q63 · Quais cenários de homologação têm resultado salvo?](#q63)

**[7. Diagnóstico de desempenho e integridade](#grupo-7)**

- [Q64 · Quanto espaço cada tabela ocupa?](#q64)
- [Q65 · Quantas conexões da API estão em uso ou aguardando bloqueio?](#q65)
- [Q66 · Como analisar o plano de leitura do estoque?](#q66)
- [Q67 · Há registros de negócio com ID ou tipo divergentes do JSON?](#q67)
- [Q68 · Há lançamentos que apontam para vendas ausentes na própria empresa?](#q68)

**[8. Ensaios de manutenção com reversão](#grupo-8)**

- [Q69 · Como simular a correção de uma solicitação comercial?](#q69)
- [Q70 · Como ensaiar uma correção de representação em uma conta de teste?](#q70)
- [Q71 · Como ensaiar a invalidação de um link de recuperação pendente?](#q71)

<a id="grupo-1"></a>
## 1. Instalação e segurança

Use esta seção quando aparecer um erro de relação ou coluna inexistente, ou antes de revisar acessos. As consultas de catálogo mostram o que o papel atual consegue enxergar.

<a id="q01"></a>
### Q01 · Estou no banco e no esquema corretos?

Confira também o nome do projeto no painel. Vários projetos usam um banco chamado `postgres`. Um valor nulo para o esquema ou a tabela indica que a instalação precisa ser conferida.

```sql
SELECT current_database() AS banco, current_user AS papel,
       current_setting('TimeZone') AS fuso_da_sessao,
       to_regnamespace('lizzo_app') AS esquema,
       to_regclass('lizzo_app.accounts') AS contas,
       to_regclass('lizzo_app.entries') AS registros;
```

<a id="q02"></a>
### Q02 · Quais das 14 tabelas existem e têm RLS?

A instalação completa até a etapa 09 inclui 14 tabelas. Cada uma deve aparecer com `existe` e `rls` verdadeiros e política `server_only`. Se houver divergência, confira o instalador antes de prosseguir.

```sql
WITH esperado(tabela) AS (
  SELECT unnest(ARRAY[
    'accounts','stage_admin','sessions','login_limits','companies',
    'access','entries','operations','acceptance','images','leads',
    'subscriptions','oauth_requests','wa_inbox'
  ])
)
SELECT e.tabela, t.tablename IS NOT NULL AS existe, t.rowsecurity AS rls,
       EXISTS (SELECT 1 FROM pg_policies p
               WHERE p.schemaname = 'lizzo_app' AND p.tablename = e.tabela
                 AND p.policyname = 'server_only') AS politica
FROM esperado e LEFT JOIN pg_tables t
  ON t.schemaname = 'lizzo_app' AND t.tablename = e.tabela
ORDER BY e.tabela;
```

<a id="q03"></a>
### Q03 · Quais são as colunas e os tipos?

Retorna a estrutura sem ler o conteúdo dos registros. Para uma tabela, acrescente `AND table_name = 'accounts'` antes de `ORDER BY`.

```sql
SELECT table_name, column_name, data_type, is_nullable, is_identity
FROM information_schema.columns
WHERE table_schema = 'lizzo_app'
ORDER BY table_name, ordinal_position;
```

<a id="q04"></a>
### Q04 · Até onde vão os sinais de atualização do banco?

Confere artefatos das etapas 03 a 09. A etapa 08 é histórica e a 09 substitui seu limite de dois fundadores. Esses sinais ajudam no diagnóstico, sem provar a ordem de execução. Nunca rode a etapa 02 para testar uma conexão, pois ela altera a senha técnica.

```sql
SELECT EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema='lizzo_app' AND table_name='accounts'
                 AND column_name='representation') AS perfil,
       EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema='lizzo_app' AND table_name='accounts'
                 AND column_name='reset_expires') AS recuperacao,
       to_regclass('lizzo_app.oauth_requests') IS NOT NULL AS google,
       EXISTS (SELECT 1 FROM pg_constraint
               WHERE conrelid = to_regclass('lizzo_app.images')
                 AND pg_get_constraintdef(oid) LIKE '%video/mp4%') AS midia,
       to_regclass('lizzo_app.wa_inbox') IS NOT NULL AS whatsapp,
       to_regclass('lizzo_app.stage_admin_user_uq') IS NOT NULL AS fundador_unico,
       to_regprocedure('lizzo_app.provision_account(text,text,text,text,text,text,text,text,boolean)')
         IS NOT NULL AS contas_pelo_painel;
```

<a id="q05"></a>
### Q05 · Quais políticas de acesso a dados estão ativas?

Verifique o papel, o comando e as duas expressões. No modelo atual, `server_only` admite o papel `lizzo_server` com condições verdadeiras. A API precisa validar a empresa em cada operação.

```sql
SELECT tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'lizzo_app'
ORDER BY tablename, policyname;
```

<a id="q06"></a>
### Q06 · Quais papéis podem ler ou alterar cada tabela?

Inclui apenas os papéis existentes. Os papéis da API pública não devem receber acesso direto às tabelas privadas. Investigue privilégios inesperados, inclusive os herdados. Um privilégio de tabela não garante que a política RLS permita todas as linhas.

```sql
SELECT r.rolname, t.tablename, r.rolsuper, r.rolbypassrls,
       has_schema_privilege(r.oid, 'lizzo_app', 'USAGE') AS usa_esquema,
       has_table_privilege(r.oid, c.oid, 'SELECT') AS le,
       has_table_privilege(r.oid, c.oid, 'INSERT') AS insere,
       has_table_privilege(r.oid, c.oid, 'UPDATE') AS altera,
       has_table_privilege(r.oid, c.oid, 'DELETE') AS exclui
FROM pg_roles r CROSS JOIN pg_tables t
JOIN pg_class c ON c.oid = to_regclass(format('%I.%I',t.schemaname,t.tablename))
WHERE t.schemaname = 'lizzo_app'
  AND r.rolname IN ('lizzo_server','anon','authenticated','service_role')
ORDER BY r.rolname, t.tablename;
```

<a id="q07"></a>
### Q07 · Quais chaves e restrições protegem os registros?

Procure as chaves compostas. `entries` identifica uma linha por empresa e ID. A unicidade de `operations` ajuda a impedir que um reenvio seja aplicado duas vezes.

```sql
SELECT c.relname AS tabela, k.conname AS restricao,
       pg_get_constraintdef(k.oid) AS regra
FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid
WHERE c.relnamespace = to_regnamespace('lizzo_app')
ORDER BY c.relname, k.conname;
```

<a id="q08"></a>
### Q08 · Quais índices existem?

Compare a coluna inicial de cada índice com os filtros da consulta lenta. Uma lista de índices não justifica criar ou remover outro índice sem medir o impacto.

```sql
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'lizzo_app'
ORDER BY tablename, indexname;
```

[Voltar ao índice](#indice)

<a id="grupo-2"></a>
## 2. Empresas, planos e cadastro comercial

Comece pela Q09. Use o ID confirmado em todas as consultas da empresa. Uma assinatura identifica o titular comercial. `companies.owner` também aceita marcadores internos. O diretório abaixo exige autorização de administração da plataforma.

<a id="q09"></a>
### Q09 · Como encontro o ID da loja pelo nome?

Troque `NOME_DA_LOJA` por parte do nome. Confira o ramo, a data de criação e o vínculo antes de escolher entre homônimos. Uma demonstração em memória pode não ter linha persistida.

```sql
SELECT c.id, c.config::jsonb->>'name' AS loja,
       c.config::jsonb->>'sector' AS ramo,
       CASE WHEN s.company IS NOT NULL THEN 'assinante'
            WHEN c.owner IN ('demo','archived-demo') OR c.demo_for IS NOT NULL
              THEN 'amostra'
            WHEN c.owner LIKE 'studio:%' THEN 'modelo interno'
            ELSE 'revisar vínculo' END AS tipo,
       to_timestamp(c.created/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS criada
FROM lizzo_app.companies c LEFT JOIN lizzo_app.subscriptions s ON s.company=c.id
WHERE strpos(lower(c.config::jsonb->>'name'),lower('NOME_DA_LOJA')) > 0
ORDER BY c.created DESC LIMIT 30;
```

<a id="q10"></a>
### Q10 · Quem é o titular da empresa?

A referência usada pelo aplicativo é `subscriptions.account`. Um resultado sem titular pede conferência do tipo de espaço. O primeiro fundador não é automaticamente dono de uma loja.

```sql
SELECT c.id, c.config::jsonb->>'name' AS empresa, a.id AS conta,
       a.name AS titular, a.representation AS representacao,
       s.state AS assinatura, s.amount/100.0 AS valor_reais, c.revision
FROM lizzo_app.companies c
LEFT JOIN lizzo_app.subscriptions s ON s.company=c.id
LEFT JOIN lizzo_app.accounts a ON a.id=s.account
WHERE c.id='ID_DA_EMPRESA';
```

<a id="q11"></a>
### Q11 · Quantas assinaturas há por estado e preço?

Consulta global da plataforma. O valor contratado é uma referência do plano. Um estado `simulada` não confirma recebimento e estas somas não medem receita realizada.

```sql
SELECT state AS estado, amount/100.0 AS preco_reais,
       count(*) AS assinaturas, sum(amount)/100.0 AS valor_nominal_reais
FROM lizzo_app.subscriptions
GROUP BY state, amount ORDER BY state, amount;
```

<a id="q12"></a>
### Q12 · Como confiro as mensalidades da loja?

Uma fatura do SaaS em `invoice` é diferente de uma cobrança Pix da loja. Confira o período, o valor e o estado. O link externo de pagamento fica fora do resultado.

```sql
SELECT d->>'period' AS periodo, d->>'state' AS estado,
       (d->>'amount')::numeric/100 AS reais,
       to_timestamp((d->>'paidAt')::bigint/1000.0)
         AT TIME ZONE 'America/Sao_Paulo' AS quitada_em
FROM (SELECT data::jsonb AS d FROM lizzo_app.entries
      WHERE company='ID_DA_EMPRESA' AND kind='invoice') f
ORDER BY periodo DESC LIMIT 24;
```

<a id="q13"></a>
### Q13 · Que módulos e restrições foram salvos?

Mostra a configuração persistida. Módulos disponíveis para um usuário ainda dependem do perfil, do contexto de suporte e dos recursos ativos no servidor. Campos ausentes podem receber padrões na aplicação.

```sql
SELECT config::jsonb->'enabled' AS modulos,
       coalesce(config::jsonb->'disabled','[]'::jsonb) AS funcoes_desativadas,
       coalesce(config::jsonb->'supportBlocked','[]'::jsonb) AS bloqueios_suporte,
       config::jsonb->>'layout' AS layout, revision
FROM lizzo_app.companies WHERE id='ID_DA_EMPRESA';
```

<a id="q14"></a>
### Q14 · Quais módulos personalizados e campos foram criados?

Exibe a estrutura, sem os valores preenchidos pelos clientes. A chave do módulo pode ser usada na Q28 para descobrir a quantidade de registros.

```sql
SELECT m->>'key' AS chave, m->>'label' AS modulo,
       jsonb_array_length(m->'fields') AS campos, m->'fields' AS estrutura
FROM lizzo_app.companies c
CROSS JOIN LATERAL jsonb_array_elements(c.config::jsonb->'custom') m
WHERE c.id='ID_DA_EMPRESA' ORDER BY chave;
```

<a id="q15"></a>
### Q15 · Quantas solicitações chegaram pela página comercial?

Visão global dos pedidos de personalização por dia e situação, sem e-mails, telefones ou texto livre. Uma solicitação comercial não implica contratação.

```sql
SELECT (to_timestamp(created/1000.0) AT TIME ZONE 'America/Sao_Paulo')::date AS dia,
       state AS situacao, count(*) AS pedidos
FROM lizzo_app.leads
GROUP BY dia, state ORDER BY dia DESC, state LIMIT 90;
```

<a id="q16"></a>
### Q16 · Como encontro uma solicitação comercial específica?

Use somente o e-mail exato informado pelo solicitante, em ambiente autorizado. O exemplo usa endereço fictício. O SQL Editor pode guardar o texto da consulta no histórico.

```sql
SELECT id, state, to_timestamp(created/1000.0)
         AT TIME ZONE 'America/Sao_Paulo' AS recebida
FROM lizzo_app.leads WHERE lower(email)=lower('contato@example.test')
ORDER BY created DESC LIMIT 10;
```

[Voltar ao índice](#indice)

<a id="grupo-3"></a>
## 3. Contas, autenticação e permissões

O login da plataforma usa `lizzo_app.accounts`. O vínculo Google é complementar. Os perfis de operador da loja usam outra estrutura. Não pesquise senhas e não copie dados de autenticação para suporte. Para resolver problemas, use o [fluxo de recuperação](recuperacao.md) e o [guia de Google](google.md).

<a id="q17"></a>
### Q17 · Uma conta existe e ainda precisa trocar a senha inicial?

Consulte pelo e-mail exato em minúsculas. A consulta devolve somente identificadores e indicadores. A condição de senha inicial reproduz o marcador usado no login. Ter vínculo Google não garante que a configuração externa esteja correta.

```sql
SELECT id, google_identity IS NOT NULL AS google_vinculado,
       hash LIKE 'initial:%' AS troca_inicial_pendente,
       provisioned_by IS NOT NULL AS criada_pelo_painel,
       to_timestamp(created/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS cadastro
FROM lizzo_app.accounts WHERE email='conta@example.test';
```

<a id="q18"></a>
### Q18 · Quais contas são fundadoras?

O campo `slot` identifica o registro em `stage_admin`. Desde a etapa 09, a restrição aceita números positivos. Ser fundador não concede acesso operacional automático às empresas.

```sql
SELECT f.slot, f."user" AS conta, a.name AS nome,
       a.hash LIKE 'initial:%' AS troca_inicial_pendente,
       to_timestamp(f.created/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS desde
FROM lizzo_app.stage_admin f JOIN lizzo_app.accounts a ON a.id=f."user"
ORDER BY f.slot;
```

<a id="q19"></a>
### Q19 · Quem criou a conta e qual é o seu vínculo?

Diferencia conta criada no painel, fundador e assinatura. Um campo de criador vazio também pode indicar conta antiga. O vínculo de convidado é consultado na Q24.

```sql
SELECT a.id, a.provisioned_by AS criada_por, f.slot AS fundador,
       s.company AS titular_de, s.state AS estado_do_plano
FROM lizzo_app.accounts a
LEFT JOIN lizzo_app.stage_admin f ON f."user"=a.id
LEFT JOIN lizzo_app.subscriptions s ON s.account=a.id
WHERE a.id='ID_DA_CONTA';
```

<a id="q20"></a>
### Q20 · Quantas sessões ainda estão dentro da validade?

O número indica sessões com prazo válido, sem identificar quem está online. A API também exige a vinculação correta do navegador. Sessões antigas podem já ter sido removidas.

```sql
SELECT count(*) FILTER (WHERE expires > extract(epoch FROM now())*1000) AS no_prazo,
       count(*) FILTER (WHERE expires <= extract(epoch FROM now())*1000) AS expiradas,
       to_timestamp(max(expires)/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS ultimo_prazo
FROM lizzo_app.sessions WHERE account='ID_DA_CONTA';
```

<a id="q21"></a>
### Q21 · Existe um pedido válido de recuperação de senha?

Mostra apenas a existência e a validade do pedido. O banco não comprova a entrega do e-mail. Use o fluxo da aplicação para pedir outro link.

```sql
SELECT id, CASE WHEN reset_digest IS NULL THEN 'sem pedido'
                WHEN reset_expires > extract(epoch FROM now())*1000 THEN 'no prazo'
                ELSE 'expirado' END AS recuperacao,
       to_timestamp(reset_expires/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS expira
FROM lizzo_app.accounts WHERE id='ID_DA_CONTA';
```

<a id="q22"></a>
### Q22 · Há solicitações de login Google em andamento?

Contagem global de estados temporários do OAuth. Uma solicitação expirada pode resultar de abandono. As linhas consumidas podem desaparecer, então não use este total como métrica histórica de login.

```sql
SELECT CASE WHEN link_session IS NULL THEN 'entrada' ELSE 'vinculação' END AS fluxo,
       count(*) FILTER (WHERE expires > extract(epoch FROM now())*1000) AS no_prazo,
       count(*) FILTER (WHERE expires <= extract(epoch FROM now())*1000) AS expiradas
FROM lizzo_app.oauth_requests GROUP BY 1;
```

<a id="q23"></a>
### Q23 · Há contadores de limite de requisições ativos?

Diagnóstico global das janelas de limitação. O nome `login_limits` também cobre outras operações. Um contador não corresponde necessariamente a uma pessoa ou tentativa de senha incorreta.

```sql
SELECT count(*) AS janelas_ativas, max("count") AS maior_contador,
       to_timestamp(min(resets)/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS proximo_reinicio
FROM lizzo_app.login_limits WHERE resets > extract(epoch FROM now())*1000;
```

<a id="q24"></a>
### Q24 · Quem tem vínculo comum ou convite pendente na loja?

Um convite ainda sem conta depende do prazo. Para vínculos aceitos, a presença de `user` é o indicador relevante. A autorização temporária de suporte aparece separadamente na Q25.

```sql
SELECT id AS vinculo, "user" AS conta, allowed::jsonb AS modulos,
       CASE WHEN "user" IS NOT NULL THEN 'vinculado'
            WHEN expires > extract(epoch FROM now())*1000 AND token IS NOT NULL
              THEN 'convite no prazo' ELSE 'convite indisponível' END AS situacao
FROM lizzo_app.access
WHERE company='ID_DA_EMPRESA' AND allowed::jsonb <> '["@lizzo-support"]'::jsonb
ORDER BY id;
```

<a id="q25"></a>
### Q25 · Qual fundador recebeu permissão temporária de suporte?

Exige empresa assinante, fundador e marcador de suporte. O titular concede ou revoga pela interface. Um prazo válido é apenas uma condição de autorização. A sessão e o escopo da operação continuam sendo verificados pela API.

```sql
SELECT f.slot, a."user" AS fundador,
       to_timestamp(a.expires/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS expira,
       a.expires > extract(epoch FROM now())*1000 AS no_prazo
FROM lizzo_app.access a
JOIN lizzo_app.stage_admin f ON f."user"=a."user"
JOIN lizzo_app.subscriptions s ON s.company=a.company
WHERE a.company='ID_DA_EMPRESA' AND a.allowed='["@lizzo-support"]';
```

<a id="q26"></a>
### Q26 · Quais operadores existem e o que podem fazer?

A configuração privada da equipe inclui credenciais. Selecione apenas as propriedades mostradas. O cadastro de profissional em `staff` e a permissão de operar o sistema são independentes.

```sql
SELECT p->>'id' AS operador, p->>'role' AS funcao,
       (p->>'active')::boolean AS ativo, p->>'employee' AS profissional,
       p->'modules' AS modulos, p->'rights' AS permissoes
FROM lizzo_app.entries e
CROSS JOIN LATERAL jsonb_array_elements(e.data::jsonb->'people') p
WHERE e.company='ID_DA_EMPRESA' AND e.kind='team-private' AND e.id='team'
ORDER BY operador;
```

<a id="q27"></a>
### Q27 · Quais caixas foram configurados para a equipe?

Retorna os vínculos salvos. Se a equipe ainda não foi configurada, o aplicativo pode apresentar o caixa principal por padrão. Veja a Q48 para procurar turnos em aberto.

```sql
SELECT r->>'id' AS caixa, r->>'name' AS nome, r->>'assigned' AS atribuido_a
FROM lizzo_app.entries e
CROSS JOIN LATERAL jsonb_array_elements(e.data::jsonb->'registers') r
WHERE e.company='ID_DA_EMPRESA' AND e.kind='team-private' AND e.id='team'
ORDER BY caixa;
```

[Voltar ao índice](#indice)

<a id="grupo-4"></a>
## 4. Estoque, cadastros e personalização

As consultas usam os [campos dos registros](../packages/contracts/src/records/entry.ts) e as [regras da configuração](../packages/contracts/src/companies/config.ts). Mantenha códigos de barras como texto para preservar os zeros iniciais. Valores de estoque usam a unidade cadastrada.

<a id="q28"></a>
### Q28 · Que tipos de registro há nessa empresa?

Comece por aqui quando uma tela parecer vazia. `kind` separa registros de negócio, históricos e controles internos. A mesma venda pode criar várias linhas de tipos diferentes.

```sql
SELECT kind AS tipo, count(*) AS registros,
       pg_size_pretty(sum(octet_length(data))) AS tamanho_do_texto
FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA'
GROUP BY kind ORDER BY registros DESC, tipo;
```

<a id="q29"></a>
### Q29 · Como descobrir quais campos existem em um módulo?

Para outro módulo, troque apenas o valor em `e.kind='stock'` por um tipo permitido no segundo filtro. Mostra nomes de campos e tipos, sem valores. Um campo opcional pode aparecer somente em parte das linhas.

```sql
SELECT campo.key AS campo, jsonb_typeof(campo.value) AS tipo, count(*) AS linhas
FROM lizzo_app.entries e CROSS JOIN LATERAL jsonb_each(e.data::jsonb) campo
WHERE e.company='ID_DA_EMPRESA' AND e.kind='stock'
  AND (e.kind IN ('stock','moves','sales','finance','till','clients','suppliers',
                  'staff','delivery','calendar','kitchen') OR e.kind LIKE 'mod-%')
GROUP BY 1,2 ORDER BY 1,2;
```

<a id="q30"></a>
### Q30 · Como localizar um produto por SKU, GTIN ou nome?

Troque `TERMO` pelo código exato ou por um trecho do nome. Confira se o produto está arquivado e copie o ID para as buscas de grade e movimentação.

```sql
WITH produtos AS (
  SELECT id, data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='stock'
)
SELECT id, d->>'name' AS produto, d->>'sku' AS sku, d->>'gtin' AS gtin,
       d->>'status' AS estado, (d->>'quantity')::numeric AS saldo,
       d->>'unit' AS unidade, (d->>'amount')::numeric/100 AS preco_reais
FROM produtos CROSS JOIN (VALUES ('TERMO')) AS busca(termo)
WHERE d->>'sku'=termo OR d->>'gtin'=termo
   OR strpos(lower(d->>'name'), lower(termo))>0
ORDER BY produto, id LIMIT 50;
```

<a id="q31"></a>
### Q31 · Quais itens chegaram ao estoque mínimo?

Compara a quantidade disponível com o limite de cada item ativo. Trate mínimo ausente como zero para incluir itens esgotados.

```sql
WITH produtos AS (
  SELECT id, data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='stock'
)
SELECT id, d->>'name' AS produto, (d->>'quantity')::numeric AS saldo,
       coalesce((d->>'min')::numeric,0) AS minimo, d->>'unit' AS unidade
FROM produtos
WHERE d->>'status' IS DISTINCT FROM 'Arquivado'
  AND (d->>'quantity')::numeric <= coalesce((d->>'min')::numeric,0)
ORDER BY saldo, id LIMIT 100;
```

<a id="q32"></a>
### Q32 · Quais lotes venceram ou vencem nos próximos 30 dias?

Consulta o vencimento salvo no produto com saldo positivo. A data de hoje usa o mesmo fuso do sistema. Um item ausente pode estar sem data cadastrada.

```sql
WITH produtos AS (
  SELECT id, data::jsonb AS d, (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje
  FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA' AND kind='stock'
)
SELECT id, d->>'name' AS produto, d->>'lot' AS lote, d->>'expiry' AS validade,
       nullif(d->>'expiry','')::date - hoje AS dias_restantes
FROM produtos
WHERE d->>'status' IS DISTINCT FROM 'Arquivado' AND (d->>'quantity')::numeric>0
  AND nullif(d->>'expiry','')::date <= hoje + 30
ORDER BY validade, id LIMIT 100;
```

<a id="q33"></a>
### Q33 · Quanto vale o estoque a custo e a preço de venda?

Soma por unidade e arredonda por item. Custo ausente é destacado. A estimativa usa o custo atual do cadastro e não mede lucro nem valor histórico das compras.

```sql
WITH produtos AS (
  SELECT data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='stock'
)
SELECT d->>'unit' AS unidade, count(*) AS itens,
       count(*) FILTER (WHERE d->>'cost' IS NULL) AS sem_custo,
       sum(round((d->>'quantity')::numeric * (d->>'cost')::numeric))/100 AS custo_reais,
       sum(round((d->>'quantity')::numeric * (d->>'amount')::numeric))/100 AS venda_reais
FROM produtos WHERE d->>'status' IS DISTINCT FROM 'Arquivado'
GROUP BY 1 ORDER BY 1;
```

<a id="q34"></a>
### Q34 · Quais variações pertencem a uma grade?

Use o ID do produto principal. Cada variação tem saldo próprio e a consulta mantém os itens arquivados visíveis para diagnóstico.

```sql
SELECT id, data::jsonb->>'variant' AS variacao, data::jsonb->>'sku' AS sku,
       data::jsonb->>'status' AS estado, data::jsonb->>'quantity' AS quantidade
FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA' AND kind='stock'
  AND data::jsonb->>'parentId'='ID_DO_PRODUTO'
ORDER BY variacao;
```

<a id="q35"></a>
### Q35 · Há códigos repetidos no catálogo?

Lista SKU ou GTIN repetido dentro da empresa, inclusive em itens arquivados. Antes de decidir como tratar, confira as referências e os registros originais. Não una produtos automaticamente.

```sql
SELECT codigo.tipo, codigo.valor, count(*) AS ocorrencias, array_agg(e.id ORDER BY e.id) AS ids
FROM lizzo_app.entries e
CROSS JOIN LATERAL (VALUES
  ('SKU', lower(trim(e.data::jsonb->>'sku'))),
  ('GTIN',trim(e.data::jsonb->>'gtin'))
) AS codigo(tipo,valor)
WHERE e.company='ID_DA_EMPRESA' AND e.kind='stock' AND codigo.valor<>''
GROUP BY codigo.tipo,codigo.valor HAVING count(*)>1 ORDER BY ocorrencias DESC;
```

<a id="q36"></a>
### Q36 · O que entrou e saiu de um produto?

A quantidade de cada movimento é positiva. A coluna `variacao` aplica o sinal conforme a direção. O custo registrado no movimento pode diferir do preço de venda.

```sql
WITH movimentos AS (
  SELECT id, data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='moves'
    AND data::jsonb->>'product'='ID_DO_PRODUTO'
)
SELECT id, d->>'date' AS dia, d->>'category' AS motivo, d->>'direction' AS sentido,
       (CASE WHEN d->>'direction'='Saída' THEN -1 ELSE 1 END) *
         (d->>'quantity')::numeric AS variacao,
       d->>'unit' AS unidade, (d->>'amount')::numeric/100 AS custo_reais
FROM movimentos ORDER BY (d->>'created')::bigint DESC, id LIMIT 100;
```

<a id="q37"></a>
### Q37 · Quais unidades, modelos de etiqueta e promoções a loja salvou?

A lista contém apenas configurações persistidas. Modelos e unidades padrão disponíveis no código podem não aparecer aqui. Em promoções, `active` indica a chave de ativação. Verifique também o período e a exigência de CPF.

```sql
SELECT t.tipo, item->>'name' AS nome, item->>'symbol' AS sigla,
       item->>'fractional' AS fracionavel, item->>'width' AS largura_mm,
       item->>'height' AS altura_mm, item->>'active' AS ativa,
       item->>'start' AS inicio, item->>'end' AS fim, item->>'cpf' AS exige_cpf
FROM lizzo_app.companies c
CROSS JOIN (VALUES ('units'),('labelTemplates'),('promotions')) t(tipo)
CROSS JOIN LATERAL jsonb_array_elements(c.config::jsonb->t.tipo) item
WHERE c.id='ID_DA_EMPRESA' ORDER BY t.tipo, nome;
```

<a id="q38"></a>
### Q38 · Quantos clientes, fornecedores e profissionais estão ativos?

Separa cadastros arquivados. Para descobrir o ID de um cadastro específico, use a busca da aplicação ou adapte a Q30 ao tipo necessário. Um profissional cadastrado não é automaticamente operador.

```sql
SELECT kind AS cadastro,
       count(*) FILTER (WHERE data::jsonb->>'status' IS DISTINCT FROM 'Arquivado') AS ativos,
       count(*) FILTER (WHERE data::jsonb->>'status'='Arquivado') AS arquivados
FROM lizzo_app.entries
WHERE company='ID_DA_EMPRESA' AND kind IN ('clients','suppliers','staff')
GROUP BY kind ORDER BY kind;
```

[Voltar ao índice](#indice)

<a id="grupo-5"></a>
## 5. Vendas, fiado, financeiro e caixa

Escolha a data conforme a pergunta. A venda tem uma data de registro. A parcela tem a data do recebimento, que pode cair em outro mês. O caixa registra movimentos de dinheiro e conferências. Para reproduzir o relatório financeiro sem duplicação, use a Q51. [Regra do relatório](../packages/domain/src/reports/movements.ts) · [Saldo da venda](../packages/domain/src/sales/balance.ts) · [Fechamento](../packages/domain/src/finance/till.ts).

<a id="q39"></a>
### Q39 · Quantas vendas foram registradas em um período?

O intervalo inclui o primeiro dia e exclui o dia final. Troque as duas datas para mudar o período. A contagem usa o estado atual da venda e o valor líquido de descontos. Não trate pendentes e canceladas como recebidas.

```sql
WITH vendas AS (
  SELECT data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='sales'
)
SELECT d->>'date' AS dia, d->>'status' AS estado, count(*) AS vendas,
       sum((d->>'amount')::numeric)/100 AS total_reais,
       sum(coalesce((d#>>'{discount,amount}')::numeric,0))/100 AS descontos_reais
FROM vendas WHERE d->>'date'>='2026-12-01' AND d->>'date'<'2027-01-01'
GROUP BY 1,2 ORDER BY 1,2;
```

<a id="q40"></a>
### Q40 · Como localizo uma venda, seu cliente, vendedor e operador?

Troque `TRECHO_DA_VENDA` por parte da descrição. `employee` identifica o profissional escolhido e `operatorId` quem operou o sistema quando esse identificador foi gravado. Sem cliente identificado, o aplicativo usa Consumidor final. A busca não retorna CPF.

```sql
WITH vendas AS (
  SELECT id, data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='sales'
)
SELECT id, d->>'date' AS dia, d->>'status' AS estado, d->>'method' AS meio,
       coalesce(d->>'customer','Consumidor final') AS cliente,
       d->>'employee' AS profissional, d->>'operatorId' AS operador,
       d->>'seller' AS vendedor_registrado, (d->>'amount')::numeric/100 AS reais
FROM vendas WHERE strpos(lower(d->>'name'),lower('TRECHO_DA_VENDA'))>0
ORDER BY (d->>'created')::bigint DESC LIMIT 30;
```

<a id="q41"></a>
### Q41 · Quais itens e preços compuseram a venda?

Use o ID retornado na Q40. O preço e a quantidade são os da venda. A soma bruta das linhas pode ser maior que a venda final por causa do desconto.

```sql
SELECT item->>'product' AS produto, item->>'name' AS descricao,
       (item->>'quantity')::numeric AS quantidade, item->>'unit' AS unidade,
       (item->>'price')::numeric/100 AS preco_reais,
       round((item->>'quantity')::numeric*(item->>'price')::numeric)/100 AS bruto_reais
FROM lizzo_app.entries e
CROSS JOIN LATERAL jsonb_array_elements(e.data::jsonb->'lines') item
WHERE e.company='ID_DA_EMPRESA' AND e.kind='sales' AND e.id='ID_DA_VENDA';
```

<a id="q42"></a>
### Q42 · Quanto cada cliente ainda deve no fiado?

Conta somente fiados pendentes. A regra usa `remaining` após pagamentos parciais e recorre ao valor original em registros sem esse campo. Uma dívida com vencimento hoje ainda está no prazo.

```sql
WITH fiados AS (
  SELECT data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='sales'
    AND data::jsonb->>'status'='Pendente' AND data::jsonb->>'credit'='true'
), saldos AS (
  SELECT d->>'customer' AS cliente, nullif(d->>'due','')::date AS vencimento,
         coalesce(d->>'remaining', d->>'amount')::numeric AS saldo
  FROM fiados
)
SELECT cliente, count(*) AS compras, min(vencimento) AS primeiro_vencimento,
       sum(saldo)/100 AS aberto_reais,
       coalesce(sum(saldo) FILTER (WHERE vencimento <
         (now() AT TIME ZONE 'America/Sao_Paulo')::date),0)/100 AS vencido_reais
FROM saldos GROUP BY cliente ORDER BY aberto_reais DESC;
```

<a id="q43"></a>
### Q43 · Como vejo o histórico de compras de um cliente?

Use o ID do cliente autorizado. Inclui vendas quitadas, pendentes e canceladas e mostra o saldo correto por venda. Não agrupe consumidores anônimos como uma única pessoa.

```sql
WITH vendas AS (
  SELECT id, data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='sales'
    AND data::jsonb->>'customer'='ID_DO_CLIENTE'
)
SELECT id, d->>'date' AS dia, d->>'due' AS vencimento, d->>'status' AS estado,
       (d->>'amount')::numeric/100 AS total_reais,
       CASE WHEN d->>'status'='Pendente'
            THEN coalesce(d->>'remaining',d->>'amount')::numeric/100
            ELSE 0 END AS aberto_reais
FROM vendas ORDER BY (d->>'created')::bigint DESC LIMIT 100;
```

<a id="q44"></a>
### Q44 · Em que momento cada parcela foi recebida ou estornada?

Valores negativos são estornos. Confira o indicador de simulação e o meio de pagamento. Registros antigos podem ter apenas o lançamento financeiro da Q45.

```sql
SELECT to_timestamp((p->>'at')::bigint/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS horario,
       p->>'method' AS meio, (p->>'amount')::numeric/100 AS valor_com_sinal,
       p->>'registerId' AS caixa, p->>'shiftId' AS turno,
       coalesce((p->>'simulated')::boolean,false) AS simulacao
FROM lizzo_app.entries e
CROSS JOIN LATERAL jsonb_array_elements(e.data::jsonb->'collections') p
WHERE e.company='ID_DA_EMPRESA' AND e.kind='sales' AND e.id='ID_DA_VENDA'
ORDER BY horario;
```

<a id="q45"></a>
### Q45 · Quais lançamentos financeiros, entregas e pedidos estão ligados à venda?

Uma venda pode gerar vários registros. O financeiro de uma parcela e o recebimento da Q44 representam o mesmo dinheiro. Não some os dois.

```sql
SELECT kind, id, data::jsonb->>'date' AS dia, data::jsonb->>'status' AS estado,
       data::jsonb->>'category' AS categoria,
       (data::jsonb->>'amount')::numeric/100 AS reais
FROM lizzo_app.entries
WHERE company='ID_DA_EMPRESA' AND kind IN ('finance','delivery','kitchen')
  AND data::jsonb->>'sale'='ID_DA_VENDA'
ORDER BY kind, rowid;
```

<a id="q46"></a>
### Q46 · Quais contas do financeiro ainda estão a pagar ou a receber?

Exibe apenas títulos pendentes. A saída indica obrigação e a entrada indica valor a receber. O fiado já registrado no financeiro também aparece aqui. A Q42 é um recorte da dívida e não deve ser somada a este resultado.

```sql
WITH titulos AS (
  SELECT id, data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='finance' AND data::jsonb->>'status'='Pendente'
)
SELECT id, d->>'direction' AS sentido, d->>'category' AS categoria,
       coalesce(nullif(d->>'due',''),d->>'date') AS vencimento,
       d->>'sale' AS venda, (d->>'amount')::numeric/100 AS saldo_reais
FROM titulos ORDER BY vencimento, id LIMIT 100;
```

<a id="q47"></a>
### Q47 · Há divergência entre o saldo de fiado e os títulos pendentes?

A consulta só retorna diferenças. A empresa participa da junção para evitar que IDs iguais de lojas distintas se misturem. Investigue antes de corrigir qualquer valor.

```sql
WITH itens AS (
  SELECT company, id, kind, data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind IN ('sales','finance')
), conferencia AS (
  SELECT v.id, coalesce(v.d->>'remaining',v.d->>'amount')::numeric AS saldo,
         coalesce(sum((f.d->>'amount')::numeric),0) AS titulos
  FROM itens v LEFT JOIN itens f ON f.company=v.company AND f.kind='finance'
    AND f.d->>'sale'=v.id AND f.d->>'status'='Pendente'
  WHERE v.kind='sales' AND v.d->>'credit'='true' AND v.d->>'status'='Pendente'
  GROUP BY v.id,v.d
)
SELECT id, saldo/100 AS venda_reais, titulos/100 AS financeiro_reais
FROM conferencia WHERE saldo<>titulos;
```

<a id="q48"></a>
### Q48 · Quais turnos de caixa continuam abertos e com qual saldo?

Um turno aberto é uma abertura sem fechamento correspondente no mesmo caixa. O saldo em dinheiro inclui a abertura, os suprimentos, as sangrias, os recebimentos e os estornos registrados.

```sql
WITH eventos AS (
  SELECT id, data::jsonb AS d, coalesce(data::jsonb->>'registerId','main') AS caixa
  FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA' AND kind='till'
)
SELECT a.caixa, a.id AS turno,
       sum(CASE WHEN m.d->>'direction'='Saída' THEN -1 ELSE 1 END *
           (m.d->>'amount')::numeric)/100 AS saldo_reais
FROM eventos a JOIN eventos m ON m.caixa=a.caixa AND m.d->>'shiftId'=a.id
WHERE a.d->>'category'='Abertura'
  AND NOT EXISTS (SELECT 1 FROM eventos f WHERE f.caixa=a.caixa
                  AND f.d->>'shiftId'=a.id AND f.d->>'category'='Fechamento')
GROUP BY a.caixa,a.id ORDER BY a.caixa;
```

<a id="q49"></a>
### Q49 · O caixa fechou com falta ou sobra?

A diferença é o valor contado menos o esperado. Um resultado negativo indica falta e um positivo, sobra. Fechamento é conferência, por isso não entra como receita.

```sql
WITH eventos AS (
  SELECT data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind='till' AND data::jsonb->>'category'='Fechamento'
)
SELECT d->>'date' AS dia, coalesce(d->>'registerId','main') AS caixa,
       d->>'shiftId' AS turno, (d->>'expected')::numeric/100 AS esperado,
       (d->>'amount')::numeric/100 AS contado,
       ((d->>'amount')::numeric-(d->>'expected')::numeric)/100 AS diferenca_reais
FROM eventos ORDER BY (d->>'created')::bigint DESC LIMIT 50;
```

<a id="q50"></a>
### Q50 · Quantas ordens Pix têm referência de uso registrada?

Uma ordem gerada não comprova recebimento. O vínculo com `payment-used` serve para diagnóstico técnico. Confira a venda, possíveis estornos e a conciliação bancária. Nenhum identificador bancário é exibido.

```sql
WITH pix AS (
  SELECT kind, data::jsonb->>'txid' AS chave FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind IN ('pix-order','payment-used')
)
SELECT count(*) AS geradas,
       count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM pix u WHERE u.kind='payment-used' AND u.chave=p.chave
       )) AS com_uso_registrado
FROM pix p WHERE p.kind='pix-order';
```

<a id="q51"></a>
### Q51 · Qual foi a movimentação financeira realizada no período?

Consolida parcelas com sinal, títulos pagos sem parcela equivalente e vendas pagas sem título ou parcela. Preserva o estorno no dia em que ocorreu. Não soma abertura de caixa, estoque e conferência ao financeiro. Inclui dados simulados presentes no ambiente, como o relatório operacional. Use apenas como conferência interna.

```sql
WITH dados AS (
  SELECT company, id, kind, data::jsonb AS d FROM lizzo_app.entries
  WHERE company='ID_DA_EMPRESA' AND kind IN ('sales','finance')
), vendas AS (
  SELECT company, id, d, coalesce(jsonb_array_length(d->'collections'),0) AS parcelas
  FROM dados WHERE kind='sales'
), realizado(dia,centavos) AS (
  SELECT (to_timestamp((p->>'at')::bigint/1000.0)
          AT TIME ZONE 'America/Sao_Paulo')::date, (p->>'amount')::numeric
  FROM vendas v CROSS JOIN LATERAL jsonb_array_elements(v.d->'collections') p
  UNION ALL
  SELECT (f.d->>'date')::date, (f.d->>'amount')::numeric *
         CASE WHEN f.d->>'direction'='Saída' THEN -1 ELSE 1 END
  FROM dados f LEFT JOIN vendas v ON v.company=f.company AND v.id=f.d->>'sale'
  WHERE f.kind='finance' AND f.d->>'status'='Pago' AND coalesce(v.parcelas,0)=0
  UNION ALL
  SELECT (v.d->>'date')::date, (v.d->>'amount')::numeric
  FROM vendas v WHERE v.d->>'status'='Pago' AND v.parcelas=0
    AND NOT EXISTS (SELECT 1 FROM dados f WHERE f.company=v.company
                    AND f.kind='finance' AND f.d->>'sale'=v.id)
)
SELECT dia, sum(greatest(centavos,0))/100 AS entradas,
       sum(greatest(-centavos,0))/100 AS saidas, sum(centavos)/100 AS liquido
FROM realizado WHERE dia>=DATE '2026-12-01' AND dia<DATE '2027-01-01'
GROUP BY dia ORDER BY dia;
```

[Voltar ao índice](#indice)

<a id="grupo-6"></a>
## 6. Operação, auditoria e atendimento

O histórico de operações da empresa, os eventos de operadores e as mensagens são registros distintos. As buscas abaixo não exibem o texto das conversas. Para suporte, consulte o [guia do atendimento](central-atendimento.md).

<a id="q52"></a>
### Q52 · O que falta entregar, preparar ou atender?

Agrupa os registros abertos de logística, cozinha e agenda pela data registrada. Um resultado vazio pode indicar módulo desativado ou ausência de pendências.

```sql
SELECT kind AS setor, data::jsonb->>'date' AS dia,
       data::jsonb->>'status' AS situacao, count(*) AS quantidade
FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA'
  AND kind IN ('delivery','kitchen','calendar')
  AND data::jsonb->>'status' NOT IN ('Entregue','Retirado','Concluído','Cancelado')
GROUP BY 1,2,3 ORDER BY 2,1,3 LIMIT 100;
```

<a id="q53"></a>
### Q53 · Quais ações foram gravadas e por qual conta?

Lista as últimas revisões confirmadas, em ordem decrescente. A conta autenticada pode ser diferente do operador no PDV. Uma leitura de tela pode não criar operação.

```sql
SELECT revision, author AS conta, action AS acao, module AS modulo,
       to_timestamp(created/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS horario
FROM lizzo_app.operations WHERE company='ID_DA_EMPRESA'
ORDER BY revision DESC LIMIT 100;
```

<a id="q54"></a>
### Q54 · Como conferir a atividade de um operador específico?

Use o identificador da Q26. O evento de equipe registra o operador efetivo. Ele pode ter sido autorizado em uma sessão da conta da loja. Consulte apenas os campos necessários.

```sql
SELECT to_timestamp((data::jsonb->>'at')::bigint/1000.0)
         AT TIME ZONE 'America/Sao_Paulo' AS horario,
       data::jsonb->>'action' AS acao, data::jsonb->>'register' AS caixa
FROM lizzo_app.entries
WHERE company='ID_DA_EMPRESA' AND kind='staff-log'
  AND data::jsonb->>'operatorId'='ID_DO_OPERADOR'
ORDER BY rowid DESC LIMIT 100;
```

<a id="q55"></a>
### Q55 · Quando o suporte foi concedido, usado ou revogado?

Inclui concessões, revogações e ações registradas por contas que atualmente são fundadoras. A associação ao papel é a de hoje. A Q25 mostra o prazo atual. A consulta não reconstrói cada leitura nem cada papel antigo.

```sql
SELECT o.revision, f.slot, o.action, o.module,
       to_timestamp(o.created/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS horario
FROM lizzo_app.operations o LEFT JOIN lizzo_app.stage_admin f ON f."user"=o.author
WHERE o.company='ID_DA_EMPRESA'
  AND (o.action IN ('support-grant','support-revoke') OR f.slot IS NOT NULL)
ORDER BY o.revision DESC LIMIT 100;
```

<a id="q56"></a>
### Q56 · A revisão atual acompanha a última operação?

Ajuda a investigar conflito de versão. Se os números divergirem, confira a origem da empresa, os dados antigos e os logs. Não atualize a revisão manualmente.

```sql
SELECT c.id, c.revision AS atual, max(o.revision) AS ultima_operacao,
       count(o.revision) AS operacoes,
       c.revision=coalesce(max(o.revision),0) AS coincide
FROM lizzo_app.companies c LEFT JOIN lizzo_app.operations o ON o.company=c.id
WHERE c.id='ID_DA_EMPRESA' GROUP BY c.id,c.revision;
```

<a id="q57"></a>
### Q57 · Uma importação de cadastros realmente gravou alterações?

Mostra lotes confirmados com mudanças e o resumo do evento quando disponível. A prévia, a exportação e uma repetição sem alterações não geram uma nova operação `import-catalog`. JSON e Firebird usam o mesmo fluxo de gravação.

```sql
SELECT o.revision, o.author, to_timestamp(o.created/1000.0)
         AT TIME ZONE 'America/Sao_Paulo' AS horario,
       l.data::jsonb->>'target' AS resumo_do_lote
FROM lizzo_app.operations o LEFT JOIN lizzo_app.entries l
  ON l.company=o.company AND l.kind='staff-log'
 AND l.data::jsonb->>'action'='import-catalog' AND l.data::jsonb->>'id'=o.request
WHERE o.company='ID_DA_EMPRESA' AND o.action='import-catalog'
ORDER BY o.revision DESC LIMIT 30;
```

<a id="q58"></a>
### Q58 · Quantas mensagens foram enviadas por cada lado?

Conta todas as mensagens persistidas do chat interno e seus anexos, inclusive as anteriores às últimas 100 carregadas na tela. Cada linha representa uma mensagem. Um encerramento atualiza a mensagem final.

```sql
SELECT CASE WHEN (data::jsonb->>'staff')::boolean THEN 'suporte' ELSE 'empresa' END AS lado,
       count(*) AS mensagens,
       count(*) FILTER (WHERE data::jsonb->>'photo'='true') AS com_anexo,
       to_timestamp(max((data::jsonb->>'created')::bigint)/1000.0)
         AT TIME ZONE 'America/Sao_Paulo' AS ultima_mensagem
FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA' AND kind='chat'
GROUP BY 1 ORDER BY 1;
```

<a id="q59"></a>
### Q59 · A última conversa precisa de resposta?

Reproduz a lógica de ordenação por `rowid` da central. Uma nova mensagem posterior ao encerramento abre outro atendimento. Se a consulta retornar zero linhas, ainda não há mensagens armazenadas.

```sql
SELECT CASE WHEN data::jsonb ? 'closure' THEN 'encerrado'
            WHEN data::jsonb->>'staff'='true' THEN 'última resposta do suporte'
            ELSE 'aguarda suporte' END AS situacao,
       to_timestamp(coalesce(data::jsonb#>>'{closure,closedAt}',
                             data::jsonb->>'created')::bigint/1000.0)
         AT TIME ZONE 'America/Sao_Paulo' AS ultimo_evento
FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA' AND kind='chat'
ORDER BY rowid DESC LIMIT 1;
```

<a id="q60"></a>
### Q60 · Quantos atendimentos foram finalizados e qual a nota média?

Conte os objetos `closure`. Somente avaliações de 1 a 5 entram na média. Se nenhuma foi registrada, a média é nula. Falta de avaliação não equivale a zero.

```sql
WITH fins AS (
  SELECT (data::jsonb#>>'{closure,rating}')::integer AS nota
  FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA' AND kind='chat'
    AND data::jsonb ? 'closure'
)
SELECT count(*) AS encerrados, count(nota) AS avaliados,
       count(*)-count(nota) AS sem_nota,
       round(avg(nota) FILTER (WHERE nota BETWEEN 1 AND 5),2) AS media
FROM fins;
```

<a id="q61"></a>
### Q61 · Quanto espaço ocupam as mídias da empresa?

Soma os bytes dos arquivos por formato, sem buscar o conteúdo. A tabela pode conter mídias do atendimento e imagens de outros módulos. O total físico do PostgreSQL inclui outros custos.

```sql
SELECT mime AS formato, count(*) AS arquivos,
       pg_size_pretty(sum(octet_length(content))) AS volume,
       max(octet_length(content)) AS maior_arquivo_bytes
FROM lizzo_app.images WHERE company='ID_DA_EMPRESA'
GROUP BY mime ORDER BY sum(octet_length(content)) DESC;
```

<a id="q62"></a>
### Q62 · Qual foi o volume de mensagens de WhatsApp da plataforma?

Consulta global. A caixa externa não possui `company`. A direção `config` guarda dados da integração e fica de fora. Não atribua contatos a uma empresa com base em coincidências de nome ou telefone.

```sql
SELECT (to_timestamp(created/1000.0) AT TIME ZONE 'America/Sao_Paulo')::date AS dia,
       count(*) FILTER (WHERE direction='in') AS recebidas,
       count(*) FILTER (WHERE direction='out') AS enviadas
FROM lizzo_app.wa_inbox WHERE direction IN ('in','out')
GROUP BY dia ORDER BY dia DESC LIMIT 31;
```

<a id="q63"></a>
### Q63 · Quais cenários de homologação têm resultado salvo?

Mostra o último resultado por item. Compare com a [lista de cenários](../packages/contracts/src/acceptance/scenarios.ts). Cenários ainda sem registro podem não aparecer. Use o ID do ambiente interno autorizado.

```sql
SELECT check_id, result,
       to_timestamp(updated/1000.0) AT TIME ZONE 'America/Sao_Paulo' AS atualizado
FROM lizzo_app.acceptance WHERE company='ID_DA_EMPRESA'
ORDER BY updated DESC;
```

[Voltar ao índice](#indice)

<a id="grupo-7"></a>
## 7. Diagnóstico de desempenho e integridade

As estatísticas dependem da atividade do banco e do papel que executa a consulta. Use-as para decidir o que medir com mais detalhe. Evite consultas sem filtro sobre os conteúdos de `entries` e `images`.

<a id="q64"></a>
### Q64 · Quanto espaço cada tabela ocupa?

Mostra tamanho total com índices e armazenamento auxiliar. A quantidade de linhas é uma estimativa das estatísticas e pode estar desatualizada.

```sql
SELECT relname AS tabela, n_live_tup AS linhas_estimadas,
       pg_size_pretty(pg_total_relation_size(relid)) AS total,
       pg_size_pretty(pg_indexes_size(relid)) AS indices,
       last_autoanalyze, last_autovacuum
FROM pg_stat_user_tables WHERE schemaname='lizzo_app'
ORDER BY pg_total_relation_size(relid) DESC;
```

<a id="q65"></a>
### Q65 · Quantas conexões da API estão em uso ou aguardando bloqueio?

Agrupa sessões do papel técnico no banco atual. Uma conexão ociosa no pool não significa travamento. A visibilidade varia conforme os privilégios. A consulta omite textos SQL e endereços.

```sql
SELECT state AS estado, wait_event_type AS espera,
       count(*) AS conexoes,
       count(*) FILTER (WHERE cardinality(pg_blocking_pids(pid))>0) AS bloqueadas,
       max(now()-xact_start) AS maior_idade_da_transacao
FROM pg_stat_activity
WHERE datname=current_database() AND usename='lizzo_server'
GROUP BY state, wait_event_type ORDER BY conexoes DESC;
```

<a id="q66"></a>
### Q66 · Como analisar o plano de leitura do estoque?

O `EXPLAIN` abaixo só planeja a leitura. Confira o custo estimado e a forma de acesso. Uma varredura sequencial pode fazer sentido em uma tabela pequena. Use uma empresa representativa e homologação para medições mais caras.

```sql
EXPLAIN (COSTS ON)
SELECT id FROM lizzo_app.entries
WHERE company='ID_DA_EMPRESA' AND kind='stock' LIMIT 50;
```

<a id="q67"></a>
### Q67 · Há registros de negócio com ID ou tipo divergentes do JSON?

Os registros operacionais normais repetem `id` e `kind` no documento. As linhas técnicas têm outros formatos e ficam fora da análise. Investigue cada resultado com o contrato da época.

```sql
SELECT id, kind, data::jsonb->>'kind' AS tipo_interno
FROM lizzo_app.entries WHERE company='ID_DA_EMPRESA'
  AND kind IN ('stock','sales','moves','finance','till','clients','suppliers',
               'staff','delivery','calendar','kitchen')
  AND (data::jsonb->>'id' IS DISTINCT FROM id OR data::jsonb->>'kind' IS DISTINCT FROM kind)
ORDER BY kind, id LIMIT 100;
```

<a id="q68"></a>
### Q68 · Há lançamentos que apontam para vendas ausentes na própria empresa?

O vínculo do JSON não é uma chave estrangeira SQL. A consulta compara as referências na mesma empresa. Confira registros legados ou importações antes de concluir que houve perda.

```sql
SELECT f.id, f.kind, f.data::jsonb->>'sale' AS venda_esperada
FROM lizzo_app.entries f
WHERE f.company='ID_DA_EMPRESA' AND f.kind IN ('finance','kitchen','delivery')
  AND nullif(f.data::jsonb->>'sale','') IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM lizzo_app.entries v
                  WHERE v.company=f.company AND v.kind='sales'
                    AND v.id=f.data::jsonb->>'sale')
ORDER BY f.kind, f.id LIMIT 100;
```

[Voltar ao índice](#indice)

<a id="grupo-8"></a>
## 8. Ensaios de manutenção com reversão

**Use somente em homologação com dados fictícios.** Cada bloco é uma transação independente. Selecione o bloco inteiro, incluindo `ROLLBACK`. O tempo de espera por bloqueio é curto. O ID, o estado anterior e o e-mail de teste precisam coincidir. Se nenhuma linha aparecer em `RETURNING`, pare e confira os filtros. Rode a consulta de leitura correspondente novamente depois do ensaio. Nenhum destes exemplos aprova uma mudança em produção.

<a id="q69"></a>
### Q69 · Como simular a correção de uma solicitação comercial?

Localize o pedido fictício na Q16. O bloqueio protege a linha durante a verificação e o filtro exige estado `Nova`. Confira o resultado de `RETURNING` e, após a reversão, confirme que a Q16 ainda mostra `Nova`.

```sql
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='5s';
SELECT id,state FROM lizzo_app.leads
WHERE id='ID_DA_SOLICITACAO' AND email='contato@example.test' AND state='Nova'
FOR UPDATE;
UPDATE lizzo_app.leads SET state='Em contato'
WHERE id='ID_DA_SOLICITACAO' AND email='contato@example.test' AND state='Nova'
RETURNING id,state;
ROLLBACK;
```

<a id="q70"></a>
### Q70 · Como ensaiar uma correção de representação em uma conta de teste?

A representação é apenas o texto do perfil. Alterá-la não concede privilégios. O exemplo exige uma conta fictícia sem representação e que não seja fundadora. Em operação normal, o próprio usuário edita o perfil pelo Lizzo.

```sql
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='5s';
SELECT id, representation FROM lizzo_app.accounts
WHERE id='ID_DA_CONTA' AND email='conta@example.test' AND representation=''
FOR UPDATE;
UPDATE lizzo_app.accounts a SET representation='Equipe de homologação'
WHERE a.id='ID_DA_CONTA' AND a.email='conta@example.test' AND a.representation=''
  AND NOT EXISTS (SELECT 1 FROM lizzo_app.stage_admin f WHERE f."user"=a.id)
RETURNING id,representation;
ROLLBACK;
```

<a id="q71"></a>
### Q71 · Como ensaiar a invalidação de um link de recuperação pendente?

A Q21 deve indicar pedido no prazo na conta fictícia. Este ensaio limpa apenas o vínculo temporário e o prazo, sem tocar na senha, nas sessões ou no login Google. Confira se a Q21 volta ao estado original depois do teste.

```sql
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='5s';
UPDATE lizzo_app.accounts a SET reset_digest=NULL, reset_expires=NULL
WHERE a.id='ID_DA_CONTA' AND a.email='conta@example.test'
  AND a.reset_digest IS NOT NULL AND a.reset_expires>extract(epoch FROM now())*1000
  AND NOT EXISTS (SELECT 1 FROM lizzo_app.stage_admin f WHERE f."user"=a.id)
RETURNING id, reset_digest IS NULL AS pedido_invalidado;
ROLLBACK;
```

[Voltar ao índice](#indice)

<a id="corrigir"></a>
## Como fazer uma correção de verdade

| O que precisa mudar | Caminho preferido e conferência |
| --- | --- |
| Nome, representação ou senha | O usuário usa **Meu perfil** ou o link de recuperação. A equipe verifica Q17, Q20 e Q21 sem ler credenciais. |
| Novo fundador ou conta | Use o painel de administração, com confirmação e troca inicial. Confira Q18 e Q19. Não manipule diretamente `stage_admin`, o vínculo Google ou credenciais. |
| Módulos, aparência ou suporte | O titular usa as opções da empresa. Confira Q13, Q25 e Q55. A edição direta do JSON contornaria as permissões, os bloqueios de suporte e o controle de revisão. |
| Cadastro ou estoque | Use o movimento, a entrada ou o lote de importação no sistema. Confira Q30, Q36 e Q57. Ajustar só a quantidade perderia a origem da mudança. |
| Venda, pagamento, estorno ou fiado | Use a ação correspondente na aplicação e confira Q42 a Q51. A venda, os títulos, as parcelas, os movimentos de estoque e o caixa podem depender da mesma transação. |
| Estrutura, índices ou políticas | Prepare uma migração versionada, plano de retorno e teste de permissões em ambiente separado. Confirme o resultado nas Q02 a Q08. Publicar código não aplica SQL automaticamente. |

Quando o aplicativo não resolver uma inconsistência, primeiro registre o motivo, a autorização, a empresa e os IDs afetados. Preserve uma cópia recuperável e confirme a restauração em ambiente separado. Prepare um script específico e revisado, com estado anterior esperado, contagem de linhas, validação de vínculos e uma forma de desfazer o efeito. Evite alterações avulsas nos dados de negócio.

Em um ensaio, `BEGIN` agrupa os comandos, `SET LOCAL` limita a espera, `FOR UPDATE` protege as linhas selecionadas, `RETURNING` mostra o efeito do comando e `ROLLBACK` desfaz a transação. Não rode só o trecho `UPDATE`. Se a transação ficar em erro, execute `ROLLBACK` na mesma sessão. Um `COMMIT` confirma a transação e exige um plano próprio para desfazer a alteração. Não troque automaticamente o final dos ensaios por `COMMIT`.

## Quando uma consulta falha

| Sinal | O que conferir |
| --- | --- |
| `42P01` ou relação inexistente | Confirme a conexão em Q01, as tabelas em Q02 e o prefixo `lizzo_app.`. Não crie uma segunda cópia em `public`. |
| `42703` ou coluna inexistente | Compare Q03 e Q04 com o roteiro de instalação. Verifique se está consultando uma propriedade de JSON como se fosse coluna. |
| `42501` ou permissão negada | Revise o papel e os privilégios em Q05 e Q06. Não desative RLS para contornar o erro. |
| `22P02` ou falha de conversão | Confira o tipo real na Q29 e teste com um registro autorizado. Dados antigos podem usar outro formato. |
| `23505` ou duplicidade | Identifique a restrição na Q07. Confira se a operação já foi gravada antes de reenviar um lote. |
| Tempo esgotado ou bloqueio | Reduza o período, mantenha o filtro por empresa e use Q64 a Q66. Não encerre sessões de terceiros por tentativa. |

## Como manter o manual confiável

Execute `npm run test:sql-guide` na raiz do projeto com Node.js, PostgreSQL 16 e `pg_virtualenv` disponíveis. O teste lê os próprios blocos deste arquivo, instala o esquema num banco local descartável, usa duas empresas fictícias e verifica os resultados e a reversão dos ensaios. Ele não conecta ao Supabase hospedado. Atualize o exemplo e o teste quando uma regra, formato de dados ou migração mudar.

[Voltar ao índice](#indice)
