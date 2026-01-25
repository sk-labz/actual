import 'package:equatable/equatable.dart';

class ServerConnectionEntity extends Equatable {
  final String serverUrl;
  final String authToken;
  final String? budgetFileId;

  const ServerConnectionEntity({
    required this.serverUrl,
    required this.authToken,
    this.budgetFileId,
  });

  @override
  List<Object?> get props => [serverUrl, authToken, budgetFileId];
}
