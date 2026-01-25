// dart format width=80
// GENERATED CODE - DO NOT MODIFY BY HAND

// **************************************************************************
// AutoRouterGenerator
// **************************************************************************

// ignore_for_file: type=lint
// coverage:ignore-file

// ignore_for_file: no_leading_underscores_for_library_prefixes
import 'package:actual_mobile_b/src/presentation/screens/account_transactions_screen.dart'
    as _i1;
import 'package:actual_mobile_b/src/presentation/screens/accounts_screen.dart'
    as _i2;
import 'package:actual_mobile_b/src/presentation/screens/app_shell_screen.dart'
    as _i3;
import 'package:actual_mobile_b/src/presentation/screens/auth_guard_screen.dart'
    as _i4;
import 'package:actual_mobile_b/src/presentation/screens/budget_screen.dart'
    as _i5;
import 'package:actual_mobile_b/src/presentation/screens/manual_entry_screen.dart'
    as _i6;
import 'package:actual_mobile_b/src/presentation/screens/qr_scanner_screen.dart'
    as _i7;
import 'package:actual_mobile_b/src/presentation/screens/settings_screen.dart'
    as _i8;
import 'package:actual_mobile_b/src/presentation/screens/setup_screen.dart'
    as _i9;
import 'package:auto_route/auto_route.dart' as _i10;
import 'package:flutter/material.dart' as _i11;

/// generated route for
/// [_i1.AccountTransactionsScreen]
class AccountTransactionsRoute
    extends _i10.PageRouteInfo<AccountTransactionsRouteArgs> {
  AccountTransactionsRoute({
    _i11.Key? key,
    required String accountId,
    List<_i10.PageRouteInfo>? children,
  }) : super(
         AccountTransactionsRoute.name,
         args: AccountTransactionsRouteArgs(key: key, accountId: accountId),
         rawPathParams: {'accountId': accountId},
         initialChildren: children,
       );

  static const String name = 'AccountTransactionsRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      final pathParams = data.inheritedPathParams;
      final args = data.argsAs<AccountTransactionsRouteArgs>(
        orElse: () => AccountTransactionsRouteArgs(
          accountId: pathParams.getString('accountId'),
        ),
      );
      return _i1.AccountTransactionsScreen(
        key: args.key,
        accountId: args.accountId,
      );
    },
  );
}

class AccountTransactionsRouteArgs {
  const AccountTransactionsRouteArgs({this.key, required this.accountId});

  final _i11.Key? key;

  final String accountId;

  @override
  String toString() {
    return 'AccountTransactionsRouteArgs{key: $key, accountId: $accountId}';
  }
}

/// generated route for
/// [_i2.AccountsScreen]
class AccountsRoute extends _i10.PageRouteInfo<void> {
  const AccountsRoute({List<_i10.PageRouteInfo>? children})
    : super(AccountsRoute.name, initialChildren: children);

  static const String name = 'AccountsRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      return const _i2.AccountsScreen();
    },
  );
}

/// generated route for
/// [_i3.AppShellScreen]
class AppShellRoute extends _i10.PageRouteInfo<void> {
  const AppShellRoute({List<_i10.PageRouteInfo>? children})
    : super(AppShellRoute.name, initialChildren: children);

  static const String name = 'AppShellRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      return const _i3.AppShellScreen();
    },
  );
}

/// generated route for
/// [_i4.AuthGuardScreen]
class AuthGuardRoute extends _i10.PageRouteInfo<void> {
  const AuthGuardRoute({List<_i10.PageRouteInfo>? children})
    : super(AuthGuardRoute.name, initialChildren: children);

  static const String name = 'AuthGuardRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      return const _i4.AuthGuardScreen();
    },
  );
}

/// generated route for
/// [_i5.BudgetScreen]
class BudgetRoute extends _i10.PageRouteInfo<void> {
  const BudgetRoute({List<_i10.PageRouteInfo>? children})
    : super(BudgetRoute.name, initialChildren: children);

  static const String name = 'BudgetRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      return const _i5.BudgetScreen();
    },
  );
}

/// generated route for
/// [_i6.ManualEntryScreen]
class ManualEntryRoute extends _i10.PageRouteInfo<void> {
  const ManualEntryRoute({List<_i10.PageRouteInfo>? children})
    : super(ManualEntryRoute.name, initialChildren: children);

  static const String name = 'ManualEntryRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      return const _i6.ManualEntryScreen();
    },
  );
}

/// generated route for
/// [_i7.QrScannerScreen]
class QrScannerRoute extends _i10.PageRouteInfo<void> {
  const QrScannerRoute({List<_i10.PageRouteInfo>? children})
    : super(QrScannerRoute.name, initialChildren: children);

  static const String name = 'QrScannerRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      return const _i7.QrScannerScreen();
    },
  );
}

/// generated route for
/// [_i8.SettingsScreen]
class SettingsRoute extends _i10.PageRouteInfo<void> {
  const SettingsRoute({List<_i10.PageRouteInfo>? children})
    : super(SettingsRoute.name, initialChildren: children);

  static const String name = 'SettingsRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      return const _i8.SettingsScreen();
    },
  );
}

/// generated route for
/// [_i9.SetupScreen]
class SetupRoute extends _i10.PageRouteInfo<SetupRouteArgs> {
  SetupRoute({
    _i11.Key? key,
    String? errorMessage,
    List<_i10.PageRouteInfo>? children,
  }) : super(
         SetupRoute.name,
         args: SetupRouteArgs(key: key, errorMessage: errorMessage),
         initialChildren: children,
       );

  static const String name = 'SetupRoute';

  static _i10.PageInfo page = _i10.PageInfo(
    name,
    builder: (data) {
      final args = data.argsAs<SetupRouteArgs>(
        orElse: () => const SetupRouteArgs(),
      );
      return _i9.SetupScreen(key: args.key, errorMessage: args.errorMessage);
    },
  );
}

class SetupRouteArgs {
  const SetupRouteArgs({this.key, this.errorMessage});

  final _i11.Key? key;

  final String? errorMessage;

  @override
  String toString() {
    return 'SetupRouteArgs{key: $key, errorMessage: $errorMessage}';
  }
}
