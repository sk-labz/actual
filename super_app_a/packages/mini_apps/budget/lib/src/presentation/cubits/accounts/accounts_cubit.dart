import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:core/src/utils/result.dart';
import '../../../domain/entities/account_entity.dart';
import '../../../domain/usecases/account_usecases.dart';

part 'accounts_state.dart';

class AccountsCubit extends Cubit<AccountsState> {
  final GetAccounts _getAccounts;

  AccountsCubit({required GetAccounts getAccounts})
      : _getAccounts = getAccounts,
        super(const AccountsState());

  Future<void> loadAccounts() async {
    emit(const AccountsState(status: AccountsStatus.loading));

    final result = await _getAccounts();
    switch (result) {
      case Success(data: final accounts):
        emit(AccountsState(
          status: AccountsStatus.loaded,
          accounts: accounts,
        ));
      case Failure(exception: final e):
        emit(AccountsState(
          status: AccountsStatus.error,
          errorMessage: e.message,
        ));
    }
  }
}
