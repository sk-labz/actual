part of 'account_transactions_cubit.dart';

enum AccountTransactionsStatus { initial, loading, loaded, error }

class AccountTransactionsState extends Equatable {
  final AccountTransactionsStatus status;
  final AccountEntity? account;
  final List<TransactionEntity> transactions;
  final String? errorMessage;

  const AccountTransactionsState({
    this.status = AccountTransactionsStatus.initial,
    this.account,
    this.transactions = const [],
    this.errorMessage,
  });

  @override
  List<Object?> get props => [status, account, transactions, errorMessage];
}
