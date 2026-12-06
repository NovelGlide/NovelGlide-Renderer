import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_exception.dart';

/// Raised when the renderer did not answer a bridge request within its time
/// limit; the page may have been reloaded or closed meanwhile.
class ReaderBridgeNoReplyException extends ReaderException {
  const ReaderBridgeNoReplyException({
    String message = 'The renderer did not reply in time.',
  }) : super(message);
}
