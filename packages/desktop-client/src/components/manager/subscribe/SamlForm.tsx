import { useEffect, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ButtonWithLoading } from '@actual-app/components/button';
import { baseInputStyle, ResponsiveInput } from '@actual-app/components/input';
import { Select } from '@actual-app/components/select';
import { SpaceBetween } from '@actual-app/components/space-between';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { css } from '@emotion/css';

import { send } from 'loot-core/platform/client/fetch';
import {
  type RoleMapping,
  type SamlProviderConfig,
  type SamlSpEndpoints,
} from 'loot-core/types/models';

import { DEFAULT_ROLE_MAPPING, RoleMappingEditor } from './RoleMappingEditor';

import {
  Checkbox,
  FormField,
  FormLabel,
} from '@desktop-client/components/forms';
import { useServerURL } from '@desktop-client/components/ServerContext';

export type SamlFormData = {
  displayName: string;
  config: SamlProviderConfig;
  roleMapping: RoleMapping;
};

type SamlFormProps = {
  onSetSaml: (data: SamlFormData) => Promise<void>;
  otherButtons?: ReactNode[];
  // When editing an existing provider, its id - used to fetch the SP
  // endpoints (ACS URL, entity ID, metadata URL) to show the admin.
  providerId?: string;
  initialData?: {
    displayName?: string;
    config?: Partial<SamlProviderConfig>;
    roleMapping?: RoleMapping;
  };
};

const SIGNATURE_ALGORITHMS: Array<['sha1' | 'sha256' | 'sha512', string]> = [
  ['sha256', 'SHA-256'],
  ['sha512', 'SHA-512'],
  ['sha1', 'SHA-1'],
];

