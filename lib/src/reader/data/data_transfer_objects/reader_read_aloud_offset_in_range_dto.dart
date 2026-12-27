import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_read_aloud_offset_in_range_dto.freezed.dart';
part 'reader_read_aloud_offset_in_range_dto.g.dart';

/// Wire shape of the bridge's `readAloudOffsetInRange` reply.
@Freezed(toJson: false)
abstract class ReaderReadAloudOffsetInRangeDto
    with _$ReaderReadAloudOffsetInRangeDto {
  const factory ReaderReadAloudOffsetInRangeDto({
    required String requestId,
    required int offset,
  }) = _ReaderReadAloudOffsetInRangeDto;

  factory ReaderReadAloudOffsetInRangeDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderReadAloudOffsetInRangeDtoFromJson(json);
}
