import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';

/// Bridge codes for [ReadingAidZhReadingModeEnum] on the `setReadingAid` route.
///
/// The renderer knows `'taiwanZhuyin'` and reads anything else as
/// `'hanyuPinyin'`, so a code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against. [ReadingAidZhReadingModeEnum.auto] has a
/// code because every member needs one; the renderer has no such mode and would
/// draw Hanyu Pinyin for it.
class ReadingAidZhReadingModeConverter
    implements JsonConverter<ReadingAidZhReadingModeEnum, String> {
  const ReadingAidZhReadingModeConverter();

  @override
  String toJson(ReadingAidZhReadingModeEnum object) => switch (object) {
    ReadingAidZhReadingModeEnum.auto => 'auto',
    ReadingAidZhReadingModeEnum.taiwanZhuyin => 'taiwanZhuyin',
    ReadingAidZhReadingModeEnum.hanyuPinyin => 'hanyuPinyin',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [BridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  ReadingAidZhReadingModeEnum fromJson(String json) {
    for (final ReadingAidZhReadingModeEnum value
        in ReadingAidZhReadingModeEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const BridgeUnknownCodeException();
  }
}
