import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_section_entity.dart';

part 'read_aloud_spine_section_dto.freezed.dart';
part 'read_aloud_spine_section_dto.g.dart';

/// Wire shape of one section in the bridge's `readAloudSpine` message; mapped
/// to [ReadAloudSpineSectionEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudSpineSectionDto with _$ReadAloudSpineSectionDto {
  const factory ReadAloudSpineSectionDto({
    required String href,
    required bool isLinear,
  }) = _ReadAloudSpineSectionDto;

  const ReadAloudSpineSectionDto._();

  factory ReadAloudSpineSectionDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudSpineSectionDtoFromJson(json);

  ReadAloudSpineSectionEntity toDomain() =>
      ReadAloudSpineSectionEntity(href: href, isLinear: isLinear);
}
