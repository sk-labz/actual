// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'transaction_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TransactionModel _$TransactionModelFromJson(Map<String, dynamic> json) =>
    TransactionModel(
      id: json['id'] as String,
      account: json['account'] as String,
      amount: (json['amount'] as num).toInt(),
      date: json['date'] as String,
      category: json['category'] as String?,
      payee: json['payee'] as String?,
      notes: json['notes'] as String?,
      isParent: json['is_parent'] as bool? ?? false,
      isChild: json['is_child'] as bool? ?? false,
      parentId: json['parent_id'] as String?,
      transferId: json['transfer_id'] as String?,
      cleared: json['cleared'] as bool? ?? false,
      reconciled: json['reconciled'] as bool? ?? false,
      subtransactions:
          (json['subtransactions'] as List<dynamic>?)
              ?.map((e) => TransactionModel.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
    );

Map<String, dynamic> _$TransactionModelToJson(TransactionModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'account': instance.account,
      'category': instance.category,
      'amount': instance.amount,
      'payee': instance.payee,
      'notes': instance.notes,
      'date': instance.date,
      'is_parent': instance.isParent,
      'is_child': instance.isChild,
      'parent_id': instance.parentId,
      'transfer_id': instance.transferId,
      'cleared': instance.cleared,
      'reconciled': instance.reconciled,
      'subtransactions': instance.subtransactions,
    };
