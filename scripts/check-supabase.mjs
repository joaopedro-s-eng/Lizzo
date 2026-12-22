import { getPool } from "./postgres.mjs";
let pool;
try {
  pool = getPool();
  const { rows: [row] } = await pool.query(`
    select current_user = 'lizzo_server' as role_ok,
      (select count(*)::int from pg_tables where schemaname = 'lizzo_app' and rowsecurity) as tables,
      exists(select 1 from lizzo_app.stage_admin where slot=1) as owner,
      has_table_privilege('lizzo_app.stage_admin', 'INSERT, UPDATE, DELETE') as can_promote,
      has_table_privilege('lizzo_app.companies', 'INSERT') as can_create,
      has_table_privilege('lizzo_app.images', 'INSERT') as can_upload`);
  if (!row.role_ok || row.tables !== 12 || row.can_promote || !row.can_create || !row.can_upload)
    throw new Error("permissões");
  console.log("Lizzo conectado. 12 tabelas encontradas e permissões do servidor conferidas.");
  console.log(row.owner ? "Titular cadastrado." : "Falta criar o titular com npm run supabase:admin.");
} catch (err) {
  const code = String(err.code ?? "");
  console.error("Não foi possível validar a conexão. Confira a URI, o certificado e o SQL do servidor.",
    /^[A-Z0-9_]{2,50}$/.test(code) ? code : "");
  process.exitCode = 1;
} finally {
  await pool?.end();
}
