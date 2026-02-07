import 'package:flutter/material.dart';

import 'package:core/src/utils/currency_formatter.dart';
import '../../domain/entities/transaction_entity.dart';

class TransactionListTile extends StatelessWidget {
  final TransactionEntity transaction;
  final String? payeeName;
  final String? categoryName;

  const TransactionListTile({
    super.key,
    required this.transaction,
    this.payeeName,
    this.categoryName,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final amount = transaction.amount;

    return Container(
      height: 56,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(
            color: theme.dividerColor.withAlpha(50),
          ),
        ),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 24,
            child: Icon(
              transaction.cleared
                  ? Icons.check_circle
                  : Icons.radio_button_unchecked,
              size: 16,
              color: transaction.cleared
                  ? theme.colorScheme.primary
                  : theme.colorScheme.onSurfaceVariant.withAlpha(100),
            ),
          ),
          const SizedBox(width: 8),
          SizedBox(
            width: 48,
            child: Text(
              _formatShortDate(transaction.date),
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  payeeName ?? transaction.payeeId ?? '(no payee)',
                  style: theme.textTheme.bodyMedium,
                  overflow: TextOverflow.ellipsis,
                ),
                if (transaction.notes != null &&
                    transaction.notes!.isNotEmpty)
                  Text(
                    transaction.notes!,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
              ],
            ),
          ),
          Text(
            formatCurrency(amount),
            style: theme.textTheme.bodyMedium?.copyWith(
              fontWeight: FontWeight.w600,
              color: amountColor(amount, theme),
            ),
          ),
        ],
      ),
    );
  }

  String _formatShortDate(String isoDate) {
    final parts = isoDate.split('-');
    if (parts.length == 3) {
      final month = int.tryParse(parts[1]) ?? 0;
      final day = int.tryParse(parts[2]) ?? 0;
      return '$month/$day';
    }
    return isoDate;
  }
}
