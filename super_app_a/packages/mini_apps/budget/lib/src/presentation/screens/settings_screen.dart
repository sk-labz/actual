import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../config/router/app_router.gr.dart';
import 'package:core/src/constants/app_constants.dart';
import 'package:core/src/theme/cubit/theme_cubit.dart';
import '../cubits/auth/auth_cubit.dart';

@RoutePage()
class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return BlocListener<AuthCubit, AuthState>(
      listener: (context, state) {
        if (state.status == AuthStatus.disconnected) {
          context.router.root.replaceAll([SetupRoute()]);
        }
      },
      child: Scaffold(
        appBar: AppBar(title: const Text('Settings')),
        body: BlocBuilder<AuthCubit, AuthState>(
          builder: (context, authState) {
            final isDemo = authState.status == AuthStatus.demo;

            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Connection / Demo card
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              isDemo
                                  ? Icons.play_circle
                                  : Icons.check_circle,
                              color: isDemo
                                  ? theme.colorScheme.tertiary
                                  : theme.colorScheme.primary,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              isDemo ? 'Demo Mode' : 'Connected',
                              style:
                                  theme.textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: isDemo
                                    ? theme.colorScheme.tertiary
                                    : theme.colorScheme.primary,
                              ),
                            ),
                          ],
                        ),
                        if (isDemo) ...[
                          const SizedBox(height: 8),
                          Text(
                            'Viewing sample data. Connect to a server for real data.',
                            style: theme.textTheme.bodySmall,
                          ),
                        ],
                        if (!isDemo) ...[
                          const Divider(height: 24),
                          _InfoRow(
                            label: 'Server URL',
                            value: authState.serverUrl ?? 'Unknown',
                          ),
                          const SizedBox(height: 8),
                          _InfoRow(
                            label: 'Budget File',
                            value: authState.budgetFileId ?? 'Not set',
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                // Theme toggle
                Card(
                  child: BlocBuilder<ThemeCubit, ThemeState>(
                    builder: (context, themeState) {
                      return SwitchListTile(
                        title: const Text('Dark Mode'),
                        secondary: Icon(
                          themeState.themeMode == ThemeMode.dark
                              ? Icons.dark_mode
                              : Icons.light_mode,
                        ),
                        value: themeState.themeMode == ThemeMode.dark,
                        onChanged: (_) =>
                            context.read<ThemeCubit>().toggleTheme(),
                      );
                    },
                  ),
                ),
                const SizedBox(height: 16),

                // App info
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.info_outline),
                    title: const Text(AppConstants.appName),
                    subtitle:
                        const Text('Version ${AppConstants.appVersion}'),
                  ),
                ),
                const SizedBox(height: 24),

                // Disconnect / Exit Demo
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: () =>
                        _confirmDisconnect(context, isDemo),
                    icon: Icon(
                        isDemo ? Icons.exit_to_app : Icons.logout),
                    label: Text(isDemo ? 'Exit Demo' : 'Disconnect'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: theme.colorScheme.error,
                      side:
                          BorderSide(color: theme.colorScheme.error),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }

  void _confirmDisconnect(BuildContext context, bool isDemo) {
    showDialog(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(isDemo ? 'Exit Demo?' : 'Disconnect?'),
        content: Text(isDemo
            ? 'You will return to the setup screen.'
            : 'You will need to reconnect to your server.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () {
              Navigator.of(dialogContext).pop();
              context.read<AuthCubit>().disconnect();
            },
            child: Text(isDemo ? 'Exit' : 'Disconnect'),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  const _InfoRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 100,
          child: Text(
            label,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color:
                      Theme.of(context).colorScheme.onSurfaceVariant,
                ),
          ),
        ),
        Expanded(child: Text(value)),
      ],
    );
  }
}
