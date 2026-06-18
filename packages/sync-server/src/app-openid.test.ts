import type * as OpenidClient from 'openid-client';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { getAccountDb, getSession } from './account-db';
import {
  isValidRedirectUrl,
  loginWithOpenIdFinalize,
  loginWithOpenIdSetup,
} from './accounts/openid';
import { createProvider, deleteProvider } from './accounts/sso-providers';
import { handlers as app } from './app-openid';
import { config } from './load-config';

const ADMIN_SESSION_TOKEN = 'valid-token-admin';
const SERVER_HOSTNAME = 'http://localhost:3000';

const ROLE_MAPPING = {
  enabled: true,
  groupsAttribute: 'groups',
  defaultRole: 'BASIC',
  syncOnLogin: true,
  rules: [{ group: 'admins', role: 'ADMIN' }],
};

type MockResponse = {
  tokenSet: {
    access_token: string;
    expires_at?: number;
    claims: () => Record<string, unknown>;
  };
  userInfo: Record<string, unknown>;
};

const mockResponses = new Map<string, MockResponse>();

// Mocks the network-calling parts of `openid-client` (issuer discovery,
// token exchange, userinfo) so we can drive `loginWithOpenIdFinalize`'s
// integration logic (nonce validation, group->role mapping, multi-provider
// identity linking, session creation) deterministically.
vi.mock('openid-client', async importOriginal => {
  const actual = await importOriginal<typeof OpenidClient>();

  class MockClient {
    redirect_uris: string[];

    constructor(metadata: { redirect_uri: string }) {
      this.redirect_uris = [metadata.redirect_uri];
    }

    authorizationUrl(params: Record<string, unknown>) {
      const url = new URL('https://idp.example.com/authorize');
      for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, String(value));
      }
      return url.toString();
    }

    async callback(_redirectUri: string, params: { code: string }) {
      const entry = mockResponses.get(params.code);
      if (!entry) throw new Error(`Unexpected code: ${params.code}`);
      return entry.tokenSet;
    }

    async grant(body: { code: string }) {
      const entry = mockResponses.get(body.code);
      if (!entry) throw new Error(`Unexpected code: ${body.code}`);
      return entry.tokenSet;
    }

    async userinfo(accessToken: string) {
      const entry = [...mockResponses.values()].find(
        e => e.tokenSet.access_token === accessToken,
      );
      if (!entry) throw new Error(`Unexpected access token: ${accessToken}`);
      return entry.userInfo;
    }
  }

  class MockIssuer {
    metadata: unknown;

    constructor(metadata: unknown) {
      this.metadata = metadata;
    }

    get Client() {
      return MockClient;
    }

    static async discover(url: string) {
      return new MockIssuer({ issuer: url });
    }
  }

  return { ...actual, Issuer: MockIssuer };
});

function oidcProviderConfig(overrides: Record<string, unknown> = {}) {
  return {
    issuer: {
      name: 'https://idp.example.com',
      authorization_endpoint: 'https://idp.example.com/authorize',
      token_endpoint: 'https://idp.example.com/token',
      userinfo_endpoint: 'https://idp.example.com/userinfo',
    },
    client_id: 'client-id',
    client_secret: 'client-secret',
    server_hostname: SERVER_HOSTNAME,
    ...overrides,
  };
}

function omit<T extends Record<string, unknown>>(obj: T, key: keyof T) {
  const copy = { ...obj };
  delete copy[key];
  return copy;
}

