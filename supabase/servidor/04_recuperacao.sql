-- Lizzo | Executar em homologação depois de 03_perfis.sql, com backup.
-- Não muda nomes, senhas nem e-mails. Encerra as propostas de perfil pendentes.
begin;
alter table lizzo_app.accounts
  add column if not exists reset_digest text,
  add column if not exists reset_expires bigint;
create unique index if not exists accounts_reset_digest_unique
  on lizzo_app.accounts(reset_digest);

update lizzo_app.accounts
   set profile_ticket=null, proposed_name=null, proposed_role=null,
       profile_expires=null, profile_state='cancelled', profile_actor=null,
       profile_updated=(extract(epoch from now())*1000)::bigint
 where profile_ticket is not null or profile_state='pending';

revoke update (profile_ticket, proposed_name, proposed_role, profile_expires,
               profile_state, profile_updated, profile_actor)
  on lizzo_app.accounts from lizzo_server;
grant update (name, representation, salt, hash, reset_digest, reset_expires)
  on lizzo_app.accounts to lizzo_server;

do $check$
begin
  if exists (
    select 1 from unnest(array['email','id','profile_ticket','proposed_name','proposed_role']) as protected(column_name)
    where has_column_privilege('lizzo_server','lizzo_app.accounts',protected.column_name,'UPDATE')
  ) or has_table_privilege('lizzo_server','lizzo_app.stage_admin','INSERT,UPDATE,DELETE')
    or not exists (select 1 from pg_tables where schemaname='lizzo_app' and tablename='accounts' and rowsecurity)
  then raise exception 'Revise os privilégios e a RLS da instalação.';
  end if;
end $check$;
commit;
