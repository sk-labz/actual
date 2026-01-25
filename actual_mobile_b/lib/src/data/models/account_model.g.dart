// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'account_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AccountModel _$AccountModelFromJson(Map<String, dynamic> json) => AccountModel(
  id: json['id'] as String,
  name: json['name'] as String,
  offbudget: (json['offbudget'] as num?)?.toInt() ?? 0,
  closed: (json['closed'] as num?)?.toInt() ?? 0,
  sortOrder: (json['sort_order'] as num?)?.toInt() ?? 0,
  balanceCurrent: (json['balance_current'] as num?)?.toInt(),
  accountSyncSource: json['account_sync_source'] as String?,
);

Map<String, dynamic> _$AccountModelToJson(AccountModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'offbudget': instance.offbudget,
      'closed': instance.closed,
      'sort_order': instance.sortOrder,
      'balance_current': instance.balanceCurrent,
      'account_sync_source': instance.accountSyncSource,
    };
