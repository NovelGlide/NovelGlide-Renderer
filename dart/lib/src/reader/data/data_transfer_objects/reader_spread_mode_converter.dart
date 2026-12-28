import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';

/// Bridge codes for [ReaderSpreadModeEnum] on the `setSpreadMode` route.
///
/// The renderer compares these strings literally, so a code changes only
/// together with the renderer. `test/fixtures/reader_bridge_codes/codes.json`
/// in this repository is the list both sides are tested against.
class ReaderSpreadModeConverter
    implements JsonConverter<ReaderSpreadModeEnum, String> {
  const ReaderSpreadModeConverter();

  @override
  String toJson(ReaderSpreadModeEnum object) => switch (object) {
    ReaderSpreadModeEnum.single => 'single',
    ReaderSpreadModeEnum.spread => 'spread',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [ReaderBridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  ReaderSpreadModeEnum fromJson(String json) {
    for (final ReaderSpreadModeEnum value in ReaderSpreadModeEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const ReaderBridgeUnknownCodeException();
  }
}
