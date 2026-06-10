import { custom, generators, Issuer } from 'openid-client';
import { v4 as uuidv4 } from 'uuid';

import { getAccountDb, listLoginMethods } from '../account-db';
import { config } from '../load-config';
import {
  getUserByUsername,
  transferAllFilesFromUser,
} from '../services/user-service';
import { computeSessionExpiration, createSession } from '../util/session';

import {
  applyRoleMapping,
  extractGroups,
  normalizeRoleMapping,
} from './group-role-mapping';
import { checkPassword } from './password';
import {
  createProvider,
  getProvider,
  getUserIdentity,
  linkUserIdentity,
  updateProvider,
} from './sso-providers';

/**
 * Validates the common shape of an OIDC provider configuration, shared by
 * `bootstrapOpenId` (legacy single-provider) and `upsertOidcProvider`
 * (additional providers). Returns `{ error }` if invalid, or `null`.
 */
function validateOidcConfig(configParameter) {
  if (!('issuer' in configParameter) && !('discoveryURL' in configParameter)) {
    return { error: 'missing-issuer-or-discoveryURL' };
  }

  // Providers without OIDC discovery (e.g. GitHub) configure `issuer` as an
  // explicit set of endpoints rather than a discovery URL string.
  if (
    'issuer' in configParameter &&
    typeof configParameter.issuer === 'object' &&
    configParameter.issuer !== null
  ) {
    const { authorization_endpoint, token_endpoint, userinfo_endpoint } =
      configParameter.issuer;
    if (!authorization_endpoint || !token_endpoint || !userinfo_endpoint) {
      return { error: 'missing-issuer-endpoints' };
    }
  }

  if (!('client_id' in configParameter)) {
    return { error: 'missing-client-id' };
  }
  if (!('client_secret' in configParameter)) {
    return { error: 'missing-client-secret' };
  }
  if (!('server_hostname' in configParameter)) {
    return { error: 'missing-server-hostname' };
  }

  return null;
}

export async function bootstrapOpenId(configParameter) {
  const validationError = validateOidcConfig(configParameter);
  if (validationError) {
    return validationError;
  }

  custom.setHttpOptionsDefaults({
    timeout: 20 * 1000, // 20 seconds
  });

  try {
    //FOR BACKWARD COMPATIBLITY:
    //If we don't put discoverURL into the issuer, it will break already enabled openid instances
    if (configParameter.discoveryURL) {
      configParameter.issuer = configParameter.discoveryURL;
      delete configParameter.discoveryURL;
    }

    await setupOpenIdClient(configParameter);
  } catch (err) {
    console.error('Error setting up OpenID client:', err);
    return { error: 'configuration-error' };
  }

  const accountDb = getAccountDb();
  try {
    accountDb.transaction(() => {
      accountDb.mutate('DELETE FROM auth WHERE method = ?', ['openid']);
      accountDb.mutate('UPDATE auth SET active = 0');
      accountDb.mutate(
        "INSERT INTO auth (method, display_name, extra_data, active) VALUES ('openid', 'OpenID', ?, 1)",
        [JSON.stringify(configParameter)],
      );
    });
  } catch (err) {
    console.error('Error updating auth table:', err);
    return { error: 'database-error' };
  }

  return {};
}

async function setupOpenIdClient(configParameter) {
  const issuer =
    typeof configParameter.issuer === 'string'
      ? await Issuer.discover(configParameter.issuer)
      : new Issuer({
          issuer: configParameter.issuer.name,
          authorization_endpoint: configParameter.issuer.authorization_endpoint,
          token_endpoint: configParameter.issuer.token_endpoint,
          userinfo_endpoint: configParameter.issuer.userinfo_endpoint,
        });

  const client = new issuer.Client({
    client_id: configParameter.client_id,
    client_secret: configParameter.client_secret,
    redirect_uri: new URL(
      '/openid/callback',
      configParameter.server_hostname,
    ).toString(),
    validate_id_token: true,
  });

  return client;
}

function getLegacyOpenIdConfig({ requireActive }) {
  const accountDb = getAccountDb();
  const row = requireActive
    ? accountDb.first(
        "SELECT extra_data FROM auth WHERE method = 'openid' AND active = 1",
      )
    : accountDb.first("SELECT extra_data FROM auth WHERE method = 'openid'");

  if (!row) {
    return null;
  }

  try {
    return JSON.parse(row.extra_data);
  } catch (err) {
    console.error('Error parsing OpenID configuration:', err);
    return null;
  }
}

