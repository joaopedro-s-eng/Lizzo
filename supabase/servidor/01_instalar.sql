-- Execute uma vez, em um projeto de HOMOLOGAÇÃO, pelo SQL Editor.
-- A aplicação atual mantém seu login próprio. Não exponha lizzo_app na Data API.
-- Não há DROP. Se o esquema ou o papel já existe, a transação inteira é cancelada.
begin;
create schema lizzo_app;
create role lizzo_server login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
revoke all on schema lizzo_app from public;
grant usage on schema lizzo_app to lizzo_server;
set local search_path = lizzo_app, pg_catalog;

create table accounts (
  id text primary key, name text not null, email text not null unique,
  salt text not null, hash text not null, created bigint not null
);
create table stage_admin (
  slot integer primary key check (slot = 1),
  "user" text not null references accounts(id), created bigint not null
);
create table sessions (
  digest text primary key, account text not null references accounts(id),
  binding text not null, expires bigint not null
);
create index session_account on sessions(account);
create index session_expiry on sessions(expires);
create table login_limits (
  key text primary key, count integer not null, resets bigint not null
);
create index limits_expiry on login_limits(resets);

create table companies (
  id text primary key, owner text not null, config text not null,
  revision integer not null check (revision >= 0), created bigint not null,
  demo_for text unique references accounts(id),
  check (jsonb_typeof(config::jsonb) = 'object')
);
create index owned on companies(owner);
create table access (
  id text primary key, company text not null references companies(id),
  "user" text references accounts(id), label text not null, email text not null,
  allowed text not null check (jsonb_typeof(allowed::jsonb) = 'array'),
  token text unique, expires bigint not null, unique ("user",company)
);
create index access_by_company on access(company);
create table entries (
  company text not null references companies(id), id text not null,
  rowid bigint generated always as identity, kind text not null,
  data text not null check (jsonb_typeof(data::jsonb) = 'object'),
  primary key(company,id)
);
create index module_records on entries(company,kind);
create table operations (
  company text not null references companies(id), revision integer not null,
  request text not null, author text not null references accounts(id),
  created bigint not null, action text not null, module text,
  primary key(company,revision), unique(company,request)
);
create table acceptance (
  company text not null references companies(id), check_id text not null,
  result text not null, note text not null, updated bigint not null,
  primary key(company,check_id)
);
create table images (
  company text not null references companies(id), id text not null,
  mime text not null check (mime in ('image/jpeg','image/webp','image/png')),
  content bytea not null check (octet_length(content) between 1 and 4000000),
  primary key(company,id)
);
create table leads (
  id text primary key, name text not null, email text not null,
  business text not null, sector text not null, phone text not null,
  details text not null, state text not null, created bigint not null
);
create index leads_by_date on leads(created desc);
create table subscriptions (
  account text primary key references accounts(id),
  company text not null unique references companies(id),
  amount integer not null check (amount >= 0), state text not null, created bigint not null
);

-- Apenas a API do Lizzo utiliza este papel. A autorização por empresa ocorre no servidor.
revoke all on all tables in schema lizzo_app from public;
do $$
declare item text;
begin
  foreach item in array array['anon','authenticated','service_role'] loop
    if exists (select 1 from pg_roles where rolname=item) then
      execute format('revoke all on schema lizzo_app from %I',item);
      execute format('revoke all on all tables in schema lizzo_app from %I',item);
    end if;
  end loop;
  for item in select tablename from pg_tables where schemaname='lizzo_app' loop
    execute format('alter table lizzo_app.%I enable row level security',item);
    execute format('create policy server_only on lizzo_app.%I for all to lizzo_server using (true) with check (true)',item);
  end loop;
end $$;
grant select on all tables in schema lizzo_app to lizzo_server;
grant insert on accounts, sessions, login_limits, companies, access, entries, operations,
  acceptance, images, leads, subscriptions to lizzo_server;
grant update on login_limits, companies, access, entries, acceptance, leads to lizzo_server;
grant delete on login_limits, sessions, access to lizzo_server;
commit;
