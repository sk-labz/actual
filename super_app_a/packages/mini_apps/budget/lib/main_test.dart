import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:path_provider/path_provider.dart';
import 'package:core/core.dart';
import 'package:get_it/get_it.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'src/config/router/app_router.dart';
import 'src/injector.dart';
import 'src/presentation/cubits/auth/auth_cubit.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Initialize HydratedBloc storage
  final directory = await getApplicationDocumentsDirectory();
  HydratedBloc.storage = await HydratedStorage.build(
    storageDirectory: directory,
  );

  // Initialize shell dependencies (simulating shell injector)
  final shellInjector = GetIt.instance;
  final sharedPrefs = await SharedPreferences.getInstance();
  final secureStorage = const FlutterSecureStorage();

  shellInjector.registerLazySingleton<SharedPreferences>(() => sharedPrefs);
  shellInjector.registerLazySingleton<FlutterSecureStorage>(() => secureStorage);
  shellInjector.registerLazySingleton<LocalStorageService>(
    () => LocalStorageServiceImpl(
      secureStorage: secureStorage,
      prefs: sharedPrefs,
    ),
  );
  shellInjector.registerLazySingleton<ThemeCubit>(ThemeCubit.new);

  // Initialize budget dependencies
  final budgetInjector = GetIt.asNewInstance();
  await initBudgetDependencies(
    budgetInjector,
    shellInjector<LocalStorageService>(),
  );

  runApp(BudgetTestApp(budgetInjector: budgetInjector, shellInjector: shellInjector));
}

class BudgetTestApp extends StatelessWidget {
  final GetIt budgetInjector;
  final GetIt shellInjector;

  const BudgetTestApp({
    super.key,
    required this.budgetInjector,
    required this.shellInjector,
  });

  static final _router = AppRouter();

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider<ThemeCubit>(create: (_) => shellInjector<ThemeCubit>()),
        BlocProvider<AuthCubit>(create: (_) => budgetInjector<AuthCubit>()),
      ],
      child: BlocBuilder<ThemeCubit, ThemeState>(
        builder: (context, themeState) {
          return MaterialApp.router(
            title: 'Budget Mini-App Test',
            themeMode: themeState.themeMode,
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            routerConfig: _router.config(),
            debugShowCheckedModeBanner: false,
          );
        },
      ),
    );
  }
}
