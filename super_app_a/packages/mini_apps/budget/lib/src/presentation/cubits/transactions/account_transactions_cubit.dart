import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:core/src/utils/result.dart';
import '../../../domain/entities/account_entity.dart';
import '../../../domain/entities/transaction_entity.dart';
import '../../../domain/usecases/account_usecases.dart';
import '../../../domain/usecases/transaction_usecases.dart';

part 'account_transactions_state.dart';

class AccountTransactionsCubit extends Cubit<AccountTransactionsState> {
  final GetAccountById _getAccountById;
  final GetTransactionsByAccount _getTransactionsByAccount;

  AccountTransactionsCubit({
    required GetAccountById getAccountById,
    required GetTransactionsByAccount getTransactionsByAccount,
  })  : _getAccountById = getAccountById,
        _getTransactionsByAccount = getTransactionsByAccount,
        super(const AccountTransactionsState());

  Future<void> loadAccountTransactions(String accountId) async {
    emit(const AccountTransactionsState(
      status: AccountTransactionsStatus.loading,
    ));

    final accountResult = await _getAccountById(accountId);
    final transResult = await _getTransactionsByAccount(accountId);

    switch ((accountResult, transResult)) {
      case (Success(data: final account), Success(data: final transactions)):
        final sorted = List<TransactionEntity>.from(transactions)
          ..sort((a, b) => b.date.compareTo(a.date));
        emit(AccountTransactionsState(
          status: AccountTransactionsStatus.loaded,
          account: account,
          transactions: sorted,
        ));
      case (Failure(exception: final e), _):
        emit(AccountTransactionsState(
          status: AccountTransactionsStatus.error,
          errorMessage: e.message,
        ));
      case (_, Failure(exception: final e)):
        emit(AccountTransactionsState(
          status: AccountTransactionsStatus.error,
          errorMessage: e.message,
        ));
    }
  }
}
