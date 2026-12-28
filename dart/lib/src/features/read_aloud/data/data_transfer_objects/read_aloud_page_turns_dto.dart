import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_page_turn_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turns_entity.dart';

part 'read_aloud_page_turns_dto.freezed.dart';
part 'read_aloud_page_turns_dto.g.dart';

/// Wire shape of the bridge's `readAloudPageTurns` message; mapped to
/// [ReadAloudPageTurnsEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudPageTurnsDto with _$ReadAloudPageTurnsDto {
  const factory ReadAloudPageTurnsDto({
    required String startCfi,
    required String endCfi,
    required int length,
    required List<ReadAloudPageTurnDto> turns,
  }) = _ReadAloudPageTurnsDto;

  const ReadAloudPageTurnsDto._();

  factory ReadAloudPageTurnsDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudPageTurnsDtoFromJson(json);

  ReadAloudPageTurnsEntity toDomain() => ReadAloudPageTurnsEntity(
    startCfi: startCfi,
    endCfi: endCfi,
    length: length,
    turns: turns.map((ReadAloudPageTurnDto turn) => turn.toDomain()).toList(),
  );
}
