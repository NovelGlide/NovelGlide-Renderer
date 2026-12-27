import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_exception.dart';

/// A string the renderer sent as an EPUB CFI is not one.
///
/// The renderer builds every CFI it sends with foliate's `getCFI`, so each one
/// is wrapped as `epubcfi(...)`; reaching this means the bridge and the
/// renderer disagree about the message shape. The offending string is not kept:
/// it can carry a reading position.
class ReaderCfiParseException extends ReaderException {
  const ReaderCfiParseException() : super('The renderer sent a malformed CFI');
}
