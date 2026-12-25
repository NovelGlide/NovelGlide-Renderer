import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_read_aloud_element_ranges_request_dto.freezed.dart';
part 'reader_read_aloud_element_ranges_request_dto.g.dart';

/// Outbound payload for the `readAloudElementRanges` renderer route: the read
/// range of each element of the section [sectionHref] names whose id is in
/// [elementIds]. Encode-only: the app never receives this message.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderReadAloudElementRangesRequestDto
    with _$ReaderReadAloudElementRangesRequestDto {
  const factory ReaderReadAloudElementRangesRequestDto({
    required String requestId,
    required String sectionHref,
    required List<String> elementIds,
  }) = _ReaderReadAloudElementRangesRequestDto;
}
