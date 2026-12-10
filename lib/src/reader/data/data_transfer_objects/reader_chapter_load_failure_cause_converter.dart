import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause.dart';

/// Bridge codes for [ReaderChapterLoadFailureCause], out in the reader
/// server's refusal body and back in on the `chapterLoadFailed` route.
///
/// The renderer hands back only a cause it recognises by these strings, so a
/// code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against.
class ReaderChapterLoadFailureCauseConverter
    implements JsonConverter<ReaderChapterLoadFailureCause?, Object?> {
  const ReaderChapterLoadFailureCauseConverter();

  @override
  String? toJson(ReaderChapterLoadFailureCause? object) => switch (object) {
    null => null,
    ReaderChapterLoadFailureCause.tooLarge => 'tooLarge',
    ReaderChapterLoadFailureCause.unsupportedCompression =>
      'unsupportedCompression',
    ReaderChapterLoadFailureCause.damaged => 'damaged',
    ReaderChapterLoadFailureCause.unreadable => 'unreadable',
  };

  /// Null when [json] is absent, not a string, or a string no member owns —
  /// what a renderer built against a different cause set sends. The value
  /// arrives from the WebView, so it is read as [Object] and never cast. No
  /// log here: the `chapterLoadFailed` handler logs the one warning for a
  /// message naming no known cause.
  @override
  ReaderChapterLoadFailureCause? fromJson(Object? json) {
    for (final ReaderChapterLoadFailureCause value
        in ReaderChapterLoadFailureCause.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    return null;
  }
}
