import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_reading_entity.dart';

part 'read_aloud_reading_dto.freezed.dart';
part 'read_aloud_reading_dto.g.dart';

/// Wire shape of one reading of a sentence in the bridge's
/// `readAloudSentences` reply; mapped to [ReadAloudReadingEntity] by
/// [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudReadingDto with _$ReadAloudReadingDto {
  const factory ReadAloudReadingDto({
    required int start,
    required int length,
    required String reading,
    required bool isFromBook,
  }) = _ReadAloudReadingDto;

  const ReadAloudReadingDto._();

  factory ReadAloudReadingDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudReadingDtoFromJson(json);

  ReadAloudReadingEntity toDomain() => ReadAloudReadingEntity(
    start: start,
    length: length,
    reading: reading,
    isFromBook: isFromBook,
  );
}
