import 'package:equatable/equatable.dart';

class BudgetEntity extends Equatable {
  final String id;
  final String? cloudFileId;
  final String name;
  final String? groupId;

  const BudgetEntity({
    required this.id,
    required this.name,
    this.cloudFileId,
    this.groupId,
  });

  @override
  List<Object?> get props => [id, cloudFileId, name, groupId];
}
