import { v4 as uuidv4 } from 'uuid';

import { getAccountDb } from '../account-db';

/**
 * Type-agnostic CRUD over the `sso_providers` table. Used by app-openid.js,
 * app-saml.ts and app-scim.ts (and by account-db.js to surface providers as
 * available login methods). The legacy single-provider OpenID configuration
 * (stored in the `auth` table with method='openid') is NOT represented here -
 * it continues to be handled by accounts/openid.js as the implicit "default"
 * provider.
 */

function deserializeProvider(row) {
  if (!row) return null;

  let config = {};
  let roleMapping = {};

  try {
    config = row.config ? JSON.parse(row.config) : {};
  } catch (err) {
    console.error(`Failed to parse config for SSO provider ${row.id}:`, err);
  }

  try {
    roleMapping = row.role_mapping ? JSON.parse(row.role_mapping) : {};
  } catch (err) {
    console.error(
      `Failed to parse role mapping for SSO provider ${row.id}:`,
      err,
    );
  }

  return {
    id: row.id,
    type: row.type,
    displayName: row.display_name,
    config,
    roleMapping,
    active: !!row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listProviders() {
  const rows = getAccountDb().all(
    'SELECT * FROM sso_providers ORDER BY created_at ASC',
  );
  return rows.map(deserializeProvider);
}

export function getProvider(id) {
  if (!id) return null;
  const row = getAccountDb().first('SELECT * FROM sso_providers WHERE id = ?', [
    id,
  ]);
  return deserializeProvider(row);
}

export function getActiveProviders(type) {
  const accountDb = getAccountDb();
  const rows = type
    ? accountDb.all(
        'SELECT * FROM sso_providers WHERE active = 1 AND type = ? ORDER BY created_at ASC',
        [type],
      )
    : accountDb.all(
        'SELECT * FROM sso_providers WHERE active = 1 ORDER BY created_at ASC',
      );
  return rows.map(deserializeProvider);
}

export function createProvider({
  type,
  displayName,
  config,
  roleMapping,
  active = true,
}) {
  if (type !== 'oidc' && type !== 'saml') {
    throw new Error(`Invalid SSO provider type: ${type}`);
  }

  const id = uuidv4();
  const now = Math.floor(Date.now() / 1000);

  getAccountDb().mutate(
    `INSERT INTO sso_providers (id, type, display_name, config, role_mapping, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      type,
      displayName ?? null,
      JSON.stringify(config ?? {}),
      JSON.stringify(roleMapping ?? {}),
      active ? 1 : 0,
      now,
      now,
    ],
  );

  return getProvider(id);
}

/**
 * Creates a provider with a caller-specified `id` if it doesn't already
 * exist, or updates it in place if it does. Used to idempotently bootstrap a
 * provider from server config (env vars / config.json) on every startup,
 * where the same well-known id is reused across restarts.
 */
export function upsertProviderWithId(
  id,
  { type, displayName, config, roleMapping, active = true },
) {
  const existing = getProvider(id);
  if (existing) {
    return updateProvider(id, { displayName, config, roleMapping, active });
  }

  if (type !== 'oidc' && type !== 'saml') {
    throw new Error(`Invalid SSO provider type: ${type}`);
  }

  const now = Math.floor(Date.now() / 1000);
  getAccountDb().mutate(
    `INSERT INTO sso_providers (id, type, display_name, config, role_mapping, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      type,
      displayName ?? null,
      JSON.stringify(config ?? {}),
      JSON.stringify(roleMapping ?? {}),
      active ? 1 : 0,
      now,
      now,
    ],
  );

  return getProvider(id);
}

export function updateProvider(
  id,
  { displayName, config, roleMapping, active },
) {
  const existing = getProvider(id);
  if (!existing) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);

  getAccountDb().mutate(
    `UPDATE sso_providers
     SET display_name = ?, config = ?, role_mapping = ?, active = ?, updated_at = ?
     WHERE id = ?`,
    [
      displayName ?? existing.displayName,
      JSON.stringify(config ?? existing.config ?? {}),
      JSON.stringify(roleMapping ?? existing.roleMapping ?? {}),
      active === undefined ? (existing.active ? 1 : 0) : active ? 1 : 0,
      now,
      id,
    ],
  );

  return getProvider(id);
}

export function setProviderActive(id, active) {
  const result = getAccountDb().mutate(
    'UPDATE sso_providers SET active = ?, updated_at = ? WHERE id = ?',
    [active ? 1 : 0, Math.floor(Date.now() / 1000), id],
  );
  return result.changes > 0;
}

export function deleteProvider(id) {
  const accountDb = getAccountDb();

  return accountDb.transaction(() => {
    accountDb.mutate('DELETE FROM user_identities WHERE provider_id = ?', [id]);
    accountDb.mutate('DELETE FROM scim_tokens WHERE provider_id = ?', [id]);
    accountDb.mutate(
      'DELETE FROM scim_group_members WHERE group_id IN (SELECT id FROM scim_groups WHERE provider_id = ?)',
      [id],
    );
    accountDb.mutate('DELETE FROM scim_groups WHERE provider_id = ?', [id]);
    accountDb.mutate(
      'DELETE FROM pending_saml_requests WHERE provider_id = ?',
      [id],
    );

    const result = accountDb.mutate('DELETE FROM sso_providers WHERE id = ?', [
      id,
    ]);
    return result.changes > 0;
  });
}

/**
 * Find (or create, on first SSO login) the local user linked to an external
 * identity for a given provider, via the `user_identities` table.
 */
export function getUserIdentity(providerId, externalId) {
  if (!providerId || !externalId) return null;

  return getAccountDb().first(
    'SELECT * FROM user_identities WHERE provider_id = ? AND external_id = ?',
    [providerId, externalId],
  );
}

export function linkUserIdentity(userId, providerId, externalId) {
  if (!userId || !providerId || !externalId) {
    throw new Error('userId, providerId and externalId are required');
  }

  const accountDb = getAccountDb();
  const existing = getUserIdentity(providerId, externalId);
  if (existing) {
    return existing.id;
  }

  const id = uuidv4();
  accountDb.mutate(
    'INSERT INTO user_identities (id, user_id, provider_id, external_id, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, userId, providerId, externalId, Math.floor(Date.now() / 1000)],
  );
  return id;
}
