import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../config/router/app_router.gr.dart';
import '../cubits/auth/auth_cubit.dart';

@RoutePage()
class AuthGuardScreen extends StatefulWidget {
  const AuthGuardScreen({super.key});

  @override
  State<AuthGuardScreen> createState() => _AuthGuardScreenState();
}

class _AuthGuardScreenState extends State<AuthGuardScreen> {
  @override
  void initState() {
    super.initState();
    context.read<AuthCubit>().checkSavedConnection();
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<AuthCubit, AuthState>(
      listener: (context, state) {
        switch (state.status) {
          case AuthStatus.connected:
          case AuthStatus.demo:
            context.router.replaceAll([const AppShellRoute()]);
          case AuthStatus.disconnected:
          case AuthStatus.error:
            context.router.replaceAll([SetupRoute(
              errorMessage: state.errorMessage,
            )]);
          default:
            break;
        }
      },
      child: const Scaffold(
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              CircularProgressIndicator(),
              SizedBox(height: 24),
              Text(
                'Checking connection...',
                style: TextStyle(fontSize: 16, color: Colors.grey),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
