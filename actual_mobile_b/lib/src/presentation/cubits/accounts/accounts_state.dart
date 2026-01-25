part of 'accounts_cubit.dart';

enum AccountsStatus { initial, loading, loaded, error }

class AccountsState extends Equatable {
  final AccountsStatus status;
  final List<AccountEntity> accounts;
  final String? errorMessage;

  const AccountsState({
    this.status = AccountsStatus.initial,
    this.accounts = const [],
    this.errorMessage,
  });

  int get totalBalance =>
      accounts.fold(0, (sum, a) => sum + (a.balanceCurrent ?? 0));

  @override
  List<Object?> get props => [status, accounts, errorMessage];
}
