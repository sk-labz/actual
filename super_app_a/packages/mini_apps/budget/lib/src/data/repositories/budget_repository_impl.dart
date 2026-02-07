import 'package:core/src/exceptions/app_exception.dart';
import 'package:core/src/utils/result.dart';
import '../../domain/entities/budget_entity.dart';
import '../../domain/entities/category_entity.dart';
import '../../domain/entities/category_group_entity.dart';
import '../../domain/entities/payee_entity.dart';
import '../../domain/repositories/budget_repository.dart';
import '../datasources/sample/sample_data_service.dart';

class BudgetRepositoryImpl implements BudgetRepository {
  final SampleDataService _sampleDataService;

  const BudgetRepositoryImpl({
    required SampleDataService sampleDataService,
  }) : _sampleDataService = sampleDataService;

  @override
  Future<Result<List<BudgetEntity>>> getBudgets() async {
    if (_sampleDataService.useSampleData) {
      final entities =
          SampleDataService.budgets.map((m) => m.toEntity()).toList();
      return Success(entities);
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }

  @override
  Future<Result<BudgetEntity>> getBudgetById(String id) async {
    if (_sampleDataService.useSampleData) {
      final model = _sampleDataService.getBudgetById(id);
      if (model != null) {
        return Success(model.toEntity());
      }
      return Failure(StorageException('Budget not found: $id'));
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }

  @override
  Future<Result<List<CategoryGroupEntity>>> getCategoryGroups() async {
    if (_sampleDataService.useSampleData) {
      final entities =
          SampleDataService.categoryGroups.map((m) => m.toEntity()).toList();
      return Success(entities);
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }

  @override
  Future<Result<List<CategoryEntity>>> getCategories() async {
    if (_sampleDataService.useSampleData) {
      final entities =
          SampleDataService.categories.map((m) => m.toEntity()).toList();
      return Success(entities);
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }

  @override
  Future<Result<List<PayeeEntity>>> getPayees() async {
    if (_sampleDataService.useSampleData) {
      final entities =
          SampleDataService.payees.map((m) => m.toEntity()).toList();
      return Success(entities);
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }
}
