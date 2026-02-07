import 'package:flutter_test/flutter_test.dart';
import 'package:domain_shared/domain_shared.dart';
import 'package:flutter/material.dart';

void main() {
  group('Domain Shared Package Exports', () {
    test('EventBus can fire and receive events', () async {
      final eventBus = EventBus();
      final events = <ThemeChangedEvent>[];

      // Subscribe to events
      final subscription = eventBus.on<ThemeChangedEvent>().listen((event) {
        events.add(event);
      });

      // Fire events
      eventBus.fire(ThemeChangedEvent(isDarkMode: true, source: 'test'));
      eventBus.fire(ThemeChangedEvent(isDarkMode: false, source: 'test'));

      // Wait for events to propagate
      await Future.delayed(const Duration(milliseconds: 100));

      expect(events.length, equals(2));
      expect(events[0].isDarkMode, isTrue);
      expect(events[1].isDarkMode, isFalse);

      await subscription.cancel();
      eventBus.dispose();
    });

    test('MiniAppMetadata can be created', () {
      const metadata = MiniAppMetadata(
        name: 'Test App',
        description: 'Test Description',
        icon: Icons.apps,
        primaryColor: Colors.blue,
        version: '1.0.0',
      );

      expect(metadata.name, equals('Test App'));
      expect(metadata.version, equals('1.0.0'));
    });

    test('AppEvent has timestamp and source', () {
      final event = ThemeChangedEvent(isDarkMode: true, source: 'test');

      expect(event.source, equals('test'));
      expect(event.timestamp, isNotNull);
      expect(event.timestamp.isBefore(DateTime.now().add(const Duration(seconds: 1))), isTrue);
    });

    test('Different event types can be distinguished', () {
      final eventBus = EventBus();
      final themeEvents = <ThemeChangedEvent>[];
      final budgetEvents = <BudgetServerConnectedEvent>[];

      eventBus.on<ThemeChangedEvent>().listen((event) => themeEvents.add(event));
      eventBus.on<BudgetServerConnectedEvent>().listen((event) => budgetEvents.add(event));

      eventBus.fire(ThemeChangedEvent(isDarkMode: true, source: 'shell'));
      eventBus.fire(BudgetServerConnectedEvent(serverUrl: 'http://test', source: 'budget'));
      eventBus.fire(ThemeChangedEvent(isDarkMode: false, source: 'shell'));

      Future.delayed(const Duration(milliseconds: 100), () {
        expect(themeEvents.length, equals(2));
        expect(budgetEvents.length, equals(1));
      });

      eventBus.dispose();
    });
  });
}
