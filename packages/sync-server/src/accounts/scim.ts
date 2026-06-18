import { createHash, randomBytes } from 'node:crypto';

import { v4 as uuidv4 } from 'uuid';

import { getAccountDb } from '../account-db';
import {
  deleteUserAccess,
  getOwnerId,
  transferAllFilesFromUser,
} from '../services/user-service';

import {
  applyRoleMapping,
  computeRole,
  normalizeRoleMapping,
} from './group-role-mapping';
import { getProvider, linkUserIdentity } from './sso-providers';

export const SCIM_SCHEMAS = {
  user: 'urn:ietf:params:scim:schemas:core:2.0:User',
  group: 'urn:ietf:params:scim:schemas:core:2.0:Group',
  listResponse: 'urn:ietf:params:scim:api:messages:2.0:ListResponse',
  patchOp: 'urn:ietf:params:scim:api:messages:2.0:PatchOp',
  error: 'urn:ietf:params:scim:api:messages:2.0:Error',
  serviceProviderConfig:
    'urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig',
};

const TOKEN_PREFIX = 'scim_';
const DEFAULT_PAGE_SIZE = 100;
const MAX_PAGE_SIZE = 200;

export class ScimError extends Error {
  status: number;
  scimType?: string;

  constructor(status: number, message: string, scimType?: string) {
    super(message);
    this.status = status;
    this.scimType = scimType;
  }
}

// --- Token management -------------------------------------------------------

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateScimToken(): string {
  return TOKEN_PREFIX + randomBytes(32).toString('hex');
}

/**
 * Validates a SCIM bearer token (the raw `Authorization: Bearer <token>`
 * header value) and returns the provider it's scoped to, or null.
 */
export function validateScimToken(
  authHeader: string | undefined,
): { tokenId: string; providerId: string } | null {
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }

  const accountDb = getAccountDb();
  const row = accountDb.first(
    'SELECT * FROM scim_tokens WHERE token_hash = ? AND active = 1',
    [hashToken(token)],
  );

  if (!row) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (row.expires_at != null && row.expires_at !== -1 && row.expires_at < now) {
    return null;
  }

  accountDb.mutate('UPDATE scim_tokens SET last_used_at = ? WHERE id = ?', [
    now,
    row.id,
  ]);

  return { tokenId: row.id, providerId: row.provider_id };
}

export function createScimToken(providerId: string, displayName?: string) {
  const provider = getProvider(providerId);
  if (!provider) {
    throw new ScimError(404, 'Provider not found');
  }

  const token = generateScimToken();
  const id = uuidv4();
  const now = Math.floor(Date.now() / 1000);

  getAccountDb().mutate(
    `INSERT INTO scim_tokens (id, provider_id, token_hash, display_name, created_at, last_used_at, expires_at, active)
     VALUES (?, ?, ?, ?, ?, NULL, -1, 1)`,
    [id, providerId, hashToken(token), displayName ?? null, now],
  );

  return {
    id,
    token,
    providerId,
    displayName: displayName ?? null,
    createdAt: now,
  };
}

export function listScimTokens(providerId?: string) {
  const accountDb = getAccountDb();
  const rows = providerId
    ? accountDb.all('SELECT * FROM scim_tokens WHERE provider_id = ?', [
        providerId,
      ])
    : accountDb.all('SELECT * FROM scim_tokens');

  return rows.map(row => ({
    id: row.id,
    providerId: row.provider_id,
    displayName: row.display_name,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    active: !!row.active,
  }));
}

export function revokeScimToken(id: string): boolean {
  return (
    getAccountDb().mutate('DELETE FROM scim_tokens WHERE id = ?', [id])
      .changes > 0
  );
}

// --- Shared helpers -----------------------------------------------------

/**
 * Minimal SCIM filter support: `attr eq "value"` / `attr eq value` (booleans).
 * Covers the existence-check filters used by the major IdPs (Okta, Entra ID,
 * Google Workspace) during provisioning. Anything more complex is ignored
 * (the full, unfiltered set is returned) rather than rejected, so
 * provisioning isn't blocked by a filter we don't understand.
 */
