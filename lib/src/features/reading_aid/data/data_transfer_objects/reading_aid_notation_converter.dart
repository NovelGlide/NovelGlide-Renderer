import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';

/// Bridge codes for [ReadingAidNotationEnum] on the `setReadingData` route.
///
/// The renderer drops a code it doesn't know, so a code changes only together
/// with the renderer. `test/fixtures/reader_bridge_codes/codes.json` in this
/// repository is the list both sides are tested against.
class ReadingAidNotationConverter
    implements JsonConverter<ReadingAidNotationEnum, String> {
  const ReadingAidNotationConverter();

  @override
  String toJson(ReadingAidNotationEnum object) => switch (object) {
    ReadingAidNotationEnum.taiwanZhuyin => 'taiwanZhuyin',
    ReadingAidNotationEnum.hanyuPinyin => 'hanyuPinyin',
    ReadingAidNotationEnum.furigana => 'furigana',
  };

  /// The renderer sends no notation; the member exists because [JsonConverter]
  /// requires it. A [json] no member owns throws [BridgeUnknownCodeException].
  @override
  ReadingAidNotationEnum fromJson(String json) {
    for (final ReadingAidNotationEnum value in ReadingAidNotationEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const BridgeUnknownCodeException();
  }
}
