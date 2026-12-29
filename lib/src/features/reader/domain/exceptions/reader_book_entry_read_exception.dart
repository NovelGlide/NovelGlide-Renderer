import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_exception.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';

/// A file of the open book could not be read.
///
/// Thrown by the consumer's book entry data source; [cause] says why, and the
/// reader tells the renderer the same cause.
class ReaderBookEntryReadException extends BridgeException {
  const ReaderBookEntryReadException(this.cause)
    : super('A book entry could not be read');

  /// Why the entry could not be read.
  final ReaderChapterLoadFailureCauseEnum cause;
}
