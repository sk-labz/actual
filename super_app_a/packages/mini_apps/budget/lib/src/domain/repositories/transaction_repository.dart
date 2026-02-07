import 'package:core/src/utils/result.dart';
import '../entities/transaction_entity.dart';

abstract class TransactionRepository {
  Future<Result<List<TransactionEntity>>> getTransactions({
    String? accountId,
    String? startDate,
    String? endDate,
  });
  Future<Result<TransactionEntity>> getTransactionById(String id);
  Future<Result<List<TransactionEntity>>> getTransactionsByAccount(
      String accountId);
}
