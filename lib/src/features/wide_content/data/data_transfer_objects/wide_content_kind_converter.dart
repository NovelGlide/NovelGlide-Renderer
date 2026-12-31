import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_kind_enum.dart';

/// Bridge codes for [WideContentKindEnum] on the `wideContentClick` route.
///
/// A code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against.
class WideContentKindConverter
    implements JsonConverter<WideContentKindEnum?, Object?> {
  const WideContentKindConverter();

  @override
  String? toJson(WideContentKindEnum? object) => switch (object) {
    null => null,
    WideContentKindEnum.table => 'table',
    WideContentKindEnum.formula => 'formula',
  };

  /// Null when [json] is no code of a member: what a renderer that knows
  /// another kind sends. The value arrives from the WebView, so it is read as
  /// [Object] and never cast.
  @override
  WideContentKindEnum? fromJson(Object? json) {
    for (final WideContentKindEnum value in WideContentKindEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    return null;
  }
}
