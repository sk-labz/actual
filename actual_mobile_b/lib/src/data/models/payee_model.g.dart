// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payee_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayeeModel _$PayeeModelFromJson(Map<String, dynamic> json) => PayeeModel(
  id: json['id'] as String,
  name: json['name'] as String,
  transferAcct: json['transfer_acct'] as String?,
  favorite: json['favorite'] as bool? ?? false,
);

Map<String, dynamic> _$PayeeModelToJson(PayeeModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'transfer_acct': instance.transferAcct,
      'favorite': instance.favorite,
    };
