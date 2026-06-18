import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { ResponsiveInput } from '@actual-app/components/input';
import { SpaceBetween } from '@actual-app/components/space-between';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { send } from 'loot-core/platform/client/fetch';
import { getSsoErrors } from 'loot-core/shared/errors';
import { type ScimToken } from 'loot-core/types/models';

import { Error as ErrorAlert } from '@desktop-client/components/alerts';
import {
  Modal,
  ModalCloseButton,
  ModalHeader,
} from '@desktop-client/components/common/Modal';
import { useServerURL } from '@desktop-client/components/ServerContext';
import {
  popModal,
  type Modal as ModalType,
} from '@desktop-client/modals/modalsSlice';
import { addNotification } from '@desktop-client/notifications/notificationsSlice';
import { useDispatch } from '@desktop-client/redux';

type ScimSettingsModalProps = Extract<
  ModalType,
  { name: 'scim-settings' }
>['options'];

function formatTimestamp(seconds: number | null): string {
  if (!seconds) {
    return '';
  }
  return new Date(seconds * 1000).toLocaleString();
}

export function ScimSettingsModal({ provider }: ScimSettingsModalProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const serverUrl = useServerURL();

  const [tokens, setTokens] = useState<ScimToken[]>([]);
  const [tokenName, setTokenName] = useState('');
  const [newToken, setNewToken] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadTokens = useCallback(async () => {
    const res = await send('list-scim-tokens', { providerId: provider.id });
    if ('error' in res) {
      setError(getSsoErrors(res.error));
      return;
    }
    setError('');
    setTokens(res.tokens ?? []);
  }, [provider.id]);

  useEffect(() => {
    loadTokens();
  }, [loadTokens]);

  async function onCreate() {
    const res = await send('create-scim-token', {
      providerId: provider.id,
      displayName: tokenName || undefined,
    });

    if ('error' in res) {
      setError(getSsoErrors(res.error));
      return;
    }

    setNewToken(res.token.token);
    setTokenName('');
    await loadTokens();
  }

  async function onRevoke(id: string) {
    const res = await send('revoke-scim-token', { id });
    if ('error' in res) {
      setError(getSsoErrors(res.error));
      return;
    }
    await loadTokens();
  }

  async function copy(value: string) {
    await navigator.clipboard.writeText(value);
    dispatch(
      addNotification({
        notification: { type: 'message', message: t('Copied to clipboard') },
      }),
    );
  }

  const baseUrl = serverUrl ? `${serverUrl}/scim/v2` : '';

  return (
    <Modal name="scim-settings">
      {({ state: { close } }) => (
        <>
          <ModalHeader
            title={t('SCIM provisioning — {{name}}', {
              name: provider.displayName,
            })}
            rightContent={<ModalCloseButton onPress={close} />}
          />
          <View style={{ minWidth: 550, gap: 10 }}>
            <Text
              style={{ ...styles.verySmallText, color: theme.pageTextLight }}
            >
              <Trans>
                Lets your identity provider create, update, deactivate, and
                group-manage users automatically via SCIM 2.0. Your server must
                have SCIM enabled (`ACTUAL_SCIM_ENABLED=true`) for these tokens
                to work.
              </Trans>
            </Text>

            <FormFieldRow label={t('SCIM base URL')}>
              <ResponsiveInput value={baseUrl} readOnly style={{ flex: 1 }} />
              <Button onPress={() => copy(baseUrl)}>
                <Trans>Copy</Trans>
              </Button>
            </FormFieldRow>

            {newToken && (
              <View
                style={{
                  padding: 10,
                  borderRadius: 4,
                  border: '1px solid ' + theme.warningBorder,
                  backgroundColor: theme.warningBackground,
                }}
              >
                <Text
                  style={{
                    ...styles.verySmallText,
                    color: theme.warningTextDark,
                  }}
                >
                  <Trans>
                    Copy this token now — it will not be shown again.
                  </Trans>
                </Text>
                <SpaceBetween style={{ marginTop: 5 }}>
                  <ResponsiveInput
                    value={newToken}
                    readOnly
                    style={{ flex: 1, fontFamily: 'monospace' }}
                  />
                  <Button onPress={() => copy(newToken)}>
                    <Trans>Copy</Trans>
                  </Button>
                </SpaceBetween>
              </View>
            )}

            <SpaceBetween>
              <ResponsiveInput
                placeholder={t('Token name (optional)')}
                value={tokenName}
                onChangeValue={setTokenName}
                style={{ flex: 1 }}
              />
              <Button variant="primary" onPress={onCreate}>
                <Trans>Generate token</Trans>
              </Button>
            </SpaceBetween>

            {tokens.length > 0 && (
              <View>
                {tokens.map(token => (
                  <SpaceBetween
                    key={token.id}
                    style={{
                      alignItems: 'center',
                      paddingBlock: 6,
                      borderBottom: '1px solid ' + theme.tableBorder,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text>{token.displayName || t('(unnamed token)')}</Text>
                      <Text
                        style={{
                          ...styles.verySmallText,
                          color: theme.pageTextLight,
                        }}
                      >
                        {token.lastUsedAt
                          ? t('Last used {{when}}', {
                              when: formatTimestamp(token.lastUsedAt),
                            })
                          : t('Never used')}
                      </Text>
                    </View>
                    <Button onPress={() => onRevoke(token.id)}>
                      <Trans>Revoke</Trans>
                    </Button>
                  </SpaceBetween>
                ))}
              </View>
            )}

            {error && <ErrorAlert>{error}</ErrorAlert>}

            <SpaceBetween style={{ justifyContent: 'flex-end' }}>
              <Button variant="primary" onPress={() => dispatch(popModal())}>
                <Trans>Done</Trans>
              </Button>
            </SpaceBetween>
          </View>
        </>
      )}
    </Modal>
  );
}

function FormFieldRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ ...styles.verySmallText, color: theme.pageTextLight }}>
        {label}
      </Text>
      <SpaceBetween>{children}</SpaceBetween>
    </View>
  );
}
