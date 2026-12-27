import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language.dart';

/// Bridge codes for [ReaderWordLanguage] on the `onWordTapped` route.
///
/// The renderer sends one of these strings for each tapped word, so a code
/// changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against.
class ReaderWordLanguageConverter
    implements JsonConverter<ReaderWordLanguage?, Object?> {
  const ReaderWordLanguageConverter();

  @override
  String? toJson(ReaderWordLanguage? object) => switch (object) {
    null => null,
    ReaderWordLanguage.japanese => 'ja',
    ReaderWordLanguage.chinese => 'zh',
    ReaderWordLanguage.english => 'en',
  };

  /// Null when [json] is absent, not a string, or a string no member owns:
  /// what a renderer built against a different language set sends. No
  /// language stands in for it, since the word would be looked up in the
  /// wrong dictionary. The value arrives from the WebView, so it is read as
  /// [Object] and never cast. No log here: the `onWordTapped` handler logs
  /// the one warning for a word naming no known language.
  @override
  ReaderWordLanguage? fromJson(Object? json) {
    for (final ReaderWordLanguage value in ReaderWordLanguage.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    return null;
  }
}
