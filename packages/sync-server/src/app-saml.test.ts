import type * as NodeSaml from '@node-saml/node-saml';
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

import { getAccountDb } from './account-db';
import {
  createProvider,
  deleteProvider,
  getProvider,
} from './accounts/sso-providers';
import { handlers as app } from './app-saml';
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

function samlProviderConfig(overrides: Record<string, unknown> = {}) {
  return {
    displayName: 'Test SAML',
    entryPoint: 'http://idp.example.com/sso',
    idpIssuer: 'https://idp.example.com',
    cert: '-----BEGIN CERTIFICATE-----\nFAKE\n-----END CERTIFICATE-----',
    server_hostname: SERVER_HOSTNAME,
    ...overrides,
  };
}

function encodeSamlResponse(payload: Record<string, unknown>) {
  return Buffer.from(JSON.stringify(payload)).toString('base64');
}

// `@node-saml/node-saml`'s own test suite covers XML signature validation.
// Here we mock just `validatePostResponseAsync` so we can drive
// `loginWithSamlFinalize`'s integration logic (InResponseTo/replay
// protection, role mapping, JIT provisioning, session creation, redirect
// validation) deterministically. AuthnRequest generation and SP metadata
// generation use the real implementation (no signing involved without a
// configured `privateKey`).
vi.mock('@node-saml/node-saml', async importOriginal => {
  const actual = await importOriginal<typeof NodeSaml>();

  class MockSAML extends actual.SAML {
    async validatePostResponseAsync(container: Record<string, string>) {
      const payload = JSON.parse(
        Buffer.from(container.SAMLResponse, 'base64').toString('utf8'),
      );

      if (payload.invalid) {
        throw new Error('Invalid SAML response');
      }

      if (payload.loggedOut) {
        return { profile: null, loggedOut: true };
      }

      return {
        profile: {
          issuer: 'https://idp.example.com',
          nameID: payload.nameID,
          nameIDFormat:
            'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
          inResponseTo: payload.inResponseTo,
          groups: payload.groups,
          getAssertionXml: () =>
            `<saml:Assertion xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="${payload.assertionId}" Version="2.0"></saml:Assertion>`,
        },
        loggedOut: false,
      };
    }
  }

  return { ...actual, SAML: MockSAML };
});

