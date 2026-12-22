-- Opcional. Execute apenas uma vez no SQL Editor após criar o primeiro usuário no Auth.
-- Substitua NULL pelo UUID do titular entre aspas simples. Não inclua senha ou chave.
begin;
do $$
declare
  founder_id uuid := NULL;
  company uuid;
begin
  if founder_id is null or not exists (select 1 from auth.users where id = founder_id) then
    raise exception 'Informe o UUID de um usuário existente no Supabase Auth.';
  end if;
  lock table lizzo_private.platform_admins in share row exclusive mode;
  if exists (select 1 from lizzo_private.platform_admins) then
    raise exception 'O titular já foi cadastrado. Não repita o primeiro acesso.';
  end if;
  insert into lizzo.profiles(user_id, display_name) values (founder_id, 'Titular Lizzo')
    on conflict (user_id) do nothing;
  insert into lizzo_private.platform_admins(user_id) values (founder_id);
  insert into lizzo.companies(name, sector) values ('Loja Exemplo', 'Loja') returning id into company;
  insert into lizzo.memberships(company_id, user_id, role) values (company, founder_id, 'manager');
  insert into lizzo.company_modules(company_id, code, module_code, label)
    select company, m.code, m.code, m.label from lizzo.modules m
    join lizzo.plan_modules p on p.module_code = m.code where p.plan_code = 'essential';
  insert into lizzo.subscriptions(company_id, plan_code, monthly_cents)
    select company, code, monthly_cents from lizzo.plans where code = 'essential';
end $$;
commit;
select id, name, sector from lizzo.companies order by created_at;