function parseSimpleEqFilter(
  filter: string | undefined,
): { attr: string; value: string | boolean } | null {
  if (!filter) return null;

  const stringMatch = filter.match(/^(\w+)\s+eq\s+"([^"]*)"$/i);
  if (stringMatch) {
    return { attr: stringMatch[1], value: stringMatch[2] };
  }

  const boolMatch = filter.match(/^(\w+)\s+eq\s+(true|false)$/i);
  if (boolMatch) {
    return { attr: boolMatch[1], value: boolMatch[2].toLowerCase() === 'true' };
  }

  return null;
}

function paginate<T>(items: T[], startIndex?: unknown, count?: unknown) {
  const start = Math.max(1, Number(startIndex) || 1);
  const size = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number(count) || DEFAULT_PAGE_SIZE),
  );

  return {
    totalResults: items.length,
    itemsPerPage: size,
    startIndex: start,
    Resources: items.slice(start - 1, start - 1 + size),
  };
}

function listResponse<T>(page: ReturnType<typeof paginate<T>>) {
  return {
    schemas: [SCIM_SCHEMAS.listResponse],
    ...page,
  };
}

function nameFromBody(body: Record<string, unknown>): string | null {
  if (typeof body.displayName === 'string' && body.displayName) {
    return body.displayName;
  }

  const name = body.name as Record<string, unknown> | undefined;
  if (name) {
    if (typeof name.formatted === 'string' && name.formatted) {
      return name.formatted;
    }
    const parts = [name.givenName, name.familyName].filter(
      (p): p is string => typeof p === 'string' && p.length > 0,
    );
    if (parts.length) {
      return parts.join(' ');
    }
  }

  return null;
}

// --- Users ------------------------------------------------------------------

function userResource(row: Record<string, unknown>) {
  return {
    schemas: [SCIM_SCHEMAS.user],
    id: row.id,
    externalId: row.external_id ?? undefined,
    userName: row.user_name,
    displayName: row.display_name || undefined,
    name: row.display_name ? { formatted: row.display_name } : undefined,
    active: !!row.enabled,
    meta: {
      resourceType: 'User',
      location: `/scim/v2/Users/${row.id}`,
    },
  };
}

function getScopedUserRow(providerId: string, userId: string) {
  return getAccountDb().first(
    `SELECT users.*, user_identities.external_id
     FROM users
     JOIN user_identities ON user_identities.user_id = users.id
     WHERE users.id = ? AND user_identities.provider_id = ?`,
    [userId, providerId],
  );
}

export function listScimUsers(
  providerId: string,
  {
    filter,
    startIndex,
    count,
  }: { filter?: string; startIndex?: unknown; count?: unknown },
) {
  const accountDb = getAccountDb();
  const rows = accountDb.all(
    `SELECT users.*, user_identities.external_id
     FROM users
     JOIN user_identities ON user_identities.user_id = users.id
     WHERE user_identities.provider_id = ? AND users.user_name <> ''
     ORDER BY users.user_name ASC`,
    [providerId],
  );

  const parsedFilter = parseSimpleEqFilter(filter);
  const filtered = parsedFilter
    ? rows.filter(row => {
        switch (parsedFilter.attr.toLowerCase()) {
          case 'username':
            return row.user_name === parsedFilter.value;
          case 'externalid':
            return row.external_id === parsedFilter.value;
          case 'id':
            return row.id === parsedFilter.value;
          case 'active':
            return !!row.enabled === parsedFilter.value;
          default:
            return true;
        }
      })
    : rows;

  return listResponse(paginate(filtered.map(userResource), startIndex, count));
}

export function getScimUser(providerId: string, userId: string) {
  const row = getScopedUserRow(providerId, userId);
  if (!row) {
    throw new ScimError(404, 'User not found');
  }
  return userResource(row);
}

