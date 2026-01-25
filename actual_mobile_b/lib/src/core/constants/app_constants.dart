import 'package:flutter_dotenv/flutter_dotenv.dart';

class AppConstants {
  AppConstants._();

  static String get serverUrl => dotenv.get('ACTUAL_SERVER_URL', fallback: '');
  static String get serverPassword =>
      dotenv.get('ACTUAL_SERVER_PASSWORD', fallback: '');

  static const String appName = 'Actual Mobile B';
  static const String appVersion = '0.1.0';
}
