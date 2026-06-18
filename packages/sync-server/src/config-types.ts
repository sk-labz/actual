import { type ServerOptions } from 'https';

type LoginMethod = 'password' | 'header' | 'openid';

export type Role = 'ADMIN' | 'BASIC';

export type RoleMappingRule = {
  // Group/role name as it appears in the IdP's group claim/attribute, or in a
  // SCIM group's displayName.
  group: string;
  role: Role;
};

export type RoleMapping = {
  // When false (the default), group->role mapping is never applied and roles
  // continue to be managed manually, matching pre-SSO behavior.
  enabled: boolean;
  // Name of the OIDC claim / SAML attribute that carries the user's group
  // memberships.
  groupsAttribute?: string;
  // Role assigned to users that don't match any rule below.
  defaultRole?: Role;
  // When true, the role is re-evaluated against the mapping on every login
  // (not just on first/JIT provisioning).
  syncOnLogin?: boolean;
  // Evaluated in order; first match wins.
  rules?: RoleMappingRule[];
};

export type Config = {
  mode: 'test' | 'development';
  loginMethod?: LoginMethod;
  allowedLoginMethods: LoginMethod[];
  trustedProxies: string[];
  trustedAuthProxies?: string[];
  dataDir: string;
  projectRoot: string;
  port: number;
  hostname: string;
  serverFiles: string;
  userFiles: string;
  webRoot: string;
  https?: {
    key: string;
    cert: string;
  } & ServerOptions;
  upload?: {
    fileSizeSyncLimitMB: number;
    syncEncryptedFileSizeLimitMB: number;
    fileSizeLimitMB: number;
  };
  openId?: {
    issuer:
      | string
      | {
          name: string;
          authorization_endpoint: string;
          token_endpoint: string;
          userinfo_endpoint: string;
        };
    client_id: string;
    client_secret: string;
    server_hostname: string;
    authMethod?: 'openid' | 'oauth2';
    roleMapping?: RoleMapping;
  };
  // Bootstraps a single SAML 2.0 provider on startup, mirroring the `openId`
  // bootstrap block above. Additional SAML (and OIDC) providers can be
  // configured at runtime via the admin UI and are stored in `sso_providers`.
  saml?: {
    enabled: boolean;
    displayName?: string;
    // IdP single sign-on URL.
    entryPoint: string;
    // IdP entity ID / issuer (optional; if set, the IdP's <Issuer> on the
    // response is verified against this value).
    idpIssuer?: string;
    // IdP signing certificate (PEM, X.509).
    cert: string;
    // This Actual server's own base URL. Used to derive the SP entity ID
    // (`<server_hostname>/saml/metadata/<providerId>`) and the ACS URL, and
    // to validate post-login redirect URLs (mirrors `openId.server_hostname`).
    server_hostname: string;
    // SP ACS URL. Defaults to `${server_hostname}/saml/acs/<providerId>`.
    callbackUrl?: string;
    identifierFormat?: string;
    signatureAlgorithm?: 'sha1' | 'sha256' | 'sha512';
    wantAssertionsSigned?: boolean;
    roleMapping?: RoleMapping;
  };
  // SCIM 2.0 provisioning (Users + Groups). Disabled by default; tokens are
  // managed at runtime via the admin UI once enabled.
  scim?: {
    enabled: boolean;
  };
  // Session hardening options. All default to "off" to preserve existing
  // behavior for current deployments.
  session?: {
    // Session is invalidated if unused for this many minutes. 0/undefined
    // disables idle timeout enforcement (default).
    idleTimeoutMinutes?: number;
    // When true, sessions are bound to the IP address/User-Agent that created
    // them and are rejected if either changes.
    bindToIp?: boolean;
  };
  token_expiration?: 'never' | 'openid-provider' | number;
  enforceOpenId: boolean;
  userCreationMode?: 'manual' | 'login';
};