export function createScimUser(
  providerId: string,
  body: Record<string, unknown>,
) {
  const userName = body.userName;
  if (typeof userName !== 'string' || !userName) {
    throw new ScimError(400, '"userName" is required', 'invalidValue');
  }

  const externalId =
    typeof body.externalId === 'string' ? body.externalId : userName;
  const accountDb = getAccountDb();

  const existingIdentity = accountDb.first(
    'SELECT user_id FROM user_identities WHERE provider_id = ? AND external_id = ?',
    [providerId, externalId],
  );
  if (existingIdentity) {
    throw new ScimError(409, 'User already provisioned', 'uniqueness');
  }

  const provider = getProvider(providerId);
  const roleMapping = normalizeRoleMapping(provider?.roleMapping);
  const displayName = nameFromBody(body);
  const active = body.active !== false;

  let userId: string;

  accountDb.transaction(() => {
    const existingByUsername = accountDb.first(
      'SELECT id FROM users WHERE user_name = ?',
      [userName],
    );

    if (existingByUsername) {
      // An account with this username already exists (e.g. provisioned
      // earlier via password/legacy OIDC). Link it to this provider/external
      // id rather than creating a duplicate user.
      userId = existingByUsername.id;
      if (displayName) {
        accountDb.mutate('UPDATE users SET display_name = ? WHERE id = ?', [
          displayName,
          userId,
        ]);
      }
      accountDb.mutate('UPDATE users SET enabled = ? WHERE id = ?', [
        active ? 1 : 0,
        userId,
      ]);
    } else {
      userId = uuidv4();
      const role = computeRole([], roleMapping, false);

      accountDb.mutate(
        'INSERT INTO users (id, user_name, display_name, enabled, owner, role, role_source) VALUES (?, ?, ?, ?, 0, ?, ?)',
        [
          userId,
          userName,
          displayName ?? userName,
          active ? 1 : 0,
          role,
          'scim',
        ],
      );
    }

    linkUserIdentity(userId, providerId, externalId);
  });

  return getScimUser(providerId, userId!);
}

function ensureNotOwner(row: Record<string, unknown>) {
  if (row.owner) {
    throw new ScimError(
      403,
      'The server owner cannot be modified via SCIM',
      'mutability',
    );
  }
}

export function replaceScimUser(
  providerId: string,
  userId: string,
  body: Record<string, unknown>,
) {
  const row = getScopedUserRow(providerId, userId);
  if (!row) {
    throw new ScimError(404, 'User not found');
  }
  ensureNotOwner(row);

  const accountDb = getAccountDb();
  const displayName = nameFromBody(body);
  const active = body.active !== false;
  const userName =
    typeof body.userName === 'string' && body.userName
      ? body.userName
      : row.user_name;

  accountDb.mutate(
    'UPDATE users SET user_name = ?, display_name = ?, enabled = ? WHERE id = ?',
    [userName, displayName ?? row.display_name, active ? 1 : 0, userId],
  );

  return getScimUser(providerId, userId);
}

export function patchScimUser(
  providerId: string,
  userId: string,
  body: { Operations?: Array<{ op?: string; path?: string; value?: unknown }> },
) {
  const row = getScopedUserRow(providerId, userId);
  if (!row) {
    throw new ScimError(404, 'User not found');
  }
  ensureNotOwner(row);

  const accountDb = getAccountDb();

  for (const operation of body.Operations ?? []) {
    const op = (operation.op ?? '').toLowerCase();
    if (op !== 'replace' && op !== 'add') {
      continue;
    }

    const value = operation.value;

    if (operation.path === 'active' && typeof value === 'boolean') {
      accountDb.mutate('UPDATE users SET enabled = ? WHERE id = ?', [
        value ? 1 : 0,
        userId,
      ]);
    } else if (operation.path === 'displayName' && typeof value === 'string') {
      accountDb.mutate('UPDATE users SET display_name = ? WHERE id = ?', [
        value,
        userId,
      ]);
    } else if (!operation.path && value && typeof value === 'object') {
      const valueObj = value as Record<string, unknown>;
      if (typeof valueObj.active === 'boolean') {
        accountDb.mutate('UPDATE users SET enabled = ? WHERE id = ?', [
          valueObj.active ? 1 : 0,
          userId,
        ]);
      }
      const displayName = nameFromBody(valueObj);
      if (displayName) {
        accountDb.mutate('UPDATE users SET display_name = ? WHERE id = ?', [
          displayName,
          userId,
        ]);
      }
    }
  }

  return getScimUser(providerId, userId);
}

