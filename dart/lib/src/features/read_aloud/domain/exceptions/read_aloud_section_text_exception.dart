import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_exception.dart';

/// Raised when the renderer could not give a spine section's text: the section
/// is not in the book or its document failed to load. A section that merely has
/// no readable text yields an empty block list, not this.
class ReadAloudSectionTextException extends BridgeException {
  const ReadAloudSectionTextException({
    String message = 'The renderer could not read the section text.',
  }) : super(message);
}
