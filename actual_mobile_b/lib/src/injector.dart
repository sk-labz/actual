import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'core/network/dio_client.dart';
import 'core/theme/cubit/theme_cubit.dart';
import 'data/datasources/local/local_storage_service.dart';
import 'data/datasources/remote/actual_api_service.dart';
import 'data/datasources/sample/sample_data_service.dart';
import 'data/repositories/account_repository_impl.dart';
import 'data/repositories/auth_repository_impl.dart';
import 'data/repositories/budget_repository_impl.dart';
import 'data/repositories/transaction_repository_impl.dart';
import 'domain/repositories/account_repository.dart';
import 'domain/repositories/auth_repository.dart';
import 'domain/repositories/budget_repository.dart';
import 'domain/repositories/transaction_repository.dart';
import 'domain/usecases/account_usecases.dart';
import 'domain/usecases/auth_usecases.dart';
import 'domain/usecases/budget_usecases.dart';
import 'domain/usecases/transaction_usecases.dart';
import 'presentation/cubits/accounts/accounts_cubit.dart';
import 'presentation/cubits/auth/auth_cubit.dart';
import 'presentation/cubits/budget/budget_view_cubit.dart';
import 'presentation/cubits/transactions/account_transactions_cubit.dart';

final injector = GetIt.instance;

Future<void> initDependencies() async {
  // ── External ──
  final sharedPrefs = await SharedPreferences.getInstance();
  injector.registerLazySingleton<SharedPreferences>(() => sharedPrefs);
  injector.registerLazySingleton<FlutterSecureStorage>(
    () => const FlutterSecureStorage(),
  );

  // ── Network ──
  injector.registerLazySingleton<DioClient>(DioClient.new);

  // ── Services ──
  injector.registerLazySingleton<LocalStorageService>(
    () => LocalStorageServiceImpl(
      secureStorage: injector<FlutterSecureStorage>(),
      prefs: injector<SharedPreferences>(),
    ),
  );
  injector.registerLazySingleton<ActualApiService>(
    () => ActualApiServiceImpl(client: injector<DioClient>()),
  );
  injector.registerLazySingleton<SampleDataService>(
    () => SampleDataService(useSampleData: true),
  );

  // ── Repositories ──
  injector.registerLazySingleton<AccountRepository>(
    () => AccountRepositoryImpl(
      sampleDataService: injector<SampleDataService>(),
    ),
  );
  injector.registerLazySingleton<TransactionRepository>(
    () => TransactionRepositoryImpl(
      sampleDataService: injector<SampleDataService>(),
    ),
  );
  injector.registerLazySingleton<BudgetRepository>(
    () => BudgetRepositoryImpl(
      sampleDataService: injector<SampleDataService>(),
    ),
  );
  injector.registerLazySingleton<AuthRepository>(
    () => AuthRepositoryImpl(
      apiService: injector<ActualApiService>(),
      dioClient: injector<DioClient>(),
      storageService: injector<LocalStorageService>(),
    ),
  );

  // ── Use Cases ──
  injector.registerLazySingleton(
    () => GetAccounts(injector<AccountRepository>()),
  );
  injector.registerLazySingleton(
    () => GetAccountById(injector<AccountRepository>()),
  );
  injector.registerLazySingleton(
    () => GetTransactions(injector<TransactionRepository>()),
  );
  injector.registerLazySingleton(
    () => GetTransactionById(injector<TransactionRepository>()),
  );
  injector.registerLazySingleton(
    () => GetTransactionsByAccount(injector<TransactionRepository>()),
  );
  injector.registerLazySingleton(
    () => GetBudgets(injector<BudgetRepository>()),
  );
  injector.registerLazySingleton(
    () => GetBudgetById(injector<BudgetRepository>()),
  );
  injector.registerLazySingleton(
    () => GetCategoryGroups(injector<BudgetRepository>()),
  );
  injector.registerLazySingleton(
    () => GetCategories(injector<BudgetRepository>()),
  );
  injector.registerLazySingleton(
    () => GetPayees(injector<BudgetRepository>()),
  );
  injector.registerLazySingleton(
    () => LoginToServer(injector<AuthRepository>()),
  );
  injector.registerLazySingleton(
    () => ValidateServerToken(injector<AuthRepository>()),
  );
  injector.registerLazySingleton(
    () => SaveServerConnection(injector<AuthRepository>()),
  );
  injector.registerLazySingleton(
    () => GetSavedConnection(injector<AuthRepository>()),
  );
  injector.registerLazySingleton(
    () => DisconnectFromServer(injector<AuthRepository>()),
  );

  // ── Cubits ──
  injector.registerLazySingleton<ThemeCubit>(ThemeCubit.new);
  injector.registerLazySingleton<AuthCubit>(
    () => AuthCubit(
      loginToServer: injector<LoginToServer>(),
      validateServerToken: injector<ValidateServerToken>(),
      saveServerConnection: injector<SaveServerConnection>(),
      getSavedConnection: injector<GetSavedConnection>(),
      disconnectFromServer: injector<DisconnectFromServer>(),
    ),
  );

  // ── Data Cubits (factory = fresh instance per screen) ──
  injector.registerFactory<AccountsCubit>(
    () => AccountsCubit(getAccounts: injector<GetAccounts>()),
  );
  injector.registerFactory<AccountTransactionsCubit>(
    () => AccountTransactionsCubit(
      getAccountById: injector<GetAccountById>(),
      getTransactionsByAccount: injector<GetTransactionsByAccount>(),
    ),
  );
  injector.registerFactory<BudgetViewCubit>(
    () => BudgetViewCubit(
      getCategoryGroups: injector<GetCategoryGroups>(),
      getTransactions: injector<GetTransactions>(),
    ),
  );
}
