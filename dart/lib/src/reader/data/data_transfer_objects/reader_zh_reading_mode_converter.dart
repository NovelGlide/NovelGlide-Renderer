import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_zh_reading_mode_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';

/// Bridge codes for [ReaderZhReadingModeEnum] on the `setReadingAid` route.
///
/// The renderer knows `'taiwanZhuyin'` and reads anything else as
/// `'hanyuPinyin'`, so a code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against. [ReaderZhReadingModeEnum.auto] has a code
/// because every member needs one; the renderer has no such mode and would draw
/// Hanyu Pinyin for it.
class ReaderZhReadingModeConverter
    implements JsonConverter<ReaderZhReadingModeEnum, String> {
  const ReaderZhReadingModeConverter();

  @override
  String toJson(ReaderZhReadingModeEnum object) => switch (object) {
    ReaderZhReadingModeEnum.auto => 'auto',
    ReaderZhReadingModeEnum.taiwanZhuyin => 'taiwanZhuyin',
    ReaderZhReadingModeEnum.hanyuPinyin => 'hanyuPinyin',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [ReaderBridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  ReaderZhReadingModeEnum fromJson(String json) {
    for (final ReaderZhReadingModeEnum value
        in ReaderZhReadingModeEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const ReaderBridgeUnknownCodeException();
  }
}
