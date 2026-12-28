import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/highlight/data/data_transfer_objects/highlight_style_converter.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_style_enum.dart';

part 'highlight_dto.freezed.dart';
part 'highlight_dto.g.dart';

/// One highlight as the renderer draws it: the payload of the `addHighlight`
/// and `updateHighlight` routes, and each element of `loadHighlights`' list.
/// Encode-only: the app never receives these messages, so the type has no
/// `fromJson`.
///
/// The renderer keys a highlight by [cfi] and passes [color] straight to the
/// overlay as a CSS colour, so both leave here already as strings.
@Freezed(fromJson: false, toJson: true)
abstract class HighlightDto with _$HighlightDto {
  const factory HighlightDto({
    required String id,
    required String cfi,
    required String endCfi,
    required String color,
    @HighlightStyleConverter() required HighlightStyleEnum style,
  }) = _HighlightDto;

  factory HighlightDto.fromDomain(HighlightEntity entity) {
    return HighlightDto(
      id: entity.id,
      cfi: entity.cfi.cfiString,
      endCfi: entity.endCfi.cfiString,
      color: '#${entity.color.toRadixString(16).substring(2)}',
      style: entity.style,
    );
  }
}
