import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/reading_aid/reading_aid_language.dart';

/// Bridge codes for [ReadingAidLanguage] on the `setReadingAid` route.
///
/// The renderer compares these strings literally and reads anything else as
/// `'auto'`, so a code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against. Book metadata files encode this enum
/// separately; the vocabularies are independent.
class ReaderReadingAidLanguageConverter
    implements JsonConverter<ReadingAidLanguage, String> {
  const ReaderReadingAidLanguageConverter();

  @override
  String toJson(ReadingAidLanguage object) => switch (object) {
    ReadingAidLanguage.auto => 'auto',
    ReadingAidLanguage.japanese => 'japanese',
    ReadingAidLanguage.chinese => 'chinese',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [ReaderBridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  ReadingAidLanguage fromJson(String json) {
    for (final ReadingAidLanguage value in ReadingAidLanguage.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const ReaderBridgeUnknownCodeException();
  }
}
