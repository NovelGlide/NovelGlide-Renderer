import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_section_entity.dart';

part 'reader_spine_section_dto.freezed.dart';
part 'reader_spine_section_dto.g.dart';

/// Wire shape of one section in the bridge's `readAloudSpine` message; mapped
/// to [ReaderSpineSectionEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReaderSpineSectionDto with _$ReaderSpineSectionDto {
  const factory ReaderSpineSectionDto({
    required String href,
    required bool isLinear,
  }) = _ReaderSpineSectionDto;

  const ReaderSpineSectionDto._();

  factory ReaderSpineSectionDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderSpineSectionDtoFromJson(json);

  ReaderSpineSectionEntity toDomain() =>
      ReaderSpineSectionEntity(href: href, isLinear: isLinear);
}
