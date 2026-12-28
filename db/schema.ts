import {
  type AnySQLiteColumn,
  sqliteTable,
  text,
  integer,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const companies = sqliteTable(
  "companies",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    config: text("config").notNull(),
    revision: integer("revision").notNull(),
    created: integer("created").notNull(),
    demoFor: text("demo_for").unique(),
  },
  (t) => [index("owned").on(t.owner)],
);

export const entries = sqliteTable(
  "entries",
  {
    company: text("company")
      .notNull()
      .references(() => companies.id),
    id: text("id").notNull(),
    kind: text("kind").notNull(),
    data: text("data").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.company, t.id] }),
    index("module_records").on(t.company, t.kind),
  ],
);

export const operations = sqliteTable(
  "operations",
  {
    company: text("company")
      .notNull()
      .references(() => companies.id),
    revision: integer("revision").notNull(),
    request: text("request").notNull(),
    author: text("author").notNull(),
    action: text("action").notNull().default("legacy"),
    module: text("module"),
    created: integer("created").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.company, t.revision] }),
    uniqueIndex("once").on(t.company, t.request),
  ],
);

export const access = sqliteTable(
  "access",
  {
    company: text("company")
      .notNull()
      .references(() => companies.id),
    id: text("id").primaryKey(),
    user: text("user"),
    label: text("label").notNull(),
    allowed: text("allowed").notNull(),
    email: text("email"),
    token: text("token").unique(),
    expires: integer("expires").notNull(),
  },
  (t) => [uniqueIndex("membership").on(t.user, t.company)],
);

// A primeira vaga é criada na instalação. Cada fundador ocupa uma vaga própria.
export const stageAdmin = sqliteTable(
  "stage_admin",
  {
    slot: integer("slot").primaryKey(),
    user: text("user").notNull(),
    created: integer("created").notNull(),
  },
  (t) => [uniqueIndex("stage_admin_user_uq").on(t.user)],
);

export const acceptance = sqliteTable(
  "acceptance",
  {
    company: text("company")
      .notNull()
      .references(() => companies.id),
    checkId: text("check_id").notNull(),
    result: text("result").notNull(),
    note: text("note").notNull(),
    updated: integer("updated").notNull(),
  },
  (t) => [primaryKey({ columns: [t.company, t.checkId] })],
);

export const accounts = sqliteTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    salt: text("salt").notNull(),
    hash: text("hash").notNull(),
    representation: text("representation").notNull().default(""),
    profileTicket: text("profile_ticket").unique(),
    proposedName: text("proposed_name"),
    proposedRole: text("proposed_role"),
    profileExpires: integer("profile_expires"),
    profileState: text("profile_state"),
    profileUpdated: integer("profile_updated"),
    profileActor: text("profile_actor"),
    resetDigest: text("reset_digest").unique(),
    resetExpires: integer("reset_expires"),
    googleIdentity: text("google_identity").unique(),
    provisionedBy: text("provisioned_by").references(
      (): AnySQLiteColumn => accounts.id,
    ),
    created: integer("created").notNull(),
  },
  (t) => [index("accounts_provisioned_by").on(t.provisionedBy)],
);
export const oauthRequests = sqliteTable(
  "oauth_requests",
  {
    digest: text("digest").primaryKey(),
    binding: text("binding").notNull(),
    destination: text("destination").notNull(),
    linkSession: text("link_session"),
    expires: integer("expires").notNull(),
  },
  (t) => [index("oauth_expiry").on(t.expires)],
);
export const sessions = sqliteTable(
  "sessions",
  {
    digest: text("digest").primaryKey(),
    account: text("account")
      .notNull()
      .references(() => accounts.id),
    binding: text("binding").notNull(),
    expires: integer("expires").notNull(),
  },
  (t) => [
    index("session_account").on(t.account),
    index("session_expiry").on(t.expires),
  ],
);
export const loginLimits = sqliteTable(
  "login_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resets: integer("resets").notNull(),
  },
  (t) => [index("limits_expiry").on(t.resets)],
);

export const leads = sqliteTable(
  "leads",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    business: text("business").notNull(),
    sector: text("sector").notNull(),
    phone: text("phone").notNull(),
    details: text("details").notNull(),
    state: text("state").notNull(),
    created: integer("created").notNull(),
  },
  (t) => [index("leads_by_date").on(t.created)],
);

export const subscriptions = sqliteTable("subscriptions", {
  account: text("account")
    .primaryKey()
    .references(() => accounts.id),
  company: text("company")
    .notNull()
    .unique()
    .references(() => companies.id),
  amount: integer("amount").notNull(),
  state: text("state").notNull(),
  created: integer("created").notNull(),
});
