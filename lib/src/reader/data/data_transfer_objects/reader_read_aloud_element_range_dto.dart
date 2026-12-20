import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_element_range_entity.dart';

part 'reader_read_aloud_element_range_dto.freezed.dart';
part 'reader_read_aloud_element_range_dto.g.dart';

/// Wire shape of one range in the bridge's `readAloudElementRanges` reply;
/// mapped to [ReaderReadAloudElementRangeEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReaderReadAloudElementRangeDto
    with _$ReaderReadAloudElementRangeDto {
  const factory ReaderReadAloudElementRangeDto({
    required String elementId,
    required String startCfi,
    required String endCfi,
    required int length,
  }) = _ReaderReadAloudElementRangeDto;

  const ReaderReadAloudElementRangeDto._();

  factory ReaderReadAloudElementRangeDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderReadAloudElementRangeDtoFromJson(json);

  ReaderReadAloudElementRangeEntity toDomain() =>
      ReaderReadAloudElementRangeEntity(
        elementId: elementId,
        startCfi: startCfi,
        endCfi: endCfi,
        length: length,
      );
}
