-- Após 04_recuperacao.sql. Esta migração não vincula contas por e-mail.
begin;
alter table lizzo_app.accounts add column if not exists google_identity text;
create unique index if not exists accounts_google_identity_unique on lizzo_app.accounts(google_identity);
grant update(google_identity) on lizzo_app.accounts to lizzo_server;

-- O verificador PKCE fica no cookie HttpOnly. A tabela guarda apenas resumos,
-- o destino permitido e o prazo da tentativa. DELETE RETURNING consome uma vez.
create table if not exists lizzo_app.oauth_requests(
  digest text primary key, binding text not null, destination text not null
    check (destination in ('login','admin','subscribe')),
  link_session text, expires bigint not null
);
create index if not exists oauth_expiry on lizzo_app.oauth_requests(expires);
alter table lizzo_app.oauth_requests enable row level security;
revoke all on lizzo_app.oauth_requests from public;
do $oauth$
declare role_name text;
begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    if to_regrole(role_name) is not null then
      execute format('revoke all on lizzo_app.oauth_requests from %I',role_name);
    end if;
  end loop;
  if not exists (select 1 from pg_policies where schemaname='lizzo_app' and tablename='oauth_requests' and policyname='server_only') then
    create policy server_only on lizzo_app.oauth_requests for all to lizzo_server using (true) with check (true);
  end if;
  if has_column_privilege('lizzo_server','lizzo_app.accounts','email','UPDATE')
    or has_table_privilege('lizzo_server','lizzo_app.stage_admin','INSERT,UPDATE,DELETE')
    or not has_column_privilege('lizzo_server','lizzo_app.accounts','reset_digest','UPDATE')
    or has_column_privilege('lizzo_server','lizzo_app.accounts','profile_ticket','UPDATE')
    then raise exception 'Verifique as etapas 03 e 04 e as permissões do servidor.'; end if;
end
$oauth$;
grant select, insert, delete on lizzo_app.oauth_requests to lizzo_server;
commit;
