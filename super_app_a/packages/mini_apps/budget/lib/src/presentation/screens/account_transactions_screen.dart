import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:core/src/utils/currency_formatter.dart';
import '../../injector.dart';
import '../cubits/transactions/account_transactions_cubit.dart';
import '../widgets/transaction_list_tile.dart';

@RoutePage()
class AccountTransactionsScreen extends StatelessWidget {
  final String accountId;

  const AccountTransactionsScreen({
    super.key,
    @PathParam('accountId') required this.accountId,
  });

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => injector<AccountTransactionsCubit>()
        ..loadAccountTransactions(accountId),
      child: const _TransactionsView(),
    );
  }
}

class _TransactionsView extends StatelessWidget {
  const _TransactionsView();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AccountTransactionsCubit, AccountTransactionsState>(
      builder: (context, state) {
        return Scaffold(
          appBar: AppBar(
            title: Text(state.account?.name ?? 'Transactions'),
            bottom: state.account != null
                ? PreferredSize(
                    preferredSize: const Size.fromHeight(40),
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text(
                        formatCurrency(state.account!.balanceCurrent ?? 0),
                        style:
                            Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: amountColor(
                            state.account!.balanceCurrent ?? 0,
                            Theme.of(context),
                          ),
                        ),
                      ),
                    ),
                  )
                : null,
          ),
          body: _buildBody(context, state),
        );
      },
    );
  }

  Widget _buildBody(
      BuildContext context, AccountTransactionsState state) {
    switch (state.status) {
      case AccountTransactionsStatus.initial:
      case AccountTransactionsStatus.loading:
        return const Center(child: CircularProgressIndicator());
      case AccountTransactionsStatus.error:
        return Center(
          child: Text(state.errorMessage ?? 'Failed to load transactions'),
        );
      case AccountTransactionsStatus.loaded:
        if (state.transactions.isEmpty) {
          return const Center(child: Text('No transactions'));
        }
        return ListView.builder(
          itemCount: state.transactions.length,
          itemBuilder: (context, index) {
            final txn = state.transactions[index];
            return TransactionListTile(transaction: txn);
          },
        );
    }
  }
}
