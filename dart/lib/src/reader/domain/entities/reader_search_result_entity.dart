import 'package:equatable/equatable.dart';

class ReaderSearchResultEntity extends Equatable {
  const ReaderSearchResultEntity({
    required this.destination,
    required this.excerpt,
  });

  final String destination;
  final String excerpt;

  @override
  List<Object?> get props => <Object?>[destination, excerpt];
}
