// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'category_group_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CategoryGroupModel _$CategoryGroupModelFromJson(Map<String, dynamic> json) =>
    CategoryGroupModel(
      id: json['id'] as String,
      name: json['name'] as String,
      isIncome: json['is_income'] as bool? ?? false,
      sortOrder: (json['sort_order'] as num?)?.toInt() ?? 0,
      hidden: json['hidden'] as bool? ?? false,
      categories:
          (json['categories'] as List<dynamic>?)
              ?.map((e) => CategoryModel.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
    );

Map<String, dynamic> _$CategoryGroupModelToJson(CategoryGroupModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'is_income': instance.isIncome,
      'sort_order': instance.sortOrder,
      'hidden': instance.hidden,
      'categories': instance.categories,
    };
