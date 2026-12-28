import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_language_enum.dart';

/// Bridge codes for [LookupWordLanguageEnum] on the `onWordTapped` route.
///
/// The renderer sends one of these strings for each tapped word, so a code
/// changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against.
class LookupWordLanguageConverter
    implements JsonConverter<LookupWordLanguageEnum?, Object?> {
  const LookupWordLanguageConverter();

  @override
  String? toJson(LookupWordLanguageEnum? object) => switch (object) {
    null => null,
    LookupWordLanguageEnum.japanese => 'ja',
    LookupWordLanguageEnum.chinese => 'zh',
    LookupWordLanguageEnum.english => 'en',
  };

  /// Null when [json] is absent, not a string, or a string no member owns:
  /// what a renderer built against a different language set sends. No
  /// language stands in for it, since the word would be looked up in the
  /// wrong dictionary. The value arrives from the WebView, so it is read as
  /// [Object] and never cast. No log here: the `onWordTapped` handler logs
  /// the one warning for a word naming no known language.
  @override
  LookupWordLanguageEnum? fromJson(Object? json) {
    for (final LookupWordLanguageEnum value in LookupWordLanguageEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    return null;
  }
}
