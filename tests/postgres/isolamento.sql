-- Teste transacional em cluster descartável. Use somente via check.sh.
begin;
set local plpgsql.check_asserts = on;
select id as company_a from lizzo.companies where name = 'Loja Exemplo' \gset
insert into lizzo.companies(name, sector) values ('Empresa B','Pizzaria') returning id as company_b \gset
insert into lizzo.profiles(user_id, display_name) values
  ('00000000-0000-4000-8000-000000000002','Operador A'),
  ('00000000-0000-4000-8000-000000000003','Gerente B');
insert into lizzo.memberships(company_id,user_id,role) values
  (:'company_a','00000000-0000-4000-8000-000000000002','staff'),
  (:'company_b','00000000-0000-4000-8000-000000000003','manager');
insert into lizzo.company_modules(company_id,code,module_code,label) values
  (:'company_b','stock','stock','Estoques'),(:'company_a','mod-oficina',null,'Oficina');
insert into lizzo.member_permissions(company_id,user_id,module_code) values
  (:'company_a','00000000-0000-4000-8000-000000000002','stock');
insert into lizzo.custom_records(company_id,module_code,data) values (:'company_a','mod-oficina','{}');
insert into lizzo.products(company_id,sku,name,price_cents) values
  (:'company_a','P1','Produto A',1290),(:'company_b','P1','Produto B',1490);
insert into lizzo.sales(company_id) values (:'company_a') returning id as sale_a \gset
insert into lizzo.sale_items(company_id,sale_id,line_no,product_id,description,quantity,unit_price_cents)
  select company_id, :'sale_a', 1, id, name, 2, price_cents from lizzo.products where company_id=:'company_a';
insert into lizzo.leads(name,email,business,sector,details)
  values ('Exemplo','teste@example.test','B','Pizzaria','Teste');
do $$
declare a uuid; p_b uuid; sale uuid;
begin
  assert (select count(*) = 26 and bool_and(rowsecurity) from pg_tables where schemaname in ('lizzo','lizzo_private'));
  assert (select count(*) = 5 from lizzo.company_modules where module_code is not null and company_id in (select company_id from lizzo.subscriptions));
  assert (select total_cents = 2580 from lizzo.sale_items);
  assert not has_schema_privilege('anon','lizzo','usage');
  assert not has_schema_privilege('authenticated','lizzo_private','usage');
  select company_id, id into a, sale from lizzo.sales;
  select id into p_b from lizzo.products where company_id <> a;
  begin
    insert into lizzo.sale_items(company_id,sale_id,line_no,product_id,description,quantity,unit_price_cents)
      values (a,sale,2,p_b,'Inválido',1,10);
    raise exception 'Vínculo entre empresas aceito';
  exception when foreign_key_violation then null; end;
  begin
    insert into lizzo.products(company_id,sku,name,price_cents) values (a,'P1','Duplicata',100);
    raise exception 'SKU repetido aceito';
  exception when unique_violation then null; end;
  begin
    insert into lizzo.products(company_id,sku,name,price_cents) values (a,'P2','Preço inválido',-1);
    raise exception 'Preço negativo aceito';
  exception when check_violation then null; end;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin
  assert (select count(*) = 1 and min(name) = 'Loja Exemplo' from lizzo.companies);
  assert (select count(*) = 1 and min(name) = 'Produto A' from lizzo.products);
  assert (select count(*) = 1 from lizzo.company_modules);
  assert (select count(*) = 1 from lizzo.memberships);
  assert (select count(*) = 0 from lizzo.sales);
  assert (select count(*) = 0 from lizzo.leads);
  assert (select count(*) = 0 from lizzo.subscriptions);
  assert (select count(*) = 0 from lizzo.custom_records);
  begin
    update lizzo.memberships set role='manager';
    raise exception 'Operador alterou o próprio perfil';
  exception when insufficient_privilege then null; end;
  begin
    insert into lizzo_private.platform_admins(user_id) values (auth.uid());
    raise exception 'Operador virou administrador';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
do $$ begin
  assert (select count(*) = 1 and min(name) = 'Produto B' from lizzo.products);
  assert (select count(*) = 0 from lizzo.sales);
  assert (select count(*) = 0 from lizzo.leads);
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
do $$ begin
  assert (select count(*) = 2 from lizzo.companies);
  assert (select count(*) = 2 from lizzo.products);
  assert (select count(*) = 1 from lizzo.leads);
  assert (select count(*) = 1 from lizzo.custom_records);
end $$;
reset role;
update lizzo.company_modules set enabled=false where company_id=:'company_a' and code='stock';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin assert (select count(*) = 0 from lizzo.products); end $$;
reset role;
update lizzo.company_modules set enabled=true where company_id=:'company_a' and code='stock';
update lizzo.memberships set active=false where role='staff';
set local role authenticated;
do $$ begin
  assert (select count(*) = 0 from lizzo.companies);
  assert (select count(*) = 0 from lizzo.products);
end $$;
reset role;
rollback;
\echo 'PASS | Estrutura, cálculo de venda, chaves, RLS, permissões e revogação'
