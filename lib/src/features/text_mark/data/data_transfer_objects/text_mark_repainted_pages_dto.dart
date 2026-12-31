import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/text_mark/domain/entities/text_mark_repainted_pages_entity.dart';

part 'text_mark_repainted_pages_dto.freezed.dart';
part 'text_mark_repainted_pages_dto.g.dart';

/// Wire shape of the payload of the bridge's `pageMarksRepainted` message, when
/// it has one; mapped to [TextMarkRepaintedPagesEntity] by [toDomain].
@Freezed(toJson: false)
abstract class TextMarkRepaintedPagesDto with _$TextMarkRepaintedPagesDto {
  const factory TextMarkRepaintedPagesDto({
    required String sectionCfi,
    required List<int> pages,
  }) = _TextMarkRepaintedPagesDto;

  const TextMarkRepaintedPagesDto._();

  factory TextMarkRepaintedPagesDto.fromJson(Map<String, dynamic> json) =>
      _$TextMarkRepaintedPagesDtoFromJson(json);

  TextMarkRepaintedPagesEntity toDomain() =>
      TextMarkRepaintedPagesEntity(sectionCfi: sectionCfi, pages: pages);
}
