import { useEffect, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useLocation, type Location } from 'react-router';

import { ButtonWithLoading } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { ResponsiveInput } from '@actual-app/components/input';
import { Menu } from '@actual-app/components/menu';
import { Select } from '@actual-app/components/select';
import { SpaceBetween } from '@actual-app/components/space-between';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import {
  type OpenIdAuthMethod,
  type OpenIdConfig,
  type RoleMapping,
} from 'loot-core/types/models';

import { DEFAULT_ROLE_MAPPING, RoleMappingEditor } from './RoleMappingEditor';

import { Link } from '@desktop-client/components/common/Link';
import {
  Checkbox,
  FormField,
  FormLabel,
} from '@desktop-client/components/forms';
import { useServerURL } from '@desktop-client/components/ServerContext';

type OpenIdCallback = (config: OpenIdConfig) => Promise<void>;

type OnProviderChangeCallback = (provider: OpenIdProviderOption) => void;

type OpenIdFormProps = {
  onSetOpenId: OpenIdCallback;
  otherButtons?: ReactNode[];
  openIdData?: OpenIdConfig;
};

type OpenIdProviderOption = {
  label: string;
  value: string;
  issuer?: string | ((location: Location, serverUrl: string) => string);
  clientId?: string | ((location: Location, serverUrl: string) => string);
  clientSecret?: string | ((location: Location, serverUrl: string) => string);
  clientIdRequired: boolean;
  clientIdDisabled?: boolean;
  clientSecretRequired: boolean;
  clientSecretDisabled: boolean;
  submitButtonDisabled?: boolean;
  tip: ReactNode;
  // Manual endpoint configuration, for providers that don't support OIDC
  // discovery (e.g. GitHub). When set, `manualEndpoints` defaults to `true`
  // and the fields below pre-fill the endpoint/auth-method form.
  manualEndpoints?: boolean;
  issuerName?: string;
  authorizationEndpoint?: string;
  tokenEndpoint?: string;
  userinfoEndpoint?: string;
  authMethod?: OpenIdAuthMethod;
};

/**
 * Best-effort default "issuer" identifier for manually-configured
 * (non-discovery) providers, derived from the authorization endpoint's
 * origin when the user hasn't given one explicitly.
 */
function defaultIssuerName(authorizationEndpoint: string): string {
  try {
    return new URL(authorizationEndpoint).origin;
  } catch {
    return authorizationEndpoint;
  }
}

