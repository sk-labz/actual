import 'package:equatable/equatable.dart';

import 'category_entity.dart';

class CategoryGroupEntity extends Equatable {
  final String id;
  final String name;
  final bool isIncome;
  final int sortOrder;
  final bool hidden;
  final List<CategoryEntity> categories;

  const CategoryGroupEntity({
    required this.id,
    required this.name,
    this.isIncome = false,
    this.sortOrder = 0,
    this.hidden = false,
    this.categories = const [],
  });

  @override
  List<Object?> get props =>
      [id, name, isIncome, sortOrder, hidden, categories];
}
