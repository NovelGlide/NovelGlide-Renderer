import 'package:novel_glide_renderer/src/bridge/domain/exceptions/bridge_exception.dart';

class ReaderRenderFailedException extends BridgeException {
  const ReaderRenderFailedException({
    String message = 'The book failed to render.',
  }) : super(message);
}
