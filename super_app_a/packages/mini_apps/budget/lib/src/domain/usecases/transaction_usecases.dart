import 'package:core/src/utils/result.dart';
import '../entities/transaction_entity.dart';
import '../repositories/transaction_repository.dart';

class GetTransactions {
  final TransactionRepository _repository;

  const GetTransactions(this._repository);

  Future<Result<List<TransactionEntity>>> call({
    String? accountId,
    String? startDate,
    String? endDate,
  }) =>
      _repository.getTransactions(
        accountId: accountId,
        startDate: startDate,
        endDate: endDate,
      );
}

class GetTransactionById {
  final TransactionRepository _repository;

  const GetTransactionById(this._repository);

  Future<Result<TransactionEntity>> call(String id) =>
      _repository.getTransactionById(id);
}

class GetTransactionsByAccount {
  final TransactionRepository _repository;

  const GetTransactionsByAccount(this._repository);

  Future<Result<List<TransactionEntity>>> call(String accountId) =>
      _repository.getTransactionsByAccount(accountId);
}
