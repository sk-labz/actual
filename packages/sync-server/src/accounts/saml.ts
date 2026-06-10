import { randomUUID } from 'node:crypto';

import { SAML, ValidateInResponseTo, type Profile } from '@node-saml/node-saml';
import { v4 as uuidv4 } from 'uuid';

import { getAccountDb } from '../account-db';
import { type Config, type RoleMapping } from '../config-types';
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
import { isValidRedirectUrl } from './openid';
import {
  createProvider,
  getProvider,
  getUserIdentity,
  linkUserIdentity,
  upsertProviderWithId,
} from './sso-providers';

// `enabled` is only meaningful for the config-bootstrap block (see app.ts);
// stored providers use `sso_providers.active` for enablement instead.
export type SamlProviderConfig = Omit<NonNullable<Config['saml']>, 'enabled'>;

const PENDING_REQUEST_TTL_MS = 5 * 60 * 1000; // 5 minutes
const ASSERTION_REPLAY_TTL_SECONDS = 5 * 60; // 5 minutes

// Well-known id used when bootstrapping a SAML provider from server config
// (env vars / config.json) at startup, so repeated runs update the same row
// in `sso_providers` rather than creating duplicates.
export const CONFIG_SAML_PROVIDER_ID = 'config-saml';

/**
 * The SP entity ID. Using the SP metadata URL (which is unique per provider)
 * doubles as a stable, dereferenceable identifier.
 */
function spIssuer(providerId: string, serverHostname: string): string {
  return new URL(`/saml/metadata/${providerId}`, serverHostname).toString();
}

function acsUrl(
  providerConfig: SamlProviderConfig,
  providerId: string,
): string {
  return (
    providerConfig.callbackUrl ||
    new URL(
      `/saml/acs/${providerId}`,
      providerConfig.server_hostname,
    ).toString()
  );
}

function buildSaml(
  providerConfig: SamlProviderConfig,
  providerId: string,
  onGenerateId?: (id: string) => void,
): SAML {
  return new SAML({
    idpCert: providerConfig.cert,
    entryPoint: providerConfig.entryPoint,
    issuer: spIssuer(providerId, providerConfig.server_hostname),
    idpIssuer: providerConfig.idpIssuer || undefined,
    callbackUrl: acsUrl(providerConfig, providerId),
    identifierFormat: providerConfig.identifierFormat || null,
    signatureAlgorithm: providerConfig.signatureAlgorithm || 'sha256',
    wantAssertionsSigned: providerConfig.wantAssertionsSigned !== false,
    // We perform our own InResponseTo / replay validation against
    // `pending_saml_requests` and `saml_used_assertions` (see
    // loginWithSamlFinalize), which is DB-backed and therefore safe across
    // restarts and multiple server instances - unlike node-saml's default
    // in-memory cache provider.
    validateInResponseTo: ValidateInResponseTo.never,
    generateUniqueId: () => {
      const id = `_${randomUUID()}`;
      onGenerateId?.(id);
      return id;
    },
  });
}

type ResolvedSamlProvider = {
  providerId: string;
  config: SamlProviderConfig;
  roleMapping: Required<RoleMapping>;
};

function resolveSamlProvider(
  providerId?: string | null,
): ResolvedSamlProvider | null {
  if (!providerId) {
    return null;
  }

  const provider = getProvider(providerId);
  if (!provider || provider.type !== 'saml' || !provider.active) {
    return null;
  }

  return {
    providerId: provider.id,
    config: provider.config as SamlProviderConfig,
    roleMapping: normalizeRoleMapping(provider.roleMapping),
  };
}

