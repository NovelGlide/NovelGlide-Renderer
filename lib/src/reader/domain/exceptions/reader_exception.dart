import 'package:log_system/log_system.dart';

/// Base class for every exception this package throws.
///
/// Carries a human-readable [message] and a message-based [toString].
/// Extends [LoggableException], so a subclass can carry a redaction-safe
/// `diagnosticCode` (an errno, an HTTP status or another closed-vocabulary
/// value). Subclasses carry only fields that matter to a caller, never a raw
/// inner exception; log a low-level error at the catch site instead.
abstract class ReaderException extends LoggableException {
  const ReaderException(this.message, {super.diagnosticCode});

  final String message;

  @override
  String toString() => '$runtimeType: $message';
}
