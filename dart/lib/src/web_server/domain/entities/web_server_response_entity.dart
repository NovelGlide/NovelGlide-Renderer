import 'dart:io';

import 'package:equatable/equatable.dart';

class WebServerResponseEntity extends Equatable {
  /// A response that serves [body].
  const WebServerResponseEntity({required this.body, this.headers})
    : status = HttpStatus.ok;

  /// A response that refuses the request with [status], an HTTP status code
  /// of 400 or above, [body] saying why for the client that asked.
  ///
  /// A route answers its own failures this way rather than throwing: a throw
  /// reaches the HTTP server's own handler, which answers a bare 500 the
  /// client cannot tell apart from any other, and prints the request URL,
  /// query included, to the device log.
  const WebServerResponseEntity.failed({
    required this.status,
    required this.body,
    this.headers,
  }) : assert(status >= HttpStatus.badRequest, 'Not a failure status');

  final int status;
  final Object body;
  final Map<String, Object>? headers;

  @override
  List<Object?> get props => <Object?>[status, body, headers];
}