function extractAssertionId(profile: Profile): string | null {
  try {
    const xml = profile.getAssertionXml?.();
    if (!xml) return null;
    const match = xml.match(/<[^>]*:?Assertion[^>]*\sID="([^"]+)"/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export async function loginWithSamlSetup(
  providerId: string,
  returnUrl: string,
) {
  if (!returnUrl) {
    return { error: 'return-url-missing' };
  }
  if (!isValidRedirectUrl(returnUrl, providerId)) {
    return { error: 'invalid-return-url' };
  }

  const provider = resolveSamlProvider(providerId);
  if (!provider) {
    return { error: 'saml-not-configured' };
  }

  let requestId: string | null = null;
  const saml = buildSaml(provider.config, provider.providerId, id => {
    requestId = id;
  });

  let url: string;
  try {
    url = await saml.getAuthorizeUrlAsync('', undefined, {});
  } catch (err) {
    console.error('Error generating SAML AuthnRequest:', err);
    return { error: 'saml-setup-failed' };
  }

  if (!requestId) {
    return { error: 'saml-setup-failed' };
  }

  const accountDb = getAccountDb();
  const now = Date.now();

  accountDb.mutate('DELETE FROM pending_saml_requests WHERE expiry_time < ?', [
    now,
  ]);
  accountDb.mutate(
    'INSERT INTO pending_saml_requests (id, provider_id, return_url, expiry_time) VALUES (?, ?, ?, ?)',
    [requestId, provider.providerId, returnUrl, now + PENDING_REQUEST_TTL_MS],
  );

  return { url };
}

