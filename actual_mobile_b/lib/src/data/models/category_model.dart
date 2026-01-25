import 'package:json_annotation/json_annotation.dart';

import '../../domain/entities/category_entity.dart';
import 'entity_convertible.dart';

part 'category_model.g.dart';

@JsonSerializable()
class CategoryModel with EntityConvertible<CategoryEntity> {
  final String id;
  final String name;

  @JsonKey(name: 'is_income', defaultValue: false)
  final bool isIncome;

  final String? group;

  @JsonKey(name: 'sort_order', defaultValue: 0)
  final int sortOrder;

  @JsonKey(defaultValue: false)
  final bool hidden;

  const CategoryModel({
    required this.id,
    required this.name,
    this.isIncome = false,
    this.group,
    this.sortOrder = 0,
    this.hidden = false,
  });

  factory CategoryModel.fromJson(Map<String, dynamic> json) =>
      _$CategoryModelFromJson(json);

  Map<String, dynamic> toJson() => _$CategoryModelToJson(this);

  @override
  CategoryEntity toEntity() => CategoryEntity(
        id: id,
        name: name,
        isIncome: isIncome,
        groupId: group,
        sortOrder: sortOrder,
        hidden: hidden,
      );

  factory CategoryModel.fromEntity(CategoryEntity entity) => CategoryModel(
        id: entity.id,
        name: entity.name,
        isIncome: entity.isIncome,
        group: entity.groupId,
        sortOrder: entity.sortOrder,
        hidden: entity.hidden,
      );
}
