import 'package:core/src/utils/result.dart';
import '../entities/budget_entity.dart';
import '../entities/category_entity.dart';
import '../entities/category_group_entity.dart';
import '../entities/payee_entity.dart';
import '../repositories/budget_repository.dart';

class GetBudgets {
  final BudgetRepository _repository;

  const GetBudgets(this._repository);

  Future<Result<List<BudgetEntity>>> call() => _repository.getBudgets();
}

class GetBudgetById {
  final BudgetRepository _repository;

  const GetBudgetById(this._repository);

  Future<Result<BudgetEntity>> call(String id) =>
      _repository.getBudgetById(id);
}

class GetCategoryGroups {
  final BudgetRepository _repository;

  const GetCategoryGroups(this._repository);

  Future<Result<List<CategoryGroupEntity>>> call() =>
      _repository.getCategoryGroups();
}

class GetCategories {
  final BudgetRepository _repository;

  const GetCategories(this._repository);

  Future<Result<List<CategoryEntity>>> call() => _repository.getCategories();
}

class GetPayees {
  final BudgetRepository _repository;

  const GetPayees(this._repository);

  Future<Result<List<PayeeEntity>>> call() => _repository.getPayees();
}
