import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { send } from 'loot-core/platform/client/fetch';
import { getSsoErrors } from 'loot-core/shared/errors';
import {
  type OpenIdConfig,
  type SamlProviderConfig,
} from 'loot-core/types/models';

import { Error as ErrorAlert } from '@desktop-client/components/alerts';
import {
  Modal,
  ModalCloseButton,
  ModalHeader,
} from '@desktop-client/components/common/Modal';
import { OpenIdForm } from '@desktop-client/components/manager/subscribe/OpenIdForm';
import {
  SamlForm,
  type SamlFormData,
} from '@desktop-client/components/manager/subscribe/SamlForm';
import {
  popModal,
  type Modal as ModalType,
} from '@desktop-client/modals/modalsSlice';
import { useDispatch } from '@desktop-client/redux';

type SsoProviderFormModalProps = Extract<
  ModalType,
  { name: 'sso-provider-form' }
>['options'];

// Best-effort human-readable name for an OIDC provider that hasn't been
// given a custom display name yet. Admins can rename providers later from
// the providers list.
function defaultOidcDisplayName(selectedProvider: string): string {
  if (!selectedProvider || selectedProvider === 'other') {
    return 'OpenID';
  }
  return selectedProvider.charAt(0).toUpperCase() + selectedProvider.slice(1);
}

export function SsoProviderFormModal({
  type,
  provider,
  onSave,
}: SsoProviderFormModalProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [error, setError] = useState('');

  async function onSetOpenId(config: OpenIdConfig) {
    const { roleMapping, ...providerConfig } = config;

    const res = await send('enable-sso-provider', {
      type: 'oidc',
      id: provider?.id,
      displayName:
        provider?.displayName ??
        defaultOidcDisplayName(providerConfig.selectedProvider),
      config: providerConfig,
      roleMapping,
      active: provider?.active ?? true,
    });

    if ('error' in res) {
      setError(getSsoErrors(res.error));
      return;
    }

    onSave?.();
    dispatch(popModal());
  }

  async function onSetSaml({ displayName, config, roleMapping }: SamlFormData) {
    const res = await send('enable-sso-provider', {
      type: 'saml',
      id: provider?.id,
      displayName,
      config,
      roleMapping,
      active: provider?.active ?? true,
    });

    if ('error' in res) {
      setError(getSsoErrors(res.error));
      return;
    }

    onSave?.();
    dispatch(popModal());
  }

  const cancelButton = (
    <Button key="cancel" variant="bare" onPress={() => dispatch(popModal())}>
      <Trans>Cancel</Trans>
    </Button>
  );

  return (
    <Modal name="sso-provider-form">
      {({ state: { close } }) => (
        <>
          <ModalHeader
            title={
              provider
                ? t('Edit SSO provider')
                : type === 'saml'
                  ? t('Add SAML provider')
                  : t('Add OIDC provider')
            }
            rightContent={<ModalCloseButton onPress={close} />}
          />
          <View style={{ minWidth: 550 }}>
            {type === 'saml' ? (
              <SamlForm
                providerId={provider?.id}
                initialData={
                  provider
                    ? {
                        displayName: provider.displayName,
                        config: provider.config as SamlProviderConfig,
                        roleMapping: provider.roleMapping,
                      }
                    : undefined
                }
                onSetSaml={onSetSaml}
                otherButtons={[cancelButton]}
              />
            ) : (
              <>
                <Text
                  style={{
                    ...styles.verySmallText,
                    color: theme.pageTextLight,
                    marginBottom: 10,
                  }}
                >
                  <Trans>
                    The display name shown on the login screen is taken from the
                    OpenID provider you select below; choose "Other" to set a
                    custom one after saving.
                  </Trans>
                </Text>
                <OpenIdForm
                  openIdData={
                    provider
                      ? {
                          selectedProvider: 'other',
                          ...(provider.config as OpenIdConfig),
                          roleMapping: provider.roleMapping,
                        }
                      : undefined
                  }
                  onSetOpenId={onSetOpenId}
                  otherButtons={[cancelButton]}
                />
              </>
            )}
            {error && <ErrorAlert>{error}</ErrorAlert>}
          </View>
        </>
      )}
    </Modal>
  );
}
