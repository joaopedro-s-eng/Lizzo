-- Execute após 01_instalar.sql. Cada execução TROCA a senha do papel lizzo_server.
-- Copie o resultado apenas para o seu gerenciador de segredos.
-- A função temporária existe só nesta sessão e usa os privilégios do executor.
create or replace function pg_temp.lizzo_gerar_senha() returns text
language plpgsql security invoker set search_path = pg_catalog as $$
declare senha text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  execute format('alter role lizzo_server password %L', senha);
  return senha;
end $$;
select pg_temp.lizzo_gerar_senha() as senha_lizzo_server;
