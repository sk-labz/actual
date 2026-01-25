import 'package:json_annotation/json_annotation.dart';

import '../../domain/entities/budget_entity.dart';
import 'entity_convertible.dart';

part 'budget_model.g.dart';

@JsonSerializable()
class BudgetModel with EntityConvertible<BudgetEntity> {
  final String id;

  @JsonKey(name: 'cloudFileId')
  final String? cloudFileId;

  final String name;

  @JsonKey(name: 'groupId')
  final String? groupId;

  const BudgetModel({
    required this.id,
    required this.name,
    this.cloudFileId,
    this.groupId,
  });

  factory BudgetModel.fromJson(Map<String, dynamic> json) =>
      _$BudgetModelFromJson(json);

  Map<String, dynamic> toJson() => _$BudgetModelToJson(this);

  @override
  BudgetEntity toEntity() => BudgetEntity(
        id: id,
        name: name,
        cloudFileId: cloudFileId,
        groupId: groupId,
      );

  factory BudgetModel.fromEntity(BudgetEntity entity) => BudgetModel(
        id: entity.id,
        name: entity.name,
        cloudFileId: entity.cloudFileId,
        groupId: entity.groupId,
      );
}
