import 'package:core/src/utils/result.dart';
import '../entities/budget_entity.dart';
import '../entities/category_entity.dart';
import '../entities/category_group_entity.dart';
import '../entities/payee_entity.dart';

abstract class BudgetRepository {
  Future<Result<List<BudgetEntity>>> getBudgets();
  Future<Result<BudgetEntity>> getBudgetById(String id);
  Future<Result<List<CategoryGroupEntity>>> getCategoryGroups();
  Future<Result<List<CategoryEntity>>> getCategories();
  Future<Result<List<PayeeEntity>>> getPayees();
}
