import { getAccountDb } from '../src/account-db';

export const up = async function () {
  const accountDb = getAccountDb();

  accountDb.transaction(() => {
    accountDb.exec(`
      CREATE TABLE scim_tokens
        (id TEXT PRIMARY KEY,
        provider_id TEXT NOT NULL,
        token_hash TEXT NOT NULL,
        display_name TEXT,
        created_at INTEGER,
        last_used_at INTEGER,
        expires_at INTEGER,
        active INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (provider_id) REFERENCES sso_providers(id));

      CREATE INDEX idx_scim_tokens_token_hash ON scim_tokens(token_hash);

      CREATE TABLE scim_groups
        (id TEXT PRIMARY KEY,
        provider_id TEXT NOT NULL,
        display_name TEXT NOT NULL,
        created_at INTEGER,
        updated_at INTEGER,
        FOREIGN KEY (provider_id) REFERENCES sso_providers(id));

      CREATE TABLE scim_group_members
        (group_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        PRIMARY KEY (group_id, user_id),
        FOREIGN KEY (group_id) REFERENCES scim_groups(id),
        FOREIGN KEY (user_id) REFERENCES users(id));
    `);
  });
};

export const down = async function () {
  const accountDb = getAccountDb();

  accountDb.transaction(() => {
    accountDb.exec(`
      DROP TABLE scim_group_members;
      DROP TABLE scim_groups;

      DROP INDEX idx_scim_tokens_token_hash;
      DROP TABLE scim_tokens;
    `);
  });
};
