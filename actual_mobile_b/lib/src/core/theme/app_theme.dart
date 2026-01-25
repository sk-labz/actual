import 'package:flex_color_scheme/flex_color_scheme.dart';
import 'package:flutter/material.dart';

class AppTheme {
  AppTheme._();

  static ThemeData get lightTheme => FlexThemeData.light(
        scheme: FlexScheme.blue,
        useMaterial3: true,
        appBarStyle: FlexAppBarStyle.primary,
      );

  static ThemeData get darkTheme => FlexThemeData.dark(
        scheme: FlexScheme.blue,
        useMaterial3: true,
        appBarStyle: FlexAppBarStyle.material,
      );
}
