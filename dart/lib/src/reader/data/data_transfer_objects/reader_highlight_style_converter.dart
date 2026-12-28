import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/highlight/domain/entities/highlight_style_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';

/// Bridge codes for [HighlightStyleEnum] on the `loadHighlights`, `addHighlight`
/// and `updateHighlight` routes.
///
/// The renderer looks its drawing function up by these strings, so a code
/// changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against. Book metadata files, the pending-conflict
/// store and the preference store encode this enum separately; the vocabularies
/// are independent.
class ReaderHighlightStyleConverter
    implements JsonConverter<HighlightStyleEnum, String> {
  const ReaderHighlightStyleConverter();

  @override
  String toJson(HighlightStyleEnum object) => switch (object) {
    HighlightStyleEnum.highlight => 'highlight',
    HighlightStyleEnum.underline => 'underline',
    HighlightStyleEnum.squiggly => 'squiggly',
    HighlightStyleEnum.strikethrough => 'strikethrough',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [ReaderBridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  HighlightStyleEnum fromJson(String json) {
    for (final HighlightStyleEnum value in HighlightStyleEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const ReaderBridgeUnknownCodeException();
  }
}
