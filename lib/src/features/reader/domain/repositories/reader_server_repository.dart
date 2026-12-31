import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';

abstract class ReaderServerRepository {
  /// Starts serving the EPUB file at [bookPath] to the renderer and returns
  /// the URL of the renderer page.
  Future<Uri> start(String bookPath);

  /// Serves the reading file at [filePath] as the one of [notation] until
  /// [stop]: a gzipped JSON file for Chinese, a tar of the kuromoji dictionary
  /// for Japanese.
  void setReadingFile(ReadingAidNotationEnum notation, String filePath);

  /// Serves the Chinese [wordList] at [filePath], a tar of a kuromoji
  /// dictionary, until [stop].
  void setWordListFile(ReadingAidWordListEnum wordList, String filePath);

  Future<void> stop();
}
