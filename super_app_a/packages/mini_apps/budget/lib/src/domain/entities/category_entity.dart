import 'package:equatable/equatable.dart';

class CategoryEntity extends Equatable {
  final String id;
  final String name;
  final bool isIncome;
  final String? groupId;
  final int sortOrder;
  final bool hidden;

  const CategoryEntity({
    required this.id,
    required this.name,
    this.isIncome = false,
    this.groupId,
    this.sortOrder = 0,
    this.hidden = false,
  });

  @override
  List<Object?> get props => [id, name, isIncome, groupId, sortOrder, hidden];
}
