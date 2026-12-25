import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_read_aloud_sentence_before_request_dto.freezed.dart';
part 'reader_read_aloud_sentence_before_request_dto.g.dart';

/// Outbound payload for the `readAloudSentenceBefore` renderer route: the
/// sentence of the section [sectionHref] names that comes before [cfi].
/// Encode-only: the app never receives this message.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderReadAloudSentenceBeforeRequestDto
    with _$ReaderReadAloudSentenceBeforeRequestDto {
  const factory ReaderReadAloudSentenceBeforeRequestDto({
    required String requestId,
    required String sectionHref,

    /// Null for the section's end. Written out even when null: the renderer
    /// refuses a request without the key.
    required String? cfi,
  }) = _ReaderReadAloudSentenceBeforeRequestDto;
}
