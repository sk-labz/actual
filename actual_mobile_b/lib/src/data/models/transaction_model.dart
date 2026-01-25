import 'package:json_annotation/json_annotation.dart';

import '../../domain/entities/transaction_entity.dart';
import 'entity_convertible.dart';

part 'transaction_model.g.dart';

@JsonSerializable()
class TransactionModel with EntityConvertible<TransactionEntity> {
  final String id;
  final String account;
  final String? category;
  final int amount;
  final String? payee;
  final String? notes;
  final String date;

  @JsonKey(name: 'is_parent', defaultValue: false)
  final bool isParent;

  @JsonKey(name: 'is_child', defaultValue: false)
  final bool isChild;

  @JsonKey(name: 'parent_id')
  final String? parentId;

  @JsonKey(name: 'transfer_id')
  final String? transferId;

  @JsonKey(defaultValue: false)
  final bool cleared;

  @JsonKey(defaultValue: false)
  final bool reconciled;

  @JsonKey(defaultValue: [])
  final List<TransactionModel> subtransactions;

  const TransactionModel({
    required this.id,
    required this.account,
    required this.amount,
    required this.date,
    this.category,
    this.payee,
    this.notes,
    this.isParent = false,
    this.isChild = false,
    this.parentId,
    this.transferId,
    this.cleared = false,
    this.reconciled = false,
    this.subtransactions = const [],
  });

  factory TransactionModel.fromJson(Map<String, dynamic> json) =>
      _$TransactionModelFromJson(json);

  Map<String, dynamic> toJson() => _$TransactionModelToJson(this);

  @override
  TransactionEntity toEntity() => TransactionEntity(
        id: id,
        accountId: account,
        categoryId: category,
        amount: amount,
        payeeId: payee,
        notes: notes,
        date: date,
        isParent: isParent,
        isChild: isChild,
        parentId: parentId,
        transferId: transferId,
        cleared: cleared,
        reconciled: reconciled,
        subtransactions: subtransactions.map((s) => s.toEntity()).toList(),
      );

  factory TransactionModel.fromEntity(TransactionEntity entity) =>
      TransactionModel(
        id: entity.id,
        account: entity.accountId,
        category: entity.categoryId,
        amount: entity.amount,
        payee: entity.payeeId,
        notes: entity.notes,
        date: entity.date,
        isParent: entity.isParent,
        isChild: entity.isChild,
        parentId: entity.parentId,
        transferId: entity.transferId,
        cleared: entity.cleared,
        reconciled: entity.reconciled,
        subtransactions: entity.subtransactions
            .map((s) => TransactionModel.fromEntity(s))
            .toList(),
      );
}
