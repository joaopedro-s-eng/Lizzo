-- Somente leitura. Esperado logo após a primeira migração:
-- 25 tabelas operacionais + 1 privada, 26 com RLS, 0 sem política no esquema lizzo,
-- 0 com escrita pelo navegador, 13 módulos, 5 no Essencial e 14000 centavos.
select
  count(*) filter (where schemaname='lizzo') as tabelas_lizzo,
  count(*) filter (where schemaname='lizzo_private') as tabelas_privadas,
  count(*) filter (where rowsecurity) as com_rls,
  count(*) filter (where schemaname='lizzo' and not exists (
    select 1 from pg_policies p where p.schemaname=t.schemaname and p.tablename=t.tablename
  )) as sem_politica_lizzo,
  count(*) filter (where
    has_table_privilege('authenticated', format('%I.%I',schemaname,tablename), 'INSERT,UPDATE,DELETE,TRUNCATE')
    or has_table_privilege('anon',format('%I.%I',schemaname,tablename), 'INSERT,UPDATE,DELETE,TRUNCATE')
  ) as escrita_direta,
  (select count(*) from lizzo.modules) as modulos,
  (select count(*) from lizzo.plan_modules where plan_code='essential') as essenciais,
  (select monthly_cents from lizzo.plans where code='essential') as mensalidade_centavos
from pg_tables t where schemaname in ('lizzo','lizzo_private');
