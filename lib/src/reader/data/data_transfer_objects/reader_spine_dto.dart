import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spine_section_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_entity.dart';

part 'reader_spine_dto.freezed.dart';
part 'reader_spine_dto.g.dart';

/// Wire shape of the bridge's `readAloudSpine` message: every section of the
/// book's spine, in spine order; mapped to [ReaderSpineEntity] by
/// [toDomain].
@Freezed(toJson: false)
abstract class ReaderSpineDto with _$ReaderSpineDto {
  const factory ReaderSpineDto({
    @Default(<ReaderSpineSectionDto>[]) List<ReaderSpineSectionDto> sections,
  }) = _ReaderSpineDto;

  const ReaderSpineDto._();

  factory ReaderSpineDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderSpineDtoFromJson(json);

  ReaderSpineEntity toDomain() => ReaderSpineEntity(
    sections: sections
        .map((ReaderSpineSectionDto section) => section.toDomain())
        .toList(),
  );
}
