import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/highlight/domain/entities/highlight_style_enum.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_highlight_style_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_highlight_entity.dart';

part 'reader_highlight_dto.freezed.dart';
part 'reader_highlight_dto.g.dart';

/// One highlight as the renderer draws it: the payload of the `addHighlight`
/// and `updateHighlight` routes, and each element of `loadHighlights`' list.
/// Encode-only: the app never receives these messages, so the type has no
/// `fromJson`.
///
/// The renderer keys a highlight by [cfi] and passes [color] straight to the
/// overlay as a CSS colour, so both leave here already as strings.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderHighlightDto with _$ReaderHighlightDto {
  const factory ReaderHighlightDto({
    required String id,
    required String cfi,
    required String endCfi,
    required String color,
    @ReaderHighlightStyleConverter() required HighlightStyleEnum style,
  }) = _ReaderHighlightDto;

  factory ReaderHighlightDto.fromDomain(ReaderHighlightEntity entity) {
    return ReaderHighlightDto(
      id: entity.id,
      cfi: entity.cfi.cfiString,
      endCfi: entity.endCfi.cfiString,
      color: '#${entity.color.toRadixString(16).substring(2)}',
      style: entity.style,
    );
  }
}
