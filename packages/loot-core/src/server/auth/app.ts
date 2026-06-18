import * as asyncStorage from '../../platform/server/asyncStorage';
import { logger } from '../../platform/server/log';
import {
  type OpenIdConfig,
  type RoleMapping,
  type SamlSpEndpoints,
  type ScimTokenWithSecret,
  type SsoProvider,
  type SsoProviderConfig,
  type SsoProviderType,
} from '../../types/models';
import { createApp } from '../app';
import * as encryption from '../encryption';
import { PostError } from '../errors';
import { del, get, patch, post } from '../post';
import { getServer, isValidBaseURL } from '../server-config';

export type AuthHandlers = {
  'get-did-bootstrap': typeof didBootstrap;
  'subscribe-needs-bootstrap': typeof needsBootstrap;
  'subscribe-bootstrap': typeof bootstrap;
  'subscribe-get-login-methods': typeof getLoginMethods;
  'subscribe-get-user': typeof getUser;
  'subscribe-change-password': typeof changePassword;
  'subscribe-sign-in': typeof signIn;
  'subscribe-sign-out': typeof signOut;
  'subscribe-set-token': typeof setToken;
  'enable-openid': typeof enableOpenId;
  'get-openid-config': typeof getOpenIdConfig;
  'enable-password': typeof enablePassword;
  'list-sso-providers': typeof listSsoProviders;
  'enable-sso-provider': typeof enableSsoProvider;
  'set-sso-provider-active': typeof setSsoProviderActive;
  'delete-sso-provider': typeof deleteSsoProvider;
  'get-saml-sp-endpoints': typeof getSamlSpEndpoints;
  'list-scim-tokens': typeof listScimTokens;
  'create-scim-token': typeof createScimToken;
  'revoke-scim-token': typeof revokeScimToken;
};

export const app = createApp<AuthHandlers>();
app.method('get-did-bootstrap', didBootstrap);
app.method('subscribe-needs-bootstrap', needsBootstrap);
app.method('subscribe-bootstrap', bootstrap);
app.method('subscribe-get-login-methods', getLoginMethods);
app.method('subscribe-get-user', getUser);
app.method('subscribe-change-password', changePassword);
app.method('subscribe-sign-in', signIn);
app.method('subscribe-sign-out', signOut);
app.method('subscribe-set-token', setToken);
app.method('enable-openid', enableOpenId);
app.method('get-openid-config', getOpenIdConfig);
app.method('enable-password', enablePassword);
app.method('list-sso-providers', listSsoProviders);
app.method('enable-sso-provider', enableSsoProvider);
app.method('set-sso-provider-active', setSsoProviderActive);
app.method('delete-sso-provider', deleteSsoProvider);
app.method('get-saml-sp-endpoints', getSamlSpEndpoints);
app.method('list-scim-tokens', listScimTokens);
app.method('create-scim-token', createScimToken);
app.method('revoke-scim-token', revokeScimToken);

async function didBootstrap() {
  return Boolean(await asyncStorage.getItem('did-bootstrap'));
}

async function needsBootstrap({ url }: { url?: string } = {}) {
  if (url && !isValidBaseURL(url)) {
    return { error: 'get-server-failure' };
  }

  let serverConfig: ReturnType<typeof getServer>;

  try {
    serverConfig = getServer(url);
    if (!serverConfig) {
      return { bootstrapped: true, hasServer: false };
    }
  } catch {
    return { error: 'get-server-failure' };
  }

  let resText: string;
  try {
    resText = await get(serverConfig.SIGNUP_SERVER + '/needs-bootstrap');
  } catch {
    return { error: 'network-failure' };
  }

  let res: {
    status: 'ok';
    data: {
      bootstrapped: boolean;
      loginMethod: 'password' | 'openid' | string;
      availableLoginMethods: Array<{
        method: string;
        displayName: string;
        active: boolean;
      }>;
      multiuser: boolean;
      providers?: Array<{
        id: string;
        type: SsoProviderType;
        displayName: string;
      }>;
    };
  };

  try {
    res = JSON.parse(resText);
  } catch {
    return { error: 'parse-failure' };
  }

  return {
    bootstrapped: res.data.bootstrapped,
    availableLoginMethods: res.data.availableLoginMethods || [
      { method: 'password', active: true, displayName: 'Password' },
    ],
    multiuser: res.data.multiuser || false,
    providers: res.data.providers || [],
    hasServer: true,
  };
}

async function bootstrap(loginConfig: {
  password?: string;
  openId?: OpenIdConfig;
}) {
  try {
    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }
    await post(serverConfig.SIGNUP_SERVER + '/bootstrap', loginConfig);
  } catch (err) {
    if (err instanceof PostError) {
      return {
        error: err.reason || 'network-failure',
      };
    }

    throw err;
  }
  return {};
}

async function getLoginMethods() {
  let res: {
    methods?: Array<{ method: string; displayName: string; active: boolean }>;
    providers?: Array<{
      id: string;
      type: SsoProviderType;
      displayName: string;
    }>;
  };
  try {
    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }
    res = await fetch(serverConfig.SIGNUP_SERVER + '/login-methods').then(res =>
      res.json(),
    );
  } catch (err) {
    if (err instanceof PostError) {
      return {
        error: err.reason || 'network-failure',
      };
    }

    throw err;
  }

  if (res.methods) {
    return { methods: res.methods, providers: res.providers ?? [] };
  }
  return { error: 'internal' };
}

