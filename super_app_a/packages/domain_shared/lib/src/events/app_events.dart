/// Base class for all app events
abstract class AppEvent {
  final DateTime timestamp;
  final String source;

  AppEvent({required this.source}) : timestamp = DateTime.now();
}

/// Event fired when theme is changed
class ThemeChangedEvent extends AppEvent {
  final bool isDarkMode;

  ThemeChangedEvent({
    required this.isDarkMode,
    required super.source,
  });
}

/// Event fired when user profile is updated
class UserProfileUpdatedEvent extends AppEvent {
  final String userId;
  final Map<String, dynamic> profile;

  UserProfileUpdatedEvent({
    required this.userId,
    required this.profile,
    required super.source,
  });
}

/// Event fired when budget server is connected
class BudgetServerConnectedEvent extends AppEvent {
  final String serverUrl;

  BudgetServerConnectedEvent({
    required this.serverUrl,
    required super.source,
  });
}

/// Event fired when budget server is disconnected
class BudgetServerDisconnectedEvent extends AppEvent {
  BudgetServerDisconnectedEvent({required super.source});
}
