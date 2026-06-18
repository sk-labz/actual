import { type Request } from 'express';
import { v4 as uuidv4 } from 'uuid';

import { clearExpiredSessions, getAccountDb } from '../account-db';
import { config } from '../load-config';

import { TOKEN_EXPIRATION_NEVER } from './validate-user';

/**
 * Computes a session expiration timestamp (seconds since epoch, or
 * TOKEN_EXPIRATION_NEVER) following the `token_expiration` config option.
 * `providerExpiresAt` is used when `token_expiration` is set to
 * 'openid-provider' (taken from the IdP's token response, when available).
 */
export function computeSessionExpiration(
  providerExpiresAt?: number | null,
): number {
  const tokenExpiration = config.get('token_expiration');

  if (tokenExpiration === 'openid-provider') {
    return providerExpiresAt ?? TOKEN_EXPIRATION_NEVER;
  }

  if (tokenExpiration === 'never') {
    return TOKEN_EXPIRATION_NEVER;
  }

  if (typeof tokenExpiration === 'number') {
    return Math.floor(Date.now() / 1000) + tokenExpiration;
  }

  // Default to 10 minutes, matching historical OIDC behavior.
  return Math.floor(Date.now() / 1000) + 10 * 60;
}

function getRequestMeta(req?: Request | null) {
  return {
    ip: req?.ip ?? req?.socket?.remoteAddress ?? null,
    userAgent: (req?.headers?.['user-agent'] as string | undefined) ?? null,
  };
}

/**
 * Creates a new session row, stamping the session-hardening metadata columns
 * (provider, creation/last-seen time, IP, user agent) and returns the new
 * session token.
 */
export function createSession({
  userId,
  authMethod,
  providerId = null,
  expiresAt,
  req,
}: {
  userId: string;
  authMethod: string;
  providerId?: string | null;
  expiresAt: number;
  req?: Request | null;
}): string {
  const accountDb = getAccountDb();
  const token = uuidv4();
  const now = Math.floor(Date.now() / 1000);
  const { ip, userAgent } = getRequestMeta(req);

  accountDb.mutate(
    `INSERT INTO sessions
       (token, expires_at, user_id, auth_method, provider_id, created_at, last_seen_at, ip_address, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [token, expiresAt, userId, authMethod, providerId, now, now, ip, userAgent],
  );

  clearExpiredSessions();

  return token;
}
