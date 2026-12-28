import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_spine_section_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_entity.dart';

part 'read_aloud_spine_dto.freezed.dart';
part 'read_aloud_spine_dto.g.dart';

/// Wire shape of the bridge's `readAloudSpine` message: every section of the
/// book's spine, in spine order; mapped to [ReadAloudSpineEntity] by
/// [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudSpineDto with _$ReadAloudSpineDto {
  const factory ReadAloudSpineDto({
    @Default(<ReadAloudSpineSectionDto>[])
    List<ReadAloudSpineSectionDto> sections,
  }) = _ReadAloudSpineDto;

  const ReadAloudSpineDto._();

  factory ReadAloudSpineDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudSpineDtoFromJson(json);

  ReadAloudSpineEntity toDomain() => ReadAloudSpineEntity(
    sections: sections
        .map((ReadAloudSpineSectionDto section) => section.toDomain())
        .toList(),
  );
}
