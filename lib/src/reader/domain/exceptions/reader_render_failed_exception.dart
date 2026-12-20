import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_exception.dart';

class ReaderRenderFailedException extends ReaderException {
  const ReaderRenderFailedException({
    String message = 'The book failed to render.',
  }) : super(message);
}
