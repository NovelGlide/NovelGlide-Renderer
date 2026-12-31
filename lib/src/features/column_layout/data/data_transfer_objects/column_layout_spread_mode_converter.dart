import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';

/// Bridge codes for [ColumnLayoutSpreadModeEnum] on the `setSpreadMode` route.
///
/// The renderer compares these strings literally, so a code changes only
/// together with the renderer. `test/fixtures/reader_bridge_codes/codes.json`
/// in this repository is the list both sides are tested against.
class ColumnLayoutSpreadModeConverter
    implements JsonConverter<ColumnLayoutSpreadModeEnum, String> {
  const ColumnLayoutSpreadModeConverter();

  @override
  String toJson(ColumnLayoutSpreadModeEnum object) => switch (object) {
    ColumnLayoutSpreadModeEnum.single => 'single',
    ColumnLayoutSpreadModeEnum.spread => 'spread',
  };

  /// No DTO decodes through this: the one that carries the enum is
  /// encode-only, and the member exists because [JsonConverter] requires it.
  /// A [json] no member owns throws [BridgeUnknownCodeException] rather
  /// than standing in a member.
  @override
  ColumnLayoutSpreadModeEnum fromJson(String json) {
    for (final ColumnLayoutSpreadModeEnum value
        in ColumnLayoutSpreadModeEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    throw const BridgeUnknownCodeException();
  }
}
