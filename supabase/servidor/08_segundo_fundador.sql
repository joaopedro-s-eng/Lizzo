-- Lizzo | Execute no SQL Editor como administrador da instalação.
-- Permite uma segunda conta. Nenhuma conta ou autorização é criada por esta etapa.
begin;
do $check$
begin
  if not exists (select 1 from pg_catalog.pg_tables where schemaname='lizzo_app'
                 and tablename='stage_admin' and rowsecurity)
     or not has_table_privilege('lizzo_server','lizzo_app.stage_admin','SELECT')
     or has_table_privilege('lizzo_server','lizzo_app.stage_admin','INSERT,UPDATE,DELETE') then
    raise exception 'Confira a instalação, RLS e os privilégios de stage_admin antes de continuar.';
  end if;
end
$check$;
-- Se a etapa 09 já foi instalada, não restaure o limite anterior.
do $slots$
begin
  if not exists (select 1 from information_schema.columns where table_schema='lizzo_app'
      and table_name='accounts' and column_name='provisioned_by') then
    alter table lizzo_app.stage_admin
      drop constraint if exists stage_admin_slot_check,
      add constraint stage_admin_slot_check check (slot in (1, 2));
  end if;
end
$slots$;
create unique index if not exists stage_admin_user_uq on lizzo_app.stage_admin ("user");
commit;

-- Retorna as vagas ocupadas sem revelar dados de login.
select slot as vaga, 'ocupada' as situacao from lizzo_app.stage_admin order by slot;
