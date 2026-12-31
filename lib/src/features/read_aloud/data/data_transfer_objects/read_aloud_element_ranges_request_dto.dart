import 'package:freezed_annotation/freezed_annotation.dart';

part 'read_aloud_element_ranges_request_dto.freezed.dart';
part 'read_aloud_element_ranges_request_dto.g.dart';

/// Outbound payload for the `readAloudElementRanges` renderer route: the read
/// range of each element of the section [sectionHref] names whose id is in
/// [elementIds]. Encode-only: the app never receives this message.
@Freezed(fromJson: false, toJson: true)
abstract class ReadAloudElementRangesRequestDto
    with _$ReadAloudElementRangesRequestDto {
  const factory ReadAloudElementRangesRequestDto({
    required String requestId,
    required String sectionHref,
    required List<String> elementIds,
  }) = _ReadAloudElementRangesRequestDto;
}