export async function loginWithSamlFinalize(
  providerId: string,
  body: { SAMLResponse?: string; RelayState?: string },
  req?: Parameters<typeof createSession>[0]['req'],
) {
  const provider = resolveSamlProvider(providerId);
  if (!provider) {
    return { error: 'saml-not-configured' };
  }

  if (!body?.SAMLResponse) {
    return { error: 'missing-saml-response' };
  }

  const saml = buildSaml(provider.config, provider.providerId);

  let profile: Profile | null;
  let loggedOut: boolean;
  try {
    ({ profile, loggedOut } = await saml.validatePostResponseAsync({
      SAMLResponse: body.SAMLResponse,
      ...(body.RelayState ? { RelayState: body.RelayState } : {}),
    }));
  } catch (err) {
    console.error('SAML response validation failed:', err);
    return { error: 'saml-grant-failed' };
  }

  if (loggedOut || !profile) {
    return { error: 'saml-grant-failed' };
  }

  const accountDb = getAccountDb();
  const now = Date.now();

  // InResponseTo must correspond to a request we issued for this provider,
  // and is consumed (deleted) on first use - this is our replay protection
  // for the SAML response/assertion as a whole.
  const inResponseTo = profile.inResponseTo as string | undefined;
  if (!inResponseTo) {
    return { error: 'missing-in-response-to' };
  }

  const pendingRequest = accountDb.first(
    'SELECT return_url FROM pending_saml_requests WHERE id = ? AND provider_id = ? AND expiry_time > ?',
    [inResponseTo, provider.providerId, now],
  );

  if (!pendingRequest) {
    return { error: 'invalid-or-expired-request' };
  }

  accountDb.mutate('DELETE FROM pending_saml_requests WHERE id = ?', [
    inResponseTo,
  ]);

  // Defense in depth: reject replays of the same assertion even within its
  // validity window (e.g. if the same response is captured and re-submitted
  // before the InResponseTo row above would have been consumed anyway).
  const assertionId = extractAssertionId(profile);
  if (assertionId) {
    const seen = accountDb.first(
      'SELECT 1 as found FROM saml_used_assertions WHERE assertion_id = ?',
      [assertionId],
    );
    if (seen) {
      return { error: 'saml-replay-detected' };
    }

    const nowSeconds = Math.floor(now / 1000);
    accountDb.mutate('DELETE FROM saml_used_assertions WHERE expiry_time < ?', [
      nowSeconds,
    ]);
    accountDb.mutate(
      'INSERT INTO saml_used_assertions (assertion_id, expiry_time) VALUES (?, ?)',
      [assertionId, nowSeconds + ASSERTION_REPLAY_TTL_SECONDS],
    );
  }

  const { return_url: returnUrl } = pendingRequest;
  if (!isValidRedirectUrl(returnUrl, provider.providerId)) {
    return { error: 'invalid-redirect-url' };
  }

  const externalId = profile.nameID;
  if (!externalId) {
    return { error: 'saml-grant-failed: no NameID in response' };
  }

  const groups = extractGroups(profile[provider.roleMapping.groupsAttribute]);
  const displayName =
    (profile.displayName as string | undefined) ??
    (profile.cn as string | undefined) ??
    (profile.name as string | undefined) ??
    profile.email ??
    profile.mail ??
    null;

  let userId: string | null = null;
  let isNewUser = false;
  let isOwner = false;

  try {
    accountDb.transaction(() => {
      const { countUsersWithUserName } = accountDb.first(
        'SELECT count(*) as countUsersWithUserName FROM users WHERE user_name <> ?',
        [''],
      );

      const existingIdentity = getUserIdentity(provider.providerId, externalId);

      if (existingIdentity) {
        const existingUser = accountDb.first(
          'SELECT id, owner, display_name FROM users WHERE id = ? AND enabled = 1',
          [existingIdentity.user_id],
        );

        if (!existingUser) {
          throw new Error('saml-grant-failed');
        }

        if (!existingUser.display_name && displayName) {
          accountDb.mutate('UPDATE users SET display_name = ? WHERE id = ?', [
            displayName,
            existingUser.id,
          ]);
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
            externalId,
            displayName ?? externalId,
            isOwner ? '1' : '0',
            isOwner ? 'ADMIN' : 'BASIC',
          ],
        );
        linkUserIdentity(userId, provider.providerId, externalId);

        if (isOwner) {
          const userFromPasswordMethod = getUserByUsername('');
          if (userFromPasswordMethod) {
            transferAllFilesFromUser(userId, userFromPasswordMethod.user_id);
          }
        }
      } else {
        throw new Error('saml-grant-failed');
      }

      applyRoleMapping({
        userId: userId as string,
        groups,
        roleMapping: provider.roleMapping,
        isOwner,
        isNewUser,
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'saml-grant-failed') {
      return { error: 'saml-grant-failed' };
    }
    throw error;
  }

  const expiration = computeSessionExpiration();
  const token = createSession({
    userId: userId as string,
    authMethod: 'saml',
    providerId: provider.providerId,
    expiresAt: expiration,
    req,
  });

  return { url: `${returnUrl}/sso-cb?token=${token}` };
}

/**
 * Generates this Actual server's SP metadata XML for a SAML provider, to be
 * uploaded to / fetched by the IdP.
 */
export function getSpMetadata(providerId: string): string | null {
  const provider = resolveSamlProvider(providerId);
  if (!provider) {
    return null;
  }

  const saml = buildSaml(provider.config, provider.providerId);
  return saml.generateServiceProviderMetadata(null, null);
}

/**
 * Returns the SP entity ID and ACS URL for a (possibly not-yet-created)
 * provider configuration, so the admin UI can display them before saving.
 */
export function getSpEndpoints(
  providerId: string,
  providerConfig: SamlProviderConfig,
) {
  return {
    entityId: spIssuer(providerId, providerConfig.server_hostname),
    acsUrl: acsUrl(providerConfig, providerId),
    metadataUrl: new URL(
      `/saml/metadata/${providerId}`,
      providerConfig.server_hostname,
    ).toString(),
  };
}

/**
 * Validates and persists a SAML provider configuration into `sso_providers`.
 */
export async function upsertSamlProvider({
  id,
  displayName,
  config: providerConfig,
  roleMapping,
  active,
}: {
  id?: string;
  displayName?: string;
  config: SamlProviderConfig;
  roleMapping?: RoleMapping;
  active?: boolean;
}) {
  if (!providerConfig || typeof providerConfig !== 'object') {
    return { error: 'invalid-configuration' };
  }
  if (!providerConfig.entryPoint) {
    return { error: 'missing-entry-point' };
  }
  try {
    new URL(providerConfig.entryPoint);
  } catch {
    return { error: 'invalid-entry-point' };
  }
  if (!providerConfig.cert || !providerConfig.cert.includes('CERTIFICATE')) {
    return { error: 'invalid-certificate' };
  }
  if (!providerConfig.server_hostname) {
    return { error: 'missing-server-hostname' };
  }
  try {
    new URL(providerConfig.server_hostname);
  } catch {
    return { error: 'invalid-server-hostname' };
  }

  const normalizedRoleMapping = normalizeRoleMapping(roleMapping);

  const provider = id
    ? upsertProviderWithId(id, {
        type: 'saml',
        displayName,
        config: providerConfig,
        roleMapping: normalizedRoleMapping,
        active,
      })
    : createProvider({
        type: 'saml',
        displayName,
        config: providerConfig,
        roleMapping: normalizedRoleMapping,
        active,
      });

  if (!provider) {
    return { error: 'provider-not-found' };
  }

  return { provider };
}
