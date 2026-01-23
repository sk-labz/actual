import React, { useCallback, useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { QRCodeSVG } from 'qrcode.react';

import { type AccountEntity } from 'loot-core/types/models';

import { type useBillUploadApi } from './useBillUploadApi';

type QRCodePanelProps = {
  api: ReturnType<typeof useBillUploadApi>;
  accounts: AccountEntity[];
};

export function QRCodePanel({ api, accounts }: QRCodePanelProps) {
  const { t } = useTranslation();
  const [tunnelUrl, setTunnelUrl] = useState<string | null>(null);
  const [uploadToken, setUploadToken] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check tunnel status on mount
  useEffect(() => {
    api
      .getTunnelStatus()
      .then(data => {
        if (data?.data?.running && data?.data?.url) {
          setTunnelUrl(data.data.url);
        }
      })
      .catch(() => {
        // Tunnel status not available
      });
  }, [api]);

  const handleStart = useCallback(async () => {
    setIsStarting(true);
    setError(null);

    try {
      // Start tunnel
      const tunnelData = await api.startTunnel();
      if (tunnelData?.data?.tunnelUrl) {
        setTunnelUrl(tunnelData.data.tunnelUrl);
      } else {
        throw new Error('No tunnel URL returned');
      }

      // Generate upload token with accounts info
      const openAccounts = accounts
        .filter(a => !a.closed && !a.tombstone)
        .map(a => ({ id: a.id, name: a.name }));

      const tokenData = await api.generateUploadToken(openAccounts);
      if (tokenData?.data?.uploadToken) {
        setUploadToken(tokenData.data.uploadToken);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to start tunnel');
      setTunnelUrl(null);
      setUploadToken(null);
    } finally {
      setIsStarting(false);
    }
  }, [api, accounts]);

  const handleStop = useCallback(async () => {
    try {
      await api.stopTunnel();
    } catch {
      // Ignore
    }
    setTunnelUrl(null);
    setUploadToken(null);
    setError(null);
  }, [api]);

  const handleRefreshToken = useCallback(async () => {
    try {
      const openAccounts = accounts
        .filter(a => !a.closed && !a.tombstone)
        .map(a => ({ id: a.id, name: a.name }));

      const tokenData = await api.generateUploadToken(openAccounts);
      if (tokenData?.data?.uploadToken) {
        setUploadToken(tokenData.data.uploadToken);
      }
    } catch {
      // Ignore
    }
  }, [api, accounts]);

  const mobileUrl =
    tunnelUrl && uploadToken
      ? `${tunnelUrl}/bill-upload/mobile?uploadToken=${uploadToken}`
      : null;

  return (
    <View
      style={{
        backgroundColor: theme.tableBackground,
        border: `1px solid ${theme.tableBorder}`,
        borderRadius: 8,
        padding: 20,
        gap: 16,
      }}
    >
      <View
        style={{
          fontSize: 16,
          fontWeight: 600,
          color: theme.pageText,
        }}
      >
        <Trans>Mobile Upload</Trans>
      </View>

      {!tunnelUrl ? (
        <View style={{ gap: 12 }}>
          <View style={{ fontSize: 13, color: theme.pageTextSubdued }}>
            <Trans>
              Start a secure tunnel to upload bills from your phone. Scan the QR
              code with your mobile camera to open the upload page.
            </Trans>
          </View>
          {error && (
            <View style={{ fontSize: 13, color: theme.errorText }}>
              {error}
            </View>
          )}
          <Button
            variant="primary"
            isDisabled={isStarting}
            onPress={handleStart}
          >
            {isStarting ? (
              <Trans>Starting Tunnel...</Trans>
            ) : (
              <Trans>Enable Mobile Upload</Trans>
            )}
          </Button>
        </View>
      ) : (
        <View style={{ gap: 16, alignItems: 'center' }}>
          {mobileUrl ? (
            <>
              <View
                style={{
                  padding: 12,
                  backgroundColor: 'white',
                  borderRadius: 8,
                }}
              >
                <QRCodeSVG value={mobileUrl} size={180} level="M" />
              </View>
              <View
                style={{
                  fontSize: 12,
                  color: theme.pageTextSubdued,
                  textAlign: 'center',
                  wordBreak: 'break-all',
                  maxWidth: 240,
                }}
              >
                {t('Scan QR code or visit:')}{' '}
                <a
                  href={mobileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: theme.formInputBorderSelected }}
                >
                  {tunnelUrl}
                </a>
              </View>
              <View
                style={{
                  fontSize: 11,
                  color: theme.pageTextSubdued,
                  textAlign: 'center',
                }}
              >
                <Trans>Token expires in 15 minutes</Trans>
              </View>
            </>
          ) : (
            <View style={{ fontSize: 13, color: theme.pageTextSubdued }}>
              <Trans>Generating upload token...</Trans>
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button onPress={handleRefreshToken}>
              <Trans>Refresh Token</Trans>
            </Button>
            <Button onPress={handleStop}>
              <Trans>Stop Tunnel</Trans>
            </Button>
          </View>
        </View>
      )}
    </View>
  );
}
