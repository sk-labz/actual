import 'package:equatable/equatable.dart';

sealed class AppException extends Equatable implements Exception {
  final String message;
  const AppException(this.message);

  @override
  List<Object?> get props => [message];
}

class NetworkAppException extends AppException {
  final int? statusCode;
  const NetworkAppException(super.message, {this.statusCode});

  @override
  List<Object?> get props => [message, statusCode];
}

class StorageException extends AppException {
  const StorageException(super.message);
}

class ParseException extends AppException {
  const ParseException(super.message);
}

class AuthException extends AppException {
  const AuthException(super.message);
}

class UnknownException extends AppException {
  const UnknownException([super.message = 'An unknown error occurred']);
}
