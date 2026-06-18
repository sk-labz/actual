import express, { type Request, type Response } from 'express';

import { isAdmin } from './account-db';
import {
  createScimGroup,
  createScimToken,
  createScimUser,
  deleteScimGroup,
  deleteScimUser,
  getResourceTypes,
  getSchemas,
  getScimGroup,
  getScimUser,
  getServiceProviderConfig,
  listScimGroups,
  listScimTokens,
  listScimUsers,
  patchScimGroup,
  patchScimUser,
  replaceScimGroup,
  replaceScimUser,
  revokeScimToken,
  SCIM_SCHEMAS,
  ScimError,
  validateScimToken,
} from './accounts/scim';
import { getProvider } from './accounts/sso-providers';
import { config } from './load-config';
import {
  errorMiddleware,
  requestLoggerMiddleware,
  validateSessionMiddleware,
} from './util/middlewares';

const app = express();
app.use(express.json({ type: ['application/json', 'application/scim+json'] }));
app.use(requestLoggerMiddleware);
export { app as handlers };

function scimErrorResponse(
  res: Response,
  status: number,
  detail: string,
  scimType?: string,
) {
  res.status(status).send({
    schemas: [SCIM_SCHEMAS.error],
    status: String(status),
    detail,
    ...(scimType ? { scimType } : {}),
  });
}

function handleScimError(res: Response, err: unknown) {
  if (err instanceof ScimError) {
    scimErrorResponse(res, err.status, err.message, err.scimType);
    return;
  }
  console.error('SCIM error:', err);
  scimErrorResponse(res, 500, 'Internal error');
}

// --- SCIM 2.0 protocol endpoints (bearer token auth) ------------------------

const v2 = express.Router();

v2.use((req: Request, res: Response, next) => {
  if (!config.get('scim.enabled')) {
    scimErrorResponse(res, 404, 'SCIM provisioning is not enabled');
    return;
  }

  const auth = validateScimToken(req.headers.authorization);
  if (!auth) {
    res.set('WWW-Authenticate', 'Bearer');
    scimErrorResponse(res, 401, 'Invalid or missing bearer token');
    return;
  }

  res.locals.scimProviderId = auth.providerId;
  next();
});

v2.get('/ServiceProviderConfig', (req, res) => {
  res.json(getServiceProviderConfig());
});

v2.get('/ResourceTypes', (req, res) => {
  res.json(getResourceTypes());
});

v2.get('/Schemas', (req, res) => {
  res.json(getSchemas());
});

v2.get('/Users', (req, res) => {
  try {
    res.json(listScimUsers(res.locals.scimProviderId, req.query));
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.get('/Users/:id', (req, res) => {
  try {
    res.json(getScimUser(res.locals.scimProviderId, req.params.id));
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.post('/Users', (req, res) => {
  try {
    res.status(201).json(createScimUser(res.locals.scimProviderId, req.body));
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.put('/Users/:id', (req, res) => {
  try {
    res.json(
      replaceScimUser(res.locals.scimProviderId, req.params.id, req.body),
    );
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.patch('/Users/:id', (req, res) => {
  try {
    res.json(patchScimUser(res.locals.scimProviderId, req.params.id, req.body));
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.delete('/Users/:id', (req, res) => {
  try {
    deleteScimUser(res.locals.scimProviderId, req.params.id);
    res.status(204).send();
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.get('/Groups', (req, res) => {
  try {
    res.json(listScimGroups(res.locals.scimProviderId, req.query));
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.get('/Groups/:id', (req, res) => {
  try {
    res.json(getScimGroup(res.locals.scimProviderId, req.params.id));
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.post('/Groups', (req, res) => {
  try {
    res.status(201).json(createScimGroup(res.locals.scimProviderId, req.body));
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.put('/Groups/:id', (req, res) => {
  try {
    res.json(
      replaceScimGroup(res.locals.scimProviderId, req.params.id, req.body),
    );
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.patch('/Groups/:id', (req, res) => {
  try {
    res.json(
      patchScimGroup(res.locals.scimProviderId, req.params.id, req.body),
    );
  } catch (err) {
    handleScimError(res, err);
  }
});

v2.delete('/Groups/:id', (req, res) => {
  try {
    deleteScimGroup(res.locals.scimProviderId, req.params.id);
    res.status(204).send();
  } catch (err) {
    handleScimError(res, err);
  }
});

app.use('/v2', v2);

// --- Admin: SCIM token management (session auth) ---------------------------

const admin = express.Router();
admin.use(express.urlencoded({ extended: true }));
admin.use(validateSessionMiddleware);
admin.use((req: Request, res: Response, next) => {
  if (!isAdmin(res.locals.user_id)) {
    res.status(403).send({
      status: 'error',
      reason: 'forbidden',
      details: 'permission-not-found',
    });
    return;
  }
  next();
});

admin.get('/tokens', (req, res) => {
  const providerId =
    typeof req.query.providerId === 'string' ? req.query.providerId : undefined;
  res.send({ status: 'ok', data: listScimTokens(providerId) });
});

admin.post('/tokens', (req, res) => {
  const { providerId, displayName } = req.body || {};

  if (!providerId) {
    res.status(400).send({ status: 'error', reason: 'missing-provider-id' });
    return;
  }

  const provider = getProvider(providerId);
  if (!provider) {
    res.status(404).send({ status: 'error', reason: 'provider-not-found' });
    return;
  }

  try {
    const token = createScimToken(providerId, displayName);
    // The plaintext token is only ever returned here, at creation time.
    res.send({ status: 'ok', data: token });
  } catch (err) {
    handleScimError(res, err);
  }
});

admin.delete('/tokens/:id', (req, res) => {
  const revoked = revokeScimToken(req.params.id);
  if (!revoked) {
    res.status(404).send({ status: 'error', reason: 'token-not-found' });
    return;
  }
  res.send({ status: 'ok' });
});

app.use('/admin', admin);

app.use(errorMiddleware);