export function deleteScimUser(providerId: string, userId: string) {
  const row = getScopedUserRow(providerId, userId);
  if (!row) {
    throw new ScimError(404, 'User not found');
  }
  ensureNotOwner(row);

  const accountDb = getAccountDb();
  const ownerId = getOwnerId();

  accountDb.transaction(() => {
    accountDb.mutate('DELETE FROM user_identities WHERE user_id = ?', [userId]);
    deleteUserAccess(userId);
    if (ownerId) {
      transferAllFilesFromUser(ownerId, userId);
    }
    accountDb.mutate('DELETE FROM users WHERE id = ? AND owner = 0', [userId]);
  });
}

// --- Groups -------------------------------------------------------------

function groupResource(
  row: Record<string, unknown>,
  members: Array<{ id: string; user_name: string }>,
) {
  return {
    schemas: [SCIM_SCHEMAS.group],
    id: row.id,
    displayName: row.display_name,
    members: members.map(m => ({
      value: m.id,
      display: m.user_name,
      $ref: `/scim/v2/Users/${m.id}`,
    })),
    meta: {
      resourceType: 'Group',
      location: `/scim/v2/Groups/${row.id}`,
    },
  };
}

function getGroupMembers(
  groupId: string,
): Array<{ id: string; user_name: string }> {
  return getAccountDb().all(
    `SELECT users.id, users.user_name
     FROM scim_group_members
     JOIN users ON users.id = scim_group_members.user_id
     WHERE scim_group_members.group_id = ?`,
    [groupId],
  );
}

function getScopedGroupRow(providerId: string, groupId: string) {
  return getAccountDb().first(
    'SELECT * FROM scim_groups WHERE id = ? AND provider_id = ?',
    [groupId, providerId],
  );
}

/**
 * Recomputes and applies the role for a user based on their current SCIM
 * group memberships for this provider, per the provider's role mapping.
 * Called whenever group membership changes (not just on login), so SCIM
 * group pushes take effect immediately.
 */
function syncUserRoleFromScimGroups(providerId: string, userId: string) {
  const provider = getProvider(providerId);
  const roleMapping = normalizeRoleMapping(provider?.roleMapping);
  if (!roleMapping.enabled) {
    return;
  }

  const accountDb = getAccountDb();
  const user = accountDb.first('SELECT owner FROM users WHERE id = ?', [
    userId,
  ]);
  if (!user) return;

  const groups = accountDb
    .all(
      `SELECT scim_groups.display_name as name
       FROM scim_group_members
       JOIN scim_groups ON scim_groups.id = scim_group_members.group_id
       WHERE scim_group_members.user_id = ? AND scim_groups.provider_id = ?`,
      [userId, providerId],
    )
    .map(r => r.name);

  // `isNewUser: true` makes applyRoleMapping apply regardless of
  // `syncOnLogin` - a SCIM-pushed group change should take effect
  // immediately rather than waiting for the user's next login.
  applyRoleMapping({
    userId,
    groups,
    roleMapping,
    isOwner: !!user.owner,
    isNewUser: true,
  });
}

export function listScimGroups(
  providerId: string,
  {
    filter,
    startIndex,
    count,
  }: { filter?: string; startIndex?: unknown; count?: unknown },
) {
  const accountDb = getAccountDb();
  const rows = accountDb.all(
    'SELECT * FROM scim_groups WHERE provider_id = ? ORDER BY display_name ASC',
    [providerId],
  );

  const parsedFilter = parseSimpleEqFilter(filter);
  const filtered = parsedFilter
    ? rows.filter(row => {
        switch (parsedFilter.attr.toLowerCase()) {
          case 'displayname':
            return row.display_name === parsedFilter.value;
          case 'id':
            return row.id === parsedFilter.value;
          default:
            return true;
        }
      })
    : rows;

  const resources = filtered.map(row =>
    groupResource(row, getGroupMembers(row.id)),
  );

  return listResponse(paginate(resources, startIndex, count));
}

