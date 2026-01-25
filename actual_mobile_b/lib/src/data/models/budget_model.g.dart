// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'budget_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BudgetModel _$BudgetModelFromJson(Map<String, dynamic> json) => BudgetModel(
  id: json['id'] as String,
  name: json['name'] as String,
  cloudFileId: json['cloudFileId'] as String?,
  groupId: json['groupId'] as String?,
);

Map<String, dynamic> _$BudgetModelToJson(BudgetModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'cloudFileId': instance.cloudFileId,
      'name': instance.name,
      'groupId': instance.groupId,
    };
