import 'package:equatable/equatable.dart';

class AccountEntity extends Equatable {
  final String id;
  final String name;
  final bool offBudget;
  final bool closed;
  final int sortOrder;
  final int? balanceCurrent;
  final String? accountSyncSource;

  const AccountEntity({
    required this.id,
    required this.name,
    this.offBudget = false,
    this.closed = false,
    this.sortOrder = 0,
    this.balanceCurrent,
    this.accountSyncSource,
  });

  @override
  List<Object?> get props => [
        id,
        name,
        offBudget,
        closed,
        sortOrder,
        balanceCurrent,
        accountSyncSource,
      ];
}