async function getUser() {
  const serverConfig = getServer();
  if (!serverConfig) {
    if (!(await asyncStorage.getItem('did-bootstrap'))) {
      return null;
    }
    return { offline: false };
  }

  const userToken = await asyncStorage.getItem('user-token');

  if (!userToken) {
    return null;
  }

  try {
    const res = await get(serverConfig.SIGNUP_SERVER + '/validate', {
      headers: {
        'X-ACTUAL-TOKEN': userToken,
      },
    });
    let tokenExpired = false;
    const {
      status,
      reason,
      data: {
        userName = null,
        permission = '',
        userId = null,
        displayName = null,
        loginMethod = null,
        prefs: serverPrefs,
      } = {},
    } = JSON.parse(res) || {};

    if (status === 'error') {
      if (reason === 'unauthorized') {
        return null;
      } else if (reason === 'token-expired') {
        tokenExpired = true;
      } else {
        return { offline: true };
      }
    }

    return {
      offline: false,
      userName,
      permission,
      userId,
      displayName,
      loginMethod,
      tokenExpired,
      serverPrefs,
    };
  } catch (e) {
    logger.log(e);
    return { offline: true };
  }
}

async function changePassword({ password }: { password: string }) {
  const userToken = await asyncStorage.getItem('user-token');
  if (!userToken) {
    return { error: 'not-logged-in' };
  }

  try {
    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }
    await post(serverConfig.SIGNUP_SERVER + '/change-password', {
      token: userToken,
      password,
    });
  } catch (err) {
    if (err instanceof PostError) {
      return {
        error: err.reason || 'network-failure',
      };
    }

    throw err;
  }

  return {};
}

async function signIn(
  loginInfo:
    | {
        password: string;
        loginMethod?: string;
      }
    | {
        returnUrl: string;
        loginMethod?: 'openid';
        password?: string;
        // Selects one of the additional OIDC providers configured via the
        // "Single Sign-On" admin UI. Omit to use the legacy single-provider
        // configuration.
        providerId?: string;
      },
) {
  if (
    typeof loginInfo.loginMethod !== 'string' ||
    loginInfo.loginMethod == null
  ) {
    loginInfo.loginMethod = 'password';
  }
  let res: {
    token?: string;
    returnUrl?: string;
  };

  try {
    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }
    res = await post(serverConfig.SIGNUP_SERVER + '/login', loginInfo);
  } catch (err) {
    if (err instanceof PostError) {
      return {
        error: err.reason || 'network-failure',
      };
    }

    throw err;
  }

  if (res.returnUrl) {
    return { redirectUrl: res.returnUrl };
  }

  if (!res.token) {
    throw new Error('login: User token not set');
  }

  await asyncStorage.setItem('user-token', res.token);
  return {};
}

async function signOut() {
  encryption.unloadAllKeys();
  await asyncStorage.multiRemove([
    'user-token',
    'encrypt-keys',
    'lastBudget',
    'readOnly',
  ]);
  return 'ok';
}

async function setToken({ token }: { token: string }) {
  await asyncStorage.setItem('user-token', token);
}

async function enableOpenId(openIdConfig: { openId: OpenIdConfig }) {
  try {
    const userToken = await asyncStorage.getItem('user-token');

    if (!userToken) {
      return { error: 'unauthorized' };
    }

    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }

    await post(serverConfig.BASE_SERVER + '/openid/enable', openIdConfig, {
      'X-ACTUAL-TOKEN': userToken,
    });
  } catch (err) {
    if (err instanceof PostError) {
      return {
        error: err.reason || 'network-failure',
      };
    }

    throw err;
  }
  return {};
}

async function getOpenIdConfig({ password }: { password: string }) {
  try {
    const userToken = await asyncStorage.getItem('user-token');

    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }

    const res = await post(
      serverConfig.BASE_SERVER + '/openid/config',
      { password },
      {
        'X-ACTUAL-TOKEN': userToken,
      },
    );

    if (res) {
      return res as { openId: OpenIdConfig };
    }

    return null;
  } catch (err) {
    if (err instanceof PostError) {
      return {
        error: err.reason || 'network-failure',
      };
    }

    throw err;
  }
}

async function enablePassword(passwordConfig: { password: string }) {
  try {
    const userToken = await asyncStorage.getItem('user-token');

    if (!userToken) {
      return { error: 'unauthorized' };
    }

    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }

    await post(serverConfig.BASE_SERVER + '/openid/disable', passwordConfig, {
      'X-ACTUAL-TOKEN': userToken,
    });
  } catch (err) {
    if (err instanceof PostError) {
      return {
        error: err.reason || 'network-failure',
      };
    }

    throw err;
  }
  return {};
}

