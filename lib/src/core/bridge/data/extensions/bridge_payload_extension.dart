import 'package:log_system/log_system.dart';

/// Reads payloads whose shape the page decides.
extension BridgePayloadExtension<T> on Stream<T> {
  /// This stream without the messages whose payload could not be read. One
  /// comes only from a page out of step with this build, and nobody above can
  /// do anything about it, so it never reaches a listener.
  Stream<T> skipMalformed() => handleError((Object error) {
    // The type alone: the error may quote the book.
    LogSystem.debug(
      'Reader: skipped a malformed message (${error.runtimeType})',
    );
  });
}
