-- Lizzo | Execute o arquivo inteiro em uma nova consulta no SQL Editor.
-- Instala ou confere a instalação anterior. Não apaga dados nem muda a senha.
-- Cada tabela usa o nome completo e já tem um comando explícito para ativar a RLS.
-- Na instalação inicial, 12 tabelas, 12 com RLS e 12 políticas. Após a etapa 05, 13 de cada.
do $lizzo$
declare
  expected constant text[] := array[
    'accounts','stage_admin','sessions','login_limits','companies','access',
    'entries','operations','acceptance','images','leads','subscriptions'
  ];
  item text;
begin
  -- O bloco inteiro é atômico. Se a instalação anterior existe, apenas verifique.
  if to_regnamespace('lizzo_app') is null and to_regrole('lizzo_server') is null then
    create schema lizzo_app;
    create role lizzo_server login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
    revoke all on schema lizzo_app from public;
    grant usage on schema lizzo_app to lizzo_server;

    create table lizzo_app.accounts (
      id text primary key, name text not null, email text not null unique,
      salt text not null, hash text not null, created bigint not null
    );
    create table lizzo_app.stage_admin (
      slot integer primary key check (slot in (1, 2)),
      "user" text not null references lizzo_app.accounts(id), created bigint not null
    );
    create unique index stage_admin_user_uq on lizzo_app.stage_admin ("user");
    create table lizzo_app.sessions (
      digest text primary key, account text not null references lizzo_app.accounts(id),
      binding text not null, expires bigint not null
    );
    create index session_account on lizzo_app.sessions(account);
    create index session_expiry on lizzo_app.sessions(expires);
    create table lizzo_app.login_limits (
      key text primary key, count integer not null, resets bigint not null
    );
    create index limits_expiry on lizzo_app.login_limits(resets);

    create table lizzo_app.companies (
      id text primary key, owner text not null, config text not null,
      revision integer not null check (revision >= 0), created bigint not null,
      demo_for text unique references lizzo_app.accounts(id),
      check (jsonb_typeof(config::jsonb) = 'object')
    );
    create index owned on lizzo_app.companies(owner);
    create table lizzo_app.access (
      id text primary key, company text not null references lizzo_app.companies(id),
      "user" text references lizzo_app.accounts(id), label text not null, email text not null,
      allowed text not null check (jsonb_typeof(allowed::jsonb) = 'array'),
      token text unique, expires bigint not null, unique ("user",company)
    );
    create index access_by_company on lizzo_app.access(company);
    create table lizzo_app.entries (
      company text not null references lizzo_app.companies(id), id text not null,
      rowid bigint generated always as identity, kind text not null,
      data text not null check (jsonb_typeof(data::jsonb) = 'object'),
      primary key(company,id)
    );
    create index module_records on lizzo_app.entries(company,kind);
    create table lizzo_app.operations (
      company text not null references lizzo_app.companies(id), revision integer not null,
      request text not null, author text not null references lizzo_app.accounts(id),
      created bigint not null, action text not null, module text,
      primary key(company,revision), unique(company,request)
    );
    create table lizzo_app.acceptance (
      company text not null references lizzo_app.companies(id), check_id text not null,
      result text not null, note text not null, updated bigint not null,
      primary key(company,check_id)
    );
    create table lizzo_app.images (
      company text not null references lizzo_app.companies(id), id text not null,
      mime text not null check (mime in ('image/jpeg','image/webp','image/png','audio/webm','audio/mp4','video/webm','video/mp4')),
      content bytea not null check (octet_length(content) between 1 and 4000000),
      primary key(company,id)
    );
    create table lizzo_app.leads (
      id text primary key, name text not null, email text not null,
      business text not null, sector text not null, phone text not null,
      details text not null, state text not null, created bigint not null
    );
    create index leads_by_date on lizzo_app.leads(created desc);
    create table lizzo_app.subscriptions (
      account text primary key references lizzo_app.accounts(id),
      company text not null unique references lizzo_app.companies(id),
      amount integer not null check (amount >= 0), state text not null, created bigint not null
    );

    -- Apenas a API do Lizzo utiliza este papel. A autorização por empresa ocorre no servidor.
    revoke all on all tables in schema lizzo_app from public;
    foreach item in array array['anon','authenticated','service_role'] loop
      if exists (select 1 from pg_roles where rolname=item) then
        execute format('revoke all on schema lizzo_app from %I',item);
        execute format('revoke all on all tables in schema lizzo_app from %I',item);
      end if;
    end loop;

    alter table lizzo_app.accounts enable row level security;
    alter table lizzo_app.stage_admin enable row level security;
    alter table lizzo_app.sessions enable row level security;
    alter table lizzo_app.login_limits enable row level security;
    alter table lizzo_app.companies enable row level security;
    alter table lizzo_app.access enable row level security;
    alter table lizzo_app.entries enable row level security;
    alter table lizzo_app.operations enable row level security;
    alter table lizzo_app.acceptance enable row level security;
    alter table lizzo_app.images enable row level security;
    alter table lizzo_app.leads enable row level security;
    alter table lizzo_app.subscriptions enable row level security;

    foreach item in array expected loop
      execute format('create policy server_only on lizzo_app.%I for all to lizzo_server using (true) with check (true)',item);
    end loop;

    grant select on all tables in schema lizzo_app to lizzo_server;
    grant insert on lizzo_app.accounts, lizzo_app.sessions, lizzo_app.login_limits,
      lizzo_app.companies, lizzo_app.access, lizzo_app.entries, lizzo_app.operations,
      lizzo_app.acceptance, lizzo_app.images, lizzo_app.leads, lizzo_app.subscriptions to lizzo_server;
    grant update on lizzo_app.login_limits, lizzo_app.companies, lizzo_app.access,
      lizzo_app.entries, lizzo_app.acceptance, lizzo_app.leads to lizzo_server;
    grant delete on lizzo_app.login_limits, lizzo_app.sessions, lizzo_app.access to lizzo_server;
  end if;

  if to_regnamespace('lizzo_app') is null or to_regrole('lizzo_server') is null then
    raise exception 'Instalação incompleta. Confira o esquema lizzo_app e o papel lizzo_server. Nada foi alterado.';
  end if;
  foreach item in array expected loop
    if not exists (
      select 1 from pg_catalog.pg_tables t
      join pg_catalog.pg_policies p using (schemaname, tablename)
      where t.schemaname = 'lizzo_app' and t.tablename = item and t.rowsecurity
        and p.policyname = 'server_only' and p.cmd = 'ALL'
        and p.roles = array['lizzo_server']::name[]
    ) then
      raise exception 'Confira a tabela lizzo_app.% e a política server_only. Instalação incompleta ou diferente. Nada foi alterado.', item;
    end if;
  end loop;
  if not has_schema_privilege('lizzo_server','lizzo_app','USAGE')
     or not has_table_privilege('lizzo_server','lizzo_app.accounts','SELECT')
     or not has_table_privilege('lizzo_server','lizzo_app.companies','INSERT')
     or has_table_privilege('lizzo_server','lizzo_app.stage_admin','INSERT,UPDATE,DELETE') then
    raise exception 'Privilégios inesperados para lizzo_server. Confira a instalação antes de continuar.';
  end if;
end
$lizzo$;

select count(*) as tabelas,
       count(*) filter (where rowsecurity) as com_rls,
       (select count(*) from pg_catalog.pg_policies
         where schemaname = 'lizzo_app' and policyname = 'server_only') as politicas
from pg_catalog.pg_tables
where schemaname = 'lizzo_app';
