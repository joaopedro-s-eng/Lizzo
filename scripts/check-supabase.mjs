import { getPool } from "@lizzo/api/database";
let pool;
try {
  pool = getPool();
  const {
    rows: [row],
  } = await pool.query(`
    select current_user = 'lizzo_server' as role_ok,
      (select count(*)::int from pg_tables where schemaname = 'lizzo_app' and rowsecurity) as tables,
      to_regclass('lizzo_app.wa_inbox') is not null as has_inbox,
      exists(select 1 from pg_tables where schemaname='lizzo_app' and tablename='wa_inbox' and rowsecurity
        and has_table_privilege(to_regclass('lizzo_app.wa_inbox'), 'SELECT')
        and has_table_privilege(to_regclass('lizzo_app.wa_inbox'), 'INSERT')) as inbox_ok,
      exists(select 1 from lizzo_app.stage_admin where slot=1) as owner,
      exists(select 1 from lizzo_app.stage_admin where slot=2) as second_founder,
      exists(select 1 from pg_proc p join pg_namespace n on p.pronamespace=n.oid
        where n.nspname='lizzo_app' and p.proname='provision_account'
        and has_function_privilege(p.oid,'EXECUTE')) as panel_ready,
      to_regclass('lizzo_app.stage_admin_user_uq') is not null as second_ready,
      has_table_privilege('lizzo_app.stage_admin', 'INSERT, UPDATE, DELETE') as can_promote,
      has_table_privilege('lizzo_app.companies', 'INSERT') as can_create,
      has_column_privilege('lizzo_app.accounts', 'profile_ticket', 'UPDATE') as can_review,
      has_column_privilege('lizzo_app.accounts', 'representation', 'UPDATE') as can_edit,
      has_column_privilege('lizzo_app.accounts', 'reset_digest', 'UPDATE') as can_reset,
      has_column_privilege('lizzo_app.accounts', 'reset_expires', 'UPDATE') as can_expire,
      has_column_privilege('lizzo_app.accounts', 'email', 'UPDATE') as can_change_email,
      has_column_privilege('lizzo_app.accounts', 'google_identity', 'UPDATE') as can_link_google,
      has_table_privilege('lizzo_app.oauth_requests', 'SELECT') and
      has_table_privilege('lizzo_app.oauth_requests', 'INSERT') and
      has_table_privilege('lizzo_app.oauth_requests', 'DELETE') and
      not has_table_privilege('lizzo_app.oauth_requests', 'UPDATE') as can_oauth,
      has_table_privilege('lizzo_app.images', 'INSERT') as can_upload`);
  if (
    !row.role_ok ||
    row.tables !== (row.has_inbox ? 14 : 13) ||
    (row.has_inbox && !row.inbox_ok) ||
    !row.can_link_google ||
    !row.can_oauth ||
    row.can_promote ||
    !row.can_create ||
    !row.can_upload ||
    row.can_review ||
    !row.can_reset ||
    !row.can_expire ||
    !row.can_edit ||
    row.can_change_email
  )
    throw new Error("permissões");
  console.log(
    `Lizzo conectado. ${row.tables} tabelas encontradas e permissões do servidor conferidas.`,
  );
  if (!row.has_inbox)
    console.warn("Etapa 07_whatsapp.sql pendente para a caixa do WhatsApp.");
  if (!row.second_ready)
    console.warn("Para um segundo fundador, aplique 08_segundo_fundador.sql.");
  if (!row.panel_ready)
    console.warn(
      "Para criar contas pelo painel, aplique 09_contas_painel.sql.",
    );
  else console.log("Cadastro de contas pelo painel disponível.");
  if (row.second_founder) console.log("Segunda vaga de fundador ocupada.");
  console.log(
    row.owner
      ? "Titular cadastrado."
      : "Falta criar o titular com npm run supabase:admin.",
  );
} catch (err) {
  const code = String(err.code ?? "");
  console.error(
    "Não foi possível validar a conexão. Confira a URI, o certificado e o SQL do servidor, inclusive 03_perfis.sql, 04_recuperacao.sql e 05_google.sql.",
    /^[A-Z0-9_]{2,50}$/.test(code) ? code : "",
  );
  process.exitCode = 1;
} finally {
  await pool?.end();
}