describe('SAML 2.0', () => {
  let providerId: string;

  // JIT-provisioning of new users on first SSO login.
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
  });

  function createSamlProvider(overrides: Record<string, unknown> = {}) {
    const provider = createProvider({
      type: 'saml',
      displayName: 'Test SAML',
      config: samlProviderConfig(),
      roleMapping: ROLE_MAPPING,
      active: true,
      ...overrides,
    });
    providerId = provider.id;
    return provider;
  }

  describe('GET /metadata/:providerId', () => {
    it('returns 404 for an unknown provider', async () => {
      const res = await request(app).get('/metadata/does-not-exist');
      expect(res.statusCode).toBe(404);
    });

    it('returns SP metadata XML for an active provider', async () => {
      createSamlProvider();

      const res = await request(app).get(`/metadata/${providerId}`);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('application/xml');
      expect(res.text).toContain('EntityDescriptor');
      expect(res.text).toContain(`/saml/metadata/${providerId}`);
      expect(res.text).toContain(`/saml/acs/${providerId}`);
    });
  });

  describe('GET /login/:providerId', () => {
    it('redirects to the IdP and stores a pending request', async () => {
      createSamlProvider();

      const res = await request(app)
        .get(`/login/${providerId}`)
        .query({ returnUrl: SERVER_HOSTNAME });

      expect(res.statusCode).toBe(302);
      expect(res.headers.location).toMatch(/^http:\/\/idp\.example\.com\/sso/);
      expect(res.headers.location).toContain('SAMLRequest=');

      const pending = getAccountDb().first(
        'SELECT * FROM pending_saml_requests WHERE provider_id = ?',
        [providerId],
      );
      expect(pending).toBeTruthy();
      expect(pending.return_url).toBe(SERVER_HOSTNAME);
    });

    it('rejects a returnUrl that does not match the server hostname', async () => {
      createSamlProvider();

      const res = await request(app)
        .get(`/login/${providerId}`)
        .query({ returnUrl: 'https://evil.example.com' });

      expect(res.statusCode).toBe(400);
      expect(res.body.reason).toBe('invalid-return-url');
    });

    it('rejects login for an inactive provider', async () => {
      createSamlProvider({ active: false });

      const res = await request(app)
        .get(`/login/${providerId}`)
        .query({ returnUrl: SERVER_HOSTNAME });

      expect(res.statusCode).toBe(400);
      expect(res.body.reason).toBe('saml-not-configured');
    });
  });

  describe('POST /acs/:providerId', () => {
    async function createPendingRequest() {
      const setupRes = await request(app)
        .get(`/login/${providerId}`)
        .query({ returnUrl: SERVER_HOSTNAME });
      expect(setupRes.statusCode).toBe(302);

      const pending = getAccountDb().first(
        'SELECT * FROM pending_saml_requests WHERE provider_id = ?',
        [providerId],
      );
      return pending.id as string;
    }

    it('returns 400 when the SAMLResponse is missing', async () => {
      createSamlProvider();

      const res = await request(app).post(`/acs/${providerId}`).send({});

      expect(res.statusCode).toBe(400);
      expect(res.body.reason).toBe('missing-saml-response');
    });

    it('returns 400 for an unconfigured/inactive provider', async () => {
      createSamlProvider({ active: false });

      const res = await request(app)
        .post(`/acs/${providerId}`)
        .send({ SAMLResponse: encodeSamlResponse({ nameID: 'x' }) });

      expect(res.statusCode).toBe(400);
      expect(res.body.reason).toBe('saml-not-configured');
    });

    it('returns 400 when validation fails', async () => {
      createSamlProvider();

      const res = await request(app)
        .post(`/acs/${providerId}`)
        .send({ SAMLResponse: encodeSamlResponse({ invalid: true }) });

      expect(res.statusCode).toBe(400);
      expect(res.body.reason).toBe('saml-grant-failed');
    });

    it('returns 400 for an unknown/expired InResponseTo', async () => {
      createSamlProvider();

      const res = await request(app)
        .post(`/acs/${providerId}`)
        .send({
          SAMLResponse: encodeSamlResponse({
            inResponseTo: 'does-not-exist',
            nameID: 'alice@example.com',
            assertionId: '_assertion-unknown',
          }),
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.reason).toBe('invalid-or-expired-request');
    });

    it('provisions a new user, applies role mapping, and creates a session', async () => {
      createSamlProvider();
      const inResponseTo = await createPendingRequest();

      const res = await request(app)
        .post(`/acs/${providerId}`)
        .send({
          SAMLResponse: encodeSamlResponse({
            inResponseTo,
            nameID: 'alice@example.com',
            groups: ['admins'],
            assertionId: '_assertion-1',
          }),
        });

      expect(res.statusCode).toBe(302);
      const location = new URL(res.headers.location);
      expect(location.origin + location.pathname).toBe(
        `${SERVER_HOSTNAME}/sso-cb`,
      );
      const token = location.searchParams.get('token');
      expect(token).toBeTruthy();

      // The pending request is consumed (one-time use).
      expect(
        getAccountDb().first(
          'SELECT 1 FROM pending_saml_requests WHERE id = ?',
          [inResponseTo],
        ),
      ).toBeFalsy();

      const identity = getAccountDb().first(
        'SELECT * FROM user_identities WHERE provider_id = ? AND external_id = ?',
        [providerId, 'alice@example.com'],
      );
      expect(identity).toBeTruthy();

      const user = getAccountDb().first('SELECT * FROM users WHERE id = ?', [
        identity.user_id,
      ]);
      expect(user.role).toBe('ADMIN');
      expect(user.role_source).toBe('sso');

      const session = getAccountDb().first(
        'SELECT * FROM sessions WHERE token = ?',
        [token],
      );
      expect(session.user_id).toBe(identity.user_id);
      expect(session.auth_method).toBe('saml');
      expect(session.provider_id).toBe(providerId);
    });

    it('re-syncs an existing user on subsequent logins (syncOnLogin)', async () => {
      createSamlProvider();

      const firstInResponseTo = await createPendingRequest();
      const firstRes = await request(app)
        .post(`/acs/${providerId}`)
        .send({
          SAMLResponse: encodeSamlResponse({
            inResponseTo: firstInResponseTo,
            nameID: 'bob@example.com',
            groups: ['admins'],
            assertionId: '_assertion-bob-1',
          }),
        });
      expect(firstRes.statusCode).toBe(302);

      const identityBefore = getAccountDb().first(
        'SELECT * FROM user_identities WHERE provider_id = ? AND external_id = ?',
        [providerId, 'bob@example.com'],
      );
      expect(
        getAccountDb().first('SELECT role FROM users WHERE id = ?', [
          identityBefore.user_id,
        ]).role,
      ).toBe('ADMIN');

      // Second login: no longer in the "admins" group.
      const secondInResponseTo = await createPendingRequest();
      const secondRes = await request(app)
        .post(`/acs/${providerId}`)
        .send({
          SAMLResponse: encodeSamlResponse({
            inResponseTo: secondInResponseTo,
            nameID: 'bob@example.com',
            groups: [],
            assertionId: '_assertion-bob-2',
          }),
        });
      expect(secondRes.statusCode).toBe(302);

      const identityAfter = getAccountDb().first(
        'SELECT * FROM user_identities WHERE provider_id = ? AND external_id = ?',
        [providerId, 'bob@example.com'],
      );
      // Same user, not a duplicate.
      expect(identityAfter.user_id).toBe(identityBefore.user_id);
      expect(
        getAccountDb().first('SELECT role FROM users WHERE id = ?', [
          identityAfter.user_id,
        ]).role,
      ).toBe('BASIC');
    });

    it('rejects a replayed assertion', async () => {
      createSamlProvider();

      const firstInResponseTo = await createPendingRequest();
      const firstRes = await request(app)
        .post(`/acs/${providerId}`)
        .send({
          SAMLResponse: encodeSamlResponse({
            inResponseTo: firstInResponseTo,
            nameID: 'carol@example.com',
            groups: [],
            assertionId: '_assertion-replay',
          }),
        });
      expect(firstRes.statusCode).toBe(302);

      // A second (different) pending request, but the IdP "replays" the same
      // assertion ID.
      const secondInResponseTo = await createPendingRequest();
      const secondRes = await request(app)
        .post(`/acs/${providerId}`)
        .send({
          SAMLResponse: encodeSamlResponse({
            inResponseTo: secondInResponseTo,
            nameID: 'carol@example.com',
            groups: [],
            assertionId: '_assertion-replay',
          }),
        });

      expect(secondRes.statusCode).toBe(400);
      expect(secondRes.body.reason).toBe('saml-replay-detected');
    });
  });

  describe('admin: POST /providers', () => {
    it('requires an admin session', async () => {
      const res = await request(app)
        .post('/providers')
        .send({ displayName: 'New', config: samlProviderConfig() });

      expect(res.statusCode).toBe(401);
    });

    it('validates required fields', async () => {
      const cases: Array<[Record<string, unknown>, string]> = [
        [{ ...samlProviderConfig(), entryPoint: '' }, 'missing-entry-point'],
        [
          { ...samlProviderConfig(), entryPoint: 'not-a-url' },
          'invalid-entry-point',
        ],
        [
          { ...samlProviderConfig(), cert: 'not-a-cert' },
          'invalid-certificate',
        ],
        [
          { ...samlProviderConfig(), server_hostname: '' },
          'missing-server-hostname',
        ],
        [
          { ...samlProviderConfig(), server_hostname: 'not-a-url' },
          'invalid-server-hostname',
        ],
      ];

      for (const [config, reason] of cases) {
        const res = await request(app)
          .post('/providers')
          .set('x-actual-token', ADMIN_SESSION_TOKEN)
          .send({ displayName: 'Test', config, roleMapping: ROLE_MAPPING });

        expect(res.statusCode).toBe(400);
        expect(res.body.reason).toBe(reason);
      }
    });

    it('creates and updates a provider, returning SP endpoints', async () => {
      const createRes = await request(app)
        .post('/providers')
        .set('x-actual-token', ADMIN_SESSION_TOKEN)
        .send({
          displayName: 'New Provider',
          config: samlProviderConfig(),
          roleMapping: ROLE_MAPPING,
          active: true,
        });

      expect(createRes.statusCode).toBe(200);
      expect(createRes.body.data.type).toBe('saml');
      expect(createRes.body.data.endpoints.acsUrl).toContain(
        `/saml/acs/${createRes.body.data.id}`,
      );
      providerId = createRes.body.data.id;

      const updateRes = await request(app)
        .post('/providers')
        .set('x-actual-token', ADMIN_SESSION_TOKEN)
        .send({
          id: providerId,
          displayName: 'Renamed Provider',
          config: samlProviderConfig(),
          roleMapping: ROLE_MAPPING,
          active: false,
        });

      expect(updateRes.statusCode).toBe(200);
      expect(updateRes.body.data.displayName).toBe('Renamed Provider');
      expect(updateRes.body.data.active).toBe(false);

      const endpointsRes = await request(app)
        .get(`/providers/${providerId}/endpoints`)
        .set('x-actual-token', ADMIN_SESSION_TOKEN);
      expect(endpointsRes.statusCode).toBe(200);
      expect(endpointsRes.body.data.metadataUrl).toContain(
        `/saml/metadata/${providerId}`,
      );
    });

    it('rejects updating a provider of a different type', async () => {
      const oidcProvider = createProvider({
        type: 'oidc',
        displayName: 'OIDC',
        config: {},
        roleMapping: ROLE_MAPPING,
        active: true,
      });

      const res = await request(app)
        .post('/providers')
        .set('x-actual-token', ADMIN_SESSION_TOKEN)
        .send({
          id: oidcProvider.id,
          displayName: 'Test',
          config: samlProviderConfig(),
          roleMapping: ROLE_MAPPING,
        });

      expect(res.statusCode).toBe(400);
      expect(res.body.reason).toBe('provider-type-mismatch');

      deleteProvider(oidcProvider.id);
    });
  });

  it('exports the provider config helpers consistently', () => {
    createSamlProvider();
    const provider = getProvider(providerId);
    expect(provider.type).toBe('saml');
    expect(provider.config.server_hostname).toBe(SERVER_HOSTNAME);
  });
});
