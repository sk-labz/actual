import 'package:auto_route/auto_route.dart';

import 'shell_router.gr.dart';

/// Shell router - manages navigation within the super app
@AutoRouterConfig()
class ShellRouter extends RootStackRouter {
  @override
  List<AutoRoute> get routes => [
        // Placeholder route - will be replaced with HomeRoute
        AutoRoute(
          page: PlaceholderRoute.page,
          initial: true,
        ),
      ];
}
