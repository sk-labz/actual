import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:core/src/utils/currency_formatter.dart';
import '../../injector.dart';
import '../cubits/budget/budget_view_cubit.dart';

@RoutePage()
class BudgetScreen extends StatelessWidget {
  const BudgetScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => injector<BudgetViewCubit>()..loadBudget(),
      child: const _BudgetView(),
    );
  }
}

class _BudgetView extends StatelessWidget {
  const _BudgetView();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Budget')),
      body: BlocBuilder<BudgetViewCubit, BudgetViewState>(
        builder: (context, state) {
          switch (state.status) {
            case BudgetViewStatus.initial:
            case BudgetViewStatus.loading:
              return const Center(child: CircularProgressIndicator());
            case BudgetViewStatus.error:
              return Center(
                child: Text(state.errorMessage ?? 'Failed to load budget'),
              );
            case BudgetViewStatus.loaded:
              return ListView(
                children: [
                  // Month navigation
                  _MonthNavRow(selectedMonth: state.selectedMonth),
                  // Summary card
                  Padding(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
                          children: [
                            _SummaryColumn(
                              label: 'Budgeted',
                              amount: state.totalBudgeted,
                              theme: theme,
                            ),
                            _SummaryColumn(
                              label: 'Spent',
                              amount: state.totalSpent,
                              theme: theme,
                              isSpent: true,
                            ),
                            _SummaryColumn(
                              label: 'Balance',
                              amount: state.totalBalance,
                              theme: theme,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  // Category groups
                  ...state.groups.map(
                    (group) => _BudgetGroupTile(group: group),
                  ),
                  const SizedBox(height: 16),
                ],
              );
          }
        },
      ),
    );
  }
}

class _MonthNavRow extends StatelessWidget {
  final DateTime selectedMonth;

  const _MonthNavRow({required this.selectedMonth});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          IconButton(
            icon: const Icon(Icons.chevron_left),
            onPressed: () =>
                context.read<BudgetViewCubit>().goToPreviousMonth(),
          ),
          Text(
            _monthName(selectedMonth),
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w600,
                ),
          ),
          IconButton(
            icon: const Icon(Icons.chevron_right),
            onPressed: () =>
                context.read<BudgetViewCubit>().goToNextMonth(),
          ),
        ],
      ),
    );
  }

  static String _monthName(DateTime dt) {
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
    return '${months[dt.month - 1]} ${dt.year}';
  }
}

class _SummaryColumn extends StatelessWidget {
  final String label;
  final int amount;
  final ThemeData theme;
  final bool isSpent;

  const _SummaryColumn({
    required this.label,
    required this.amount,
    required this.theme,
    this.isSpent = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          label,
          style: theme.textTheme.bodySmall?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          formatCurrency(amount),
          style: theme.textTheme.titleSmall?.copyWith(
            fontWeight: FontWeight.w600,
            color: isSpent
                ? theme.colorScheme.error
                : amountColor(amount, theme),
          ),
        ),
      ],
    );
  }
}

class _BudgetGroupTile extends StatelessWidget {
  final BudgetGroupData group;

  const _BudgetGroupTile({required this.group});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return ExpansionTile(
      initiallyExpanded: true,
      tilePadding: const EdgeInsets.symmetric(horizontal: 16),
      title: Text(
        group.group.name,
        style: theme.textTheme.titleSmall?.copyWith(
          fontWeight: FontWeight.bold,
        ),
      ),
      subtitle: Row(
        children: [
          Text(
            formatCurrency(group.totalBudgeted),
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(width: 8),
          Text(
            formatCurrency(group.totalBalance),
            style: theme.textTheme.bodySmall?.copyWith(
              color: amountColor(group.totalBalance, theme),
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
      children: group.categories
          .map((cat) => _CategoryRow(data: cat))
          .toList(),
    );
  }
}

class _CategoryRow extends StatelessWidget {
  final BudgetCategoryData data;

  const _CategoryRow({required this.data});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      height: 48,
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Row(
        children: [
          Expanded(
            flex: 3,
            child: Text(
              data.category.name,
              style: theme.textTheme.bodyMedium,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          Expanded(
            flex: 2,
            child: Text(
              formatCurrency(data.budgeted),
              style: theme.textTheme.bodySmall,
              textAlign: TextAlign.right,
            ),
          ),
          Expanded(
            flex: 2,
            child: Text(
              formatCurrency(data.spent),
              style: theme.textTheme.bodySmall?.copyWith(
                color: data.spent > 0 ? theme.colorScheme.error : null,
              ),
              textAlign: TextAlign.right,
            ),
          ),
          Expanded(
            flex: 2,
            child: Text(
              formatCurrency(data.balance),
              style: theme.textTheme.bodySmall?.copyWith(
                fontWeight: FontWeight.w600,
                color: amountColor(data.balance, theme),
              ),
              textAlign: TextAlign.right,
            ),
          ),
        ],
      ),
    );
  }
}
