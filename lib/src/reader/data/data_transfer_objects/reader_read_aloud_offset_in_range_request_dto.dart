import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_read_aloud_offset_in_range_request_dto.freezed.dart';
part 'reader_read_aloud_offset_in_range_request_dto.g.dart';

/// Outbound payload for the `readAloudOffsetInRange` renderer route: how many
/// read characters of the section [sectionHref] names lie from [startCfi] up
/// to [cfi], counting no further than [endCfi]. Encode-only: the app never
/// receives this message.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderReadAloudOffsetInRangeRequestDto
    with _$ReaderReadAloudOffsetInRangeRequestDto {
  const factory ReaderReadAloudOffsetInRangeRequestDto({
    required String requestId,
    required String sectionHref,
    required String startCfi,
    required String endCfi,
    required String cfi,
  }) = _ReaderReadAloudOffsetInRangeRequestDto;
}
