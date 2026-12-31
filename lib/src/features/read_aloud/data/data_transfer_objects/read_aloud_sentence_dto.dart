import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';

part 'read_aloud_sentence_dto.freezed.dart';
part 'read_aloud_sentence_dto.g.dart';

/// Wire shape of one sentence in the bridge's `readAloudSentences` and
/// `readAloudSentenceBefore` replies; mapped to [ReadAloudSentenceEntity]
/// by [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudSentenceDto with _$ReadAloudSentenceDto {
  const factory ReadAloudSentenceDto({
    required String text,
    required String startCfi,
    required String endCfi,
  }) = _ReadAloudSentenceDto;

  const ReadAloudSentenceDto._();

  factory ReadAloudSentenceDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudSentenceDtoFromJson(json);

  ReadAloudSentenceEntity toDomain() =>
      ReadAloudSentenceEntity(text: text, startCfi: startCfi, endCfi: endCfi);
}
