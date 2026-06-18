export type Role = 'ADMIN' | 'BASIC';

export type RoleMappingRule = {
  // Group name/ID as it appears in the IdP's group claim/attribute, or in a
  // SCIM group's displayName.
  group: string;
  role: Role;
};

export type RoleMapping = {
  // When false, group->role mapping is not applied and roles continue to be
  // managed manually.
  enabled: boolean;
  // Name of the OIDC claim / SAML attribute / SCIM group displayName field
  // that carries the user's group memberships.
  groupsAttribute: string;
  // Role assigned to users that don't match any rule below.
  defaultRole: Role;
  // When true, the role is re-evaluated against the mapping on every login
  // (not just on first/JIT provisioning).
  syncOnLogin: boolean;
  // Evaluated in order; first match wins.
  rules: RoleMappingRule[];
};
