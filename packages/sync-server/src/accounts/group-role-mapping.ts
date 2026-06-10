import { getAccountDb } from '../account-db';
import {
  type Role,
  type RoleMapping,
  type RoleMappingRule,
} from '../config-types';

const ROLE_VALUES: Role[] = ['ADMIN', 'BASIC'];

export const DEFAULT_ROLE_MAPPING: Required<RoleMapping> = {
  enabled: false,
  groupsAttribute: 'groups',
  defaultRole: 'BASIC',
  syncOnLogin: true,
  rules: [],
};

function isRole(value: unknown): value is Role {
  return ROLE_VALUES.includes(value as Role);
}

/**
 * Normalizes a role mapping object that may have come from untrusted JSON
 * (DB column or request body) into a fully-populated, safe-to-use shape.
 */
export function normalizeRoleMapping(raw: unknown): Required<RoleMapping> {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ROLE_MAPPING, rules: [] };
  }

  const mapping = raw as Partial<RoleMapping>;

  const rules: RoleMappingRule[] = Array.isArray(mapping.rules)
    ? mapping.rules
        .filter(
          (rule): rule is RoleMappingRule =>
            !!rule &&
            typeof rule === 'object' &&
            typeof rule.group === 'string' &&
            rule.group.trim().length > 0 &&
            isRole(rule.role),
        )
        .map(rule => ({ group: rule.group, role: rule.role }))
    : [];

  return {
    enabled: mapping.enabled === true,
    groupsAttribute:
      typeof mapping.groupsAttribute === 'string' &&
      mapping.groupsAttribute.trim().length > 0
        ? mapping.groupsAttribute
        : DEFAULT_ROLE_MAPPING.groupsAttribute,
    defaultRole: isRole(mapping.defaultRole)
      ? mapping.defaultRole
      : DEFAULT_ROLE_MAPPING.defaultRole,
    syncOnLogin: mapping.syncOnLogin !== false,
    rules,
  };
}

/**
 * Normalizes a claim/attribute value (which may be a single string, an array
 * of strings, or absent) into a flat list of group names.
 */
export function extractGroups(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === 'string');
  }
  if (typeof value === 'string' && value.length > 0) {
    return [value];
  }
  return [];
}

/**
 * Pure function: given a user's group memberships and a role mapping
 * configuration, returns the role that user should have. The server owner
 * always keeps ADMIN, regardless of mapping rules.
 */
export function computeRole(
  groups: string[],
  roleMapping: RoleMapping | null | undefined,
  isOwner: boolean,
): Role {
  if (isOwner) {
    return 'ADMIN';
  }

  const mapping = normalizeRoleMapping(roleMapping);
  const groupSet = new Set(groups);

  for (const rule of mapping.rules) {
    if (groupSet.has(rule.group)) {
      return rule.role;
    }
  }

  return mapping.defaultRole;
}

/**
 * Applies group->role mapping for a user, if enabled. Returns the role that
 * was applied, or null if the mapping is disabled (or, for existing users,
 * `syncOnLogin` is disabled) - in which case the caller should leave the
 * user's existing/manually-assigned role untouched.
 */
export function applyRoleMapping({
  userId,
  groups,
  roleMapping,
  isOwner,
  isNewUser,
}: {
  userId: string;
  groups: string[];
  roleMapping: RoleMapping | null | undefined;
  isOwner: boolean;
  isNewUser: boolean;
}): Role | null {
  const mapping = normalizeRoleMapping(roleMapping);

  if (!mapping.enabled) {
    return null;
  }
  if (!isNewUser && !mapping.syncOnLogin) {
    return null;
  }

  const role = computeRole(groups, mapping, isOwner);

  getAccountDb().mutate(
    'UPDATE users SET role = ?, role_source = ? WHERE id = ?',
    [role, 'sso', userId],
  );

  return role;
}
