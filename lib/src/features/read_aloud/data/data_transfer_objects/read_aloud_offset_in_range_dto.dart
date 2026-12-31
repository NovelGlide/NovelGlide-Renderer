import 'package:freezed_annotation/freezed_annotation.dart';

part 'read_aloud_offset_in_range_dto.freezed.dart';
part 'read_aloud_offset_in_range_dto.g.dart';

/// Wire shape of the bridge's `readAloudOffsetInRange` reply.
@Freezed(toJson: false)
abstract class ReadAloudOffsetInRangeDto with _$ReadAloudOffsetInRangeDto {
  const factory ReadAloudOffsetInRangeDto({
    required String requestId,
    required int offset,
  }) = _ReadAloudOffsetInRangeDto;

  factory ReadAloudOffsetInRangeDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudOffsetInRangeDtoFromJson(json);
}