/**
 * Resolves an OIDC provider configuration, either the legacy single-provider
 * configuration (stored in the `auth` table, `providerId == null`) or one of
 * the additional providers configured in `sso_providers`.
 *
 * `requireActiveLegacy` controls whether the legacy lookup filters on
 * `active = 1` - this preserves the historically different behavior between
 * `loginWithOpenIdSetup` (no filter) and `loginWithOpenIdFinalize` (filtered).
 * Non-legacy providers always require `active = 1`.
 */
function resolveOidcProvider(providerId, { requireActiveLegacy = true } = {}) {
  if (providerId) {
    const provider = getProvider(providerId);
    if (!provider || provider.type !== 'oidc' || !provider.active) {
      return null;
    }
    return {
      providerId: provider.id,
      config: provider.config,
      roleMapping: normalizeRoleMapping(provider.roleMapping),
    };
  }

  const rawConfig = getLegacyOpenIdConfig({
    requireActive: requireActiveLegacy,
  });
  if (!rawConfig) {
    return null;
  }

  return {
    providerId: null,
    config: rawConfig,
    roleMapping: normalizeRoleMapping(rawConfig.roleMapping),
  };
}

export async function loginWithOpenIdSetup(
  returnUrl,
  firstTimeLoginPassword = '',
  providerId = null,
) {
  if (!returnUrl) {
    return { error: 'return-url-missing' };
  }
  if (!isValidRedirectUrl(returnUrl, providerId)) {
    return { error: 'invalid-return-url' };
  }

  const accountDb = getAccountDb();

  const { countUsersWithUserName } = accountDb.first(
    'SELECT count(*) as countUsersWithUserName FROM users WHERE user_name <> ?',
    [''],
  );
  if (countUsersWithUserName === 0) {
    const methods = listLoginMethods();
    if (methods.some(authMethod => authMethod.method === 'password')) {
      const valid = checkPassword(firstTimeLoginPassword);

      if (!valid) {
        return { error: 'invalid-password' };
      }
    }
  }

  const provider = resolveOidcProvider(providerId, {
    requireActiveLegacy: false,
  });
  if (!provider) {
    return { error: 'openid-not-configured' };
  }

  let client;
  try {
    client = await setupOpenIdClient(provider.config);
  } catch (err) {
    console.error('Error setting up OpenID client:', err);
    return { error: 'openid-setup-failed' };
  }

  const state = generators.state();
  const code_verifier = generators.codeVerifier();
  const code_challenge = generators.codeChallenge(code_verifier);
  const nonce = generators.nonce();

  const now_time = Date.now();
  const expiry_time = now_time + 300 * 1000;

  accountDb.mutate(
    'DELETE FROM pending_openid_requests WHERE expiry_time < ?',
    [now_time],
  );
  accountDb.mutate(
    'INSERT INTO pending_openid_requests (state, code_verifier, return_url, expiry_time, nonce, provider_id) VALUES (?, ?, ?, ?, ?, ?)',
    [state, code_verifier, returnUrl, expiry_time, nonce, provider.providerId],
  );

  const url = client.authorizationUrl({
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge,
    code_challenge_method: 'S256',
  });

  return { url };
}

