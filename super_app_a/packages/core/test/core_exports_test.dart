import 'package:flutter_test/flutter_test.dart';
import 'package:core/core.dart';

void main() {
  group('Core Package Exports', () {
    test('DioClient can be instantiated', () {
      final client = DioClient();
      expect(client, isNotNull);
    });

    test('StorageNamespace has correct prefixes', () {
      expect(StorageNamespace.shell.key('test'), equals('shell_test'));
      expect(StorageNamespace.budget.key('test'), equals('budget_test'));
      expect(StorageNamespace.budget.secureKey('token'), equals('budget_secure_token'));
    });

    test('AppConstants are defined', () {
      expect(AppConstants.appName, equals('Super App A'));
      expect(AppConstants.appVersion, equals('1.0.0'));
    });

    test('Result types are available', () {
      const success = Success<String>('data');
      expect(success.data, equals('data'));

      const failure = Failure<String>(UnknownException());
      expect(failure.exception, isA<UnknownException>());
    });

    test('Currency formatter works', () {
      expect(formatCurrency(100), equals('\$1.00'));
      expect(formatCurrency(285040), equals('\$2,850.40'));
      expect(formatCurrency(-42350), equals('-\$423.50'));
      expect(formatCurrency(0), equals('\$0.00'));
    });
  });
}
