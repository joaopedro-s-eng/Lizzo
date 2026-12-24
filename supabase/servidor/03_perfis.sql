-- Lizzo | Upgrade de perfis. Executar em homologação após 01_instalar.
-- A transação é repetível. Não cria contas, não substitui senhas e arquiva a demonstração antiga sem equipe nem assinatura.
begin;
alter table lizzo_app.accounts
  add column if not exists representation text not null default '',
  add column if not exists profile_ticket text,
  add column if not exists proposed_name text,
  add column if not exists proposed_role text,
  add column if not exists profile_expires bigint,
  add column if not exists profile_state text,
  add column if not exists profile_updated bigint,
  add column if not exists profile_actor text;
create unique index if not exists accounts_profile_ticket_unique
  on lizzo_app.accounts(profile_ticket);
grant update (name, representation, salt, hash, profile_ticket, proposed_name,
              proposed_role, profile_expires, profile_state, profile_updated, profile_actor)
  on lizzo_app.accounts to lizzo_server;
do $check$
begin
  if has_column_privilege('lizzo_server','lizzo_app.accounts','email','UPDATE')
     or has_column_privilege('lizzo_server','lizzo_app.accounts','id','UPDATE')
     or has_table_privilege('lizzo_server','lizzo_app.stage_admin','INSERT,UPDATE,DELETE')
     or not exists (select 1 from pg_tables where schemaname='lizzo_app' and tablename='accounts' and rowsecurity)
  then raise exception 'Revise os privilégios e a RLS antes de prosseguir.';
  end if;
end $check$;
-- Isola a amostra automática antiga sem apagar o conteúdo ou entradas de auditoria.
-- Vínculos com assinatura ou membros exigem revisão individual.
UPDATE lizzo_app.companies SET owner='archived-demo', demo_for=NULL
WHERE demo_for=owner AND demo_for=(SELECT "user" FROM lizzo_app.stage_admin WHERE slot=1)
  AND NOT EXISTS (SELECT 1 FROM lizzo_app.subscriptions s WHERE s.company=companies.id)
  AND NOT EXISTS (SELECT 1 FROM lizzo_app.access a WHERE a.company=companies.id);
commit;
