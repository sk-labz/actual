import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:core/src/utils/result.dart';
import '../../../domain/entities/category_entity.dart';
import '../../../domain/entities/category_group_entity.dart';
import '../../../domain/entities/transaction_entity.dart';
import '../../../domain/usecases/budget_usecases.dart';
import '../../../domain/usecases/transaction_usecases.dart';

part 'budget_view_state.dart';

class BudgetViewCubit extends Cubit<BudgetViewState> {
  final GetCategoryGroups _getCategoryGroups;
  final GetTransactions _getTransactions;

  BudgetViewCubit({
    required GetCategoryGroups getCategoryGroups,
    required GetTransactions getTransactions,
  })  : _getCategoryGroups = getCategoryGroups,
        _getTransactions = getTransactions,
        super(BudgetViewState(
          selectedMonth: DateTime(DateTime.now().year, DateTime.now().month),
        ));

  Future<void> loadBudget() async {
    emit(BudgetViewState(
      status: BudgetViewStatus.loading,
      selectedMonth: state.selectedMonth,
    ));

    final month = state.selectedMonth;
    final startDate = _formatDate(month.year, month.month, 1);
    // Day 0 of next month = last day of current month
    final endDate = _formatDate(month.year, month.month + 1, 0);

    final groupsResult = await _getCategoryGroups();
    final txnResult = await _getTransactions(
      startDate: startDate,
      endDate: endDate,
    );

    switch ((groupsResult, txnResult)) {
      case (Success(data: final groups), Success(data: final transactions)):
        final budgetGroups = _buildBudgetData(groups, transactions);
        final totalBudgeted =
            budgetGroups.fold(0, (s, g) => s + g.totalBudgeted);
        final totalSpent = budgetGroups.fold(0, (s, g) => s + g.totalSpent);
        emit(BudgetViewState(
          status: BudgetViewStatus.loaded,
          selectedMonth: month,
          groups: budgetGroups,
          totalBudgeted: totalBudgeted,
          totalSpent: totalSpent,
          totalBalance: totalBudgeted - totalSpent,
        ));
      case (Failure(exception: final e), _):
        emit(BudgetViewState(
          status: BudgetViewStatus.error,
          selectedMonth: month,
          errorMessage: e.message,
        ));
      case (_, Failure(exception: final e)):
        emit(BudgetViewState(
          status: BudgetViewStatus.error,
          selectedMonth: month,
          errorMessage: e.message,
        ));
    }
  }

  void goToPreviousMonth() {
    final current = state.selectedMonth;
    emit(BudgetViewState(
      status: state.status,
      selectedMonth: DateTime(current.year, current.month - 1),
      groups: state.groups,
      totalBudgeted: state.totalBudgeted,
      totalSpent: state.totalSpent,
      totalBalance: state.totalBalance,
    ));
    loadBudget();
  }

  void goToNextMonth() {
    final current = state.selectedMonth;
    emit(BudgetViewState(
      status: state.status,
      selectedMonth: DateTime(current.year, current.month + 1),
      groups: state.groups,
      totalBudgeted: state.totalBudgeted,
      totalSpent: state.totalSpent,
      totalBalance: state.totalBalance,
    ));
    loadBudget();
  }

  List<BudgetGroupData> _buildBudgetData(
    List<CategoryGroupEntity> groups,
    List<TransactionEntity> transactions,
  ) {
    // Build spent-by-category map from transactions
    final spentByCategory = <String, int>{};
    for (final txn in transactions) {
      if (txn.categoryId != null && txn.amount < 0 && !txn.isChild) {
        spentByCategory.update(
          txn.categoryId!,
          (v) => v + txn.amount.abs(),
          ifAbsent: () => txn.amount.abs(),
        );
      }
      for (final sub in txn.subtransactions) {
        if (sub.categoryId != null && sub.amount < 0) {
          spentByCategory.update(
            sub.categoryId!,
            (v) => v + sub.amount.abs(),
            ifAbsent: () => sub.amount.abs(),
          );
        }
      }
    }

    // Synthetic budgeted amounts for sample data
    const syntheticBudgets = <String, int>{
      'cat-rent': 150000,
      'cat-groceries': 40000,
      'cat-utilities': 15000,
      'cat-dining': 15000,
      'cat-entertainment': 5000,
      'cat-shopping': 10000,
    };

    return groups.where((g) => !g.isIncome).map((group) {
      final categoryData = group.categories.map((cat) {
        final budgeted = syntheticBudgets[cat.id] ?? 0;
        final spent = spentByCategory[cat.id] ?? 0;
        return BudgetCategoryData(
          category: cat,
          budgeted: budgeted,
          spent: spent,
          balance: budgeted - spent,
        );
      }).toList();

      final totalBudgeted = categoryData.fold(0, (s, c) => s + c.budgeted);
      final totalSpent = categoryData.fold(0, (s, c) => s + c.spent);

      return BudgetGroupData(
        group: group,
        categories: categoryData,
        totalBudgeted: totalBudgeted,
        totalSpent: totalSpent,
        totalBalance: totalBudgeted - totalSpent,
      );
    }).toList();
  }

  String _formatDate(int year, int month, int day) {
    final dt = DateTime(year, month, day);
    return '${dt.year}-${dt.month.toString().padLeft(2, '0')}-'
        '${dt.day.toString().padLeft(2, '0')}';
  }
}
