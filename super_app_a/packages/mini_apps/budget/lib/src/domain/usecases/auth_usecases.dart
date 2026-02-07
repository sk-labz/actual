import 'package:core/src/utils/result.dart';
import '../entities/server_connection_entity.dart';
import '../repositories/auth_repository.dart';

class LoginToServer {
  final AuthRepository _repository;

  const LoginToServer(this._repository);

  Future<Result<String>> call(String serverUrl, String password) =>
      _repository.login(serverUrl, password);
}

class ValidateServerToken {
  final AuthRepository _repository;

  const ValidateServerToken(this._repository);

  Future<Result<bool>> call(String serverUrl, String token) =>
      _repository.validateToken(serverUrl, token);
}

class SaveServerConnection {
  final AuthRepository _repository;

  const SaveServerConnection(this._repository);

  Future<Result<void>> call(
          String serverUrl, String token, String? fileId) =>
      _repository.saveConnection(serverUrl, token, fileId);
}

class GetSavedConnection {
  final AuthRepository _repository;

  const GetSavedConnection(this._repository);

  Future<Result<ServerConnectionEntity?>> call() =>
      _repository.getSavedConnection();
}

class DisconnectFromServer {
  final AuthRepository _repository;

  const DisconnectFromServer(this._repository);

  Future<Result<void>> call() => _repository.clearConnection();
}
