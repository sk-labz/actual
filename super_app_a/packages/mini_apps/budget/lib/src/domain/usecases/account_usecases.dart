import 'package:core/src/utils/result.dart';
import '../entities/account_entity.dart';
import '../repositories/account_repository.dart';

class GetAccounts {
  final AccountRepository _repository;

  const GetAccounts(this._repository);

  Future<Result<List<AccountEntity>>> call() => _repository.getAccounts();
}

class GetAccountById {
  final AccountRepository _repository;

  const GetAccountById(this._repository);

  Future<Result<AccountEntity>> call(String id) =>
      _repository.getAccountById(id);
}
