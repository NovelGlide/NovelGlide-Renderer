import 'dart:typed_data';

/// Reads the archive the Japanese reading file or a Chinese word list is: a
/// kuromoji dictionary's files in one tar, each stored as the tokenizer asks
/// for it.
abstract class ReaderReadingArchiveDataSource {
  /// The bytes of the file named [name] in the archive at [archivePath]; null
  /// when it holds none. Throws a `FileSystemException` when the archive cannot
  /// be read, and a [FormatException] when it is cut short or no tar.
  Future<Uint8List?> readFile(String archivePath, String name);
}
