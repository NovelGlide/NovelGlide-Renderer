import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turn_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turns_entity.dart';

part 'reader_read_aloud_page_turns_dto.freezed.dart';
part 'reader_read_aloud_page_turns_dto.g.dart';

/// Wire shape of the bridge's `readAloudPageTurns` message; mapped to
/// [ReaderReadAloudPageTurnsEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReaderReadAloudPageTurnsDto with _$ReaderReadAloudPageTurnsDto {
  const factory ReaderReadAloudPageTurnsDto({
    required String startCfi,
    required String endCfi,
    required int length,
    required List<ReaderReadAloudPageTurnDto> turns,
  }) = _ReaderReadAloudPageTurnsDto;

  const ReaderReadAloudPageTurnsDto._();

  factory ReaderReadAloudPageTurnsDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderReadAloudPageTurnsDtoFromJson(json);

  ReaderReadAloudPageTurnsEntity toDomain() => ReaderReadAloudPageTurnsEntity(
    startCfi: startCfi,
    endCfi: endCfi,
    length: length,
    turns: turns
        .map((ReaderReadAloudPageTurnDto turn) => turn.toDomain())
        .toList(),
  );
}
