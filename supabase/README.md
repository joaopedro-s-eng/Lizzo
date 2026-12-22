# Modelo relacional alternativo com Supabase Auth

> **Para conectar o aplicativo atual à Netlify, siga o [guia do servidor](servidor/README.md).** As 26 tabelas abaixo são um modelo alternativo de estudo e não são necessárias para a instalação online.

Este roteiro cria o **modelo PostgreSQL de homologação**. É possível estudar e testar o código do Lizzo sem configurar o Supabase. A aplicação atual usa Cloudflare D1, R2 e login próprio. Aplicar o SQL não transfere os dados nem troca o banco usado pelo servidor.

## 1. Criar e conferir as tabelas

1. Abra um projeto de **testes** no Supabase. Confirme o nome do projeto antes de executar qualquer SQL. Se já existir um esquema chamado `lizzo` ou `lizzo_private`, confira o histórico antes de prosseguir.
2. Abra [o script de criação](migrations/20261222000100_lizzo.sql) no VS Code ou use **Raw** no GitHub. Copie o arquivo inteiro para **SQL Editor → New query** no painel do Supabase. Clique em **Run** uma única vez. A transação cria dois esquemas próprios e não contém comandos de remoção. Uma segunda execução falha se os esquemas já existem.
3. Em **Table Editor**, mude o seletor de esquema de `public` para `lizzo`. Há 25 tabelas nesse esquema e uma em `lizzo_private`, que guarda os administradores globais.
4. Abra outra consulta, cole [verificar.sql](verificar.sql) e execute. Espere 26 tabelas com RLS, zero tabelas operacionais sem política, zero com escrita direta por usuários, 13 módulos, 5 no Essencial e mensalidade de 14000 centavos.
5. Opcionalmente, crie um usuário de teste em **Authentication → Users**. No SQL Editor, cole [primeiro_acesso.sql](primeiro_acesso.sql), substitua somente o `NULL` de `founder_id uuid := NULL;` pelo UUID desse usuário entre aspas simples e execute. O script cria o primeiro administrador global, uma loja de teste e uma assinatura simulada. Guarde o UUID retornado da loja. O script recusa uma segunda inicialização.

Apenas o titular deve executar a inicialização. Nunca cole senhas ou chaves no SQL versionado. O usuário criado no Supabase ainda não entra no Lizzo local. Os arquivos de [teste local](../tests/postgres/) simulam o Auth em um banco temporário e nunca devem ser executados no painel do Supabase.

## 2. Como transformar uma regra em tabelas

**Modelo conceitual.** Comece com uma frase do negócio. Uma empresa vende produtos. Uma venda tem vários itens. Um produto pode aparecer em várias vendas. Duas empresas podem escolher o mesmo SKU para seus produtos.

**Modelo lógico.** Separe as entidades, defina as cardinalidades e escolha as identificações. A chave primária (PK) identifica uma linha. A chave estrangeira (FK) relaciona uma linha a outra. Uma tabela associativa resolve uma relação de muitos para muitos.

| Relação | Cardinalidade | Representação |
| --- | --- | --- |
| Conta do Auth e perfil | 1 para 0 ou 1 | `profiles.user_id` aponta para `auth.users.id` |
| Usuário e empresa | N para N | `memberships` guarda empresa, usuário, papel e situação |
| Empresa e módulo | N para N | `company_modules` define nome, campos e ativação por empresa |
| Membro e módulo | N para N | `member_permissions` autoriza os módulos do colaborador |
| Empresa e produto | 1 para N | `products.company_id` aponta para `companies.id` |
| Venda e item | 1 para N | `sale_items` identifica cada linha por empresa, venda e número |
| Produto e movimento | 1 para N | `stock_movements` guarda entradas positivas e saídas negativas |
| Venda e lançamento | 1 para N | `financial_entries.sale_id` permite também lançamentos avulsos |

**Modelo físico.** No PostgreSQL, use UUID para IDs, `bigint` em centavos para dinheiro, `numeric` para quantidades fracionárias, `date` para vencimentos e `timestamptz` para instantes. O SQL define `unique (company_id, sku)`. Assim o código P1 pode existir na loja A e na loja B uma vez em cada. A FK composta `(company_id, product_id)` impede um item da loja A de apontar para o produto da B. O preço unitário é copiado para a linha da venda, preservando o histórico quando o catálogo muda.

### Experimento reversível

Após a inicialização, execute o bloco completo no SQL Editor para cadastrar um produto de R$ 12,90 e conferir o resultado sem gravá-lo. Troque o nome da empresa se necessário. O bloco termina em `rollback`.

```sql
begin;
insert into lizzo.products (company_id, sku, name, price_cents)
select id, 'DEMO-01', 'Caderno', 1290
from lizzo.companies where name = 'Loja Exemplo'
returning id, company_id, name, price_cents / 100.0 as preco_em_reais;
rollback;
```

