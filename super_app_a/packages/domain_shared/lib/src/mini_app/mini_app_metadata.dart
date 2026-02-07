import 'package:flutter/material.dart';

/// Metadata for displaying a mini-app in the shell
class MiniAppMetadata {
  final String name;
  final String description;
  final IconData icon;
  final Color primaryColor;
  final String version;

  const MiniAppMetadata({
    required this.name,
    required this.description,
    required this.icon,
    required this.primaryColor,
    required this.version,
  });
}
