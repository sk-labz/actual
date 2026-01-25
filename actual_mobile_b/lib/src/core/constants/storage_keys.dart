/// Storage keys with 'ab_' prefix to avoid collisions
/// between Version A and Version B apps.
class StorageKeys {
  StorageKeys._();

  static const String prefix = 'ab_';

  // Server connection
  static const String serverUrl = '${prefix}server_url';
  static const String serverPassword = '${prefix}server_password';
  static const String authToken = '${prefix}auth_token';
  static const String tunnelUrl = '${prefix}tunnel_url';

  // User preferences
  static const String themeMode = '${prefix}theme_mode';
  static const String lastSyncTime = '${prefix}last_sync_time';
  static const String selectedBudgetId = '${prefix}selected_budget_id';

  // Connection
  static const String preferLocalNetwork = '${prefix}prefer_local_network';
  static const String localServerIp = '${prefix}local_server_ip';
}
