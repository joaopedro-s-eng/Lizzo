-- Lizzo | Fundação do banco de homologação no Supabase.
-- Execute uma única vez no SQL Editor de um projeto de testes.
-- Se um dos esquemas já existir, a transação falha sem sobrescrever dados.
begin;
create schema lizzo;
create schema lizzo_private;
revoke all on schema lizzo, lizzo_private from public, anon, authenticated, service_role;
grant usage on schema lizzo to authenticated;

-- 1. Identidade, empresas e permissões. O Supabase Auth guarda as credenciais.
create table lizzo.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table lizzo_private.platform_admins (
  user_id uuid primary key references lizzo.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now()
);

create table lizzo.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  sector text not null check (btrim(sector) <> ''),
  brand text not null default 'Lizzo' check (btrim(brand) <> ''),
  accent text not null default '#008561' check (accent ~ '^#[0-9a-fA-F]{6}$'),
  logo_path text,
  compact boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table lizzo.memberships (
  company_id uuid not null references lizzo.companies(id),
  user_id uuid not null references lizzo.profiles(user_id) on delete cascade,
  role text not null default 'staff' check (role in ('manager','staff')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index memberships_by_user on lizzo.memberships(user_id, company_id) where active;

create table lizzo.modules (
  code text primary key check (code ~ '^[a-z][a-z0-9_]*$'),
  label text not null check (btrim(label) <> '')
);
insert into lizzo.modules (code, label) values
  ('sales','Vendas'), ('stock','Estoque'), ('finance','Financeiro'),
  ('clients','Clientes'), ('reports','Relatórios'), ('delivery','Logística'),
  ('calendar','Agenda'), ('kitchen','Cozinha'), ('suppliers','Fornecedores'),
  ('staff','Equipe'), ('expiry','Validades'), ('commission','Comissões'),
  ('ai','Assistente IA');

create table lizzo.company_modules (
  company_id uuid not null references lizzo.companies(id),
  code text not null,
  module_code text references lizzo.modules(code),
  label text not null check (btrim(label) <> ''),
  enabled boolean not null default true,
  fields jsonb not null default '[]' check (jsonb_typeof(fields) = 'array'),
  primary key (company_id, code),
  check ((module_code is not null and code = module_code) or
         (module_code is null and code ~ '^mod-[a-z0-9-]{1,46}$'))
);

create table lizzo.member_permissions (
  company_id uuid not null,
  user_id uuid not null,
  module_code text not null,
  primary key (company_id, user_id, module_code),
  foreign key (company_id, user_id) references lizzo.memberships(company_id, user_id) on delete cascade,
  foreign key (company_id, module_code) references lizzo.company_modules(company_id, code)
);

-- 2. Plano da plataforma. Cobranças da assinatura ficam separadas das vendas do cliente.
create table lizzo.plans (
  code text primary key,
  name text not null,
  monthly_cents bigint check (monthly_cents >= 0)
);
insert into lizzo.plans values ('essential','Essencial',14000), ('custom','Personalizado',null);
create table lizzo.plan_modules (
  plan_code text not null references lizzo.plans(code),
  module_code text not null references lizzo.modules(code),
  primary key (plan_code, module_code)
);
insert into lizzo.plan_modules select 'essential', code from lizzo.modules
  where code in ('sales','stock','finance','clients','reports');

create table lizzo.subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  plan_code text not null references lizzo.plans(code),
  monthly_cents bigint not null check (monthly_cents >= 0),
  status text not null default 'simulated' check (status in ('simulated','pending','active','past_due','cancelled')),
  provider text, external_id text,
  created_at timestamptz not null default now(),
  check ((provider is null) = (external_id is null)),
  unique (provider, external_id)
);
create unique index one_current_subscription on lizzo.subscriptions(company_id) where status <> 'cancelled';

create table lizzo.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null, email text not null, phone text, business text not null,
  sector text not null, details text not null,
  status text not null default 'new' check (status in ('new','contacted','done')),
  created_at timestamptz not null default now()
);

