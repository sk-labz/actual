import 'package:json_annotation/json_annotation.dart';

import '../../domain/entities/category_group_entity.dart';
import 'category_model.dart';
import 'entity_convertible.dart';

part 'category_group_model.g.dart';

@JsonSerializable()
class CategoryGroupModel with EntityConvertible<CategoryGroupEntity> {
  final String id;
  final String name;

  @JsonKey(name: 'is_income', defaultValue: false)
  final bool isIncome;

  @JsonKey(name: 'sort_order', defaultValue: 0)
  final int sortOrder;

  @JsonKey(defaultValue: false)
  final bool hidden;

  @JsonKey(defaultValue: [])
  final List<CategoryModel> categories;

  const CategoryGroupModel({
    required this.id,
    required this.name,
    this.isIncome = false,
    this.sortOrder = 0,
    this.hidden = false,
    this.categories = const [],
  });

  factory CategoryGroupModel.fromJson(Map<String, dynamic> json) =>
      _$CategoryGroupModelFromJson(json);

  Map<String, dynamic> toJson() => _$CategoryGroupModelToJson(this);

  @override
  CategoryGroupEntity toEntity() => CategoryGroupEntity(
        id: id,
        name: name,
        isIncome: isIncome,
        sortOrder: sortOrder,
        hidden: hidden,
        categories: categories.map((c) => c.toEntity()).toList(),
      );

  factory CategoryGroupModel.fromEntity(CategoryGroupEntity entity) =>
      CategoryGroupModel(
        id: entity.id,
        name: entity.name,
        isIncome: entity.isIncome,
        sortOrder: entity.sortOrder,
        hidden: entity.hidden,
        categories:
            entity.categories.map((c) => CategoryModel.fromEntity(c)).toList(),
      );
}