export async function loginWithOpenIdFinalize(body, req) {
  if (!body.code) {
    return { error: 'missing-authorization-code' };
  }
  if (!body.state) {
    return { error: 'missing-state' };
  }

  const accountDb = getAccountDb();

  const pendingRequest = accountDb.first(
    'SELECT code_verifier, return_url, nonce, provider_id FROM pending_openid_requests WHERE state = ? AND expiry_time > ?',
    [body.state, Date.now()],
  );

  if (!pendingRequest) {
    return { error: 'invalid-or-expired-state' };
  }

  const provider = resolveOidcProvider(pendingRequest.provider_id, {
    requireActiveLegacy: true,
  });
  if (!provider) {
    return { error: 'openid-not-configured' };
  }

  let client;
  try {
    client = await setupOpenIdClient(provider.config);
  } catch (err) {
    console.error('Error setting up OpenID client:', err);
    return { error: 'openid-setup-failed' };
  }

  const { code_verifier, return_url, nonce: expectedNonce } = pendingRequest;

  if (!isValidRedirectUrl(return_url, provider.providerId)) {
    return { error: 'invalid-redirect-url' };
  }

  try {
    let tokenSet = null;

    if (
      !provider.config.authMethod ||
      provider.config.authMethod === 'openid'
    ) {
      const params = { code: body.code, state: body.state, iss: body.iss };
      tokenSet = await client.callback(client.redirect_uris[0], params, {
        code_verifier,
        state: body.state,
      });

      // Hardened nonce check: only enforced when the IdP actually echoes the
      // nonce back in the id_token, so providers that omit it (still common
      // for "OIDC" providers built on top of plain OAuth2) keep working.
      try {
        const claims = tokenSet.claims();
        if (expectedNonce && claims?.nonce && claims.nonce !== expectedNonce) {
          return { error: 'openid-grant-failed: nonce mismatch' };
        }
      } catch {
        // No id_token claims available - nothing to check.
      }
    } else {
      tokenSet = await client.grant({
        grant_type: 'authorization_code',
        code: body.code,
        redirect_uri: client.redirect_uris[0],
        code_verifier,
      });
    }
    const userInfo = await client.userinfo(tokenSet.access_token);
    const identity =
      userInfo.preferred_username ??
      userInfo.login ??
      userInfo.email ??
      userInfo.id ??
      userInfo.sub;

    if (identity == null) {
      return { error: 'openid-grant-failed: no identification was found' };
    }

    const groups = extractGroups(
      userInfo[provider.roleMapping.groupsAttribute],
    );

    let userId = null;
    let isNewUser = false;
    let isOwner = false;

    try {
      accountDb.transaction(() => {
        const { countUsersWithUserName } = accountDb.first(
          'SELECT count(*) as countUsersWithUserName FROM users WHERE user_name <> ?',
          [''],
        );

        if (provider.providerId) {
          // Multi-provider: identities are linked via user_identities, keyed
          // by (provider, external id) rather than users.user_name. This
          // allows the same Actual user to authenticate with multiple
          // providers, and lets SCIM-provisioned users be matched on first
          // SSO login.
          const existingIdentity = getUserIdentity(
            provider.providerId,
            identity,
          );

          if (existingIdentity) {
            const existingUser = accountDb.first(
              'SELECT id, owner, display_name FROM users WHERE id = ? AND enabled = 1',
              [existingIdentity.user_id],
            );

            if (!existingUser) {
              throw new Error('openid-grant-failed');
            }

            if (!existingUser.display_name && userInfo.name) {
              accountDb.mutate(
                'UPDATE users set display_name = ? WHERE id = ?',
                [userInfo.name, existingUser.id],
              );
            }

            userId = existingUser.id;
            isOwner = !!existingUser.owner;
          } else if (
            countUsersWithUserName === 0 ||
            config.get('userCreationMode') === 'login'
          ) {
            userId = uuidv4();
            isNewUser = true;
            isOwner = countUsersWithUserName === 0;

            accountDb.mutate(
              'INSERT INTO users (id, user_name, display_name, enabled, owner, role) VALUES (?, ?, ?, 1, ?, ?)',
              [
                userId,
                identity,
                userInfo.name ?? userInfo.email ?? identity,
                isOwner ? '1' : '0',
                isOwner ? 'ADMIN' : 'BASIC',
              ],
            );
            linkUserIdentity(userId, provider.providerId, identity);

            if (isOwner) {
              const userFromPasswordMethod = getUserByUsername('');
              if (userFromPasswordMethod) {
                transferAllFilesFromUser(
                  userId,
                  userFromPasswordMethod.user_id,
                );
              }
            }
          } else {
            throw new Error('openid-grant-failed');
          }
        } else {
          // Legacy single-provider flow: identity == users.user_name.
          const existingUser = accountDb.first(
            'SELECT id FROM users WHERE user_name = ?',
            [identity],
          );

          if (
            !existingUser &&
            (countUsersWithUserName === 0 ||
              config.get('userCreationMode') === 'login')
          ) {
            userId = uuidv4();
            isNewUser = true;
            isOwner = countUsersWithUserName === 0;

            accountDb.mutate(
              'INSERT INTO users (id, user_name, display_name, enabled, owner, role) VALUES (?, ?, ?, 1, ?, ?)',
              [
                userId,
                identity,
                userInfo.name ?? userInfo.email ?? identity,
                isOwner ? '1' : '0',
                isOwner ? 'ADMIN' : 'BASIC',
              ],
            );

            if (isOwner) {
              const userFromPasswordMethod = getUserByUsername('');
              if (userFromPasswordMethod) {
                transferAllFilesFromUser(
                  userId,
                  userFromPasswordMethod.user_id,
                );
              }
            }
          } else {
            const {
              id: userIdFromDb,
              display_name: displayName,
              owner,
            } = accountDb.first(
              'SELECT id, display_name, owner FROM users WHERE user_name = ? and enabled = 1',
              [identity],
            ) || {};

            if (userIdFromDb == null) {
              throw new Error('openid-grant-failed');
            }

            if (!displayName && userInfo.name) {
              accountDb.mutate(
                'UPDATE users set display_name = ? WHERE id = ?',
                [userInfo.name, userIdFromDb],
              );
            }

            userId = userIdFromDb;
            isOwner = !!owner;
          }
        }

        applyRoleMapping({
          userId,
          groups,
          roleMapping: provider.roleMapping,
          isOwner,
          isNewUser,
        });
      });
    } catch (error) {
      if (error.message === 'user-already-exists') {
        return { error: 'user-already-exists' };
      } else if (error.message === 'openid-grant-failed') {
        return { error: 'openid-grant-failed' };
      } else {
        throw error; // Re-throw other unexpected errors
      }
    }

    const expiration = computeSessionExpiration(tokenSet.expires_at);
    const token = createSession({
      userId,
      authMethod: 'openid',
      providerId: provider.providerId,
      expiresAt: expiration,
      req,
    });

    // The pending request (and its PKCE verifier/nonce) is single-use.
    accountDb.mutate('DELETE FROM pending_openid_requests WHERE state = ?', [
      body.state,
    ]);

    return { url: `${return_url}/openid-cb?token=${token}` };
  } catch (err) {
    console.error('OpenID grant failed:', err);
    return { error: 'openid-grant-failed' };
  }
}

