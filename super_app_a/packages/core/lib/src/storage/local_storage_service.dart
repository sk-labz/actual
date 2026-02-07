import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

abstract class LocalStorageService {
  // Secure storage (tokens, passwords)
  Future<void> saveSecure(String key, String value);
  Future<String?> readSecure(String key);
  Future<void> deleteSecure(String key);

  // SharedPreferences (settings, flags)
  Future<void> saveString(String key, String value);
  String? readString(String key);
  Future<void> saveBool(String key, bool value);
  bool? readBool(String key);
  Future<void> remove(String key);
  Future<void> clearAll();
}

class LocalStorageServiceImpl implements LocalStorageService {
  final FlutterSecureStorage _secureStorage;
  final SharedPreferences _prefs;

  const LocalStorageServiceImpl({
    required FlutterSecureStorage secureStorage,
    required SharedPreferences prefs,
  })  : _secureStorage = secureStorage,
        _prefs = prefs;

  // Secure storage

  @override
  Future<void> saveSecure(String key, String value) =>
      _secureStorage.write(key: key, value: value);

  @override
  Future<String?> readSecure(String key) => _secureStorage.read(key: key);

  @override
  Future<void> deleteSecure(String key) => _secureStorage.delete(key: key);

  // SharedPreferences

  @override
  Future<void> saveString(String key, String value) =>
      _prefs.setString(key, value);

  @override
  String? readString(String key) => _prefs.getString(key);

  @override
  Future<void> saveBool(String key, bool value) => _prefs.setBool(key, value);

  @override
  bool? readBool(String key) => _prefs.getBool(key);

  @override
  Future<void> remove(String key) => _prefs.remove(key);

  @override
  Future<void> clearAll() async {
    await _secureStorage.deleteAll();
    await _prefs.clear();
  }
}
