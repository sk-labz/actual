import 'package:get_it/get_it.dart';
import '../events/event_bus.dart';

/// Context provided by shell to mini-apps during initialization
class MiniAppContext {
  /// Shared storage service (accessed via shell injector)
  final GetIt shellInjector;

  /// Mini-app's own scoped dependency injector
  final GetIt miniAppInjector;

  /// Event bus for cross-mini-app communication
  final EventBus eventBus;

  const MiniAppContext({
    required this.shellInjector,
    required this.miniAppInjector,
    required this.eventBus,
  });
}
