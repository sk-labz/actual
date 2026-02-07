import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:core/src/utils/result.dart';
import '../../../domain/usecases/auth_usecases.dart';

part 'auth_state.dart';

class AuthCubit extends Cubit<AuthState> {
  final LoginToServer _loginToServer;
  final ValidateServerToken _validateServerToken;
  final SaveServerConnection _saveServerConnection;
  final GetSavedConnection _getSavedConnection;
  final DisconnectFromServer _disconnectFromServer;

  AuthCubit({
    required LoginToServer loginToServer,
    required ValidateServerToken validateServerToken,
    required SaveServerConnection saveServerConnection,
    required GetSavedConnection getSavedConnection,
    required DisconnectFromServer disconnectFromServer,
  })  : _loginToServer = loginToServer,
        _validateServerToken = validateServerToken,
        _saveServerConnection = saveServerConnection,
        _getSavedConnection = getSavedConnection,
        _disconnectFromServer = disconnectFromServer,
        super(const AuthState.initial());

  Future<void> checkSavedConnection() async {
    emit(const AuthState(status: AuthStatus.checking));

    final result = await _getSavedConnection();
    switch (result) {
      case Failure():
        emit(const AuthState(status: AuthStatus.disconnected));
        return;
      case Success(data: final connection):
        if (connection == null) {
          emit(const AuthState(status: AuthStatus.disconnected));
          return;
        }

        final validateResult = await _validateServerToken(
          connection.serverUrl,
          connection.authToken,
        );
        switch (validateResult) {
          case Success(data: final isValid) when isValid:
            emit(AuthState(
              status: AuthStatus.connected,
              serverUrl: connection.serverUrl,
              authToken: connection.authToken,
              budgetFileId: connection.budgetFileId,
            ));
          default:
            emit(const AuthState(
              status: AuthStatus.disconnected,
              errorMessage: 'Session expired. Please reconnect.',
            ));
        }
    }
  }

  Future<void> connect(
      String serverUrl, String password, String? fileId) async {
    emit(const AuthState(status: AuthStatus.connecting));

    final loginResult = await _loginToServer(serverUrl, password);
    switch (loginResult) {
      case Failure(exception: final e):
        emit(AuthState(
          status: AuthStatus.error,
          errorMessage: e.message,
        ));
        return;
      case Success(data: final token):
        final validateResult = await _validateServerToken(serverUrl, token);
        switch (validateResult) {
          case Success(data: final isValid) when isValid:
            final saveResult =
                await _saveServerConnection(serverUrl, token, fileId);
            switch (saveResult) {
              case Failure(exception: final e):
                emit(AuthState(
                  status: AuthStatus.error,
                  errorMessage: 'Failed to save connection: ${e.message}',
                ));
              case Success():
                emit(AuthState(
                  status: AuthStatus.connected,
                  serverUrl: serverUrl,
                  authToken: token,
                  budgetFileId: fileId,
                ));
            }
          default:
            emit(const AuthState(
              status: AuthStatus.error,
              errorMessage: 'Token validation failed after login.',
            ));
        }
    }
  }

  void enterDemoMode() {
    emit(const AuthState(status: AuthStatus.demo));
  }

  Future<void> disconnect() async {
    if (state.status != AuthStatus.demo) {
      await _disconnectFromServer();
    }
    emit(const AuthState(status: AuthStatus.disconnected));
  }
}