-- 3. Cadastros. Os vínculos compostos impedem cruzar dados de empresas diferentes.
create table lizzo.customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  name text not null check (btrim(name) <> ''),
  email text, phone text, address text,
  created_at timestamptz not null default now(),
  unique (company_id, id)
);
create table lizzo.suppliers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  name text not null check (btrim(name) <> ''),
  email text, phone text, terms text,
  created_at timestamptz not null default now(),
  unique (company_id, id)
);
create table lizzo.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  name text not null check (btrim(name) <> ''),
  active boolean not null default true,
  commission_rate numeric(5,2) not null default 0 check (commission_rate between 0 and 100),
  created_at timestamptz not null default now(),
  unique (company_id, id)
);
create table lizzo.products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  sku text not null check (btrim(sku) <> ''),
  name text not null check (btrim(name) <> ''),
  category text, unit text not null default 'un', photo_path text,
  cost_cents bigint not null default 0 check (cost_cents >= 0),
  price_cents bigint not null check (price_cents >= 0),
  minimum_stock numeric(14,3) not null default 0 check (minimum_stock >= 0 and minimum_stock <> 'NaN'),
  supplier_id uuid, active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, id), unique (company_id, sku),
  foreign key (company_id, supplier_id) references lizzo.suppliers(company_id, id)
);

-- 4. Venda, itens, movimentações e caixa. Um item pode ser um serviço sem produto.
create table lizzo.sales (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  customer_id uuid, employee_id uuid,
  status text not null default 'draft' check (status in ('draft','completed','cancelled')),
  commission_cents bigint not null default 0 check (commission_cents >= 0),
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, customer_id) references lizzo.customers(company_id, id),
  foreign key (company_id, employee_id) references lizzo.employees(company_id, id)
);
create index sales_by_date on lizzo.sales(company_id, created_at desc);
create table lizzo.sale_items (
  company_id uuid not null, sale_id uuid not null, line_no integer not null check (line_no > 0),
  product_id uuid, description text not null check (btrim(description) <> ''),
  quantity numeric(14,3) not null check (quantity > 0 and quantity <> 'NaN'),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  total_cents bigint generated always as (round(quantity * unit_price_cents)::bigint) stored,
  primary key (company_id, sale_id, line_no),
  foreign key (company_id, sale_id) references lizzo.sales(company_id, id),
  foreign key (company_id, product_id) references lizzo.products(company_id, id)
);
create table lizzo.stock_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null, product_id uuid not null, sale_id uuid,
  quantity_delta numeric(14,3) not null check (quantity_delta <> 0 and quantity_delta <> 'NaN'),
  reason text not null check (btrim(reason) <> ''),
  lot text, expires_on date, created_at timestamptz not null default now(),
  foreign key (company_id, product_id) references lizzo.products(company_id, id),
  foreign key (company_id, sale_id) references lizzo.sales(company_id, id)
);
create index movements_by_product on lizzo.stock_movements(company_id, product_id, created_at desc);
create table lizzo.financial_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  sale_id uuid, description text not null check (btrim(description) <> ''),
  direction text not null check (direction in ('in','out')),
  amount_cents bigint not null check (amount_cents > 0),
  due_on date not null, settled_at timestamptz, method text,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, sale_id) references lizzo.sales(company_id, id)
);
create index finance_open_by_due on lizzo.financial_entries(company_id, due_on) where settled_at is null;

-- 5. Operação, extensões e registros de integrações futuras.
create table lizzo.appointments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  customer_id uuid, employee_id uuid, title text not null,
  starts_at timestamptz not null, ends_at timestamptz not null,
  status text not null default 'booked' check (status in ('booked','done','cancelled')),
  check (ends_at > starts_at),
  foreign key (company_id, customer_id) references lizzo.customers(company_id, id),
  foreign key (company_id, employee_id) references lizzo.employees(company_id, id)
);
create index appointments_by_time on lizzo.appointments(company_id, starts_at);
create table lizzo.deliveries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  sale_id uuid, address text not null, driver text,
  status text not null default 'preparing' check (status in ('preparing','in_transit','delivered','cancelled')),
  created_at timestamptz not null default now(),
  foreign key (company_id, sale_id) references lizzo.sales(company_id, id)
);
create index deliveries_by_status on lizzo.deliveries(company_id, status);
create table lizzo.kitchen_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  sale_id uuid, description text not null,
  status text not null default 'queued' check (status in ('queued','preparing','ready','done','cancelled')),
  created_at timestamptz not null default now(),
  foreign key (company_id, sale_id) references lizzo.sales(company_id, id)
);
create index kitchen_by_status on lizzo.kitchen_orders(company_id, status, created_at);
create table lizzo.custom_records (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null, module_code text not null check (module_code like 'mod-%'),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  foreign key (company_id, module_code) references lizzo.company_modules(company_id, code)
);
create index custom_by_module on lizzo.custom_records(company_id, module_code);
create table lizzo.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null, entry_id uuid not null,
  provider text not null, external_id text not null,
  amount_cents bigint not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending','confirmed','failed','refunded')),
  created_at timestamptz not null default now(),
  unique (company_id, provider, external_id),
  foreign key (company_id, entry_id) references lizzo.financial_entries(company_id, id)
);
create table lizzo.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null, sale_id uuid not null,
  kind text not null check (kind in ('NFe','NFCe','NFSe')),
  environment text not null default 'sandbox' check (environment in ('sandbox','production')),
  provider text not null, external_id text not null,
  status text not null default 'pending' check (status in ('pending','authorized','rejected','cancelled')),
  created_at timestamptz not null default now(),
  unique (company_id, environment, provider, external_id),
  foreign key (company_id, sale_id) references lizzo.sales(company_id, id)
);
create table lizzo.audit_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references lizzo.companies(id),
  actor_id uuid references lizzo.profiles(user_id) on delete set null,
  action text not null, resource_id uuid, created_at timestamptz not null default now()
);
create index audit_by_date on lizzo.audit_events(company_id, created_at desc);

