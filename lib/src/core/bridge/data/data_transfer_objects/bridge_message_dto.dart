import 'package:equatable/equatable.dart';

class BridgeMessageDto extends Equatable {
  const BridgeMessageDto({required this.route, this.data});

  final String route;
  final dynamic data;

  @override
  List<Object?> get props => <Object?>[route, data];
}
