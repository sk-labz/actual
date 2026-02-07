import '../../config/constants/storage_keys.dart';
import 'package:core/src/exceptions/app_exception.dart';
import 'package:core/src/network/dio_client.dart';
import 'package:core/src/utils/result.dart';
import '../../domain/entities/server_connection_entity.dart';
import '../../domain/repositories/auth_repository.dart';
import '../datasources/local/local_storage_service.dart';
import '../datasources/remote/actual_api_service.dart';

class AuthRepositoryImpl implements AuthRepository {
  final ActualApiService _apiService;
  final DioClient _dioClient;
  final LocalStorageService _storageService;

  const AuthRepositoryImpl({
    required ActualApiService apiService,
    required DioClient dioClient,
    required LocalStorageService storageService,
  })  : _apiService = apiService,
        _dioClient = dioClient,
        _storageService = storageService;

  @override
  Future<Result<String>> login(String serverUrl, String password) async {
    try {
      _dioClient.setBaseUrl(serverUrl);
      final token = await _apiService.login(password);
      _dioClient.setAuthToken(token);
      return Success(token);
    } on AppException catch (e) {
      return Failure(e);
    } catch (e) {
      return Failure(UnknownException(e.toString()));
    }
  }

  @override
  Future<Result<bool>> validateToken(String serverUrl, String token) async {
    try {
      _dioClient.setBaseUrl(serverUrl);
      _dioClient.setAuthToken(token);
      final isValid = await _apiService.validateToken();
      return Success(isValid);
    } on AppException catch (e) {
      return Failure(e);
    } catch (e) {
      return Failure(UnknownException(e.toString()));
    }
  }

  @override
  Future<Result<void>> saveConnection(
      String serverUrl, String token, String? fileId) async {
    try {
      await _storageService.saveString(StorageKeys.serverUrl, serverUrl);
      await _storageService.saveSecure(StorageKeys.authToken, token);
      if (fileId != null) {
        await _storageService.saveString(StorageKeys.selectedBudgetId, fileId);
      }
      return const Success(null);
    } catch (e) {
      return Failure(StorageException('Failed to save connection: $e'));
    }
  }

  @override
  Future<Result<ServerConnectionEntity?>> getSavedConnection() async {
    try {
      final serverUrl = _storageService.readString(StorageKeys.serverUrl);
      final token = await _storageService.readSecure(StorageKeys.authToken);

      if (serverUrl == null || token == null) {
        return const Success(null);
      }

      final fileId = _storageService.readString(StorageKeys.selectedBudgetId);

      return Success(ServerConnectionEntity(
        serverUrl: serverUrl,
        authToken: token,
        budgetFileId: fileId,
      ));
    } catch (e) {
      return Failure(StorageException('Failed to read connection: $e'));
    }
  }

  @override
  Future<Result<void>> clearConnection() async {
    try {
      await _storageService.deleteSecure(StorageKeys.authToken);
      await _storageService.remove(StorageKeys.serverUrl);
      await _storageService.remove(StorageKeys.selectedBudgetId);
      return const Success(null);
    } catch (e) {
      return Failure(StorageException('Failed to clear connection: $e'));
    }
  }
}
