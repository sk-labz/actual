import { type OpenIdConfig } from './openid';
import { type RoleMapping } from './role-mapping';

export type SsoProviderType = 'oidc' | 'saml';

export type SamlProviderConfig = {
  displayName?: string;
  // IdP single sign-on URL.
  entryPoint: string;
  // IdP entity ID / issuer (optional).
  idpIssuer?: string;
  // IdP signing certificate (PEM, X.509).
  cert: string;
  // This Actual server's own base URL.
  server_hostname: string;
  // SP ACS URL override. Defaults to `<server_hostname>/saml/acs/<id>`.
  callbackUrl?: string;
  identifierFormat?: string;
  signatureAlgorithm?: 'sha1' | 'sha256' | 'sha512';
  wantAssertionsSigned?: boolean;
};

export type SsoProviderConfig = OpenIdConfig | SamlProviderConfig;

// A configured SSO provider (OIDC or SAML), as managed via the
// "Single Sign-On" admin UI. The legacy single-provider OpenID configuration
// (managed via "Start using OpenID" / `enable-openid`) is not represented
// here.
export type SsoProvider = {
  id: string;
  type: SsoProviderType;
  displayName: string;
  active: boolean;
  config: SsoProviderConfig;
  roleMapping: RoleMapping;
  createdAt?: number;
  updatedAt?: number;
};

// Minimal provider info surfaced on the (unauthenticated) login screen.
export type SsoProviderSummary = {
  id: string;
  type: SsoProviderType;
  displayName: string;
};

export type SamlSpEndpoints = {
  entityId: string;
  acsUrl: string;
  metadataUrl: string;
};

export type ScimToken = {
  id: string;
  providerId: string;
  displayName: string | null;
  createdAt: number;
  lastUsedAt: number | null;
  active: boolean;
};

// Returned only once, at creation time.
export type ScimTokenWithSecret = ScimToken & {
  token: string;
};
