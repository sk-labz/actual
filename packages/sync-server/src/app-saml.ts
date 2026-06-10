import express from 'express';

import { isAdmin } from './account-db';
import {
  getSpEndpoints,
  getSpMetadata,
  loginWithSamlFinalize,
  loginWithSamlSetup,
  upsertSamlProvider,
  type SamlProviderConfig,
} from './accounts/saml';
import { getProvider } from './accounts/sso-providers';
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

// --- SAML protocol endpoints (no session required) -------------------------

app.get('/metadata/:providerId', (req, res) => {
  const metadata = getSpMetadata(req.params.providerId);

  if (!metadata) {
    res.status(404).send({ status: 'error', reason: 'provider-not-found' });
    return;
  }

  res.type('application/xml').send(metadata);
});

app.get('/login/:providerId', async (req, res) => {
  const { error, url } = await loginWithSamlSetup(
    req.params.providerId,
    String(req.query.returnUrl || ''),
  );

  if (error) {
    res.status(400).send({ status: 'error', reason: error });
    return;
  }

  res.redirect(url);
});

// Identity providers POST the SAMLResponse here (HTTP-POST binding).
app.post('/acs/:providerId', async (req, res) => {
  const { error, url } = await loginWithSamlFinalize(
    req.params.providerId,
    req.body,
    req,
  );

  if (error) {
    res.status(400).send({ status: 'error', reason: error });
    return;
  }

  res.redirect(url);
});

// --- Admin: SAML provider management ---------------------------------------
//
// Listing/activating/deleting providers (of any type) is handled by the
// generic /openid/providers endpoints (see app-openid.js). This endpoint
// covers SAML-specific create/update validation.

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
    if (existing.type !== 'saml') {
      res
        .status(400)
        .send({ status: 'error', reason: 'provider-type-mismatch' });
      return;
    }
  }

  const { error, provider } = await upsertSamlProvider({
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

  res.send({
    status: 'ok',
    data: {
      ...provider,
      endpoints: getSpEndpoints(
        provider.id,
        provider.config as SamlProviderConfig,
      ),
    },
  });
});

app.get('/providers/:id/endpoints', validateSessionMiddleware, (req, res) => {
  if (!isAdmin(res.locals.user_id)) {
    res.status(403).send({
      status: 'error',
      reason: 'forbidden',
      details: 'permission-not-found',
    });
    return;
  }

  const provider = getProvider(req.params.id);
  if (!provider || provider.type !== 'saml') {
    res.status(404).send({ status: 'error', reason: 'provider-not-found' });
    return;
  }

  res.send({
    status: 'ok',
    data: getSpEndpoints(provider.id, provider.config as SamlProviderConfig),
  });
});

app.use(errorMiddleware);
