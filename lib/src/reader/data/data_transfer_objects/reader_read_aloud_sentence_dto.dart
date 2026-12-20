import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';

part 'reader_read_aloud_sentence_dto.freezed.dart';
part 'reader_read_aloud_sentence_dto.g.dart';

/// Wire shape of one sentence in the bridge's `readAloudSentences` and
/// `readAloudSentenceBefore` replies; mapped to [ReaderReadAloudSentenceEntity]
/// by [toDomain].
@Freezed(toJson: false)
abstract class ReaderReadAloudSentenceDto with _$ReaderReadAloudSentenceDto {
  const factory ReaderReadAloudSentenceDto({
    required String text,
    required String startCfi,
    required String endCfi,
  }) = _ReaderReadAloudSentenceDto;

  const ReaderReadAloudSentenceDto._();

  factory ReaderReadAloudSentenceDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderReadAloudSentenceDtoFromJson(json);

  ReaderReadAloudSentenceEntity toDomain() => ReaderReadAloudSentenceEntity(
    text: text,
    startCfi: startCfi,
    endCfi: endCfi,
  );
}
