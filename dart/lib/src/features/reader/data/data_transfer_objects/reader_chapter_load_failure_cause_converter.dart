import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';

/// Bridge codes for [ReaderChapterLoadFailureCauseEnum], out in the reader
/// server's refusal body and back in on the `chapterLoadFailed` route.
///
/// The renderer hands back only a cause it recognises by these strings, so a
/// code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against.
class ReaderChapterLoadFailureCauseConverter
    implements JsonConverter<ReaderChapterLoadFailureCauseEnum?, Object?> {
  const ReaderChapterLoadFailureCauseConverter();

  @override
  String? toJson(ReaderChapterLoadFailureCauseEnum? object) => switch (object) {
    null => null,
    ReaderChapterLoadFailureCauseEnum.tooLarge => 'tooLarge',
    ReaderChapterLoadFailureCauseEnum.unsupportedCompression =>
      'unsupportedCompression',
    ReaderChapterLoadFailureCauseEnum.damaged => 'damaged',
    ReaderChapterLoadFailureCauseEnum.unreadable => 'unreadable',
  };

  /// Null when [json] is absent, not a string, or a string no member owns —
  /// what a renderer built against a different cause set sends. The value
  /// arrives from the WebView, so it is read as [Object] and never cast. No
  /// log here: the `chapterLoadFailed` handler logs the one warning for a
  /// message naming no known cause.
  @override
  ReaderChapterLoadFailureCauseEnum? fromJson(Object? json) {
    for (final ReaderChapterLoadFailureCauseEnum value
        in ReaderChapterLoadFailureCauseEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    return null;
  }
}
