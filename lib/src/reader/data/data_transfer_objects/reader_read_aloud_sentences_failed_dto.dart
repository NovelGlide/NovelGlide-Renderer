import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_read_aloud_sentences_failed_dto.freezed.dart';
part 'reader_read_aloud_sentences_failed_dto.g.dart';

/// Wire shape of the bridge's `readAloudSentencesFailed` message: the
/// renderer could not read the section or a position a `readAloudSentences`,
/// `readAloudSentenceBefore`, `readAloudElementRanges` or
/// `readAloudOffsetInRange` request named.
@Freezed(toJson: false)
abstract class ReaderReadAloudSentencesFailedDto
    with _$ReaderReadAloudSentencesFailedDto {
  const factory ReaderReadAloudSentencesFailedDto({required String requestId}) =
      _ReaderReadAloudSentencesFailedDto;

  factory ReaderReadAloudSentencesFailedDto.fromJson(
    Map<String, dynamic> json,
  ) => _$ReaderReadAloudSentencesFailedDtoFromJson(json);
}
