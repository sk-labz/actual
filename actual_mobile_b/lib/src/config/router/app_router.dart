import 'package:auto_route/auto_route.dart';

import 'app_router.gr.dart';

@AutoRouterConfig()
class AppRouter extends RootStackRouter {
  @override
  List<AutoRoute> get routes => [
        AutoRoute(page: AuthGuardRoute.page, initial: true),
        AutoRoute(page: SetupRoute.page),
        AutoRoute(page: QrScannerRoute.page),
        AutoRoute(page: ManualEntryRoute.page),
        AutoRoute(
          page: AppShellRoute.page,
          children: [
            AutoRoute(page: AccountsRoute.page, initial: true),
            AutoRoute(page: BudgetRoute.page),
            AutoRoute(page: SettingsRoute.page),
          ],
        ),
        AutoRoute(page: AccountTransactionsRoute.page),
      ];
}
