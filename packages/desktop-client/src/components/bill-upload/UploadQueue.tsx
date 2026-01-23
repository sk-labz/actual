import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type PendingItem = {
  id: string;
  accountId: string;
  transaction: {
    amount: number;
    date: string;
    payee_name: string;
    notes: string;
  };
  createdAt: number;
};

type UploadQueueProps = {
  items: PendingItem[];
  onProcess: (item: PendingItem) => void;
};

export function UploadQueue({ items, onProcess }: UploadQueueProps) {
  const { t } = useTranslation();

  if (items.length === 0) return null;

  return (
    <View
      style={{
        backgroundColor: theme.tableBackground,
        border: `1px solid ${theme.tableBorder}`,
        borderRadius: 8,
        padding: 16,
        gap: 12,
      }}
    >
      <View
        style={{
          fontSize: 14,
          fontWeight: 600,
          color: theme.pageText,
        }}
      >
        <Trans>Pending Mobile Uploads</Trans>
        <View
          style={{
            display: 'inline',
            marginLeft: 8,
            fontSize: 12,
            fontWeight: 400,
            color: theme.pageTextSubdued,
          }}
        >
          ({items.length})
        </View>
      </View>

      {items.map(item => (
        <View
          key={item.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            backgroundColor: theme.tableRowBackgroundHover,
            borderRadius: 6,
          }}
        >
          <View style={{ gap: 2 }}>
            <View style={{ fontSize: 13, color: theme.pageText }}>
              {item.transaction.payee_name || t('Unknown payee')}
            </View>
            <View style={{ fontSize: 11, color: theme.pageTextSubdued }}>
              {item.transaction.date} &middot; $
              {(Math.abs(item.transaction.amount) / 100).toFixed(2)}
            </View>
          </View>
          <Button onPress={() => onProcess(item)}>
            <Trans>Review</Trans>
          </Button>
        </View>
      ))}
    </View>
  );
}
