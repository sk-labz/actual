import 'package:core/core.dart';
import 'package:domain_shared/domain_shared.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Global shell injector - shared across the entire app
final shellInjector = GetIt.instance;

/// Initialize shell-level dependencies
/// These are shared services available to all mini-apps
Future<void> initShellDependencies() async {
  // ── External Dependencies ──
  final sharedPrefs = await SharedPreferences.getInstance();
  shellInjector.registerLazySingleton<SharedPreferences>(() => sharedPrefs);

  const secureStorage = FlutterSecureStorage();
  shellInjector.registerLazySingleton<FlutterSecureStorage>(
    () => secureStorage,
  );

  // ── Core Services ──

  // Storage service - shared by all mini-apps with namespacing
  shellInjector.registerLazySingleton<LocalStorageService>(
    () => LocalStorageServiceImpl(
      secureStorage: shellInjector<FlutterSecureStorage>(),
      prefs: shellInjector<SharedPreferences>(),
    ),
  );

  // Event bus - for cross-mini-app communication
  shellInjector.registerLazySingleton<EventBus>(() => EventBus());

  // ── Shell UI State ──

  // Theme management - persisted with HydratedBloc
  shellInjector.registerLazySingleton<ThemeCubit>(() => ThemeCubit());

  // Note: SuperAuthCubit will be added in the next sub-task
}