export function getScimGroup(providerId: string, groupId: string) {
  const row = getScopedGroupRow(providerId, groupId);
  if (!row) {
    throw new ScimError(404, 'Group not found');
  }
  return groupResource(row, getGroupMembers(groupId));
}

function memberIdsFromValue(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map(v =>
        typeof v === 'object' && v !== null
          ? ((v as Record<string, unknown>).value as string | undefined)
          : (v as string),
      )
      .filter((v): v is string => typeof v === 'string' && v.length > 0);
  }
  return [];
}

export function createScimGroup(
  providerId: string,
  body: Record<string, unknown>,
) {
  const displayName = body.displayName;
  if (typeof displayName !== 'string' || !displayName) {
    throw new ScimError(400, '"displayName" is required', 'invalidValue');
  }

  const accountDb = getAccountDb();
  const id = uuidv4();
  const now = Math.floor(Date.now() / 1000);

  accountDb.mutate(
    'INSERT INTO scim_groups (id, provider_id, display_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [id, providerId, displayName, now, now],
  );

  const memberIds = memberIdsFromValue(body.members);
  for (const userId of memberIds) {
    addScimGroupMember(providerId, id, userId);
  }

  return getScimGroup(providerId, id);
}

function addScimGroupMember(
  providerId: string,
  groupId: string,
  userId: string,
) {
  const accountDb = getAccountDb();
  const user = getScopedUserRow(providerId, userId);
  if (!user) {
    // Silently ignore members that aren't visible to this provider, rather
    // than failing the whole group operation.
    return;
  }

  accountDb.mutate(
    'INSERT OR IGNORE INTO scim_group_members (group_id, user_id) VALUES (?, ?)',
    [groupId, userId],
  );
  syncUserRoleFromScimGroups(providerId, userId);
}

function removeScimGroupMember(
  providerId: string,
  groupId: string,
  userId: string,
) {
  const accountDb = getAccountDb();
  accountDb.mutate(
    'DELETE FROM scim_group_members WHERE group_id = ? AND user_id = ?',
    [groupId, userId],
  );
  syncUserRoleFromScimGroups(providerId, userId);
}

export function replaceScimGroup(
  providerId: string,
  groupId: string,
  body: Record<string, unknown>,
) {
  const row = getScopedGroupRow(providerId, groupId);
  if (!row) {
    throw new ScimError(404, 'Group not found');
  }

  const accountDb = getAccountDb();
  const displayName =
    typeof body.displayName === 'string' && body.displayName
      ? body.displayName
      : row.display_name;

  accountDb.mutate(
    'UPDATE scim_groups SET display_name = ?, updated_at = ? WHERE id = ?',
    [displayName, Math.floor(Date.now() / 1000), groupId],
  );

  const desiredMembers = new Set(memberIdsFromValue(body.members));
  const currentMembers = new Set(getGroupMembers(groupId).map(m => m.id));

  for (const userId of currentMembers) {
    if (!desiredMembers.has(userId)) {
      removeScimGroupMember(providerId, groupId, userId);
    }
  }
  for (const userId of desiredMembers) {
    if (!currentMembers.has(userId)) {
      addScimGroupMember(providerId, groupId, userId);
    }
  }

  return getScimGroup(providerId, groupId);
}

export function patchScimGroup(
  providerId: string,
  groupId: string,
  body: { Operations?: Array<{ op?: string; path?: string; value?: unknown }> },
) {
  const row = getScopedGroupRow(providerId, groupId);
  if (!row) {
    throw new ScimError(404, 'Group not found');
  }

  const accountDb = getAccountDb();

  for (const operation of body.Operations ?? []) {
    const op = (operation.op ?? '').toLowerCase();
    const path = (operation.path ?? '').toLowerCase();

    if (path === 'displayname' && typeof operation.value === 'string') {
      accountDb.mutate(
        'UPDATE scim_groups SET display_name = ?, updated_at = ? WHERE id = ?',
        [operation.value, Math.floor(Date.now() / 1000), groupId],
      );
      continue;
    }

    if (!path.startsWith('members')) {
      continue;
    }

    // `members[value eq "<id>"]` (single-member path) or bare `members` with
    // an array value (the common case for both add and remove).
    const singleMemberMatch = path.match(/^members\[value eq "([^"]+)"\]$/i);
    const memberIds = singleMemberMatch
      ? [singleMemberMatch[1]]
      : memberIdsFromValue(operation.value);

    if (op === 'remove') {
      for (const userId of memberIds) {
        removeScimGroupMember(providerId, groupId, userId);
      }
    } else if (op === 'add' || op === 'replace') {
      if (op === 'replace' && !singleMemberMatch) {
        for (const userId of getGroupMembers(groupId).map(m => m.id)) {
          if (!memberIds.includes(userId)) {
            removeScimGroupMember(providerId, groupId, userId);
          }
        }
      }
      for (const userId of memberIds) {
        addScimGroupMember(providerId, groupId, userId);
      }
    }
  }

  return getScimGroup(providerId, groupId);
}

