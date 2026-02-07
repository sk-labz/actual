import 'package:flutter/material.dart';

/// Formats an integer amount in cents to a dollar string.
/// e.g., 285040 -> "$2,850.40", -42350 -> "-$423.50"
String formatCurrency(int cents) {
  final isNegative = cents < 0;
  final absCents = cents.abs();
  final dollars = absCents ~/ 100;
  final remaining = absCents % 100;

  final dollarStr = _addThousandsSeparator(dollars);
  final centsStr = remaining.toString().padLeft(2, '0');

  return '${isNegative ? '-' : ''}\$$dollarStr.$centsStr';
}

String _addThousandsSeparator(int value) {
  final str = value.toString();
  final buffer = StringBuffer();
  for (var i = 0; i < str.length; i++) {
    if (i > 0 && (str.length - i) % 3 == 0) buffer.write(',');
    buffer.write(str[i]);
  }
  return buffer.toString();
}

/// Returns red for negative, green for positive, default for zero.
Color amountColor(int cents, ThemeData theme) {
  if (cents < 0) return theme.colorScheme.error;
  if (cents > 0) return Colors.green;
  return theme.colorScheme.onSurface;
}
