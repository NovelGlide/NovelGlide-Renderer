import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_exception.dart';

/// A file of the open book could not be read.
///
/// Thrown by the consumer's book entry data source; [cause] says why, and the
/// reader tells the renderer the same cause.
class ReaderBookEntryReadException extends ReaderException {
  const ReaderBookEntryReadException(this.cause)
    : super('A book entry could not be read');

  /// Why the entry could not be read.
  final ReaderChapterLoadFailureCauseEnum cause;
}
