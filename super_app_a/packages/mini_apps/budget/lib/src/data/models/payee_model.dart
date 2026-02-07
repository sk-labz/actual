import 'package:json_annotation/json_annotation.dart';

import '../../domain/entities/payee_entity.dart';
import 'entity_convertible.dart';

part 'payee_model.g.dart';

@JsonSerializable()
class PayeeModel with EntityConvertible<PayeeEntity> {
  final String id;
  final String name;

  @JsonKey(name: 'transfer_acct')
  final String? transferAcct;

  @JsonKey(defaultValue: false)
  final bool favorite;

  const PayeeModel({
    required this.id,
    required this.name,
    this.transferAcct,
    this.favorite = false,
  });

  factory PayeeModel.fromJson(Map<String, dynamic> json) =>
      _$PayeeModelFromJson(json);

  Map<String, dynamic> toJson() => _$PayeeModelToJson(this);

  @override
  PayeeEntity toEntity() => PayeeEntity(
        id: id,
        name: name,
        transferAccountId: transferAcct,
        favorite: favorite,
      );

  factory PayeeModel.fromEntity(PayeeEntity entity) => PayeeModel(
        id: entity.id,
        name: entity.name,
        transferAcct: entity.transferAccountId,
        favorite: entity.favorite,
      );
}