export function OpenIdForm({
  onSetOpenId,
  otherButtons,
  openIdData,
}: OpenIdFormProps) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const [issuer, setIssuer] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [clientIdRequired, setClientIdRequired] = useState(true);
  const [clientIdDisabled, setClientIdDisabled] = useState(false);
  const [clientSecretRequired, setClientSecretRequired] = useState(true);
  const [clientSecretDisabled, setClientSecretDisabled] = useState(false);
  const [providerName, setProviderName] = useState('other');
  const serverUrl = useServerURL();
  const location = useLocation();
  const [tip, setTip] = useState((<Text />) as ReactNode);
  const [submitButtonDisabled, setSubmitButtonDisabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [roleMapping, setRoleMapping] =
    useState<RoleMapping>(DEFAULT_ROLE_MAPPING);

  // Manual endpoint configuration, for providers without OIDC discovery.
  const [manualEndpoints, setManualEndpoints] = useState(false);
  const [issuerName, setIssuerName] = useState('');
  const [authorizationEndpoint, setAuthorizationEndpoint] = useState('');
  const [tokenEndpoint, setTokenEndpoint] = useState('');
  const [userinfoEndpoint, setUserinfoEndpoint] = useState('');
  const [authMethod, setAuthMethod] = useState<OpenIdAuthMethod>('openid');

  useEffect(() => {
    if (openIdData) {
      setProviderName(openIdData.selectedProvider ?? 'other');
      setClientId(openIdData.client_id ?? '');
      setClientSecret(openIdData.client_secret ?? '');
      setRoleMapping(openIdData.roleMapping ?? DEFAULT_ROLE_MAPPING);

      if (openIdData.issuer && typeof openIdData.issuer === 'object') {
        setManualEndpoints(true);
        setIssuerName(openIdData.issuer.name ?? '');
        setAuthorizationEndpoint(
          openIdData.issuer.authorization_endpoint ?? '',
        );
        setTokenEndpoint(openIdData.issuer.token_endpoint ?? '');
        setUserinfoEndpoint(openIdData.issuer.userinfo_endpoint ?? '');
        setAuthMethod(openIdData.authMethod ?? 'oauth2');
      } else {
        setManualEndpoints(false);
        setIssuer(
          (typeof openIdData.issuer === 'string' ? openIdData.issuer : '') ||
            openIdData.discoveryURL ||
            '',
        );
        setAuthMethod(openIdData.authMethod ?? 'openid');
      }
    }
  }, [openIdData]);

  const handleProviderChange = (provider: OpenIdProviderOption) => {
    if (provider) {
      setProviderName(provider.value);
      const newIssuer =
        typeof provider.issuer === 'function'
          ? provider.issuer(location, serverUrl ?? '')
          : provider.issuer;

      setIssuer(newIssuer ?? '');

      const newClientId =
        typeof provider.clientId === 'function'
          ? provider.clientId(location, serverUrl ?? '')
          : provider.clientId;

      setClientId(newClientId ?? '');

      const newclientSecret =
        typeof provider.clientSecret === 'function'
          ? provider.clientSecret(location, serverUrl ?? '')
          : provider.clientSecret;

      setClientSecret(newclientSecret ?? '');

      setClientIdRequired(provider.clientIdRequired ?? true);
      setClientIdDisabled(provider.clientIdDisabled ?? false);
      setClientSecretRequired(provider.clientSecretRequired ?? true);
      setClientSecretDisabled(provider.clientSecretDisabled ?? false);

      setTip(provider.tip ?? <Text />);

      setSubmitButtonDisabled(provider.submitButtonDisabled ?? false);

      setManualEndpoints(provider.manualEndpoints ?? false);
      setIssuerName(provider.issuerName ?? '');
      setAuthorizationEndpoint(provider.authorizationEndpoint ?? '');
      setTokenEndpoint(provider.tokenEndpoint ?? '');
      setUserinfoEndpoint(provider.userinfoEndpoint ?? '');
      setAuthMethod(provider.authMethod ?? 'openid');
    }
  };

  async function onSubmit() {
    if (loading) {
      return;
    }

    setLoading(true);

    const config: OpenIdConfig = {
      selectedProvider: providerName,
      discoveryURL: '',
      client_id: clientId ?? '',
      client_secret: clientSecret ?? '',
      server_hostname: serverUrl ?? '',
      roleMapping,
    };

    if (manualEndpoints) {
      config.issuer = {
        name: issuerName || defaultIssuerName(authorizationEndpoint),
        authorization_endpoint: authorizationEndpoint,
        token_endpoint: tokenEndpoint,
        userinfo_endpoint: userinfoEndpoint,
      };
      config.authMethod = authMethod;
    } else {
      config.discoveryURL = issuer ?? '';
      config.authMethod = authMethod;
    }

    await onSetOpenId(config);
    setLoading(false);
  }

  return (
    <>
      <OpenIdProviderSelector
        onProviderChange={handleProviderChange}
        defaultValue={providerName}
      />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          marginTop: 10,
          userSelect: 'none',
        }}
      >
        <Checkbox
          id="manual-endpoints-field"
          checked={manualEndpoints}
          onChange={() => setManualEndpoints(!manualEndpoints)}
        />
        <label htmlFor="manual-endpoints-field" style={{ userSelect: 'none' }}>
          <Trans>
            This provider doesn't support OIDC discovery (configure endpoints
            manually)
          </Trans>
        </label>
      </View>

      {!manualEndpoints && (
        <>
          <SpaceBetween
            direction="vertical"
            style={{ marginTop: 5, alignItems: 'stretch' }}
          >
            <FormField style={{ flex: 1 }}>
              {!submitButtonDisabled && (
                <View>
                  <ResponsiveInput
                    id="issuer-field"
                    type="text"
                    value={issuer}
                    placeholder="https://accounts.domain.tld/"
                    onChangeValue={newValue => setIssuer(newValue)}
                  />
                </View>
              )}
            </FormField>
          </SpaceBetween>
          <label
            htmlFor="issuer-field"
            style={{
              ...styles.verySmallText,
              color: theme.pageTextLight,
              minWidth: '150px',
              marginTop: 5,
              marginBottom: 10,
              maxWidth: '500px',
            }}
          >
            {!submitButtonDisabled && t('The OpenID provider URL.')}{' '}
          </label>{' '}
        </>
      )}

      {manualEndpoints && (
        <SpaceBetween
          direction="vertical"
          style={{ marginTop: 10, alignItems: 'stretch' }}
        >
          <FormField style={{ flex: 1 }}>
            <FormLabel
              title={t('Authorization endpoint')}
              htmlFor="authorization-endpoint-field"
            />
            <ResponsiveInput
              id="authorization-endpoint-field"
              type="text"
              value={authorizationEndpoint}
              placeholder="https://provider.tld/oauth/authorize"
              onChangeValue={setAuthorizationEndpoint}
              required
            />
          </FormField>
          <FormField style={{ flex: 1 }}>
            <FormLabel
              title={t('Token endpoint')}
              htmlFor="token-endpoint-field"
            />
            <ResponsiveInput
              id="token-endpoint-field"
              type="text"
              value={tokenEndpoint}
              placeholder="https://provider.tld/oauth/access_token"
              onChangeValue={setTokenEndpoint}
              required
            />
          </FormField>
          <FormField style={{ flex: 1 }}>
            <FormLabel
              title={t('Userinfo endpoint')}
              htmlFor="userinfo-endpoint-field"
            />
            <ResponsiveInput
              id="userinfo-endpoint-field"
              type="text"
              value={userinfoEndpoint}
              placeholder="https://provider.tld/oauth/userinfo"
              onChangeValue={setUserinfoEndpoint}
              required
            />
          </FormField>
          <FormField style={{ flex: 1 }}>
            <FormLabel
              title={t('Token response type')}
              htmlFor="auth-method-field"
            />
            <Select
              id="auth-method-field"
              options={[
                ['openid', t('OpenID Connect (returns an ID token)')],
                ['oauth2', t('OAuth 2.0 (no ID token, e.g. GitHub)')],
              ]}
              value={authMethod}
              onChange={setAuthMethod}
            />
          </FormField>
        </SpaceBetween>
      )}

      <Text
        style={{
          ...styles.verySmallText,
          color: theme.pageTextLight,
          marginTop: 5,
          marginBottom: 10,
          maxWidth: '500px',
        }}
      >
        {tip}
      </Text>

      <SpaceBetween direction="vertical" style={{ alignItems: 'stretch' }}>
        <FormField style={{ flex: 1 }}>
          <FormLabel title={t('Client ID')} htmlFor="clientid-field" />
          <ResponsiveInput
            type="text"
            id="clientid-field"
            value={clientId}
            disabled={clientIdDisabled}
            onChangeValue={newValue => setClientId(newValue)}
            required={clientIdRequired}
          />
          <label
            htmlFor="clientid-field"
            style={{
              ...styles.verySmallText,
              color: theme.pageTextLight,
            }}
          >
            <Trans>The Client ID generated by the OpenID provider.</Trans>
          </label>
        </FormField>
        <FormField style={{ flex: 1 }}>
          <FormLabel title={t('Client secret')} htmlFor="clientsecret-field" />
          <ResponsiveInput
            type="text"
            id="clientsecret-field"
            value={clientSecret}
            onChangeValue={newValue => setClientSecret(newValue)}
            disabled={clientSecretDisabled}
            required={clientSecretRequired}
          />
          <label
            htmlFor="clientsecret-field"
            style={{
              ...styles.verySmallText,
              color: theme.pageTextLight,
            }}
          >
            <Trans>
              The client secret associated with the ID generated by the OpenID
              provider.
            </Trans>
          </label>
        </FormField>

        {!submitButtonDisabled && (
          <RoleMappingEditor value={roleMapping} onChange={setRoleMapping} />
        )}

        <SpaceBetween style={{ justifyContent: 'flex-end' }}>
          {otherButtons}
          <ButtonWithLoading
            variant="primary"
            isLoading={loading}
            onPress={onSubmit}
            isDisabled={submitButtonDisabled}
            style={isNarrowWidth ? { padding: 10 } : undefined}
          >
            <Trans>OK</Trans>
          </ButtonWithLoading>
        </SpaceBetween>
      </SpaceBetween>
    </>
  );
}

