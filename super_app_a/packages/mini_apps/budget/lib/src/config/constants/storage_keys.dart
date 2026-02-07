import 'package:core/core.dart';

/// Storage keys for budget mini-app using namespacing
class StorageKeys {
  StorageKeys._();

  static const _namespace = StorageNamespace.budget;

  // Server connection
  static String get serverUrl => _namespace.key('server_url');
  static String get serverPassword => _namespace.secureKey('server_password');
  static String get authToken => _namespace.secureKey('auth_token');
  static String get tunnelUrl => _namespace.key('tunnel_url');

  // User preferences
  static String get themeMode => _namespace.key('theme_mode');
  static String get lastSyncTime => _namespace.key('last_sync_time');
  static String get selectedBudgetId => _namespace.key('selected_budget_id');

  // Connection
  static String get preferLocalNetwork => _namespace.key('prefer_local_network');
  static String get localServerIp => _namespace.key('local_server_ip');
}
