-- Lizzo | Execute após a etapa 08. Não cadastra pessoas nem altera senhas existentes.
begin;
do $check$
begin
  if to_regclass('lizzo_app.stage_admin_user_uq') is null
    or has_table_privilege('lizzo_server','lizzo_app.stage_admin','INSERT,UPDATE,DELETE')
    or (select count(*) from pg_catalog.pg_tables where schemaname='lizzo_app'
        and tablename in ('stage_admin','accounts','sessions') and rowsecurity) <> 3 then
    raise exception 'Confira a etapa 08, a RLS e o papel restrito lizzo_server.';
  end if;
end
$check$;
alter table lizzo_app.accounts
  add column if not exists provisioned_by text references lizzo_app.accounts(id);
create index if not exists accounts_provisioned_by on lizzo_app.accounts(provisioned_by);
alter table lizzo_app.stage_admin
  drop constraint if exists stage_admin_slot_check,
  add constraint stage_admin_slot_check check (slot > 0);

-- Só permite incluir uma conta inédita com senha inicial. Não promove contas existentes.
-- O servidor verifica a senha do autor. A função revalida o vínculo, a sessão e o hash
-- dentro da mesma transação que grava a autoria e a nova vaga.
create or replace function lizzo_app.provision_account(
  p_session text, p_actor text, p_verified_hash text, p_id text,
  p_name text, p_email text, p_salt text, p_hash text, p_founder boolean
) returns integer
language plpgsql security definer set search_path = ''
as $provision$
declare
  v_slot integer := 0;
  v_now bigint;
begin
  if p_founder then
    lock table lizzo_app.stage_admin in share row exclusive mode;
  end if;
  v_now := (extract(epoch from clock_timestamp())*1000)::bigint;
  perform 1 from lizzo_app.sessions s
    join lizzo_app.accounts a on a.id=s.account
    join lizzo_app.stage_admin f on f."user"=a.id
    where s.digest=p_session and s.binding='lizzo-postgres' and s.expires>v_now
      and a.id=p_actor and a.hash=p_verified_hash and a.hash not like 'initial:%'
    for update of s,a;
  if not found then return -1; end if;
  if p_id is null or p_name is null or length(btrim(p_name)) not between 2 and 120
    or p_email is null or p_email<>lower(btrim(p_email)) or length(p_email) not between 3 and 254
    or p_salt is null or p_salt !~ '^[a-f0-9]{32}$'
    or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_founder is null then
    raise exception 'Dados de cadastro inválidos.';
  end if;
  if exists (select 1 from lizzo_app.accounts where lower(email)=p_email) then return -2; end if;
  insert into lizzo_app.accounts(id,name,email,salt,hash,created,provisioned_by)
    values (p_id,p_name,p_email,p_salt,'initial:'||p_hash,v_now,p_actor);
  if p_founder then
    select coalesce(max(slot),0)+1 into v_slot from lizzo_app.stage_admin;
    insert into lizzo_app.stage_admin(slot,"user",created) values (v_slot,p_id,v_now);
  end if;
  return v_slot;
end
$provision$;
revoke all on function lizzo_app.provision_account(text,text,text,text,text,text,text,text,boolean) from public;
do $roles$
declare role_name text;
begin
  foreach role_name in array array['anon','authenticated','service_role'] loop
    if to_regrole(role_name) is not null then
      execute format('revoke all on function lizzo_app.provision_account(text,text,text,text,text,text,text,text,boolean) from %I',role_name);
    end if;
  end loop;
end
$roles$;
grant execute on function lizzo_app.provision_account(text,text,text,text,text,text,text,text,boolean) to lizzo_server;
commit;

select count(*) as fundadores_cadastrados from lizzo_app.stage_admin;
