import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_exception.dart';

/// A file of the open book was asked for while no worker could answer: the
/// reading session ended with the request in flight, or the worker holding
/// the book failed. Says nothing about the book itself.
class ReaderBookEntryUnavailableException extends ReaderException {
  const ReaderBookEntryUnavailableException()
    : super('No reader session can read the book entry');
}
