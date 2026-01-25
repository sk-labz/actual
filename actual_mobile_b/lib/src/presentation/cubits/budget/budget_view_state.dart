part of 'budget_view_cubit.dart';

enum BudgetViewStatus { initial, loading, loaded, error }

class BudgetCategoryData extends Equatable {
  final CategoryEntity category;
  final int budgeted;
  final int spent;
  final int balance;

  const BudgetCategoryData({
    required this.category,
    required this.budgeted,
    required this.spent,
    required this.balance,
  });

  @override
  List<Object?> get props => [category, budgeted, spent, balance];
}

class BudgetGroupData extends Equatable {
  final CategoryGroupEntity group;
  final List<BudgetCategoryData> categories;
  final int totalBudgeted;
  final int totalSpent;
  final int totalBalance;

  const BudgetGroupData({
    required this.group,
    required this.categories,
    required this.totalBudgeted,
    required this.totalSpent,
    required this.totalBalance,
  });

  @override
  List<Object?> get props =>
      [group, categories, totalBudgeted, totalSpent, totalBalance];
}

class BudgetViewState extends Equatable {
  final BudgetViewStatus status;
  final DateTime selectedMonth;
  final List<BudgetGroupData> groups;
  final int totalBudgeted;
  final int totalSpent;
  final int totalBalance;
  final String? errorMessage;

  const BudgetViewState({
    this.status = BudgetViewStatus.initial,
    required this.selectedMonth,
    this.groups = const [],
    this.totalBudgeted = 0,
    this.totalSpent = 0,
    this.totalBalance = 0,
    this.errorMessage,
  });

  @override
  List<Object?> get props => [
        status,
        selectedMonth,
        groups,
        totalBudgeted,
        totalSpent,
        totalBalance,
        errorMessage,
      ];
}
