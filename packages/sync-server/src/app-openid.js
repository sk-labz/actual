import express from 'express';

import { disableOpenID, enableOpenID, isAdmin } from './account-db';
import { loginWithOpenIdFinalize, upsertOidcProvider } from './accounts/openid';
import { checkPassword } from './accounts/password';
import {
  deleteProvider,
  getProvider,
  listProviders,
  setProviderActive,
} from './accounts/sso-providers';
import * as UserService from './services/user-service';
import {
  errorMiddleware,
  requestLoggerMiddleware,
  validateSessionMiddleware,
} from './util/middlewares';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLoggerMiddleware);
export { app as handlers };

app.post('/enable', validateSessionMiddleware, async (req, res) => {
  if (!isAdmin(res.locals.user_id)) {
    res.status(403).send({
      status: 'error',
      reason: 'forbidden',
      details: 'permission-not-found',
    });
    return;
  }

  const { error } = (await enableOpenID(req.body)) || {};

  if (error) {
    res.status(500).send({ status: 'error', reason: error });
    return;
  }
  res.send({ status: 'ok' });
});

app.post('/disable', validateSessionMiddleware, async (req, res) => {
  if (!isAdmin(res.locals.user_id)) {
    res.status(403).send({
      status: 'error',
      reason: 'forbidden',
      details: 'permission-not-found',
    });
    return;
  }

  const { error } = (await disableOpenID(req.body)) || {};

  if (error) {
    res.status(401).send({ status: 'error', reason: error });
    return;
  }
  res.send({ status: 'ok' });
});

app.post('/config', async (req, res) => {
  const { cnt: ownerCount } = UserService.getOwnerCount() || {};

  if (ownerCount > 0) {
    res.status(400).send({ status: 'error', reason: 'already-bootstraped' });
    return;
  }

  if (!checkPassword(req.body.password)) {
    res.status(400).send({ status: 'error', reason: 'invalid-password' });
    return;
  }

  const auth = UserService.getOpenIDConfig();

  if (!auth) {
    res
      .status(500)
      .send({ status: 'error', reason: 'OpenID configuration not found' });
    return;
  }

  try {
    const openIdConfig = JSON.parse(auth.extra_data);
    res.send({ status: 'ok', data: { openId: openIdConfig } });
  } catch {
    res
      .status(500)
      .send({ status: 'error', reason: 'Invalid OpenID configuration' });
  }
});

app.get('/callback', async (req, res) => {
  // Redirect URL validation (against the resolved provider's
  // server_hostname) happens inside loginWithOpenIdFinalize, since the
  // provider used for this request is only known once the pending request
  // (keyed by `state`) has been looked up.
  const { error, url } = await loginWithOpenIdFinalize(req.query, req);

  if (error) {
    res.status(400).send({ status: 'error', reason: error });
    return;
  }

  res.redirect(url);
});

// --- Multi-provider SSO management (admin only) ---------------------------
//
// These endpoints manage the `sso_providers` table, which holds additional
// OIDC providers (type='oidc') as well as all SAML providers (type='saml',
// see app-saml.ts). The legacy single-provider OpenID configuration above
// (/enable, /disable, /config) is unaffected and continues to operate on the
// `auth` table.

app.get('/providers', validateSessionMiddleware, (req, res) => {
  if (!isAdmin(res.locals.user_id)) {
    res.status(403).send({
      status: 'error',
      reason: 'forbidden',
      details: 'permission-not-found',
    });
    return;
  }

  res.send({ status: 'ok', data: listProviders() });
});

app.post('/providers', validateSessionMiddleware, async (req, res) => {
  if (!isAdmin(res.locals.user_id)) {
    res.status(403).send({
      status: 'error',
      reason: 'forbidden',
      details: 'permission-not-found',
    });
    return;
  }

  const {
    id,
    displayName,
    config: providerConfig,
    roleMapping,
    active,
  } = req.body || {};

  if (id) {
    const existing = getProvider(id);
    if (!existing) {
      res.status(404).send({ status: 'error', reason: 'provider-not-found' });
      return;
    }
    if (existing.type !== 'oidc') {
      res
        .status(400)
        .send({ status: 'error', reason: 'provider-type-mismatch' });
      return;
    }
  }

  const { error, provider } = await upsertOidcProvider({
    id,
    displayName,
    config: providerConfig,
    roleMapping,
    active,
  });

  if (error) {
    res.status(400).send({ status: 'error', reason: error });
    return;
  }

  res.send({ status: 'ok', data: provider });
});

app.patch('/providers/:id', validateSessionMiddleware, (req, res) => {
  if (!isAdmin(res.locals.user_id)) {
    res.status(403).send({
      status: 'error',
      reason: 'forbidden',
      details: 'permission-not-found',
    });
    return;
  }

  const provider = getProvider(req.params.id);
  if (!provider) {
    res.status(404).send({ status: 'error', reason: 'provider-not-found' });
    return;
  }

  setProviderActive(req.params.id, !!req.body?.active);

  res.send({ status: 'ok', data: getProvider(req.params.id) });
});

app.delete('/providers/:id', validateSessionMiddleware, (req, res) => {
  if (!isAdmin(res.locals.user_id)) {
    res.status(403).send({
      status: 'error',
      reason: 'forbidden',
      details: 'permission-not-found',
    });
    return;
  }

  const deleted = deleteProvider(req.params.id);
  if (!deleted) {
    res.status(404).send({ status: 'error', reason: 'provider-not-found' });
    return;
  }

  res.send({ status: 'ok' });
});

app.use(errorMiddleware);
