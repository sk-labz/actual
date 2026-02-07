import 'package:core/core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'config/router/shell_router.dart';
import 'injector.dart';

/// Super App - The host application for all mini-apps
class SuperApp extends StatelessWidget {
  const SuperApp({super.key});

  static final _router = ShellRouter();

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ThemeCubit>(
      create: (_) => shellInjector<ThemeCubit>(),
      child: BlocBuilder<ThemeCubit, ThemeState>(
        builder: (context, themeState) {
          return MaterialApp.router(
            title: 'Super App A',
            debugShowCheckedModeBanner: false,

            // Theme configuration
            themeMode: themeState.themeMode,
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,

            // Router configuration
            routerConfig: _router.config(),
          );
        },
      ),
    );
  }
}
