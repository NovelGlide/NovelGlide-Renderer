import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_viewport_size_entity.dart';

part 'reading_position_layout_settled_dto.freezed.dart';
part 'reading_position_layout_settled_dto.g.dart';

/// Wire shape of `layoutSettled`: the size the page is laid out for.
@freezed
abstract class ReadingPositionLayoutSettledDto
    with _$ReadingPositionLayoutSettledDto {
  const factory ReadingPositionLayoutSettledDto({
    required double viewportWidth,
    required double viewportHeight,
  }) = _ReadingPositionLayoutSettledDto;

  const ReadingPositionLayoutSettledDto._();

  factory ReadingPositionLayoutSettledDto.fromJson(Map<String, dynamic> json) =>
      _$ReadingPositionLayoutSettledDtoFromJson(json);

  ReadingPositionViewportSizeEntity toDomain() =>
      ReadingPositionViewportSizeEntity(
        width: viewportWidth,
        height: viewportHeight,
      );
}
