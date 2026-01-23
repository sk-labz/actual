import React from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import * as monthUtils from 'loot-core/shared/months';
import { type RecentTransactionsWidget as RecentTransactionsWidgetType } from 'loot-core/types/models';

import { useRecentTransactionsData } from '@desktop-client/components/custom-dashboard/hooks/useWidgetData';
import { WidgetCard } from '@desktop-client/components/custom-dashboard/WidgetCard';
import { PrivacyFilter } from '@desktop-client/components/PrivacyFilter';
import { useFormat } from '@desktop-client/hooks/useFormat';
import { useNavigate } from '@desktop-client/hooks/useNavigate';

type RecentTransactionsWidgetProps = {
  isEditing?: boolean;
  meta?: RecentTransactionsWidgetType['meta'];
  onRemove?: () => void;
  onConfigure?: () => void;
};

export function RecentTransactionsWidget({
  isEditing,
  meta,
  onRemove,
  onConfigure,
}: RecentTransactionsWidgetProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const navigate = useNavigate();
  const count = meta?.count || 10;
  const transactions = useRecentTransactionsData(count, meta?.accountId);

  const title = meta?.name || t('Recent Transactions');

  return (
    <WidgetCard
      title={title}
      isEditing={isEditing}
      onRemove={onRemove}
      onConfigure={onConfigure}
    >
      {transactions ? (
        <View style={{ flex: 1, overflow: 'auto' }}>
          {transactions.length === 0 ? (
            <View
              style={{
                flex: 1,
                justifyContent: 'center',
                alignItems: 'center',
                color: theme.pageTextSubdued,
                fontSize: 13,
              }}
            >
              <Trans>No transactions found</Trans>
            </View>
          ) : (
            transactions.map(t => (
              <View
                key={t.id}
                onClick={
                  isEditing
                    ? undefined
                    : () => navigate(`/transactions/${t.id}`)
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  padding: '6px 0',
                  borderBottom: `1px solid ${theme.tableBorder}`,
                  cursor: isEditing ? 'move' : 'pointer',
                  ':hover': isEditing
                    ? {}
                    : { backgroundColor: theme.tableRowBackgroundHover },
                  ':last-child': { borderBottom: 'none' },
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      color: theme.pageText,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t.payee_name}
                  </View>
                  <View
                    style={{
                      fontSize: 11,
                      color: theme.pageTextSubdued,
                      flexDirection: 'row',
                      gap: 8,
                    }}
                  >
                    <span>{formatDate(t.date)}</span>
                    {meta?.showCategory !== false && t.category_name && (
                      <span>{t.category_name}</span>
                    )}
                  </View>
                </View>
                <PrivacyFilter>
                  <View
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      color:
                        t.amount >= 0 ? theme.noticeTextLight : theme.errorText,
                      flexShrink: 0,
                      marginLeft: 8,
                    }}
                  >
                    {format(t.amount, 'financial-with-sign')}
                  </View>
                </PrivacyFilter>
              </View>
            ))
          )}
        </View>
      ) : (
        <LoadingState />
      )}
    </WidgetCard>
  );
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const today = monthUtils.currentDay();
  const yesterday = monthUtils.subDays(today, 1);

  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';

  // Format as Month Day (e.g., "Jan 15")
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return `${months[monthIdx]} ${day}`;
  }
  return dateStr;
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
