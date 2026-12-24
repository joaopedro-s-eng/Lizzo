BEGIN;
SET LOCAL search_path = lizzo_app, pg_catalog;
CREATE TABLE IF NOT EXISTS wa_inbox (
  id TEXT PRIMARY KEY,
  line TEXT NOT NULL,
  contact TEXT NOT NULL,
  created BIGINT NOT NULL,
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  direction TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wa_conversation ON wa_inbox(line,contact,created);
ALTER TABLE lizzo_app.wa_inbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE lizzo_app.wa_inbox FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE lizzo_app.wa_inbox TO lizzo_server;
DROP POLICY IF EXISTS server_only ON lizzo_app.wa_inbox;
CREATE POLICY server_only ON lizzo_app.wa_inbox FOR ALL TO lizzo_server USING (true) WITH CHECK (true);
COMMIT;