const openIdProviders: (OpenIdProviderOption | typeof Menu.line)[] = [
  ...[
    {
      label: 'Google Accounts',
      value: 'google',
      issuer: 'https://accounts.google.com',
      clientIdRequired: true,
      clientSecretRequired: true,
      clientSecretDisabled: false,
      tip: (
        <Link
          variant="external"
          to="https://developers.google.com/identity/sign-in/web/sign-in"
        >
          <Trans>Integrating Google Sign-In into your web app</Trans>
        </Link>
      ),
    },
    {
      label: 'Passwordless.id',
      value: 'passwordless',
      issuer: 'https://api.passwordless.id',
      clientId: (location: Location, serverUrl: string) =>
        serverUrl
          ? serverUrl
          : window.location.href.replace(location.pathname, ''),
      clientIdRequired: true,
      clientSecretRequired: true,
      clientSecretDisabled: true,
      tip: (
        <Link variant="external" to="https://passwordless.id/">
          <Trans>Get started with passwordless.id</Trans>
        </Link>
      ),
    },
    {
      label: 'Microsoft Entra',
      value: 'microsoft',
      issuer: 'https://login.microsoftonline.com/{tenant-id}',
      clientIdRequired: true,
      clientSecretRequired: true,
      clientSecretDisabled: false,
      tip: (
        <Link
          variant="external"
          to="https://learn.microsoft.com/en-us/entra/identity-platform/v2-protocols-oidc"
        >
          <Trans>OpenID Connect on the Microsoft identity platform</Trans>
        </Link>
      ),
    },
    {
      label: 'Auth0',
      value: 'auth0',
      issuer: 'https://{domain.region}.auth0.com/',
      clientIdRequired: true,
      clientSecretRequired: true,
      clientSecretDisabled: false,
      tip: (
        <Text style={{ color: theme.warningText }}>
          <Trans>
            Note that the URL depends on your application domain and region.
          </Trans>{' '}
          <Link
            variant="external"
            to="https://auth0.com/docs/get-started/applications/application-settings"
          >
            <Trans>Auth0 application settings</Trans>
          </Link>
        </Text>
      ),
    },
    {
      label: 'Keycloak',
      value: 'keycloak',
      issuer: 'https://{domain}/realms/{realm}/',
      clientIdRequired: true,
      clientSecretRequired: true,
      clientSecretDisabled: false,
      tip: (
        <Text style={{ color: theme.warningText }}>
          <Trans>
            Note that the URL depends on your Keycloak domain and realm.
          </Trans>{' '}
          <Link
            variant="external"
            to="https://www.keycloak.org/docs/22.0.0/securing_apps/"
          >
            <Trans>Securing Applications with Keycloak</Trans>
          </Link>
        </Text>
      ),
    },
    {
      label: 'GitHub',
      value: 'github',
      clientIdRequired: true,
      clientSecretRequired: true,
      clientSecretDisabled: false,
      clientIdDisabled: false,
      manualEndpoints: true,
      issuerName: 'https://github.com',
      authorizationEndpoint: 'https://github.com/login/oauth/authorize',
      tokenEndpoint: 'https://github.com/login/oauth/access_token',
      userinfoEndpoint: 'https://api.github.com/user',
      authMethod: 'oauth2' as const,
      tip: (
        <Text>
          <Trans>
            GitHub doesn't support OIDC discovery, so the endpoints below are
            pre-filled with GitHub's OAuth URLs and the token response type is
            set to OAuth 2.0.
          </Trans>{' '}
          <Trans>
            Create an OAuth App in GitHub, then enter its Client ID and Client
            secret below.
          </Trans>{' '}
          <Text style={{ color: theme.warningText }}>
            <Trans>
              Register the callback URL "&lt;server&gt;/openid/callback" with
              the GitHub OAuth App.
            </Trans>
          </Text>{' '}
          <Link
            variant="external"
            to="https://actualbudget.org/docs/config/oauth-auth#manual-endpoint-configuration-non-discovery-providers"
            linkColor="muted"
          >
            <Trans>Learn more</Trans>
          </Link>
        </Text>
      ),
    },
    {
      label: 'authentik',
      value: 'authentik',
      issuer: 'https://{domain}/application/o/{provider-slug-name}/',
      clientIdRequired: true,
      clientSecretRequired: true,
      clientSecretDisabled: false,
      tip: (
        <Text style={{ color: theme.warningText }}>
          <Trans>
            Note that the URL depends on your authentik domain and provider slug
            name.
          </Trans>{' '}
          <Link
            variant="external"
            to="https://integrations.goauthentik.io/miscellaneous/actual-budget/"
          >
            <Trans>Configure OAuth2 provider</Trans>
          </Link>
        </Text>
      ),
    },
  ].sort((a, b) => a.label.localeCompare(b.label)),
  Menu.line,
  {
    label: 'Other',
    value: 'other',
    issuer: '',
    clientIdRequired: true,
    clientSecretRequired: true,
    clientSecretDisabled: false,
    tip: (
      <Text>
        <Trans>
          Use any OpenId provider of your preference.{' '}
          <Text style={{ color: theme.warningText }}>
            If your provider does not support discovery, check "This provider
            doesn't support OIDC discovery" above and configure its endpoints
            manually.
          </Text>
        </Trans>{' '}
        <Link
          variant="external"
          to="https://actualbudget.org/docs/"
          linkColor="muted"
        >
          <Trans>Learn more</Trans>
        </Link>
      </Text>
    ),
  },
];

function OpenIdProviderSelector({
  onProviderChange,
  defaultValue,
}: {
  onProviderChange: OnProviderChangeCallback;
  defaultValue: string;
}) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();

  const handleProviderChange = (newValue: string) => {
    const selectedProvider = openIdProviders.find(provider =>
      provider !== Menu.line ? provider.value === newValue : false,
    );
    if (selectedProvider && selectedProvider !== Menu.line) {
      onProviderChange(selectedProvider);
    }
  };

  return (
    <FormField style={{ flex: 1, marginTop: 20 }}>
      <FormLabel title={t('OpenID provider')} htmlFor="provider-selector" />
      <Select
        options={openIdProviders.map(provider =>
          provider === Menu.line ? Menu.line : [provider.value, provider.label],
        )}
        defaultLabel={t('Select Provider')}
        value={defaultValue}
        onChange={handleProviderChange}
        style={isNarrowWidth ? { padding: 10 } : undefined}
      />
    </FormField>
  );
}
