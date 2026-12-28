import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentences_entity.dart';

part 'read_aloud_sentences_dto.freezed.dart';
part 'read_aloud_sentences_dto.g.dart';

/// Wire shape of the bridge's `readAloudSentences` reply; mapped to
/// [ReadAloudSentencesEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudSentencesDto with _$ReadAloudSentencesDto {
  const factory ReadAloudSentencesDto({
    required String requestId,
    required List<ReadAloudSentenceDto> sentences,
    required int readFromOffset,
    required bool isSectionStart,
    required bool isSectionEnd,
  }) = _ReadAloudSentencesDto;

  const ReadAloudSentencesDto._();

  factory ReadAloudSentencesDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudSentencesDtoFromJson(json);

  ReadAloudSentencesEntity toDomain() => ReadAloudSentencesEntity(
    sentences: sentences
        .map((ReadAloudSentenceDto sentence) => sentence.toDomain())
        .toList(),
    readFromOffset: readFromOffset,
    isSectionStart: isSectionStart,
    isSectionEnd: isSectionEnd,
  );
}
