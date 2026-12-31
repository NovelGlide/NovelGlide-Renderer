import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_exception.dart';

/// Raised when the content of a tapped footnote never arrives: the renderer
/// said it could not load it, it did not answer in time, or the reader closed
/// first.
class FootnoteLoadException extends BridgeException {
  const FootnoteLoadException({
    String message = 'The renderer could not load the footnote.',
  }) : super(message);
}
