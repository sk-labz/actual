import React from 'react';
import { useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

import { type NetWorthSummaryWidget as NetWorthSummaryWidgetType } from 'loot-core/types/models';

import { useNetWorthSummaryData } from '@desktop-client/components/custom-dashboard/hooks/useWidgetData';
import { WidgetCard } from '@desktop-client/components/custom-dashboard/WidgetCard';
import { PrivacyFilter } from '@desktop-client/components/PrivacyFilter';
import { useFormat } from '@desktop-client/hooks/useFormat';

type NetWorthSummaryWidgetProps = {
  isEditing?: boolean;
  meta?: NetWorthSummaryWidgetType['meta'];
  onRemove?: () => void;
  onConfigure?: () => void;
};

export function NetWorthSummaryWidget({
  isEditing,
  meta,
  onRemove,
  onConfigure,
}: NetWorthSummaryWidgetProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const sparklineMonths = meta?.sparklineMonths || 6;
  const data = useNetWorthSummaryData(sparklineMonths);

  const title = meta?.name || t('Net Worth');

  return (
    <WidgetCard
      title={title}
      isEditing={isEditing}
      onRemove={onRemove}
      onConfigure={onConfigure}
    >
      {data ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <PrivacyFilter>
            <View
              style={{
                fontSize: 28,
                fontWeight: 700,
                color:
                  data.netWorth >= 0 ? theme.noticeTextLight : theme.errorText,
                marginBottom: 4,
              }}
            >
              {format(data.netWorth, 'financial')}
            </View>
          </PrivacyFilter>
          <PrivacyFilter>
            <View
              style={{
                fontSize: 12,
                color:
                  data.totalChange >= 0
                    ? theme.noticeTextLight
                    : theme.errorText,
                marginBottom: 8,
              }}
            >
              {data.totalChange >= 0 ? '+' : ''}
              {format(data.totalChange, 'financial')} {t('this period')}
            </View>
          </PrivacyFilter>
          {meta?.showSparkline !== false &&
            data.graphData &&
            data.graphData.data &&
            data.graphData.data.length > 1 && (
              <View style={{ height: 60, marginTop: 'auto' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data.graphData.data.map(
                      (d: { x: string; y: number; networth: string }) => ({
                        value: d.y,
                      }),
                    )}
                  >
                    <defs>
                      <linearGradient
                        id="netWorthGradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor={theme.noticeTextLight}
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor={theme.noticeTextLight}
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke={theme.noticeTextLight}
                      strokeWidth={2}
                      fill="url(#netWorthGradient)"
                      dot={false}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </View>
            )}
        </View>
      ) : (
        <LoadingState />
      )}
    </WidgetCard>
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
