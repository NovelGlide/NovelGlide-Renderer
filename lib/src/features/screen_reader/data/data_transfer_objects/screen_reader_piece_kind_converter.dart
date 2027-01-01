import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_kind_enum.dart';

/// Bridge codes for [ScreenReaderPieceKindEnum] on the `screenReaderPages`
/// route.
///
/// A code changes only together with the renderer.
/// `test/fixtures/reader_bridge_codes/codes.json` in this repository is the
/// list both sides are tested against.
class ScreenReaderPieceKindConverter
    implements JsonConverter<ScreenReaderPieceKindEnum?, Object?> {
  const ScreenReaderPieceKindConverter();

  @override
  String? toJson(ScreenReaderPieceKindEnum? object) => switch (object) {
    null => null,
    ScreenReaderPieceKindEnum.text => 'text',
    ScreenReaderPieceKindEnum.heading => 'heading',
    ScreenReaderPieceKindEnum.link => 'link',
    ScreenReaderPieceKindEnum.image => 'image',
    ScreenReaderPieceKindEnum.formula => 'formula',
    ScreenReaderPieceKindEnum.badge => 'badge',
    ScreenReaderPieceKindEnum.pageNumber => 'pageNumber',
  };

  /// Null when [json] is no code of a member: what a renderer that knows
  /// another kind sends. The value arrives from the WebView, so it is read as
  /// [Object] and never cast.
  @override
  ScreenReaderPieceKindEnum? fromJson(Object? json) {
    for (final ScreenReaderPieceKindEnum value
        in ScreenReaderPieceKindEnum.values) {
      if (toJson(value) == json) {
        return value;
      }
    }
    return null;
  }
}
