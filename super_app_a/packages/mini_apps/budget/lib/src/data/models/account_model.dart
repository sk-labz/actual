import 'package:json_annotation/json_annotation.dart';

import '../../domain/entities/account_entity.dart';
import 'entity_convertible.dart';

part 'account_model.g.dart';

@JsonSerializable()
class AccountModel with EntityConvertible<AccountEntity> {
  final String id;
  final String name;

  @JsonKey(name: 'offbudget', defaultValue: 0)
  final int offbudget;

  @JsonKey(defaultValue: 0)
  final int closed;

  @JsonKey(name: 'sort_order', defaultValue: 0)
  final int sortOrder;

  @JsonKey(name: 'balance_current')
  final int? balanceCurrent;

  @JsonKey(name: 'account_sync_source')
  final String? accountSyncSource;

  const AccountModel({
    required this.id,
    required this.name,
    this.offbudget = 0,
    this.closed = 0,
    this.sortOrder = 0,
    this.balanceCurrent,
    this.accountSyncSource,
  });

  factory AccountModel.fromJson(Map<String, dynamic> json) =>
      _$AccountModelFromJson(json);

  Map<String, dynamic> toJson() => _$AccountModelToJson(this);

  @override
  AccountEntity toEntity() => AccountEntity(
        id: id,
        name: name,
        offBudget: offbudget == 1,
        closed: closed == 1,
        sortOrder: sortOrder,
        balanceCurrent: balanceCurrent,
        accountSyncSource: accountSyncSource,
      );

  factory AccountModel.fromEntity(AccountEntity entity) => AccountModel(
        id: entity.id,
        name: entity.name,
        offbudget: entity.offBudget ? 1 : 0,
        closed: entity.closed ? 1 : 0,
        sortOrder: entity.sortOrder,
        balanceCurrent: entity.balanceCurrent,
        accountSyncSource: entity.accountSyncSource,
      );
}
