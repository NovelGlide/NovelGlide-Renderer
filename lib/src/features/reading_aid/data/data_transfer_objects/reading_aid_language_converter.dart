import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_language_enum.dart';

/// Bridge codes for [ReadingAidLanguageEnum] on the `setReadingAid` route.
///
/// The renderer compares these strings literally and reads anything else as
/// `'auto'`, so a code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against. Book metadata files encode this enum
/// separately; the vocabularies are independent.
class ReadingAidLanguageConverter
    implements JsonConverter<ReadingAidLanguageEnum, String> {
  const ReadingAidLanguageConverter();

  @override
  String toJson(ReadingAidLanguageEnum object) => switch (object) {
    ReadingAidLanguageEnum.auto => 'auto',
    ReadingAidLanguageEnum.japanese => 'japanese',
    ReadingAidLanguageEnum.chinese => 'chinese',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [BridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  ReadingAidLanguageEnum fromJson(String json) {
    for (final ReadingAidLanguageEnum value in ReadingAidLanguageEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const BridgeUnknownCodeException();
  }
}
