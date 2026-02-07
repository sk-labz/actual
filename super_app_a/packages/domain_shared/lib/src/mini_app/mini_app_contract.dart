import 'package:auto_route/auto_route.dart';
import 'package:flutter/widgets.dart';
import 'mini_app_context.dart';
import 'mini_app_metadata.dart';

/// Contract that all mini-apps must implement
abstract class MiniApp {
  /// Unique identifier for this mini-app
  String get id;

  /// Display metadata for this mini-app
  MiniAppMetadata get metadata;

  /// Initialize the mini-app with context from the shell
  Future<void> initialize(MiniAppContext context);

  /// Get the routes provided by this mini-app
  /// All routes should be prefixed with /miniapp/{id}/
  List<AutoRoute> get routes;

  /// Build the home widget (entry point) for this mini-app
  Widget buildHomeWidget(BuildContext context);

  /// Check if mini-app requires initial setup
  Future<bool> requiresSetup();

  /// Cleanup when mini-app is disposed
  Future<void> dispose();
}
