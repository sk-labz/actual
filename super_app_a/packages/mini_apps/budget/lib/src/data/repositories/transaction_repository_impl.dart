import 'package:core/src/exceptions/app_exception.dart';
import 'package:core/src/utils/result.dart';
import '../../domain/entities/transaction_entity.dart';
import '../../domain/repositories/transaction_repository.dart';
import '../datasources/sample/sample_data_service.dart';

class TransactionRepositoryImpl implements TransactionRepository {
  final SampleDataService _sampleDataService;

  const TransactionRepositoryImpl({
    required SampleDataService sampleDataService,
  }) : _sampleDataService = sampleDataService;

  @override
  Future<Result<List<TransactionEntity>>> getTransactions({
    String? accountId,
    String? startDate,
    String? endDate,
  }) async {
    if (_sampleDataService.useSampleData) {
      final models = _sampleDataService.getFilteredTransactions(
        accountId: accountId,
        startDate: startDate,
        endDate: endDate,
      );
      return Success(models.map((m) => m.toEntity()).toList());
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }

  @override
  Future<Result<TransactionEntity>> getTransactionById(String id) async {
    if (_sampleDataService.useSampleData) {
      final model = _sampleDataService.getTransactionById(id);
      if (model != null) {
        return Success(model.toEntity());
      }
      return Failure(StorageException('Transaction not found: $id'));
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }

  @override
  Future<Result<List<TransactionEntity>>> getTransactionsByAccount(
      String accountId) async {
    if (_sampleDataService.useSampleData) {
      final models = _sampleDataService.getTransactionsByAccount(accountId);
      return Success(models.map((m) => m.toEntity()).toList());
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }
}
