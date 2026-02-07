import 'package:core/src/utils/result.dart';
import '../entities/server_connection_entity.dart';

abstract class AuthRepository {
  Future<Result<String>> login(String serverUrl, String password);
  Future<Result<bool>> validateToken(String serverUrl, String token);
  Future<Result<void>> saveConnection(
      String serverUrl, String token, String? fileId);
  Future<Result<ServerConnectionEntity?>> getSavedConnection();
  Future<Result<void>> clearConnection();
}
