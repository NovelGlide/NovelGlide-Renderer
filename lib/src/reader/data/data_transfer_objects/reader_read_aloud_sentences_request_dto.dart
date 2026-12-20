import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_read_aloud_sentences_request_dto.freezed.dart';
part 'reader_read_aloud_sentences_request_dto.g.dart';

/// Outbound payload for the `readAloudSentences` renderer route: [count]
/// sentences of the section [sectionHref] names, from [cfi] on.
/// Encode-only: the app never receives this message.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderReadAloudSentencesRequestDto
    with _$ReaderReadAloudSentencesRequestDto {
  const factory ReaderReadAloudSentencesRequestDto({
    required String requestId,
    required String sectionHref,

    /// The position to read from; null for the section's first sentence.
    /// Written out even when null: the renderer refuses a request without
    /// the key.
    required String? cfi,
    required int count,
  }) = _ReaderReadAloudSentencesRequestDto;
}
