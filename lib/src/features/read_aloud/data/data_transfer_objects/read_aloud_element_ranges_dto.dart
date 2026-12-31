import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_element_range_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_element_range_entity.dart';

part 'read_aloud_element_ranges_dto.freezed.dart';
part 'read_aloud_element_ranges_dto.g.dart';

/// Wire shape of the bridge's `readAloudElementRanges` reply; mapped to a list
/// of [ReadAloudElementRangeEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReadAloudElementRangesDto with _$ReadAloudElementRangesDto {
  const factory ReadAloudElementRangesDto({
    required String requestId,

    /// One entry per asked id, in the order asked; null for an id the
    /// section does not have or an element with nothing to read.
    required List<ReadAloudElementRangeDto?> ranges,
  }) = _ReadAloudElementRangesDto;

  const ReadAloudElementRangesDto._();

  factory ReadAloudElementRangesDto.fromJson(Map<String, dynamic> json) =>
      _$ReadAloudElementRangesDtoFromJson(json);

  List<ReadAloudElementRangeEntity?> toDomain() => ranges
      .map((ReadAloudElementRangeDto? range) => range?.toDomain())
      .toList();
}
