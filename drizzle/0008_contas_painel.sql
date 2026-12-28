ALTER TABLE accounts ADD COLUMN provisioned_by TEXT REFERENCES accounts(id);
CREATE INDEX IF NOT EXISTS accounts_provisioned_by ON accounts(provisioned_by);
CREATE UNIQUE INDEX IF NOT EXISTS stage_admin_user_uq ON stage_admin("user");
