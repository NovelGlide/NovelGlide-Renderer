import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';

part 'reader_read_aloud_page_turn_dto.freezed.dart';
part 'reader_read_aloud_page_turn_dto.g.dart';

/// Wire shape of one page turn in the bridge's `readAloudPageTurns` message;
/// mapped to [ReaderReadAloudPageTurnEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReaderReadAloudPageTurnDto with _$ReaderReadAloudPageTurnDto {
  const factory ReaderReadAloudPageTurnDto({
    required int offset,
    required String pageStartCfi,
  }) = _ReaderReadAloudPageTurnDto;

  const ReaderReadAloudPageTurnDto._();

  factory ReaderReadAloudPageTurnDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderReadAloudPageTurnDtoFromJson(json);

  ReaderReadAloudPageTurnEntity toDomain() =>
      ReaderReadAloudPageTurnEntity(offset: offset, pageStartCfi: pageStartCfi);
}
