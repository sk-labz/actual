import { type Request, type Response } from 'express';
import ipaddr from 'ipaddr.js';

import { deleteSession, getSession, touchSession } from '../account-db';
import { config } from '../load-config';

export const TOKEN_EXPIRATION_NEVER = -1;
const MS_PER_SECOND = 1000;

export function validateSession(req: Request, res: Response) {
  let { token } = req.body || {};

  if (!token) {
    token = req.headers['x-actual-token'];
  }

  const session = getSession(token);

  if (!session) {
    res.status(401);
    res.send({
      status: 'error',
      reason: 'unauthorized',
      details: 'token-not-found',
    });
    return null;
  }

  if (
    session.expires_at !== TOKEN_EXPIRATION_NEVER &&
    session.expires_at * MS_PER_SECOND <= Date.now()
  ) {
    res.status(401);
    res.send({
      status: 'error',
      reason: 'token-expired',
    });
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  const ip = req.ip ?? req.socket?.remoteAddress ?? null;
  const userAgent = (req.headers['user-agent'] as string | undefined) ?? null;

  // Idle session timeout (opt-in via `session.idleTimeoutMinutes`). Sessions
  // created before this column existed have `last_seen_at == null` and are
  // simply backfilled below rather than being treated as already-idle.
  const idleTimeoutMinutes = config.get('session.idleTimeoutMinutes') || 0;
  if (
    idleTimeoutMinutes > 0 &&
    session.last_seen_at &&
    now - session.last_seen_at > idleTimeoutMinutes * 60
  ) {
    deleteSession(token);
    res.status(401);
    res.send({
      status: 'error',
      reason: 'token-expired',
      details: 'session-idle-timeout',
    });
    return null;
  }

  // Optional session binding (opt-in via `session.bindToIp`). Sessions with no
  // recorded IP/user-agent yet (created before this column existed, or before
  // the first authenticated request) are bound on first use below.
  if (config.get('session.bindToIp')) {
    const ipMismatch = session.ip_address && session.ip_address !== ip;
    const uaMismatch = session.user_agent && session.user_agent !== userAgent;

    if (ipMismatch || uaMismatch) {
      res.status(401);
      res.send({
        status: 'error',
        reason: 'unauthorized',
        details: 'session-binding-mismatch',
      });
      return null;
    }
  }

  touchSession(token, { now, ip, userAgent });

  return session;
}

export function validateAuthHeader(req: Request) {
  // fallback to trustedProxies when trustedAuthProxies not set
  const trustedAuthProxies: string[] =
    config.get('trustedAuthProxies') ?? config.get('trustedProxies');
  // ensure the first hop from our server is trusted
  const peer = req.socket.remoteAddress;
  if (peer === undefined) {
    console.error(`Header Auth Login attempted but there was no defined peer.`);
    return false;
  }
  const peerIp = ipaddr.process(peer);
  const rangeList = {
    allowed_ips: trustedAuthProxies.map(q => ipaddr.parseCIDR(q)),
  };

  const matched = ipaddr.subnetMatch(peerIp, rangeList, 'fail');

  if (matched === 'allowed_ips') {
    console.info(`Header Auth Login permitted from ${peer}`);
    return true;
  } else {
    console.warn(`Header Auth Login attempted from ${peer}`);
    return false;
  }
}
