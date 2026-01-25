import 'package:dio/dio.dart';
import 'package:equatable/equatable.dart';

class NetworkException extends Equatable implements Exception {
  final String message;
  final int? statusCode;

  const NetworkException({required this.message, this.statusCode});

  factory NetworkException.fromDioException(DioException error) {
    switch (error.type) {
      case DioExceptionType.connectionTimeout:
        return const NetworkException(message: 'Connection timed out');
      case DioExceptionType.sendTimeout:
        return const NetworkException(message: 'Send timed out');
      case DioExceptionType.receiveTimeout:
        return const NetworkException(message: 'Receive timed out');
      case DioExceptionType.badResponse:
        return NetworkException(
          message: _handleBadResponse(error.response?.statusCode),
          statusCode: error.response?.statusCode,
        );
      case DioExceptionType.cancel:
        return const NetworkException(message: 'Request cancelled');
      case DioExceptionType.connectionError:
        return const NetworkException(
            message: 'No internet connection. Check your network.');
      default:
        return const NetworkException(message: 'Something went wrong');
    }
  }

  static String _handleBadResponse(int? statusCode) {
    switch (statusCode) {
      case 400:
        return 'Bad request';
      case 401:
        return 'Unauthorized. Please check your credentials.';
      case 403:
        return 'Forbidden';
      case 404:
        return 'Server not found. Check the URL.';
      case 500:
        return 'Internal server error';
      default:
        return 'Something went wrong';
    }
  }

  @override
  List<Object?> get props => [message, statusCode];
}
