import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_before_entity.dart';

part 'read_aloud_sentence_before_dto.freezed.dart';
part 'read_aloud_sentence_before_dto.g.dart';

/// Wire shape of the bridge's `readAloudSentenceBefore` reply; mapped to
/// [ReadAloudSentenceBeforeEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudSentenceBeforeDto with _$ReadAloudSentenceBeforeDto {
  const factory ReadAloudSentenceBeforeDto({
    required String requestId,
    required ReadAloudSentenceDto? sentence,
    required bool isSectionStart,
  }) = _ReadAloudSentenceBeforeDto;

  const ReadAloudSentenceBeforeDto._();

  factory ReadAloudSentenceBeforeDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudSentenceBeforeDtoFromJson(json);

  ReadAloudSentenceBeforeEntity toDomain() => ReadAloudSentenceBeforeEntity(
    sentence: sentence?.toDomain(),
    isSectionStart: isSectionStart,
  );
}
