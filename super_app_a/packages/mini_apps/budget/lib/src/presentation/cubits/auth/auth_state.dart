part of 'auth_cubit.dart';

enum AuthStatus {
  initial,
  checking,
  disconnected,
  connecting,
  connected,
  demo,
  error,
}

class AuthState extends Equatable {
  final AuthStatus status;
  final String? serverUrl;
  final String? authToken;
  final String? budgetFileId;
  final String? errorMessage;

  const AuthState({
    required this.status,
    this.serverUrl,
    this.authToken,
    this.budgetFileId,
    this.errorMessage,
  });

  const AuthState.initial() : this(status: AuthStatus.initial);

  @override
  List<Object?> get props =>
      [status, serverUrl, authToken, budgetFileId, errorMessage];
}