### Padrão para acrescentar uma entidade

Para um registro simples com campos variáveis, use um módulo local com código `mod-...`, defina os campos em `company_modules.fields` e valide os dados de `custom_records` no servidor. Para informações que exigem regras próprias, crie uma tabela relacional em uma nova migração. O exemplo abaixo modela uma ordem de serviço vinculada a um cliente e usa a permissão do módulo Clientes. É opcional e não faz parte das 26 tabelas iniciais.

```sql
begin;
create table lizzo.work_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  customer_id uuid not null,
  description text not null check (btrim(description) <> ''),
  status text not null default 'open' check (status in ('open','done','cancelled')),
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, customer_id) references lizzo.customers(company_id, id)
);
create index orders_by_status on lizzo.work_orders(company_id, status, created_at desc);
alter table lizzo.work_orders enable row level security;
revoke all on lizzo.work_orders from public, anon, authenticated, service_role;
grant select on lizzo.work_orders to authenticated;
create policy read_orders on lizzo.work_orders for select to authenticated
  using (lizzo_private.can_read(company_id, 'clients'));
commit;
```

Teste a entidade com duas empresas, inclusive com um cliente da empresa errada. Depois implemente as validações e operações no servidor e a tela correspondente. Guarde cada mudança em uma nova migração. Evite editar um arquivo que a outra pessoa já aplicou.

## 3. O que cada grupo armazena

| Área | Tabelas |
| --- | --- |
| Identidade e acesso | `profiles`, `companies`, `memberships`, `lizzo_private.platform_admins` |
| Configuração | `modules`, `company_modules`, `member_permissions`, `custom_records` |
| Comercial da plataforma | `leads`, `plans`, `plan_modules`, `subscriptions` |
| Cadastros | `customers`, `suppliers`, `employees`, `products` |
| Movimentações | `sales`, `sale_items`, `stock_movements`, `financial_entries` |
| Operação e integrações | `appointments`, `deliveries`, `kitchen_orders`, `payments`, `invoices`, `audit_events` |

O plano Essencial começa com Vendas, Estoque, Financeiro, Clientes e Relatórios. O plano Personalizado permite escolher a composição. Atribua os módulos a cada empresa em `company_modules`. Desativar com `enabled = false` preserva os registros. Os valores das assinaturas e pagamentos ficam separados. As tabelas de pagamento e notas são registros para futuras integrações.

## 4. Segurança e próximos passos

- A identidade vem de `auth.uid()`. O fundador cadastrado no esquema privado tem acesso global. O gerente (`manager`) vê os módulos ativos da própria empresa. O colaborador (`staff`) precisa de vínculo ativo e permissão em cada módulo. Cadastros globais de planos e módulos são legíveis por usuários autenticados. Somente o fundador vê solicitações comerciais e auditoria.
- A migração concede aos clientes autenticados somente leitura sujeita à segurança por linha (RLS). Usuários anônimos não têm acesso. O SQL Editor usa uma função privilegiada e sua visualização não prova o isolamento. Para reproduzir o teste, rode `bash tests/postgres/check.sh` na raiz da cópia local, com PostgreSQL 16 e `pg_virtualenv`.
- Mantenha `lizzo_private` fora da Data API. O esquema `lizzo` também pode permanecer fora da API até a integração. Se for usar a Data API, exponha apenas o esquema operacional necessário para o aplicativo e mantenha os privilégios mínimos. Não coloque chave secreta ou `service_role` no navegador.
- A próxima etapa é adaptar autenticação, convites, consultas e arquivos. Mapeie os registros do D1 para as novas tabelas em uma cópia de testes. Preserve as credenciais por um fluxo de ativação de conta seguro. Implemente escrita autorizada no servidor e transações para venda, estoque, caixa, estorno e auditoria. Teste concorrência em horários, saldo de estoque e repetição de notificações.
- RLS filtra linhas. Campos de validade e comissão estão nas tabelas de estoque, equipe e vendas. Se precisarem de sigilo independente, separe esses campos ou defina permissões de coluna antes de expor a API. A regra de habilitação das dependências entre módulos pertence à camada de negócio.
- Antes de usar dados reais, valide o fluxo com sessões reais do Supabase Auth, restauração de backup, bloqueio de acesso revogado e conciliação dos saldos. O teste local simula a identidade e não verifica o serviço hospedado.

Referências do Supabase para [tabelas e relacionamentos](https://supabase.com/docs/guides/database/tables), [perfis vinculados ao Auth](https://supabase.com/docs/guides/auth/managing-user-data), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) e [esquemas personalizados](https://supabase.com/docs/guides/api/using-custom-schemas).
