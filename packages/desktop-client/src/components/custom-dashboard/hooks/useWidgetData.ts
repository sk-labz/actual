import { useEffect, useMemo, useState } from 'react';

import { send } from 'loot-core/platform/client/fetch';
import * as monthUtils from 'loot-core/shared/months';
import { q } from 'loot-core/shared/query';

import { createSpreadsheet as netWorthSpreadsheet } from '@desktop-client/components/reports/spreadsheets/net-worth-spreadsheet';
import { useReport } from '@desktop-client/components/reports/useReport';
import { useAccounts } from '@desktop-client/hooks/useAccounts';
import { useCategories } from '@desktop-client/hooks/useCategories';
import { useFormat } from '@desktop-client/hooks/useFormat';
import { useLocale } from '@desktop-client/hooks/useLocale';
import { aqlQuery } from '@desktop-client/queries/aqlQuery';

// ─── Net Worth Data ───────────────────────────────────────────────────────────

export function useNetWorthSummaryData(sparklineMonths = 6) {
  const accounts = useAccounts();
  const locale = useLocale();
  const format = useFormat();

  const end = monthUtils.currentMonth();
  const start = monthUtils.subMonths(end, sparklineMonths - 1);

  const onBudgetAccounts = useMemo(
    () => accounts.filter(a => !a.closed && a.offbudget !== 1),
    [accounts],
  );

  const params = useMemo(
    () =>
      netWorthSpreadsheet(
        start,
        end,
        onBudgetAccounts,
        [],
        'and',
        locale,
        'Monthly',
        '0',
        format,
      ),
    [start, end, onBudgetAccounts, locale, format],
  );

  const data = useReport('custom_dashboard_net_worth', params);

  return useMemo(() => {
    if (!data) return null;
    return {
      netWorth: data.netWorth,
      totalChange: data.totalChange,
      graphData: data.graphData,
    };
  }, [data]);
}

// ─── Spending by Category Data ────────────────────────────────────────────────

export type CategorySpending = {
  id: string;
  name: string;
  amount: number;
  color: string;
};

export type SpendingByCategoryResult = {
  categories: CategorySpending[];
  total: number;
};

const DEFAULT_COLORS = [
  '#4A90D9',
  '#50B83C',
  '#F49342',
  '#DE3618',
  '#9C6ADE',
  '#47C1BF',
  '#EEC200',
  '#8C9196',
  '#2E72D2',
  '#00848E',
];

export function useSpendingByCategoryData(
  month?: string,
  limit = 8,
): SpendingByCategoryResult | null {
  const [data, setData] = useState<SpendingByCategoryResult | null>(null);
  const { list: categories } = useCategories();

  const targetMonth = month || monthUtils.currentMonth();
  const startDate = monthUtils.firstDayOfMonth(targetMonth);
  const endDate = monthUtils.lastDayOfMonth(targetMonth);

  useEffect(() => {
    async function fetchData() {
      const { data: results } = await aqlQuery(
        q('transactions')
          .filter({
            $and: [
              { date: { $gte: startDate } },
              { date: { $lte: endDate } },
              { amount: { $lt: 0 } },
            ],
          })
          .groupBy('category')
          .select([
            'category.id',
            'category.name',
            { amount: { $sum: '$amount' } },
          ]),
      );

      if (results) {
        const spending: CategorySpending[] = results
          .filter(
            (r: { 'category.id': string | null }) => r['category.id'] != null,
          )
          .map(
            (
              r: {
                'category.id': string;
                'category.name': string;
                amount: number;
              },
              idx: number,
            ) => {
              return {
                id: r['category.id'],
                name: r['category.name'] || 'Uncategorized',
                amount: Math.abs(r.amount),
                color: DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
              };
            },
          )
          .sort(
            (a: CategorySpending, b: CategorySpending) => b.amount - a.amount,
          )
          .slice(0, limit);

        const total = spending.reduce((sum, c) => sum + c.amount, 0);
        setData({ categories: spending, total });
      }
    }

    if (categories.length > 0) {
      fetchData();
    }
  }, [startDate, endDate, limit, categories]);

  return data;
}

