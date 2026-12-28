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
