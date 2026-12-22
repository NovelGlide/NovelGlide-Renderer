import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_zh_reading_mode.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';

/// Bridge codes for [ReaderZhReadingMode] on the `setReadingAid` route.
///
/// The renderer knows `'taiwanZhuyin'` and reads anything else as
/// `'hanyuPinyin'`, so a code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against. [ReaderZhReadingMode.auto] has a code
/// because every member needs one; the renderer has no such mode and would draw
/// Hanyu Pinyin for it.
class ReaderZhReadingModeConverter
    implements JsonConverter<ReaderZhReadingMode, String> {
  const ReaderZhReadingModeConverter();

  @override
  String toJson(ReaderZhReadingMode object) => switch (object) {
    ReaderZhReadingMode.auto => 'auto',
    ReaderZhReadingMode.taiwanZhuyin => 'taiwanZhuyin',
    ReaderZhReadingMode.hanyuPinyin => 'hanyuPinyin',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [ReaderBridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  ReaderZhReadingMode fromJson(String json) {
    for (final ReaderZhReadingMode value in ReaderZhReadingMode.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const ReaderBridgeUnknownCodeException();
  }
}
