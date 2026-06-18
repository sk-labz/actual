import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { getAccountDb } from './account-db';
import { createScimToken } from './accounts/scim';
import {
  createProvider,
  deleteProvider,
  linkUserIdentity,
} from './accounts/sso-providers';
import { handlers as app } from './app-scim';
import { config } from './load-config';

const ROLE_MAPPING = {
  enabled: true,
  groupsAttribute: 'groups',
  defaultRole: 'BASIC',
  syncOnLogin: true,
  rules: [{ group: 'admins', role: 'ADMIN' }],
};

const ADMIN_SESSION_TOKEN = 'valid-token-admin';
const ADMIN_USER_ID = 'genericAdmin';

describe('SCIM 2.0', () => {
  let providerId: string;
  let token: string;

  beforeAll(() => {
    config.set('scim.enabled', true);
  });

  afterAll(() => {
    config.set('scim.enabled', false);
  });

  beforeEach(() => {
    const provider = createProvider({
      type: 'oidc',
      displayName: 'Test Provider',
      config: {},
      roleMapping: ROLE_MAPPING,
      active: true,
    });
    providerId = provider.id;
    token = createScimToken(providerId, 'test token').token;
  });

  afterEach(() => {
    deleteProvider(providerId);
  });

  describe('authentication', () => {
    it('returns 401 without a bearer token', async () => {
      const res = await request(app).get('/v2/Users');
      expect(res.statusCode).toBe(401);
      expect(res.body.schemas).toContain(
        'urn:ietf:params:scim:api:messages:2.0:Error',
      );
    });

    it('returns 401 with an invalid token', async () => {
      const res = await request(app)
        .get('/v2/Users')
        .set('Authorization', 'Bearer not-a-real-token');

      expect(res.statusCode).toBe(401);
    });

    it('returns 404 when SCIM is disabled', async () => {
      config.set('scim.enabled', false);
      try {
        const res = await request(app)
          .get('/v2/Users')
          .set('Authorization', `Bearer ${token}`);

        expect(res.statusCode).toBe(404);
      } finally {
        config.set('scim.enabled', true);
      }
    });
  });

  describe('discovery', () => {
    it('returns ServiceProviderConfig, ResourceTypes and Schemas', async () => {
      const spc = await request(app)
        .get('/v2/ServiceProviderConfig')
        .set('Authorization', `Bearer ${token}`);
      expect(spc.statusCode).toBe(200);
      expect(spc.body.patch.supported).toBe(true);

      const types = await request(app)
        .get('/v2/ResourceTypes')
        .set('Authorization', `Bearer ${token}`);
      expect(types.statusCode).toBe(200);
      expect(types.body.Resources.map(r => r.id)).toEqual(['User', 'Group']);

      const schemas = await request(app)
        .get('/v2/Schemas')
        .set('Authorization', `Bearer ${token}`);
      expect(schemas.statusCode).toBe(200);
      expect(schemas.body.Resources.length).toBeGreaterThan(0);
    });
  });

  describe('Users', () => {
    it('supports the full create/get/list/patch/delete lifecycle', async () => {
      const createRes = await request(app)
        .post('/v2/Users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          userName: 'alice@example.com',
          externalId: 'ext-alice',
          name: { givenName: 'Alice', familyName: 'Anderson' },
          active: true,
        });

      expect(createRes.statusCode).toBe(201);
      expect(createRes.body.userName).toBe('alice@example.com');
      expect(createRes.body.active).toBe(true);
      const userId = createRes.body.id;

      // Re-provisioning the same external id is a conflict.
      const dupRes = await request(app)
        .post('/v2/Users')
        .set('Authorization', `Bearer ${token}`)
        .send({ userName: 'alice@example.com', externalId: 'ext-alice' });
      expect(dupRes.statusCode).toBe(409);
      expect(dupRes.body.scimType).toBe('uniqueness');

      const getRes = await request(app)
        .get(`/v2/Users/${userId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(getRes.statusCode).toBe(200);
      expect(getRes.body.externalId).toBe('ext-alice');

      const listRes = await request(app)
        .get('/v2/Users')
        .query({ filter: 'userName eq "alice@example.com"' })
        .set('Authorization', `Bearer ${token}`);
      expect(listRes.statusCode).toBe(200);
      expect(listRes.body.totalResults).toBe(1);
      expect(listRes.body.Resources[0].id).toBe(userId);

      // Deactivate via PATCH.
      const patchRes = await request(app)
        .patch(`/v2/Users/${userId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
          Operations: [{ op: 'replace', path: 'active', value: false }],
        });
      expect(patchRes.statusCode).toBe(200);
      expect(patchRes.body.active).toBe(false);

      const delRes = await request(app)
        .delete(`/v2/Users/${userId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(delRes.statusCode).toBe(204);

      const getAfterDeleteRes = await request(app)
        .get(`/v2/Users/${userId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(getAfterDeleteRes.statusCode).toBe(404);
    });

    it('links to an existing user with the same userName instead of duplicating', async () => {
      const accountDb = getAccountDb();
      const existingUserName = `existing-${providerId}`;
      accountDb.mutate(
        'INSERT INTO users (id, user_name, display_name, enabled, owner, role) VALUES (?, ?, ?, 1, 0, ?)',
        [`existing-${providerId}`, existingUserName, '', 'BASIC'],
      );

      const res = await request(app)
        .post('/v2/Users')
        .set('Authorization', `Bearer ${token}`)
        .send({ userName: existingUserName, externalId: 'ext-existing' });

      expect(res.statusCode).toBe(201);
      expect(res.body.id).toBe(`existing-${providerId}`);
    });

    it('does not allow modifying the server owner', async () => {
      linkUserIdentity(ADMIN_USER_ID, providerId, 'owner-external-id');

      const res = await request(app)
        .delete(`/v2/Users/${ADMIN_USER_ID}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.scimType).toBe('mutability');
    });

    it('scopes Users to the token provider', async () => {
      const otherProvider = createProvider({
        type: 'oidc',
        displayName: 'Other Provider',
        config: {},
        roleMapping: ROLE_MAPPING,
        active: true,
      });
      const otherToken = createScimToken(otherProvider.id, 'other token').token;

      const created = await request(app)
        .post('/v2/Users')
        .set('Authorization', `Bearer ${token}`)
        .send({ userName: 'scoped@example.com', externalId: 'ext-scoped' });

      const res = await request(app)
        .get(`/v2/Users/${created.body.id}`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(res.statusCode).toBe(404);

      deleteProvider(otherProvider.id);
    });
  });

  describe('Groups and role mapping', () => {
    it('updates a member role when group membership changes', async () => {
      const userRes = await request(app)
        .post('/v2/Users')
        .set('Authorization', `Bearer ${token}`)
        .send({ userName: 'bob@example.com', externalId: 'ext-bob' });
      const userId = userRes.body.id;

      const getRole = () =>
        getAccountDb().first('SELECT role FROM users WHERE id = ?', [userId])
          .role;

      expect(getRole()).toBe('BASIC');

      const groupRes = await request(app)
        .post('/v2/Groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ displayName: 'admins', members: [{ value: userId }] });

      expect(groupRes.statusCode).toBe(201);
      expect(groupRes.body.members).toHaveLength(1);
      expect(getRole()).toBe('ADMIN');

      const groupId = groupRes.body.id;

      // Remove the member via PATCH - role should fall back to defaultRole.
      const patchRes = await request(app)
        .patch(`/v2/Groups/${groupId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          Operations: [{ op: 'remove', path: `members[value eq "${userId}"]` }],
        });

      expect(patchRes.statusCode).toBe(200);
      expect(patchRes.body.members).toHaveLength(0);
      expect(getRole()).toBe('BASIC');

      // Re-add via PATCH add.
      await request(app)
        .patch(`/v2/Groups/${groupId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          Operations: [
            { op: 'add', path: 'members', value: [{ value: userId }] },
          ],
        });
      expect(getRole()).toBe('ADMIN');

      const delRes = await request(app)
        .delete(`/v2/Groups/${groupId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(delRes.statusCode).toBe(204);
      expect(getRole()).toBe('BASIC');
    });
  });

  describe('admin token management', () => {
    it('lists, creates and revokes SCIM tokens', async () => {
      const listRes = await request(app)
        .get('/admin/tokens')
        .query({ providerId })
        .set('x-actual-token', ADMIN_SESSION_TOKEN);

      expect(listRes.statusCode).toBe(200);
      expect(listRes.body.data.some(t => t.providerId === providerId)).toBe(
        true,
      );
      // The bearer token itself is never returned.
      expect(listRes.body.data[0].token).toBeUndefined();

      const createRes = await request(app)
        .post('/admin/tokens')
        .set('x-actual-token', ADMIN_SESSION_TOKEN)
        .send({ providerId, displayName: 'New token' });

      expect(createRes.statusCode).toBe(200);
      expect(createRes.body.data.token).toBeTruthy();

      const revokeRes = await request(app)
        .delete(`/admin/tokens/${createRes.body.data.id}`)
        .set('x-actual-token', ADMIN_SESSION_TOKEN);

      expect(revokeRes.statusCode).toBe(200);
    });

    it('requires an admin session', async () => {
      const res = await request(app).get('/admin/tokens').query({ providerId });
      expect(res.statusCode).toBe(401);
    });
  });
});
