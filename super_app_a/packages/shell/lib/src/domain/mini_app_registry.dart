import 'package:domain_shared/domain_shared.dart';
import 'package:get_it/get_it.dart';
import '../injector.dart';

/// Singleton registry for managing mini-app lifecycle
class MiniAppRegistry {
  MiniAppRegistry._();

  static final MiniAppRegistry _instance = MiniAppRegistry._();

  /// Get the singleton instance
  static MiniAppRegistry get instance => _instance;

  /// Registered mini-apps by ID
  final Map<String, MiniApp> _miniApps = {};

  /// Track which mini-apps are initialized
  final Map<String, bool> _loadedMiniApps = {};

  /// Scoped dependency injectors for each mini-app
  final Map<String, GetIt> _miniAppInjectors = {};

  /// Register a mini-app
  ///
  /// This adds the mini-app to the registry but does NOT initialize it.
  /// Call [loadMiniApp] to initialize on-demand.
  void register(MiniApp miniApp) {
    if (_miniApps.containsKey(miniApp.id)) {
      throw Exception('Mini-app with id "${miniApp.id}" is already registered');
    }

    _miniApps[miniApp.id] = miniApp;
    _loadedMiniApps[miniApp.id] = false;

    // Create a scoped injector for this mini-app
    _miniAppInjectors[miniApp.id] = GetIt.asNewInstance();
  }

  /// Load (initialize) a mini-app by ID
  ///
  /// This creates a [MiniAppContext] with the shell injector, scoped mini-app
  /// injector, and event bus, then calls the mini-app's [initialize] method.
  ///
  /// Throws if mini-app is not registered or already loaded.
  Future<void> loadMiniApp(String id) async {
    if (!_miniApps.containsKey(id)) {
      throw Exception('Mini-app with id "$id" is not registered');
    }

    if (_loadedMiniApps[id] == true) {
      throw Exception('Mini-app with id "$id" is already loaded');
    }

    final miniApp = _miniApps[id]!;
    final miniAppInjector = _miniAppInjectors[id]!;

    // Create context with shell services and mini-app's scoped injector
    final context = MiniAppContext(
      shellInjector: shellInjector,
      miniAppInjector: miniAppInjector,
      eventBus: shellInjector<EventBus>(),
    );

    // Initialize the mini-app
    await miniApp.initialize(context);

    _loadedMiniApps[id] = true;
  }

  /// Check if a mini-app is loaded
  bool isLoaded(String id) {
    return _loadedMiniApps[id] ?? false;
  }

  /// Check if a mini-app is registered
  bool isRegistered(String id) {
    return _miniApps.containsKey(id);
  }

  /// Get a mini-app by ID
  ///
  /// Returns null if not registered.
  MiniApp? getMiniApp(String id) {
    return _miniApps[id];
  }

  /// Get all registered mini-apps
  List<MiniApp> getAllMiniApps() {
    return _miniApps.values.toList();
  }

  /// Dispose a mini-app by ID
  ///
  /// This calls the mini-app's [dispose] method, resets the scoped injector,
  /// and marks it as not loaded.
  ///
  /// The mini-app remains registered and can be loaded again.
  Future<void> disposeMiniApp(String id) async {
    if (!_miniApps.containsKey(id)) {
      throw Exception('Mini-app with id "$id" is not registered');
    }

    if (_loadedMiniApps[id] == false) {
      // Already disposed, nothing to do
      return;
    }

    final miniApp = _miniApps[id]!;

    // Dispose the mini-app
    await miniApp.dispose();

    // Reset the scoped injector
    final oldInjector = _miniAppInjectors[id]!;
    await oldInjector.reset();

    // Create a new scoped injector for future use
    _miniAppInjectors[id] = GetIt.asNewInstance();

    _loadedMiniApps[id] = false;
  }

  /// Dispose all loaded mini-apps
  Future<void> disposeAll() async {
    final loadedIds = _loadedMiniApps.entries
        .where((entry) => entry.value == true)
        .map((entry) => entry.key)
        .toList();

    for (final id in loadedIds) {
      await disposeMiniApp(id);
    }
  }
}
