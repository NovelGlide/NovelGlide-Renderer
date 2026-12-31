import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turn_entity.dart';

part 'read_aloud_page_turn_dto.freezed.dart';
part 'read_aloud_page_turn_dto.g.dart';

/// Wire shape of one page turn in the bridge's `readAloudPageTurns` message;
/// mapped to [ReadAloudPageTurnEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudPageTurnDto with _$ReadAloudPageTurnDto {
  const factory ReadAloudPageTurnDto({
    required int offset,
    required String pageStartCfi,
  }) = _ReadAloudPageTurnDto;

  const ReadAloudPageTurnDto._();

  factory ReadAloudPageTurnDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudPageTurnDtoFromJson(json);

  ReadAloudPageTurnEntity toDomain() =>
      ReadAloudPageTurnEntity(offset: offset, pageStartCfi: pageStartCfi);
}
