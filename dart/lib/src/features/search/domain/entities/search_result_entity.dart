import 'package:equatable/equatable.dart';

class SearchResultEntity extends Equatable {
  const SearchResultEntity({required this.destination, required this.excerpt});

  final String destination;
  final String excerpt;

  @override
  List<Object?> get props => <Object?>[destination, excerpt];
}
