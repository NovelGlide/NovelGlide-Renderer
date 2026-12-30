import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';

abstract class ReaderServerRepository {
  /// Starts serving the EPUB file at [bookPath] to the renderer and returns
  /// the URL of the renderer page.
  Future<Uri> start(String bookPath);

  /// Serves the reading file at [filePath], a gzipped JSON file, as the one of
  /// [zhReadingMode] until [stop].
  void setReadingFile(
    ReadingAidZhReadingModeEnum zhReadingMode,
    String filePath,
  );

  Future<void> stop();
}
