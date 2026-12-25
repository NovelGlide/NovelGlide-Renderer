import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_before_entity.dart';

part 'reader_read_aloud_sentence_before_dto.freezed.dart';
part 'reader_read_aloud_sentence_before_dto.g.dart';

/// Wire shape of the bridge's `readAloudSentenceBefore` reply; mapped to
/// [ReaderReadAloudSentenceBeforeEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReaderReadAloudSentenceBeforeDto
    with _$ReaderReadAloudSentenceBeforeDto {
  const factory ReaderReadAloudSentenceBeforeDto({
    required String requestId,
    required ReaderReadAloudSentenceDto? sentence,
    required bool isSectionStart,
  }) = _ReaderReadAloudSentenceBeforeDto;

  const ReaderReadAloudSentenceBeforeDto._();

  factory ReaderReadAloudSentenceBeforeDto.fromJson(
    Map<String, dynamic> json,
  ) => _$ReaderReadAloudSentenceBeforeDtoFromJson(json);

  ReaderReadAloudSentenceBeforeEntity toDomain() =>
      ReaderReadAloudSentenceBeforeEntity(
        sentence: sentence?.toDomain(),
        isSectionStart: isSectionStart,
      );
}