-- 6. Papéis do Supabase. Acesso de cliente somente para leitura, sujeito a RLS.
-- O proprietário do SQL cria as funções. A identidade vem da sessão, nunca de um argumento.
create function lizzo_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from lizzo_private.platform_admins a where a.user_id = (select auth.uid()))
$$;
create function lizzo_private.in_company(cid uuid, manager_only boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
  select lizzo_private.is_admin() or exists (
    select 1 from lizzo.memberships m join lizzo.companies c on c.id = m.company_id
    where m.company_id = cid and m.user_id = (select auth.uid()) and m.active and c.active
      and (not manager_only or m.role = 'manager')
  )
$$;
create function lizzo_private.can_read(cid uuid, feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from lizzo.company_modules cm
    where cm.company_id = cid and cm.code = feature and cm.enabled
      and (lizzo_private.in_company(cid, true) or (
        lizzo_private.in_company(cid) and exists (
          select 1 from lizzo.member_permissions p
          where p.company_id = cid and p.user_id = (select auth.uid()) and p.module_code = feature
        )
      ))
  )
$$;
revoke all on all functions in schema lizzo_private from public, anon, authenticated, service_role;
grant execute on function lizzo_private.is_admin(), lizzo_private.in_company(uuid,boolean),
  lizzo_private.can_read(uuid,text) to authenticated;
revoke all on all tables in schema lizzo, lizzo_private from public, anon, authenticated, service_role;
grant select on all tables in schema lizzo to authenticated;
alter table lizzo_private.platform_admins enable row level security;

-- Falha fechada. Uma tabela esquecida abaixo fica sem política de leitura.
do $$
declare t text;
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'lizzo' loop
    execute format('alter table lizzo.%I enable row level security', t);
  end loop;
end $$;

create policy own_profile on lizzo.profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select lizzo_private.is_admin()));
create policy visible_companies on lizzo.companies for select to authenticated
  using (lizzo_private.in_company(id));
create policy visible_memberships on lizzo.memberships for select to authenticated
  using (lizzo_private.in_company(company_id, true)
    or (user_id = (select auth.uid()) and lizzo_private.in_company(company_id)));
create policy visible_permissions on lizzo.member_permissions for select to authenticated
  using (lizzo_private.in_company(company_id, true)
    or (user_id = (select auth.uid()) and lizzo_private.can_read(company_id, module_code)));
create policy visible_modules on lizzo.company_modules for select to authenticated
  using (lizzo_private.in_company(company_id, true) or lizzo_private.can_read(company_id, code));
create policy module_catalog on lizzo.modules for select to authenticated using (true);
create policy plan_catalog on lizzo.plans for select to authenticated using (true);
create policy plan_contents on lizzo.plan_modules for select to authenticated using (true);
create policy managed_subscriptions on lizzo.subscriptions for select to authenticated
  using (lizzo_private.in_company(company_id, true));
create policy admin_leads on lizzo.leads for select to authenticated using ((select lizzo_private.is_admin()));
create policy admin_audit on lizzo.audit_events for select to authenticated using ((select lizzo_private.is_admin()));
create policy custom_access on lizzo.custom_records for select to authenticated
  using (lizzo_private.can_read(company_id, module_code));

do $$
declare item record;
begin
  for item in select * from (values
    ('customers','clients'), ('suppliers','suppliers'), ('employees','staff'),
    ('products','stock'), ('stock_movements','stock'), ('sales','sales'), ('sale_items','sales'),
    ('financial_entries','finance'), ('appointments','calendar'), ('deliveries','delivery'),
    ('kitchen_orders','kitchen'), ('payments','finance'), ('invoices','finance')
  ) as rules(table_name, feature) loop
    execute format('create policy module_access on lizzo.%I for select to authenticated
      using (lizzo_private.can_read(company_id, %L))', item.table_name, item.feature);
  end loop;
end $$;
commit;
