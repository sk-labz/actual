import 'package:core/src/utils/result.dart';
import '../entities/account_entity.dart';

abstract class AccountRepository {
  Future<Result<List<AccountEntity>>> getAccounts();
  Future<Result<AccountEntity>> getAccountById(String id);
}