/**
 * Validates and persists an additional (non-legacy) OIDC provider into
 * `sso_providers`. Mirrors the validation performed by `bootstrapOpenId` for
 * the legacy single-provider configuration.
 */
export async function upsertOidcProvider({
  id,
  displayName,
  config: providerConfig,
  roleMapping,
  active,
}) {
  if (!providerConfig || typeof providerConfig !== 'object') {
    return { error: 'invalid-configuration' };
  }

  const validationError = validateOidcConfig(providerConfig);
  if (validationError) {
    return validationError;
  }

  const normalizedConfig = { ...providerConfig };
  if (normalizedConfig.discoveryURL) {
    normalizedConfig.issuer = normalizedConfig.discoveryURL;
    delete normalizedConfig.discoveryURL;
  }

  custom.setHttpOptionsDefaults({ timeout: 20 * 1000 });

  try {
    await setupOpenIdClient(normalizedConfig);
  } catch (err) {
    console.error('Error setting up OpenID client:', err);
    return { error: 'configuration-error' };
  }

  const normalizedRoleMapping = normalizeRoleMapping(roleMapping);

  const provider = id
    ? updateProvider(id, {
        displayName,
        config: normalizedConfig,
        roleMapping: normalizedRoleMapping,
        active,
      })
    : createProvider({
        type: 'oidc',
        displayName,
        config: normalizedConfig,
        roleMapping: normalizedRoleMapping,
        active,
      });

  if (!provider) {
    return { error: 'provider-not-found' };
  }

  return { provider };
}

/**
 * Returns the `server_hostname` configured for a provider - either the
 * additional `sso_providers` row identified by `providerId`, or (when
 * `providerId` is null/undefined) the legacy single-provider configuration.
 */
export function getServerHostname(providerId) {
  if (providerId) {
    const provider = getProvider(providerId);
    return provider?.config?.server_hostname ?? null;
  }

  const auth = getAccountDb().first(
    'select * from auth WHERE method = ? and active = 1',
    ['openid'],
  );
  if (auth && auth.extra_data) {
    try {
      const openIdConfig = JSON.parse(auth.extra_data);
      return openIdConfig.server_hostname;
    } catch (error) {
      console.error('Error parsing OpenID configuration:', error);
    }
  }
  return null;
}

export function isValidRedirectUrl(url, providerId) {
  const serverHostname = getServerHostname(providerId);

  if (!serverHostname) {
    return false;
  }

  try {
    const redirectUrl = new URL(url);
    const serverUrl = new URL(serverHostname);

    if (
      redirectUrl.hostname === serverUrl.hostname ||
      redirectUrl.hostname === 'localhost'
    ) {
      return true;
    } else {
      return false;
    }
  } catch {
    return false;
  }
}
