import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/spread_mode.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';

/// Bridge codes for [SpreadMode] on the `setSpreadMode` route.
///
/// The renderer compares these strings literally, so a code changes only
/// together with the renderer. `test/fixtures/reader_bridge_codes/codes.json`
/// in this repository is the list both sides are tested against.
class ReaderSpreadModeConverter implements JsonConverter<SpreadMode, String> {
  const ReaderSpreadModeConverter();

  @override
  String toJson(SpreadMode object) => switch (object) {
    SpreadMode.single => 'single',
    SpreadMode.spread => 'spread',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [ReaderBridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  SpreadMode fromJson(String json) {
    for (final SpreadMode value in SpreadMode.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const ReaderBridgeUnknownCodeException();
  }
}
