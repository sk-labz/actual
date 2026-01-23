import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { type AccountEntity } from 'loot-core/types/models';

export type ExtractedData = {
  amount: string;
  date: string;
  payee_name: string;
  notes: string;
  confidence: number;
};

type ExtractionResultsProps = {
  data: ExtractedData;
  accounts: AccountEntity[];
  selectedAccountId: string;
  onDataChange: (data: ExtractedData) => void;
  onAccountChange: (accountId: string) => void;
  onSave: () => void;
  onCancel: () => void;
  isSaving: boolean;
};

export function ExtractionResults({
  data,
  accounts,
  selectedAccountId,
  onDataChange,
  onAccountChange,
  onSave,
  onCancel,
  isSaving,
}: ExtractionResultsProps) {
  const { t } = useTranslation();

  return (
    <View
      style={{
        backgroundColor: theme.tableBackground,
        border: `1px solid ${theme.tableBorder}`,
        borderRadius: 8,
        padding: 20,
        gap: 14,
      }}
    >
      <View
        style={{
          fontSize: 16,
          fontWeight: 600,
          color: theme.pageText,
          marginBottom: 4,
        }}
      >
        <Trans>Extracted Details</Trans>
        {data.confidence > 0 && (
          <View
            style={{
              display: 'inline',
              fontSize: 12,
              color: theme.pageTextSubdued,
              marginLeft: 8,
            }}
          >
            ({Math.round(data.confidence * 100)}% {t('confidence')})
          </View>
        )}
      </View>

      <Field label={t('Amount')}>
        <Input
          value={data.amount}
          onChangeValue={value => onDataChange({ ...data, amount: value })}
          placeholder="0.00"
        />
      </Field>

      <Field label={t('Date')}>
        <Input
          value={data.date}
          onChangeValue={value => onDataChange({ ...data, date: value })}
          placeholder="YYYY-MM-DD"
        />
      </Field>

      <Field label={t('Payee / Vendor')}>
        <Input
          value={data.payee_name}
          onChangeValue={value => onDataChange({ ...data, payee_name: value })}
          placeholder={t('Vendor name')}
        />
      </Field>

      <Field label={t('Notes')}>
        <Input
          value={data.notes}
          onChangeValue={value => onDataChange({ ...data, notes: value })}
          placeholder={t('Additional notes')}
        />
      </Field>

      <Field label={t('Account')}>
        <select
          value={selectedAccountId}
          onChange={e => onAccountChange(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 12px',
            border: `1px solid ${theme.tableBorder}`,
            borderRadius: 4,
            fontSize: 14,
            backgroundColor: theme.tableBackground,
            color: theme.pageText,
          }}
        >
          <option value="">{t('Select account...')}</option>
          {accounts
            .filter(a => !a.closed && !a.tombstone)
            .map(account => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
        </select>
      </Field>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'flex-end',
          gap: 8,
          marginTop: 8,
        }}
      >
        <Button onPress={onCancel} isDisabled={isSaving}>
          <Trans>Cancel</Trans>
        </Button>
        <Button
          variant="primary"
          onPress={onSave}
          isDisabled={
            isSaving || !selectedAccountId || !data.amount || !data.date
          }
        >
          {isSaving ? (
            <Trans>Saving...</Trans>
          ) : (
            <Trans>Save Transaction</Trans>
          )}
        </Button>
      </View>
    </View>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 4 }}>
      <View
        style={{
          fontSize: 13,
          fontWeight: 500,
          color: theme.pageTextSubdued,
        }}
      >
        {label}
      </View>
      {children}
    </View>
  );
}
