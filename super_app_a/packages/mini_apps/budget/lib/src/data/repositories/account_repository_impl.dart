import 'package:core/src/exceptions/app_exception.dart';
import 'package:core/src/utils/result.dart';
import '../../domain/entities/account_entity.dart';
import '../../domain/repositories/account_repository.dart';
import '../datasources/sample/sample_data_service.dart';

class AccountRepositoryImpl implements AccountRepository {
  final SampleDataService _sampleDataService;

  const AccountRepositoryImpl({
    required SampleDataService sampleDataService,
  }) : _sampleDataService = sampleDataService;

  @override
  Future<Result<List<AccountEntity>>> getAccounts() async {
    if (_sampleDataService.useSampleData) {
      final entities =
          SampleDataService.accounts.map((m) => m.toEntity()).toList();
      return Success(entities);
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }

  @override
  Future<Result<AccountEntity>> getAccountById(String id) async {
    if (_sampleDataService.useSampleData) {
      final model = _sampleDataService.getAccountById(id);
      if (model != null) {
        return Success(model.toEntity());
      }
      return Failure(StorageException('Account not found: $id'));
    }
    return const Failure(
      StorageException('Real data source not yet implemented'),
    );
  }
}
