// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'category_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CategoryModel _$CategoryModelFromJson(Map<String, dynamic> json) =>
    CategoryModel(
      id: json['id'] as String,
      name: json['name'] as String,
      isIncome: json['is_income'] as bool? ?? false,
      group: json['group'] as String?,
      sortOrder: (json['sort_order'] as num?)?.toInt() ?? 0,
      hidden: json['hidden'] as bool? ?? false,
    );

Map<String, dynamic> _$CategoryModelToJson(CategoryModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'is_income': instance.isIncome,
      'group': instance.group,
      'sort_order': instance.sortOrder,
      'hidden': instance.hidden,
    };