export function deleteScimGroup(providerId: string, groupId: string) {
  const row = getScopedGroupRow(providerId, groupId);
  if (!row) {
    throw new ScimError(404, 'Group not found');
  }

  const accountDb = getAccountDb();
  const memberIds = getGroupMembers(groupId).map(m => m.id);

  accountDb.transaction(() => {
    accountDb.mutate('DELETE FROM scim_group_members WHERE group_id = ?', [
      groupId,
    ]);
    accountDb.mutate('DELETE FROM scim_groups WHERE id = ?', [groupId]);
  });

  for (const userId of memberIds) {
    syncUserRoleFromScimGroups(providerId, userId);
  }
}

// --- Discovery endpoints --------------------------------------------------

export function getServiceProviderConfig() {
  return {
    schemas: [SCIM_SCHEMAS.serviceProviderConfig],
    patch: { supported: true },
    bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 },
    filter: { supported: true, maxResults: MAX_PAGE_SIZE },
    changePassword: { supported: false },
    sort: { supported: false },
    etag: { supported: false },
    authenticationSchemes: [
      {
        type: 'oauthbearertoken',
        name: 'Bearer Token',
        description: 'Authentication via a SCIM bearer token',
      },
    ],
  };
}

export function getResourceTypes() {
  return listResponse(
    paginate(
      [
        {
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'],
          id: 'User',
          name: 'User',
          endpoint: '/Users',
          schema: SCIM_SCHEMAS.user,
        },
        {
          schemas: ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'],
          id: 'Group',
          name: 'Group',
          endpoint: '/Groups',
          schema: SCIM_SCHEMAS.group,
        },
      ],
      1,
      MAX_PAGE_SIZE,
    ),
  );
}

const SCHEMA_DEFINITIONS = [
  {
    id: SCIM_SCHEMAS.user,
    name: 'User',
    description: 'User Account',
    attributes: [
      {
        name: 'userName',
        type: 'string',
        multiValued: false,
        required: true,
        uniqueness: 'server',
      },
      {
        name: 'externalId',
        type: 'string',
        multiValued: false,
        required: false,
        uniqueness: 'server',
      },
      {
        name: 'displayName',
        type: 'string',
        multiValued: false,
        required: false,
      },
      {
        name: 'name',
        type: 'complex',
        multiValued: false,
        required: false,
        subAttributes: [
          { name: 'formatted', type: 'string' },
          { name: 'givenName', type: 'string' },
          { name: 'familyName', type: 'string' },
        ],
      },
      { name: 'active', type: 'boolean', multiValued: false, required: false },
    ],
  },
  {
    id: SCIM_SCHEMAS.group,
    name: 'Group',
    description: 'Group',
    attributes: [
      {
        name: 'displayName',
        type: 'string',
        multiValued: false,
        required: true,
        uniqueness: 'server',
      },
      {
        name: 'members',
        type: 'complex',
        multiValued: true,
        required: false,
        subAttributes: [
          { name: 'value', type: 'string' },
          { name: 'display', type: 'string' },
          { name: '$ref', type: 'reference' },
        ],
      },
    ],
  },
];

export function getSchemas() {
  return listResponse(
    paginate(
      SCHEMA_DEFINITIONS.map(schema => ({
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:Schema'],
        ...schema,
      })),
      1,
      MAX_PAGE_SIZE,
    ),
  );
}
