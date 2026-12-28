import 'package:equatable/equatable.dart';

class WebServerRequestEntity extends Equatable {
  const WebServerRequestEntity({required this.queryParameters});

  /// The request URL's query, each value percent-decoded; empty when the URL
  /// has none. Where a key repeats, the last value is the one kept.
  final Map<String, String> queryParameters;

  @override
  List<Object?> get props => <Object?>[queryParameters];
}
