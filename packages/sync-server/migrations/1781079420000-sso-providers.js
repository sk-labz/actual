import { getAccountDb } from '../src/account-db';

export const up = async function () {
  const accountDb = getAccountDb();

  accountDb.transaction(() => {
    accountDb.exec(`
      CREATE TABLE sso_providers
        (id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        display_name TEXT,
        config TEXT,
        role_mapping TEXT,
        active INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER,
        updated_at INTEGER);

      CREATE TABLE user_identities
        (id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        provider_id TEXT NOT NULL,
        external_id TEXT NOT NULL,
        created_at INTEGER,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (provider_id) REFERENCES sso_providers(id),
        UNIQUE (provider_id, external_id));

      CREATE INDEX idx_user_identities_user_id ON user_identities(user_id);

      CREATE TABLE pending_saml_requests
        (id TEXT PRIMARY KEY,
        provider_id TEXT,
        return_url TEXT,
        expiry_time INTEGER);

      CREATE TABLE saml_used_assertions
        (assertion_id TEXT PRIMARY KEY,
        expiry_time INTEGER);

      ALTER TABLE pending_openid_requests ADD COLUMN nonce TEXT;
      ALTER TABLE pending_openid_requests ADD COLUMN provider_id TEXT;

      ALTER TABLE sessions ADD COLUMN provider_id TEXT;
      ALTER TABLE sessions ADD COLUMN created_at INTEGER;
      ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER;
      ALTER TABLE sessions ADD COLUMN ip_address TEXT;
      ALTER TABLE sessions ADD COLUMN user_agent TEXT;

      ALTER TABLE users ADD COLUMN role_source TEXT;
    `);
  });
};

export const down = async function () {
  const accountDb = getAccountDb();

  accountDb.transaction(() => {
    accountDb.exec(`
      ALTER TABLE users DROP COLUMN role_source;

      ALTER TABLE sessions DROP COLUMN user_agent;
      ALTER TABLE sessions DROP COLUMN ip_address;
      ALTER TABLE sessions DROP COLUMN last_seen_at;
      ALTER TABLE sessions DROP COLUMN created_at;
      ALTER TABLE sessions DROP COLUMN provider_id;

      ALTER TABLE pending_openid_requests DROP COLUMN provider_id;
      ALTER TABLE pending_openid_requests DROP COLUMN nonce;

      DROP TABLE saml_used_assertions;
      DROP TABLE pending_saml_requests;

      DROP INDEX idx_user_identities_user_id;
      DROP TABLE user_identities;

      DROP TABLE sso_providers;
    `);
  });
};
