import 'dart:typed_data';

/// The files of the book the reader has open, read one at a time on a worker
/// isolate that holds the book for the reading session.
///
/// Names are the ZIP's own, relative to the container root. Every read
/// failure the book can cause arrives as a `ReaderBookEntryReadException`
/// naming the cause; a read with no session to answer it arrives as a
/// `ReaderBookEntryUnavailableException`.
abstract class ReaderBookEntryDataSource {
  /// Starts the reading session for the EPUB at [bookPath], ending the one
  /// before it. The book is opened by the first read, and kept open from
  /// then on; a read that finds it unopenable fails, and the next tries
  /// again.
  Future<void> start(String bookPath);

  /// The files the open book keeps — `mimetype`, `META-INF/`, the package
  /// document and every file its manifest lists — with the size its ZIP
  /// directory declares. The ZIP's other files are not listed.
  Future<Map<String, int>> readEntrySizes();

  /// The bytes of the open book's file [name], listed by [readEntrySizes] or
  /// not; null when the ZIP has no such file.
  Future<Uint8List?> readEntry(String name);

  /// Ends the reading session. A read still in flight fails, and the worker
  /// and the book it holds are released.
  Future<void> stop();
}