describe('admin: /providers', () => {
  let providerId: string | undefined;

  afterEach(() => {
    if (providerId) {
      deleteProvider(providerId);
      providerId = undefined;
    }
  });

  it('requires an admin session', async () => {
    const res = await request(app).get('/providers');
    expect(res.statusCode).toBe(401);
  });

  it('validates required fields', async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [omit(oidcProviderConfig(), 'issuer'), 'missing-issuer-or-discoveryURL'],
      [omit(oidcProviderConfig(), 'client_id'), 'missing-client-id'],
      [omit(oidcProviderConfig(), 'client_secret'), 'missing-client-secret'],
      [
        omit(oidcProviderConfig(), 'server_hostname'),
        'missing-server-hostname',
      ],
      [
        oidcProviderConfig({
          issuer: {
            name: 'https://github.com',
            authorization_endpoint: 'https://github.com/login/oauth/authorize',
            token_endpoint: '',
            userinfo_endpoint: 'https://api.github.com/user',
          },
        }),
        'missing-issuer-endpoints',
      ],
    ];

    for (const [providerConfig, reason] of cases) {
      const res = await request(app)
        .post('/providers')
        .set('x-actual-token', ADMIN_SESSION_TOKEN)
        .send({
          displayName: 'Test',
          config: providerConfig,
          roleMapping: ROLE_MAPPING,
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.reason).toBe(reason);
    }
  });

  it('accepts a manually-configured (non-discovery) provider like GitHub', async () => {
    const githubConfig = oidcProviderConfig({
      issuer: {
        name: 'https://github.com',
        authorization_endpoint: 'https://github.com/login/oauth/authorize',
        token_endpoint: 'https://github.com/login/oauth/access_token',
        userinfo_endpoint: 'https://api.github.com/user',
      },
      authMethod: 'oauth2',
    });

    const res = await request(app)
      .post('/providers')
      .set('x-actual-token', ADMIN_SESSION_TOKEN)
      .send({
        displayName: 'GitHub',
        config: githubConfig,
        roleMapping: ROLE_MAPPING,
        active: true,
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.config.authMethod).toBe('oauth2');
    expect(res.body.data.config.issuer.authorization_endpoint).toBe(
      'https://github.com/login/oauth/authorize',
    );

    providerId = res.body.data.id;
  });

  it('creates, lists, toggles, and deletes a provider', async () => {
    const createRes = await request(app)
      .post('/providers')
      .set('x-actual-token', ADMIN_SESSION_TOKEN)
      .send({
        displayName: 'Test OIDC',
        config: oidcProviderConfig(),
        roleMapping: ROLE_MAPPING,
        active: true,
      });

    expect(createRes.statusCode).toBe(200);
    expect(createRes.body.data.type).toBe('oidc');
    providerId = createRes.body.data.id;

    const listRes = await request(app)
      .get('/providers')
      .set('x-actual-token', ADMIN_SESSION_TOKEN);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data.some(p => p.id === providerId)).toBe(true);

    const patchRes = await request(app)
      .patch(`/providers/${providerId}`)
      .set('x-actual-token', ADMIN_SESSION_TOKEN)
      .send({ active: false });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.body.data.active).toBe(false);

    const deleteRes = await request(app)
      .delete(`/providers/${providerId}`)
      .set('x-actual-token', ADMIN_SESSION_TOKEN);
    expect(deleteRes.statusCode).toBe(200);

    const listAfterDeleteRes = await request(app)
      .get('/providers')
      .set('x-actual-token', ADMIN_SESSION_TOKEN);
    expect(listAfterDeleteRes.body.data.some(p => p.id === providerId)).toBe(
      false,
    );

    providerId = undefined;
  });

  it('rejects updating a provider of a different type', async () => {
    const samlProvider = createProvider({
      type: 'saml',
      displayName: 'SAML',
      config: {},
      roleMapping: ROLE_MAPPING,
      active: true,
    });

    const res = await request(app)
      .post('/providers')
      .set('x-actual-token', ADMIN_SESSION_TOKEN)
      .send({
        id: samlProvider.id,
        displayName: 'Test',
        config: oidcProviderConfig(),
        roleMapping: ROLE_MAPPING,
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.reason).toBe('provider-type-mismatch');

    deleteProvider(samlProvider.id);
  });
});

