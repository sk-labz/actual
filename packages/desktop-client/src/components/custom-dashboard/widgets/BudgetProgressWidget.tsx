import React from 'react';
import { useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { type BudgetProgressWidget as BudgetProgressWidgetType } from 'loot-core/types/models';

import { useBudgetProgressData } from '@desktop-client/components/custom-dashboard/hooks/useWidgetData';
import { WidgetCard } from '@desktop-client/components/custom-dashboard/WidgetCard';
import { PrivacyFilter } from '@desktop-client/components/PrivacyFilter';
import { useFormat } from '@desktop-client/hooks/useFormat';

type BudgetProgressWidgetProps = {
  isEditing?: boolean;
  meta?: BudgetProgressWidgetType['meta'];
  onRemove?: () => void;
  onConfigure?: () => void;
};

export function BudgetProgressWidget({
  isEditing,
  meta,
  onRemove,
  onConfigure,
}: BudgetProgressWidgetProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const data = useBudgetProgressData(meta?.month);

  const title = meta?.name || t('Budget Progress');

  return (
    <WidgetCard
      title={title}
      isEditing={isEditing}
      onRemove={onRemove}
      onConfigure={onConfigure}
    >
      {data ? (
        <View style={{ flex: 1 }}>
          {/* Overall progress */}
          <View style={{ marginBottom: 12 }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                marginBottom: 4,
              }}
            >
              <PrivacyFilter>
                <View style={{ fontSize: 13, color: theme.pageText }}>
                  {format(data.totalSpent, 'financial')} {t('of')}{' '}
                  {format(data.totalBudgeted, 'financial')}
                </View>
              </PrivacyFilter>
              <View
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: getProgressColor(data.percentUsed),
                }}
              >
                {Math.round(data.percentUsed)}%
              </View>
            </View>
            <ProgressBar
              percent={data.percentUsed}
              color={getProgressColor(data.percentUsed)}
              height={10}
            />
            <PrivacyFilter>
              <View
                style={{
                  fontSize: 11,
                  color: theme.pageTextSubdued,
                  marginTop: 4,
                }}
              >
                {data.remaining >= 0
                  ? t('{{amount}} remaining', {
                      amount: format(data.remaining, 'financial'),
                    })
                  : t('{{amount}} over budget', {
                      amount: format(Math.abs(data.remaining), 'financial'),
                    })}
              </View>
            </PrivacyFilter>
          </View>

          {/* Category breakdown */}
          {meta?.showCategories !== false && data.categories.length > 0 && (
            <View style={{ flex: 1, overflow: 'hidden' }}>
              {data.categories.map(cat => (
                <View key={cat.id} style={{ marginBottom: 6 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      marginBottom: 2,
                    }}
                  >
                    <View
                      style={{
                        fontSize: 11,
                        color: theme.pageText,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: '60%',
                      }}
                    >
                      {cat.name}
                    </View>
                    <View
                      style={{
                        fontSize: 11,
                        color: getProgressColor(cat.percentUsed),
                      }}
                    >
                      {Math.round(cat.percentUsed)}%
                    </View>
                  </View>
                  <ProgressBar
                    percent={cat.percentUsed}
                    color={getProgressColor(cat.percentUsed)}
                    height={6}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      ) : (
        <LoadingState />
      )}
    </WidgetCard>
  );
}

function ProgressBar({
  percent,
  color,
  height = 8,
}: {
  percent: number;
  color: string;
  height?: number;
}) {
  return (
    <View
      style={{
        height,
        backgroundColor: theme.tableBorder,
        borderRadius: height / 2,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${Math.min(percent, 100)}%`,
          backgroundColor: color,
          borderRadius: height / 2,
          transition: 'width 0.3s ease',
        }}
      />
    </View>
  );
}

function getProgressColor(percent: number): string {
  if (percent > 100) return theme.errorText;
  if (percent > 80) return theme.warningText;
  return theme.noticeTextLight;
}

function LoadingState() {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        color: theme.pageTextSubdued,
      }}
    >
      Loading...
    </View>
  );
}