// --- Multi-provider SSO + SCIM management ----------------------------------
//
// Manages additional OIDC/SAML providers (`sso_providers` on the server, see
// app-openid.js / app-saml.ts) and SCIM provisioning tokens (app-scim.ts).
// The legacy single-provider OpenID configuration above is unaffected.

async function authedGet<T>(
  path: string,
): Promise<{ data: T } | { error: string }> {
  const userToken = await asyncStorage.getItem('user-token');
  if (!userToken) {
    return { error: 'unauthorized' };
  }

  const serverConfig = getServer();
  if (!serverConfig) {
    throw new Error('No sync server configured.');
  }

  let text: string;
  try {
    text = await get(serverConfig.BASE_SERVER + path, {
      headers: { 'X-ACTUAL-TOKEN': userToken },
    });
  } catch {
    return { error: 'network-failure' };
  }

  let parsed: { status: string; reason?: string; data?: T };
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'parse-failure' };
  }

  if (parsed.status !== 'ok') {
    return { error: parsed.reason || 'internal' };
  }

  return { data: parsed.data as T };
}

async function listSsoProviders() {
  const result = await authedGet<SsoProvider[]>('/openid/providers');
  if ('error' in result) {
    return result;
  }
  return { providers: result.data };
}

async function enableSsoProvider({
  type,
  id,
  displayName,
  config,
  roleMapping,
  active,
}: {
  type: SsoProviderType;
  id?: string;
  displayName?: string;
  config: SsoProviderConfig;
  roleMapping?: RoleMapping;
  active?: boolean;
}) {
  try {
    const userToken = await asyncStorage.getItem('user-token');
    if (!userToken) {
      return { error: 'unauthorized' };
    }

    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }

    const path = type === 'saml' ? '/saml/providers' : '/openid/providers';
    const data = await post(
      serverConfig.BASE_SERVER + path,
      { id, displayName, config, roleMapping, active },
      { 'X-ACTUAL-TOKEN': userToken },
    );

    return { provider: data as SsoProvider };
  } catch (err) {
    if (err instanceof PostError) {
      return { error: err.reason || 'network-failure' };
    }
    throw err;
  }
}

async function setSsoProviderActive({
  id,
  active,
}: {
  id: string;
  active: boolean;
}) {
  try {
    const userToken = await asyncStorage.getItem('user-token');
    if (!userToken) {
      return { error: 'unauthorized' };
    }

    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }

    const data = await patch(
      serverConfig.BASE_SERVER + `/openid/providers/${id}`,
      { active },
      { 'X-ACTUAL-TOKEN': userToken },
    );

    return { provider: data as SsoProvider };
  } catch (err) {
    if (err instanceof PostError) {
      return { error: err.reason || 'network-failure' };
    }
    throw err;
  }
}

async function deleteSsoProvider({ id }: { id: string }) {
  try {
    const userToken = await asyncStorage.getItem('user-token');
    if (!userToken) {
      return { error: 'unauthorized' };
    }

    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }

    await del(
      serverConfig.BASE_SERVER + `/openid/providers/${id}`,
      {},
      { 'X-ACTUAL-TOKEN': userToken },
    );

    return {};
  } catch (err) {
    if (err instanceof PostError) {
      return { error: err.reason || 'network-failure' };
    }
    throw err;
  }
}

async function getSamlSpEndpoints({ id }: { id: string }) {
  const result = await authedGet<SamlSpEndpoints>(
    `/saml/providers/${id}/endpoints`,
  );
  if ('error' in result) {
    return result;
  }
  return { endpoints: result.data };
}

async function listScimTokens({ providerId }: { providerId: string }) {
  const result = await authedGet<
    Array<{
      id: string;
      providerId: string;
      displayName: string | null;
      createdAt: number;
      lastUsedAt: number | null;
      active: boolean;
    }>
  >(`/scim/admin/tokens?providerId=${encodeURIComponent(providerId)}`);
  if ('error' in result) {
    return result;
  }
  return { tokens: result.data };
}

async function createScimToken({
  providerId,
  displayName,
}: {
  providerId: string;
  displayName?: string;
}) {
  try {
    const userToken = await asyncStorage.getItem('user-token');
    if (!userToken) {
      return { error: 'unauthorized' };
    }

    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }

    const data = await post(
      serverConfig.BASE_SERVER + '/scim/admin/tokens',
      { providerId, displayName },
      { 'X-ACTUAL-TOKEN': userToken },
    );

    return { token: data as ScimTokenWithSecret };
  } catch (err) {
    if (err instanceof PostError) {
      return { error: err.reason || 'network-failure' };
    }
    throw err;
  }
}

async function revokeScimToken({ id }: { id: string }) {
  try {
    const userToken = await asyncStorage.getItem('user-token');
    if (!userToken) {
      return { error: 'unauthorized' };
    }

    const serverConfig = getServer();
    if (!serverConfig) {
      throw new Error('No sync server configured.');
    }

    await del(
      serverConfig.BASE_SERVER + `/scim/admin/tokens/${id}`,
      {},
      { 'X-ACTUAL-TOKEN': userToken },
    );

    return {};
  } catch (err) {
    if (err instanceof PostError) {
      return { error: err.reason || 'network-failure' };
    }
    throw err;
  }
}
