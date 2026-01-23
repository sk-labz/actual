import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

import { type SpendingByCategoryWidget as SpendingByCategoryWidgetType } from 'loot-core/types/models';

import {
  useSpendingByCategoryData,
  type CategorySpending,
} from '@desktop-client/components/custom-dashboard/hooks/useWidgetData';
import { WidgetCard } from '@desktop-client/components/custom-dashboard/WidgetCard';
import { PrivacyFilter } from '@desktop-client/components/PrivacyFilter';
import { useFormat } from '@desktop-client/hooks/useFormat';

type SpendingByCategoryWidgetProps = {
  isEditing?: boolean;
  meta?: SpendingByCategoryWidgetType['meta'];
  onRemove?: () => void;
  onConfigure?: () => void;
};

export function SpendingByCategoryWidget({
  isEditing,
  meta,
  onRemove,
  onConfigure,
}: SpendingByCategoryWidgetProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const chartType = meta?.chartType || 'bar';
  const limit = meta?.limit || 8;
  const data = useSpendingByCategoryData(meta?.month, limit);

  const title = meta?.name || t('Spending by Category');

  return (
    <WidgetCard
      title={title}
      isEditing={isEditing}
      onRemove={onRemove}
      onConfigure={onConfigure}
    >
      {data ? (
        <View style={{ flex: 1 }}>
          {data.categories.length === 0 ? (
            <View
              style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                color: theme.pageTextSubdued,
                fontSize: 13,
              }}
            >
              <Trans>No spending data for this month</Trans>
            </View>
          ) : chartType === 'pie' ? (
            <PieChartView categories={data.categories} />
          ) : (
            <BarChartView categories={data.categories} />
          )}
          {data.categories.length > 0 && (
            <PrivacyFilter>
              <View
                style={{
                  fontSize: 12,
                  color: theme.pageTextSubdued,
                  textAlign: 'center',
                  marginTop: 4,
                }}
              >
                <Trans>Total</Trans>:{' '}
                {format(data.total, 'financial-with-sign')}
              </View>
            </PrivacyFilter>
          )}
        </View>
      ) : (
        <LoadingState />
      )}
    </WidgetCard>
  );
}

function PieChartView({ categories }: { categories: CategorySpending[] }) {
  return (
    <View style={{ flex: 1, minHeight: 120 }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={categories}
            dataKey="amount"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius="80%"
            innerRadius="50%"
            isAnimationActive={false}
          >
            {categories.map(entry => (
              <Cell key={entry.id} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: number) => [`$${(value / 100).toFixed(2)}`, '']}
          />
        </PieChart>
      </ResponsiveContainer>
    </View>
  );
}

function BarChartView({ categories }: { categories: CategorySpending[] }) {
  const format = useFormat();
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      {categories.slice(0, 6).map(cat => (
        <View
          key={cat.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginBottom: 4,
            gap: 8,
          }}
        >
          <View
            style={{
              width: 80,
              fontSize: 11,
              color: theme.pageText,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {cat.name}
          </View>
          <View style={{ flex: 1, position: 'relative', height: 16 }}>
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                bottom: 0,
                right: 0,
                backgroundColor: theme.tableBorder,
                borderRadius: 3,
              }}
            />
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                bottom: 0,
                width: `${Math.min((cat.amount / categories[0].amount) * 100, 100)}%`,
                backgroundColor: cat.color,
                borderRadius: 3,
                transition: 'width 0.3s ease',
              }}
            />
          </View>
          <PrivacyFilter>
            <View
              style={{
                width: 60,
                fontSize: 11,
                color: theme.pageTextSubdued,
                textAlign: 'right',
                flexShrink: 0,
              }}
            >
              {format(cat.amount, 'financial')}
            </View>
          </PrivacyFilter>
        </View>
      ))}
    </View>
  );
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