// ─── Budget Progress Data ─────────────────────────────────────────────────────

export type BudgetCategoryProgress = {
  id: string;
  name: string;
  budgeted: number;
  spent: number;
  percentUsed: number;
};

export type BudgetProgressResult = {
  totalBudgeted: number;
  totalSpent: number;
  remaining: number;
  percentUsed: number;
  categories: BudgetCategoryProgress[];
};

export function useBudgetProgressData(
  month?: string,
): BudgetProgressResult | null {
  const [data, setData] = useState<BudgetProgressResult | null>(null);
  const { list: categories, grouped: categoryGroups } = useCategories();

  const targetMonth = month || monthUtils.currentMonth();

  useEffect(() => {
    async function fetchData() {
      const budgetData = await send('envelope-budget-month', {
        month: targetMonth,
      });

      if (budgetData && categories.length > 0) {
        const valueMap = new Map<string, number>();
        for (const item of budgetData) {
          valueMap.set(
            item.name,
            typeof item.value === 'number' ? item.value : 0,
          );
        }

        let totalBudgeted = 0;
        let totalSpent = 0;
        const categoryProgress: BudgetCategoryProgress[] = [];

        const sheetName = `budget${targetMonth.replace('-', '')}`;

        for (const group of categoryGroups) {
          if (group.is_income) continue;
          for (const cat of group.categories || []) {
            const budgetKey = `${sheetName}!budget-${cat.id}`;
            const spentKey = `${sheetName}!sum-amount-${cat.id}`;
            const budgeted = valueMap.get(budgetKey) || 0;
            const spent = Math.abs(valueMap.get(spentKey) || 0);

            totalBudgeted += budgeted;
            totalSpent += spent;

            if (budgeted > 0) {
              categoryProgress.push({
                id: cat.id,
                name: cat.name,
                budgeted,
                spent,
                percentUsed: (spent / budgeted) * 100,
              });
            }
          }
        }

        categoryProgress.sort((a, b) => b.percentUsed - a.percentUsed);

        setData({
          totalBudgeted,
          totalSpent,
          remaining: totalBudgeted - totalSpent,
          percentUsed:
            totalBudgeted > 0 ? (totalSpent / totalBudgeted) * 100 : 0,
          categories: categoryProgress.slice(0, 5),
        });
      }
    }

    if (categories.length > 0) {
      fetchData();
    }
  }, [targetMonth, categories, categoryGroups]);

  return data;
}

// ─── Recent Transactions Data ─────────────────────────────────────────────────

export type RecentTransaction = {
  id: string;
  date: string;
  payee_name: string;
  amount: number;
  category_name: string;
  account_name: string;
};

export function useRecentTransactionsData(
  count = 10,
  accountId?: string,
): RecentTransaction[] | null {
  const [data, setData] = useState<RecentTransaction[] | null>(null);

  useEffect(() => {
    async function fetchData() {
      let query = q('transactions')
        .options({ splits: 'none' })
        .orderBy({ date: 'desc' })
        .select([
          'id',
          'date',
          'payee.name',
          'amount',
          'category.name',
          'account.name',
        ])
        .limit(count);

      if (accountId) {
        query = query.filter({ account: accountId });
      }

      const { data: results } = await aqlQuery(query);

      if (results) {
        setData(
          results.map(
            (t: {
              id: string;
              date: string;
              'payee.name': string | null;
              amount: number;
              'category.name': string | null;
              'account.name': string | null;
            }) => ({
              id: t.id,
              date: t.date,
              payee_name: t['payee.name'] || 'Unknown',
              amount: t.amount,
              category_name: t['category.name'] || '',
              account_name: t['account.name'] || '',
            }),
          ),
        );
      }
    }

    fetchData();
  }, [count, accountId]);

  return data;
}
