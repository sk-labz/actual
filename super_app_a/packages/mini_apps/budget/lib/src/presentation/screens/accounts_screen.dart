import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../config/router/app_router.gr.dart';
import 'package:core/src/utils/currency_formatter.dart';
import '../../injector.dart';
import '../cubits/accounts/accounts_cubit.dart';

@RoutePage()
class AccountsScreen extends StatelessWidget {
  const AccountsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => injector<AccountsCubit>()..loadAccounts(),
      child: const _AccountsView(),
    );
  }
}

class _AccountsView extends StatelessWidget {
  const _AccountsView();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('Accounts')),
      body: BlocBuilder<AccountsCubit, AccountsState>(
        builder: (context, state) {
          switch (state.status) {
            case AccountsStatus.initial:
            case AccountsStatus.loading:
              return const Center(child: CircularProgressIndicator());
            case AccountsStatus.error:
              return Center(
                child: Text(state.errorMessage ?? 'Failed to load accounts'),
              );
            case AccountsStatus.loaded:
              return RefreshIndicator(
                onRefresh: () =>
                    context.read<AccountsCubit>().loadAccounts(),
                child: ListView(
                  children: [
                    // Net Worth card
                    Padding(
                      padding: const EdgeInsets.all(16),
                      child: Card(
                        child: Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            children: [
                              Text(
                                'Net Worth',
                                style: theme.textTheme.titleSmall?.copyWith(
                                  color: theme.colorScheme.onSurfaceVariant,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                formatCurrency(state.totalBalance),
                                style:
                                    theme.textTheme.headlineMedium?.copyWith(
                                  fontWeight: FontWeight.bold,
                                  color: amountColor(
                                      state.totalBalance, theme),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    // Account list
                    ...state.accounts.map(
                      (account) => _AccountListTile(
                        name: account.name,
                        balance: account.balanceCurrent ?? 0,
                        onTap: () => context.router.push(
                          AccountTransactionsRoute(accountId: account.id),
                        ),
                      ),
                    ),
                  ],
                ),
              );
          }
        },
      ),
    );
  }
}

class _AccountListTile extends StatelessWidget {
  final String name;
  final int balance;
  final VoidCallback onTap;

  const _AccountListTile({
    required this.name,
    required this.balance,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return InkWell(
      onTap: onTap,
      child: Container(
        height: 60,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Row(
          children: [
            Icon(
              Icons.account_balance_wallet,
              color: theme.colorScheme.primary,
              size: 24,
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Text(name, style: theme.textTheme.bodyLarge),
            ),
            Text(
              formatCurrency(balance),
              style: theme.textTheme.bodyLarge?.copyWith(
                fontWeight: FontWeight.w600,
                color: amountColor(balance, theme),
              ),
            ),
            const SizedBox(width: 4),
            Icon(
              Icons.chevron_right,
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ],
        ),
      ),
    );
  }
}