export function SamlForm({
  onSetSaml,
  otherButtons,
  providerId,
  initialData,
}: SamlFormProps) {
  const { t } = useTranslation();
  const serverUrl = useServerURL();

  const [displayName, setDisplayName] = useState('SAML');
  const [entryPoint, setEntryPoint] = useState('');
  const [idpIssuer, setIdpIssuer] = useState('');
  const [cert, setCert] = useState('');
  const [signatureAlgorithm, setSignatureAlgorithm] = useState<
    'sha1' | 'sha256' | 'sha512'
  >('sha256');
  const [wantAssertionsSigned, setWantAssertionsSigned] = useState(true);
  const [roleMapping, setRoleMapping] =
    useState<RoleMapping>(DEFAULT_ROLE_MAPPING);
  const [loading, setLoading] = useState(false);
  const [endpoints, setEndpoints] = useState<SamlSpEndpoints | null>(null);

  useEffect(() => {
    if (initialData) {
      setDisplayName(initialData.displayName ?? 'SAML');
      const config = initialData.config;
      setEntryPoint(config?.entryPoint ?? '');
      setIdpIssuer(config?.idpIssuer ?? '');
      setCert(config?.cert ?? '');
      setSignatureAlgorithm(config?.signatureAlgorithm ?? 'sha256');
      setWantAssertionsSigned(config?.wantAssertionsSigned ?? true);
      setRoleMapping(initialData.roleMapping ?? DEFAULT_ROLE_MAPPING);
    }
  }, [initialData]);

  useEffect(() => {
    if (!providerId) {
      return;
    }
    send('get-saml-sp-endpoints', { id: providerId }).then(res => {
      if (res && 'endpoints' in res && res.endpoints) {
        setEndpoints(res.endpoints);
      }
    });
  }, [providerId]);

  async function onSubmit() {
    if (loading) {
      return;
    }

    setLoading(true);
    await onSetSaml({
      displayName,
      config: {
        displayName,
        entryPoint,
        idpIssuer: idpIssuer || undefined,
        cert,
        server_hostname: serverUrl ?? '',
        signatureAlgorithm,
        wantAssertionsSigned,
      },
      roleMapping,
    });
    setLoading(false);
  }

  return (
    <SpaceBetween direction="vertical" style={{ alignItems: 'stretch' }}>
      <FormField style={{ flex: 1 }}>
        <FormLabel
          title={t('Display name')}
          htmlFor="saml-display-name-field"
        />
        <ResponsiveInput
          id="saml-display-name-field"
          value={displayName}
          onChangeValue={setDisplayName}
          required
        />
        <Text style={{ ...styles.verySmallText, color: theme.pageTextLight }}>
          <Trans>Shown on the login screen's "Sign in with..." button.</Trans>
        </Text>
      </FormField>

      <FormField style={{ flex: 1 }}>
        <FormLabel
          title={t('IdP Single Sign-On URL')}
          htmlFor="saml-entry-point-field"
        />
        <ResponsiveInput
          id="saml-entry-point-field"
          value={entryPoint}
          placeholder="https://idp.example.com/sso/saml"
          onChangeValue={setEntryPoint}
          required
        />
      </FormField>

      <FormField style={{ flex: 1 }}>
        <FormLabel
          title={t('IdP Entity ID / Issuer (optional)')}
          htmlFor="saml-idp-issuer-field"
        />
        <ResponsiveInput
          id="saml-idp-issuer-field"
          value={idpIssuer}
          onChangeValue={setIdpIssuer}
        />
        <Text style={{ ...styles.verySmallText, color: theme.pageTextLight }}>
          <Trans>
            When set, the IdP's issuer on each response is verified against this
            value.
          </Trans>
        </Text>
      </FormField>

      <FormField style={{ flex: 1 }}>
        <FormLabel
          title={t('IdP Certificate (PEM)')}
          htmlFor="saml-cert-field"
        />
        <textarea
          id="saml-cert-field"
          value={cert}
          onChange={e => setCert(e.target.value)}
          rows={6}
          placeholder="-----BEGIN CERTIFICATE-----..."
          required
          className={css({
            ...baseInputStyle,
            width: '100%',
            fontFamily: 'monospace',
            fontSize: 12,
            resize: 'vertical',
          })}
        />
        <Text style={{ ...styles.verySmallText, color: theme.pageTextLight }}>
          <Trans>
            The IdP's signing certificate, used to validate SAML responses.
          </Trans>
        </Text>
      </FormField>

      <SpaceBetween style={{ alignItems: 'flex-start' }}>
        <FormField style={{ flex: 1 }}>
          <FormLabel
            title={t('Signature algorithm')}
            htmlFor="saml-signature-algorithm-field"
          />
          <Select
            id="saml-signature-algorithm-field"
            options={SIGNATURE_ALGORITHMS}
            value={signatureAlgorithm}
            onChange={setSignatureAlgorithm}
          />
        </FormField>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            userSelect: 'none',
            marginTop: 22,
          }}
        >
          <Checkbox
            id="want-assertions-signed-field"
            checked={wantAssertionsSigned}
            onChange={() => setWantAssertionsSigned(!wantAssertionsSigned)}
          />
          <label
            htmlFor="want-assertions-signed-field"
            style={{ userSelect: 'none' }}
          >
            <Trans>Require signed assertions</Trans>
          </label>
        </View>
      </SpaceBetween>

      {endpoints ? (
        <View style={{ gap: 4 }}>
          <FormLabel title={t('Service provider details')} />
          <Text style={{ ...styles.verySmallText, color: theme.pageTextLight }}>
            <Trans>Configure your IdP with these values:</Trans>
          </Text>
          <Text style={{ ...styles.verySmallText }}>
            <Trans>ACS URL / Reply URL:</Trans> {endpoints.acsUrl}
          </Text>
          <Text style={{ ...styles.verySmallText }}>
            <Trans>Entity ID / Identifier:</Trans> {endpoints.entityId}
          </Text>
          <Text style={{ ...styles.verySmallText }}>
            <Trans>Metadata URL:</Trans> {endpoints.metadataUrl}
          </Text>
        </View>
      ) : (
        <Text style={{ ...styles.verySmallText, color: theme.pageTextLight }}>
          <Trans>
            Save this provider to view its ACS URL, Entity ID, and metadata URL
            for configuring your IdP.
          </Trans>
        </Text>
      )}

      <RoleMappingEditor value={roleMapping} onChange={setRoleMapping} />

      <SpaceBetween style={{ justifyContent: 'flex-end' }}>
        {otherButtons}
        <ButtonWithLoading
          variant="primary"
          isLoading={loading}
          onPress={onSubmit}
        >
          <Trans>Save</Trans>
        </ButtonWithLoading>
      </SpaceBetween>
    </SpaceBetween>
  );
}