describe('multi-provider OIDC login', () => {
  let providerId: string;

  beforeAll(() => {
    config.set('userCreationMode', 'login');
  });

  afterAll(() => {
    config.set('userCreationMode', 'manual');
  });

  afterEach(() => {
    if (providerId) {
      deleteProvider(providerId);
    }
    mockResponses.clear();
  });

  function createOidcProvider(overrides: Record<string, unknown> = {}) {
    const provider = createProvider({
      type: 'oidc',
      displayName: 'Test OIDC',
      config: oidcProviderConfig(),
      roleMapping: ROLE_MAPPING,
      active: true,
      ...overrides,
    });
    providerId = provider.id;
    return provider;
  }

  async function setupLogin(returnUrl = SERVER_HOSTNAME) {
    const { error, url } = await loginWithOpenIdSetup(
      returnUrl,
      '',
      providerId,
    );
    expect(error).toBeUndefined();

    const state = new URL(url as string).searchParams.get('state');
    return getAccountDb().first(
      'SELECT * FROM pending_openid_requests WHERE state = ?',
      [state],
    );
  }

  it('rejects setup for an unknown provider / mismatched returnUrl', async () => {
    createOidcProvider();

    const badUrl = await loginWithOpenIdSetup(
      'https://evil.example.com',
      '',
      providerId,
    );
    expect(badUrl.error).toBe('invalid-return-url');

    const badProvider = await loginWithOpenIdSetup(
      SERVER_HOSTNAME,
      '',
      'does-not-exist',
    );
    expect(badProvider.error).toBe('invalid-return-url');
  });

  it('provisions a new user, applies role mapping, validates nonce, and creates a session', async () => {
    createOidcProvider();
    const pending = await setupLogin();
    expect(pending.nonce).toBeTruthy();
    expect(pending.provider_id).toBe(providerId);

    const code = 'code-new-user';
    mockResponses.set(code, {
      tokenSet: {
        access_token: 'token-alice',
        claims: () => ({ nonce: pending.nonce }),
      },
      userInfo: {
        sub: 'alice',
        preferred_username: 'alice@example.com',
        name: 'Alice',
        groups: ['admins'],
      },
    });

    const result = await loginWithOpenIdFinalize(
      { code, state: pending.state },
      undefined,
    );

    expect(result.error).toBeUndefined();
    expect(result.url.startsWith(`${SERVER_HOSTNAME}/openid-cb?token=`)).toBe(
      true,
    );

    const token = new URL(result.url).searchParams.get('token');
    const session = getSession(token);
    expect(session.auth_method).toBe('openid');
    expect(session.provider_id).toBe(providerId);

    const identity = getAccountDb().first(
      'SELECT * FROM user_identities WHERE provider_id = ? AND external_id = ?',
      [providerId, 'alice@example.com'],
    );
    expect(identity).toBeTruthy();

    const user = getAccountDb().first(
      'SELECT role, role_source FROM users WHERE id = ?',
      [identity.user_id],
    );
    expect(user.role).toBe('ADMIN');
    expect(user.role_source).toBe('sso');

    // The pending request (state/nonce/PKCE verifier) is single-use.
    expect(
      getAccountDb().first(
        'SELECT 1 FROM pending_openid_requests WHERE state = ?',
        [pending.state],
      ),
    ).toBeFalsy();
  });

  it('re-syncs an existing user on subsequent logins (syncOnLogin)', async () => {
    createOidcProvider();

    const firstPending = await setupLogin();
    mockResponses.set('code-bob-1', {
      tokenSet: {
        access_token: 'token-bob-1',
        claims: () => ({ nonce: firstPending.nonce }),
      },
      userInfo: {
        sub: 'bob',
        preferred_username: 'bob@example.com',
        groups: ['admins'],
      },
    });
    await loginWithOpenIdFinalize(
      { code: 'code-bob-1', state: firstPending.state },
      undefined,
    );

    const identityBefore = getAccountDb().first(
      'SELECT * FROM user_identities WHERE provider_id = ? AND external_id = ?',
      [providerId, 'bob@example.com'],
    );
    expect(
      getAccountDb().first('SELECT role FROM users WHERE id = ?', [
        identityBefore.user_id,
      ]).role,
    ).toBe('ADMIN');

    const secondPending = await setupLogin();
    mockResponses.set('code-bob-2', {
      tokenSet: {
        access_token: 'token-bob-2',
        claims: () => ({ nonce: secondPending.nonce }),
      },
      userInfo: {
        sub: 'bob',
        preferred_username: 'bob@example.com',
        groups: [], // no longer in "admins"
      },
    });
    await loginWithOpenIdFinalize(
      { code: 'code-bob-2', state: secondPending.state },
      undefined,
    );

    const identityAfter = getAccountDb().first(
      'SELECT * FROM user_identities WHERE provider_id = ? AND external_id = ?',
      [providerId, 'bob@example.com'],
    );
    expect(identityAfter.user_id).toBe(identityBefore.user_id);
    expect(
      getAccountDb().first('SELECT role FROM users WHERE id = ?', [
        identityAfter.user_id,
      ]).role,
    ).toBe('BASIC');
  });

  it('rejects a nonce mismatch', async () => {
    createOidcProvider();
    const pending = await setupLogin();

    mockResponses.set('code-bad-nonce', {
      tokenSet: {
        access_token: 'token-bad-nonce',
        claims: () => ({ nonce: 'not-the-right-nonce' }),
      },
      userInfo: { sub: 'mallory', preferred_username: 'mallory@example.com' },
    });

    const result = await loginWithOpenIdFinalize(
      { code: 'code-bad-nonce', state: pending.state },
      undefined,
    );

    expect(result.error).toContain('nonce mismatch');
  });

  it('returns invalid-or-expired-state for an unknown state', async () => {
    createOidcProvider();

    const result = await loginWithOpenIdFinalize(
      { code: 'whatever', state: 'does-not-exist' },
      undefined,
    );

    expect(result.error).toBe('invalid-or-expired-state');
  });

  it('rejects JIT provisioning when userCreationMode is manual', async () => {
    createOidcProvider();
    config.set('userCreationMode', 'manual');

    try {
      const pending = await setupLogin();
      mockResponses.set('code-no-jit', {
        tokenSet: {
          access_token: 'token-no-jit',
          claims: () => ({ nonce: pending.nonce }),
        },
        userInfo: { sub: 'dave', preferred_username: 'dave@example.com' },
      });

      const result = await loginWithOpenIdFinalize(
        { code: 'code-no-jit', state: pending.state },
        undefined,
      );

      expect(result.error).toBe('openid-grant-failed');
    } finally {
      config.set('userCreationMode', 'login');
    }
  });
});

describe('isValidRedirectUrl (multi-provider)', () => {
  let providerId: string;

  afterEach(() => {
    if (providerId) {
      deleteProvider(providerId);
    }
  });

  it('validates against the provider server_hostname', () => {
    const provider = createProvider({
      type: 'oidc',
      displayName: 'Test',
      config: oidcProviderConfig({ server_hostname: SERVER_HOSTNAME }),
      roleMapping: ROLE_MAPPING,
      active: true,
    });
    providerId = provider.id;

    expect(isValidRedirectUrl(SERVER_HOSTNAME, providerId)).toBe(true);
    expect(isValidRedirectUrl('http://localhost:9999', providerId)).toBe(true);
    expect(isValidRedirectUrl('https://evil.example.com', providerId)).toBe(
      false,
    );
  });

  it('returns false for an unknown provider', () => {
    expect(isValidRedirectUrl(SERVER_HOSTNAME, 'does-not-exist')).toBe(false);
  });
});
