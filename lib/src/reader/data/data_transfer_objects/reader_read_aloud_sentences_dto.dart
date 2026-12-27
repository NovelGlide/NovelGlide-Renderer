import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentences_entity.dart';

part 'reader_read_aloud_sentences_dto.freezed.dart';
part 'reader_read_aloud_sentences_dto.g.dart';

/// Wire shape of the bridge's `readAloudSentences` reply; mapped to
/// [ReaderReadAloudSentencesEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReaderReadAloudSentencesDto with _$ReaderReadAloudSentencesDto {
  const factory ReaderReadAloudSentencesDto({
    required String requestId,
    required List<ReaderReadAloudSentenceDto> sentences,
    required int readFromOffset,
    required bool isSectionStart,
    required bool isSectionEnd,
  }) = _ReaderReadAloudSentencesDto;

  const ReaderReadAloudSentencesDto._();

  factory ReaderReadAloudSentencesDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderReadAloudSentencesDtoFromJson(json);

  ReaderReadAloudSentencesEntity toDomain() => ReaderReadAloudSentencesEntity(
    sentences: sentences
        .map((ReaderReadAloudSentenceDto sentence) => sentence.toDomain())
        .toList(),
    readFromOffset: readFromOffset,
    isSectionStart: isSectionStart,
    isSectionEnd: isSectionEnd,
  );
}
