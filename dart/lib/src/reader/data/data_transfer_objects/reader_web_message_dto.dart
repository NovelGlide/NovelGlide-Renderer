import 'package:equatable/equatable.dart';

class ReaderWebMessageDto extends Equatable {
  const ReaderWebMessageDto({required this.route, this.data});

  final String route;
  final dynamic data;

  @override
  List<Object?> get props => <Object?>[route, data];
}
