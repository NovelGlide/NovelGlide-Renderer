import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_element_range_entity.dart';

part 'read_aloud_element_range_dto.freezed.dart';
part 'read_aloud_element_range_dto.g.dart';

/// Wire shape of one range in the bridge's `readAloudElementRanges` reply;
/// mapped to [ReadAloudElementRangeEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudElementRangeDto with _$ReadAloudElementRangeDto {
  const factory ReadAloudElementRangeDto({
    required String elementId,
    required String startCfi,
    required String endCfi,
    required int length,
  }) = _ReadAloudElementRangeDto;

  const ReadAloudElementRangeDto._();

  factory ReadAloudElementRangeDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudElementRangeDtoFromJson(json);

  ReadAloudElementRangeEntity toDomain() => ReadAloudElementRangeEntity(
    elementId: elementId,
    startCfi: startCfi,
    endCfi: endCfi,
    length: length,
  );
}
