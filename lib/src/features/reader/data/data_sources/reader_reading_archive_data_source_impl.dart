import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:novel_glide_renderer/src/features/reader/data/data_sources/reader_reading_archive_data_source.dart';

/// Reads only the headers up to the file asked for, then that file: the archive
/// is about 18 MB, and the page asks for its files one by one.
class ReaderReadingArchiveDataSourceImpl
    implements ReaderReadingArchiveDataSource {
  // A ustar archive is blocks of this size: a header, then the file's bytes
  // filled up to a whole block. A header of zeros ends it.
  static const int _blockSize = 512;
  static const int _nameLength = 100;
  static const int _sizeOffset = 124;
  static const int _sizeLength = 12;

  @override
  Future<Uint8List?> readFile(String archivePath, String name) async {
    final RandomAccessFile archive = await File(archivePath).open();
    try {
      final int archiveLength = await archive.length();
      int offset = 0;
      while (offset < archiveLength) {
        final Uint8List header = await _readBytes(archive, offset, _blockSize);
        final String entryName = _readText(header, 0, _nameLength);
        if (entryName.isEmpty) {
          return null;
        }
        final int size = int.parse(
          _readText(header, _sizeOffset, _sizeLength),
          radix: 8,
        );
        final int start = offset + _blockSize;
        if (entryName == name) {
          return await _readBytes(archive, start, size);
        }
        offset = start + (size / _blockSize).ceil() * _blockSize;
      }
      return null;
    } finally {
      await archive.close();
    }
  }

  static Future<Uint8List> _readBytes(
    RandomAccessFile archive,
    int offset,
    int length,
  ) async {
    await archive.setPosition(offset);
    final Uint8List bytes = await archive.read(length);
    if (bytes.length < length) {
      throw const FormatException('The reading archive is cut short');
    }
    return bytes;
  }

  /// The text of a header field, which a zero byte or a space ends.
  static String _readText(Uint8List header, int offset, int length) {
    final Iterable<int> characters = header
        .skip(offset)
        .take(length)
        .takeWhile((int byte) => byte != 0 && byte != 0x20);
    return ascii.decode(characters.toList(), allowInvalid: true);
  }
}
