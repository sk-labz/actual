import { useCallback, useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SpaceBetween } from '@actual-app/components/space-between';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { send } from 'loot-core/platform/client/fetch';
import { getSsoErrors } from 'loot-core/shared/errors';
import { type SsoProvider, type SsoProviderType } from 'loot-core/types/models';

import { Error as ErrorAlert } from '@desktop-client/components/alerts';
import {
  Modal,
  ModalCloseButton,
  ModalHeader,
} from '@desktop-client/components/common/Modal';
import { useRefreshLoginMethods } from '@desktop-client/components/ServerContext';
import { popModal, pushModal } from '@desktop-client/modals/modalsSlice';
import { useDispatch } from '@desktop-client/redux';

export function SsoProvidersModal() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const refreshLoginMethods = useRefreshLoginMethods();

  const [providers, setProviders] = useState<SsoProvider[]>([]);
  const [error, setError] = useState('');

  const loadProviders = useCallback(async () => {
    const res = await send('list-sso-providers');
    if ('error' in res) {
      setError(getSsoErrors(res.error));
      return;
    }
    setError('');
    setProviders(res.providers ?? []);
  }, []);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  function openProviderForm(type: SsoProviderType, provider?: SsoProvider) {
    dispatch(
      pushModal({
        modal: {
          name: 'sso-provider-form',
          options: {
            type,
            provider,
            onSave: async () => {
              await loadProviders();
              await refreshLoginMethods();
            },
          },
        },
      }),
    );
  }

  async function onToggleActive(provider: SsoProvider) {
    const res = await send('set-sso-provider-active', {
      id: provider.id,
      active: !provider.active,
    });
    if ('error' in res) {
      setError(getSsoErrors(res.error));
      return;
    }
    await loadProviders();
    await refreshLoginMethods();
  }

  async function onDelete(provider: SsoProvider) {
    const res = await send('delete-sso-provider', { id: provider.id });
    if ('error' in res) {
      setError(getSsoErrors(res.error));
      return;
    }
    await loadProviders();
    await refreshLoginMethods();
  }

  function openScimSettings(provider: SsoProvider) {
    dispatch(
      pushModal({ modal: { name: 'scim-settings', options: { provider } } }),
    );
  }

  return (
    <Modal name="sso-providers">
      {({ state: { close } }) => (
        <>
          <ModalHeader
            title={t('Single Sign-On providers')}
            rightContent={<ModalCloseButton onPress={close} />}
          />
          <View style={{ minWidth: 550 }}>
            <Text
              style={{
                ...styles.verySmallText,
                color: theme.pageTextLight,
                marginBottom: 10,
              }}
            >
              <Trans>
                Configure additional OpenID Connect or SAML 2.0 providers. Each
                active provider appears as a sign-in option on the login screen
                alongside the legacy OpenID configuration and password login.
              </Trans>
            </Text>

            {providers.length === 0 && (
              <Text
                style={{
                  ...styles.verySmallText,
                  color: theme.pageTextSubdued,
                  fontStyle: 'italic',
                  marginBottom: 10,
                }}
              >
                <Trans>No additional SSO providers configured.</Trans>
              </Text>
            )}

            {providers.map(provider => (
              <SpaceBetween
                key={provider.id}
                style={{
                  alignItems: 'center',
                  paddingBlock: 6,
                  borderBottom: '1px solid ' + theme.tableBorder,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text>{provider.displayName}</Text>
                  <Text
                    style={{
                      ...styles.verySmallText,
                      color: theme.pageTextLight,
                    }}
                  >
                    {provider.type === 'saml' ? t('SAML 2.0') : t('OIDC')} ·{' '}
                    {provider.active ? t('Active') : t('Inactive')}
                  </Text>
                </View>
                <Button onPress={() => onToggleActive(provider)}>
                  {provider.active ? (
                    <Trans>Disable</Trans>
                  ) : (
                    <Trans>Enable</Trans>
                  )}
                </Button>
                <Button
                  onPress={() => openProviderForm(provider.type, provider)}
                >
                  <Trans>Edit</Trans>
                </Button>
                <Button onPress={() => openScimSettings(provider)}>
                  <Trans>SCIM</Trans>
                </Button>
                <Button onPress={() => onDelete(provider)}>
                  <Trans>Remove</Trans>
                </Button>
              </SpaceBetween>
            ))}

            <SpaceBetween style={{ marginTop: 15, justifyContent: 'flex-end' }}>
              <Button onPress={() => openProviderForm('oidc')}>
                <Trans>Add OIDC provider</Trans>
              </Button>
              <Button onPress={() => openProviderForm('saml')}>
                <Trans>Add SAML provider</Trans>
              </Button>
              <Button variant="primary" onPress={() => dispatch(popModal())}>
                <Trans>Done</Trans>
              </Button>
            </SpaceBetween>

            {error && <ErrorAlert>{error}</ErrorAlert>}
          </View>
        </>
      )}
    </Modal>
  );
}
