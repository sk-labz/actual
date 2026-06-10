import { v4 as uuidv4 } from 'uuid';
import { describe, expect, it } from 'vitest';

import { getAccountDb } from '../account-db';

import {
  applyRoleMapping,
  computeRole,
  DEFAULT_ROLE_MAPPING,
  extractGroups,
  normalizeRoleMapping,
} from './group-role-mapping';

describe('normalizeRoleMapping', () => {
  it('returns disabled defaults for null/undefined/garbage input', () => {
    expect(normalizeRoleMapping(null)).toEqual({
      ...DEFAULT_ROLE_MAPPING,
      rules: [],
    });
    expect(normalizeRoleMapping(undefined)).toEqual({
      ...DEFAULT_ROLE_MAPPING,
      rules: [],
    });
    expect(normalizeRoleMapping('not-an-object')).toEqual({
      ...DEFAULT_ROLE_MAPPING,
      rules: [],
    });
  });

  it('keeps valid fields and falls back for missing/invalid ones', () => {
    const result = normalizeRoleMapping({
      enabled: true,
      groupsAttribute: '',
      defaultRole: 'nonsense',
      syncOnLogin: false,
      rules: [
        { group: 'finance-admins', role: 'ADMIN' },
        { group: '', role: 'ADMIN' }, // dropped: empty group
        { group: 'no-role' }, // dropped: missing/invalid role
        { group: 'basics', role: 'BASIC' },
      ],
    });

    expect(result).toEqual({
      enabled: true,
      groupsAttribute: 'groups', // falls back to default
      defaultRole: 'BASIC', // falls back to default
      syncOnLogin: false,
      rules: [
        { group: 'finance-admins', role: 'ADMIN' },
        { group: 'basics', role: 'BASIC' },
      ],
    });
  });
});

describe('extractGroups', () => {
  it('returns an array of strings unchanged', () => {
    expect(extractGroups(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('filters out non-string entries from arrays', () => {
    expect(extractGroups(['a', 1, null, 'b'])).toEqual(['a', 'b']);
  });

  it('wraps a single string in an array', () => {
    expect(extractGroups('admins')).toEqual(['admins']);
  });

  it('returns an empty array for missing/empty/non-string values', () => {
    expect(extractGroups(undefined)).toEqual([]);
    expect(extractGroups(null)).toEqual([]);
    expect(extractGroups('')).toEqual([]);
    expect(extractGroups(42)).toEqual([]);
  });
});

describe('computeRole', () => {
  const mapping = {
    enabled: true,
    groupsAttribute: 'groups',
    defaultRole: 'BASIC' as const,
    syncOnLogin: true,
    rules: [
      { group: 'finance-admins', role: 'ADMIN' as const },
      { group: 'finance-users', role: 'BASIC' as const },
    ],
  };

  it('always returns ADMIN for the server owner, regardless of mapping', () => {
    expect(computeRole([], mapping, true)).toBe('ADMIN');
    expect(computeRole(['finance-users'], mapping, true)).toBe('ADMIN');
    expect(computeRole([], null, true)).toBe('ADMIN');
  });

  it('returns the role of the first matching rule', () => {
    expect(computeRole(['finance-admins'], mapping, false)).toBe('ADMIN');
    expect(computeRole(['finance-users'], mapping, false)).toBe('BASIC');
    expect(
      computeRole(['something-else', 'finance-admins'], mapping, false),
    ).toBe('ADMIN');
  });

  it('falls back to defaultRole when no rule matches', () => {
    expect(computeRole(['unrelated-group'], mapping, false)).toBe('BASIC');
    expect(computeRole([], mapping, false)).toBe('BASIC');
  });

  it('respects a non-default defaultRole', () => {
    const adminDefault = {
      ...mapping,
      defaultRole: 'ADMIN' as const,
      rules: [],
    };
    expect(computeRole(['anything'], adminDefault, false)).toBe('ADMIN');
  });
});

describe('applyRoleMapping', () => {
  const mapping = {
    enabled: true,
    groupsAttribute: 'groups',
    defaultRole: 'BASIC' as const,
    syncOnLogin: true,
    rules: [{ group: 'finance-admins', role: 'ADMIN' as const }],
  };

  function createUser(role = 'BASIC') {
    const userId = uuidv4();
    getAccountDb().mutate(
      'INSERT INTO users (id, user_name, display_name, enabled, owner, role) VALUES (?, ?, ?, 1, 0, ?)',
      [userId, `user-${userId}`, '', role],
    );
    return userId;
  }

  function getUser(userId: string) {
    return getAccountDb().first(
      'SELECT role, role_source FROM users WHERE id = ?',
      [userId],
    );
  }

  it('does nothing when mapping is disabled', () => {
    const userId = createUser('BASIC');
    const result = applyRoleMapping({
      userId,
      groups: ['finance-admins'],
      roleMapping: { ...mapping, enabled: false },
      isOwner: false,
      isNewUser: true,
    });

    expect(result).toBeNull();
    expect(getUser(userId)).toEqual({ role: 'BASIC', role_source: null });
  });

  it('applies the mapped role for new users', () => {
    const userId = createUser('BASIC');
    const result = applyRoleMapping({
      userId,
      groups: ['finance-admins'],
      roleMapping: mapping,
      isOwner: false,
      isNewUser: true,
    });

    expect(result).toBe('ADMIN');
    expect(getUser(userId)).toEqual({ role: 'ADMIN', role_source: 'sso' });
  });

  it('does not update existing users when syncOnLogin is false', () => {
    const userId = createUser('BASIC');
    const result = applyRoleMapping({
      userId,
      groups: ['finance-admins'],
      roleMapping: { ...mapping, syncOnLogin: false },
      isOwner: false,
      isNewUser: false,
    });

    expect(result).toBeNull();
    expect(getUser(userId)).toEqual({ role: 'BASIC', role_source: null });
  });

  it('re-syncs the role for existing users when syncOnLogin is true', () => {
    const userId = createUser('ADMIN');
    const result = applyRoleMapping({
      userId,
      groups: [], // no longer in finance-admins
      roleMapping: mapping,
      isOwner: false,
      isNewUser: false,
    });

    expect(result).toBe('BASIC');
    expect(getUser(userId)).toEqual({ role: 'BASIC', role_source: 'sso' });
  });

  it('never downgrades the server owner', () => {
    const userId = createUser('ADMIN');
    const result = applyRoleMapping({
      userId,
      groups: [],
      roleMapping: mapping,
      isOwner: true,
      isNewUser: false,
    });

    expect(result).toBe('ADMIN');
    expect(getUser(userId)).toEqual({ role: 'ADMIN', role_source: 'sso' });
  });
});
