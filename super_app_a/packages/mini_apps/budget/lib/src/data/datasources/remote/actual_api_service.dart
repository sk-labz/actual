import 'package:dio/dio.dart';

import 'package:core/src/exceptions/app_exception.dart';
import 'package:core/src/network/dio_client.dart';

abstract class ActualApiService {
  Future<String> login(String password);
  Future<bool> validateToken();
  Future<bool> needsBootstrap();
  Future<List<Map<String, dynamic>>> listUserFiles();
  Future<Map<String, dynamic>> getUserFileInfo(String fileId);
}

class ActualApiServiceImpl implements ActualApiService {
  final DioClient _client;

  const ActualApiServiceImpl({required DioClient client}) : _client = client;

  @override
  Future<String> login(String password) async {
    try {
      final response = await _client.post(
        '/account/login',
        data: {'password': password},
      );
      final data = _extractData(response);
      final token = data['token'] as String?;
      if (token == null) {
        throw const AuthException('Login failed: no token returned');
      }
      return token;
    } on DioException catch (e) {
      throw NetworkAppException(
        e.message ?? 'Login request failed',
        statusCode: e.response?.statusCode,
      );
    }
  }

  @override
  Future<bool> validateToken() async {
    try {
      final response = await _client.get('/account/validate');
      final body = response.data as Map<String, dynamic>;
      return body['status'] == 'ok';
    } on DioException catch (e) {
      throw NetworkAppException(
        e.message ?? 'Token validation failed',
        statusCode: e.response?.statusCode,
      );
    }
  }

  @override
  Future<bool> needsBootstrap() async {
    try {
      final response = await _client.get('/account/needs-bootstrap');
      final body = response.data as Map<String, dynamic>;
      final data = body['data'] as Map<String, dynamic>?;
      return data?['bootstrapped'] == false;
    } on DioException catch (e) {
      throw NetworkAppException(
        e.message ?? 'Bootstrap check failed',
        statusCode: e.response?.statusCode,
      );
    }
  }

  @override
  Future<List<Map<String, dynamic>>> listUserFiles() async {
    try {
      final response = await _client.get('/sync/list-user-files');
      final data = _extractData(response);
      final files = data['data'] as List<dynamic>?;
      return files?.cast<Map<String, dynamic>>() ?? [];
    } on DioException catch (e) {
      throw NetworkAppException(
        e.message ?? 'Failed to list user files',
        statusCode: e.response?.statusCode,
      );
    }
  }

  @override
  Future<Map<String, dynamic>> getUserFileInfo(String fileId) async {
    try {
      final response = await _client.get(
        '/sync/get-user-file-info',
        queryParameters: {'fileId': fileId},
      );
      return _extractData(response);
    } on DioException catch (e) {
      throw NetworkAppException(
        e.message ?? 'Failed to get file info',
        statusCode: e.response?.statusCode,
      );
    }
  }

  Map<String, dynamic> _extractData(Response response) {
    final body = response.data as Map<String, dynamic>;
    if (body['status'] != 'ok') {
      final reason = body['reason'] as String? ?? 'Unknown error';
      throw NetworkAppException('API error: $reason');
    }
    return body['data'] as Map<String, dynamic>? ?? body;
  }
}
