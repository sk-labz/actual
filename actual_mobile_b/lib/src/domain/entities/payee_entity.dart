import 'package:equatable/equatable.dart';

class PayeeEntity extends Equatable {
  final String id;
  final String name;
  final String? transferAccountId;
  final bool favorite;

  const PayeeEntity({
    required this.id,
    required this.name,
    this.transferAccountId,
    this.favorite = false,
  });

  @override
  List<Object?> get props => [id, name, transferAccountId, favorite];
}
