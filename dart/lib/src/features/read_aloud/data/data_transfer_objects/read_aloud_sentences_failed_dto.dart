import 'package:freezed_annotation/freezed_annotation.dart';

part 'read_aloud_sentences_failed_dto.freezed.dart';
part 'read_aloud_sentences_failed_dto.g.dart';

/// Wire shape of the bridge's `readAloudSentencesFailed` message: the
/// renderer could not read the section or a position a `readAloudSentences`,
/// `readAloudSentenceBefore`, `readAloudElementRanges` or
/// `readAloudOffsetInRange` request named.
@Freezed(toJson: false)
abstract class ReadAloudSentencesFailedDto with _$ReadAloudSentencesFailedDto {
  const factory ReadAloudSentencesFailedDto({required String requestId}) =
      _ReadAloudSentencesFailedDto;

  factory ReadAloudSentencesFailedDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudSentencesFailedDtoFromJson(json);
}
