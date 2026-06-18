import { type RoleMapping } from './role-mapping';

export type OpenIdAuthMethod = 'openid' | 'oauth2';

// Explicit endpoint configuration for OIDC/OAuth2 providers that don't
// support discovery (e.g. GitHub). Mirrors the shape accepted by
// sync-server's `setupOpenIdClient`/`new Issuer({...})`.
export type OpenIdIssuerEndpoints = {
  name?: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
};

export type OpenIdConfig = {
  selectedProvider: string;
  // A discovery URL (string) or, for non-discovery providers, an explicit
  // set of endpoints.
  issuer?: string | OpenIdIssuerEndpoints;
  client_id: string;
  client_secret: string;
  server_hostname: string;
  discoveryURL: string;
  // 'oauth2' is required for providers (like GitHub) that don't return a
  // signed ID token from the token endpoint.
  authMethod?: OpenIdAuthMethod;
  roleMapping?: RoleMapping;
};
