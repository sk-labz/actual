import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { type Widget } from 'loot-core/types/models';

type WidgetConfigModalProps = {
  widget: Widget;
  onSave: (meta: Widget['meta']) => void;
  onClose: () => void;
};

export function WidgetConfigModal({
  widget,
  onSave,
  onClose,
}: WidgetConfigModalProps) {
  const { t } = useTranslation();
  const [meta, setMeta] = useState<Record<string, unknown>>(
    (widget.meta as Record<string, unknown>) || {},
  );

  const handleSave = () => {
    onSave(meta as Widget['meta']);
    onClose();
  };

  return (
    <View
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
      }}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <View
        style={{
          backgroundColor: theme.modalBackground,
          borderRadius: 8,
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
          minWidth: 320,
          maxWidth: 400,
          padding: 0,
        }}
      >
        {/* Header */}
        <View
          style={{
            padding: '16px 20px',
            borderBottom: `1px solid ${theme.tableBorder}`,
            fontSize: 16,
            fontWeight: 600,
            color: theme.pageText,
          }}
        >
          {t('Configure Widget')}
        </View>

        {/* Body */}
        <View style={{ padding: 20, gap: 16 }}>
          <View style={{ gap: 4 }}>
            <label
              style={{
                fontSize: 13,
                fontWeight: 500,
                color: theme.pageText,
              }}
            >
              <Trans>Name</Trans>
            </label>
            <Input
              value={(meta.name as string) || ''}
              onChangeValue={value => setMeta({ ...meta, name: value })}
              placeholder={t('Widget name')}
            />
          </View>

          {widget.type === 'recent-transactions' && (
            <View style={{ gap: 4 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  color: theme.pageText,
                }}
              >
                <Trans>Number of transactions</Trans>
              </label>
              <Input
                value={String((meta.count as number) || 10)}
                onChangeValue={value =>
                  setMeta({ ...meta, count: parseInt(value, 10) || 10 })
                }
                placeholder="10"
              />
            </View>
          )}

          {widget.type === 'spending-by-category' && (
            <View style={{ gap: 4 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  color: theme.pageText,
                }}
              >
                <Trans>Chart type</Trans>
              </label>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  variant={
                    (meta.chartType as string) !== 'pie' ? 'primary' : 'bare'
                  }
                  onPress={() => setMeta({ ...meta, chartType: 'bar' })}
                >
                  <Trans>Bar</Trans>
                </Button>
                <Button
                  variant={
                    (meta.chartType as string) === 'pie' ? 'primary' : 'bare'
                  }
                  onPress={() => setMeta({ ...meta, chartType: 'pie' })}
                >
                  <Trans>Pie</Trans>
                </Button>
              </View>
            </View>
          )}

          {widget.type === 'net-worth-summary' && (
            <View style={{ gap: 4 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 500,
                  color: theme.pageText,
                }}
              >
                <Trans>Sparkline months</Trans>
              </label>
              <Input
                value={String((meta.sparklineMonths as number) || 6)}
                onChangeValue={value =>
                  setMeta({
                    ...meta,
                    sparklineMonths: parseInt(value, 10) || 6,
                  })
                }
                placeholder="6"
              />
            </View>
          )}

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'flex-end',
              gap: 8,
              marginTop: 8,
            }}
          >
            <Button onPress={onClose}>
              <Trans>Cancel</Trans>
            </Button>
            <Button variant="primary" onPress={handleSave}>
              <Trans>Save</Trans>
            </Button>
          </View>
        </View>
      </View>
    </View>
  );
}
