/// Storage namespace utility to prevent key conflicts between mini-apps
class StorageNamespace {
  final String _prefix;

  const StorageNamespace._(this._prefix);

  /// Shell namespace for core shell services
  static const shell = StorageNamespace._('shell');

  /// Budget mini-app namespace
  static const budget = StorageNamespace._('budget');

  /// Creates a namespaced key
  String key(String key) => '${_prefix}_$key';

  /// Creates a secure storage namespaced key
  String secureKey(String key) => '${_prefix}_secure_$key';
}
