import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';

import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { View } from '@actual-app/components/view';

import {
  Modal,
  ModalCloseButton,
  ModalHeader,
} from '@desktop-client/components/common/Modal';
import { useServerURL } from '@desktop-client/components/ServerContext';
import { Button } from '@desktop-client/components/common/Button2';
import { useMetadataPref } from '@desktop-client/hooks/useMetadataPref';

export function MobileConnectModal() {
  const { t } = useTranslation();
  const serverURL = useServerURL();
  const [budgetId] = useMetadataPref('id');

  const [password, setPassword] = useState('');
  const [showQR, setShowQR] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const qrPayload = JSON.stringify({
    url: serverURL,
    password,
    fileId: budgetId || '',
  });

  function handleGenerate() {
    if (password.trim() === '') return;
    setShowQR(true);
  }

  function handleReset() {
    setShowQR(false);
    setPassword('');
  }

  return (
    <Modal name="mobile-connect">
      {({ state: { close } }) => (
        <>
          <ModalHeader
            title={t('Connect Mobile App')}
            rightContent={<ModalCloseButton onPress={close} />}
          />
          <View style={{ padding: 20, gap: 16 }}>
            {!showQR ? (
              <>
                <Text>
                  <Trans>
                    Enter your server password to generate a QR code. Scan it
                    with the Actual Mobile app to connect.
                  </Trans>
                </Text>

                <View style={{ gap: 8 }}>
                  <Text style={{ fontWeight: 600, fontSize: 13 }}>
                    <Trans>Server URL</Trans>
                  </Text>
                  <Input
                    value={serverURL || ''}
                    disabled
                    style={{ backgroundColor: '#f0f0f0' }}
                  />
                </View>

                <View style={{ gap: 8 }}>
                  <Text style={{ fontWeight: 600, fontSize: 13 }}>
                    <Trans>Budget File ID</Trans>
                  </Text>
                  <Input
                    value={budgetId || 'No budget open'}
                    disabled
                    style={{ backgroundColor: '#f0f0f0' }}
                  />
                </View>

                <View style={{ gap: 8 }}>
                  <Text style={{ fontWeight: 600, fontSize: 13 }}>
                    <Trans>Server Password</Trans>
                  </Text>
                  <View style={{ display: 'flex', flexDirection: 'row', gap: 8 }}>
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={e =>
                        setPassword((e.target as HTMLInputElement).value)
                      }
                      placeholder={t('Enter your server password')}
                      style={{ flex: 1 }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleGenerate();
                      }}
                    />
                    <Button onPress={() => setShowPassword(!showPassword)}>
                      {showPassword ? t('Hide') : t('Show')}
                    </Button>
                  </View>
                </View>

                <View style={{ marginTop: 8 }}>
                  <Button
                    variant="primary"
                    isDisabled={!password.trim() || !serverURL}
                    onPress={handleGenerate}
                  >
                    <Trans>Generate QR Code</Trans>
                  </Button>
                </View>
              </>
            ) : (
              <View style={{ alignItems: 'center', gap: 16 }}>
                <Text>
                  <Trans>
                    Scan this QR code with the Actual Mobile app to connect.
                  </Trans>
                </Text>

                <View
                  style={{
                    padding: 16,
                    backgroundColor: 'white',
                    borderRadius: 8,
                    border: '1px solid #e0e0e0',
                  }}
                >
                  <QRCodeSVG value={qrPayload} size={200} level="M" />
                </View>

                <Text style={{ fontSize: 12, color: '#666', textAlign: 'center' }}>
                  <Trans>
                    This QR code contains your server URL, password, and budget
                    file ID. Keep it private.
                  </Trans>
                </Text>

                <Button onPress={handleReset}>
                  <Trans>Generate New Code</Trans>
                </Button>
              </View>
            )}
          </View>
        </>
      )}
    </Modal>
  );
}
