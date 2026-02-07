import 'dart:async';
import 'app_events.dart';

/// Simple pub/sub event bus for cross-mini-app communication
class EventBus {
  final StreamController<AppEvent> _controller =
      StreamController<AppEvent>.broadcast();

  /// Subscribe to events of type T
  Stream<T> on<T extends AppEvent>() {
    return _controller.stream.where((event) => event is T).cast<T>();
  }

  /// Fire an event to all subscribers
  void fire(AppEvent event) {
    _controller.add(event);
  }

  /// Dispose of the event bus
  void dispose() {
    _controller.close();
  }
}
