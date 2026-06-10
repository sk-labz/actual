import { useEffect } from 'react';

import { send } from 'loot-core/platform/client/fetch';

import { useDispatch } from '@desktop-client/redux';
import { loggedIn } from '@desktop-client/users/usersSlice';

/**
 * Token-exchange callback for SSO logins (OIDC and SAML). Registered at both
 * `/sso-cb` (used by new multi-provider OIDC and all SAML providers) and the
 * legacy `/openid-cb` path, which IdPs configured against earlier versions of
 * Actual still redirect to.
 */
export function SsoCallback() {
  const dispatch = useDispatch();
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    send('subscribe-set-token', { token: token as string }).then(() => {
      dispatch(loggedIn());
    });
  });
  return null;
}
