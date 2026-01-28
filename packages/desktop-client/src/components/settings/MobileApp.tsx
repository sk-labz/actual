import { useDispatch } from 'react-redux';
import { Trans } from 'react-i18next';

import { pushModal } from '@desktop-client/modals/modalsSlice';

import { useServerURL } from '../ServerContext';
import { Button } from '../common/Button2';
import { Text } from '../common/Text';
import { Setting } from './UI';

export function MobileAppSettings() {
  const dispatch = useDispatch();
  const serverURL = useServerURL();

  return (
    <Setting
      primaryAction={
        <Button
          isDisabled={!serverURL}
          onPress={() =>
            dispatch(pushModal({ modal: { name: 'mobile-connect' } }))
          }
        >
          <Trans>Connect Mobile App</Trans>
        </Button>
      }
    >
      <Text>
        <Text style={{ fontWeight: 600 }}>
          <Trans>Mobile App</Trans>
        </Text>{' '}
        <Trans>
          Connect your phone to this Actual Budget server by scanning a QR
          code. Open this on your desktop, then scan with the mobile app.
        </Trans>
      </Text>
    </Setting>
  );
}
