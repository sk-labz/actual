import 'package:equatable/equatable.dart';

class TransactionEntity extends Equatable {
  final String id;
  final String accountId;
  final String? categoryId;
  final int amount;
  final String? payeeId;
  final String? notes;
  final String date;
  final bool isParent;
  final bool isChild;
  final String? parentId;
  final String? transferId;
  final bool cleared;
  final bool reconciled;
  final List<TransactionEntity> subtransactions;

  const TransactionEntity({
    required this.id,
    required this.accountId,
    required this.amount,
    required this.date,
    this.categoryId,
    this.payeeId,
    this.notes,
    this.isParent = false,
    this.isChild = false,
    this.parentId,
    this.transferId,
    this.cleared = false,
    this.reconciled = false,
    this.subtransactions = const [],
  });

  @override
  List<Object?> get props => [
        id,
        accountId,
        categoryId,
        amount,
        payeeId,
        notes,
        date,
        isParent,
        isChild,
        parentId,
        transferId,
        cleared,
        reconciled,
        subtransactions,
      ];
}
