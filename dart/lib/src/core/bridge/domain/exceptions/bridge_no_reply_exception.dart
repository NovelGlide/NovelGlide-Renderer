import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_exception.dart';

/// Raised when the renderer did not answer a bridge request within its time
/// limit; the page may have been reloaded or closed meanwhile.
class BridgeNoReplyException extends BridgeException {
  const BridgeNoReplyException({
    String message = 'The renderer did not reply in time.',
  }) : super(message);
}
