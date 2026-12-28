import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_element_range_entity.dart';

part 'reader_read_aloud_element_ranges_dto.freezed.dart';
part 'reader_read_aloud_element_ranges_dto.g.dart';

/// Wire shape of the bridge's `readAloudElementRanges` reply; mapped to a list
/// of [ReaderReadAloudElementRangeEntity] by [toDomain].
@Freezed(toJson: false)
abstract class ReaderReadAloudElementRangesDto
    with _$ReaderReadAloudElementRangesDto {
  const factory ReaderReadAloudElementRangesDto({
    required String requestId,

    /// One entry per asked id, in the order asked; null for an id the
    /// section does not have or an element with nothing to read.
    required List<ReaderReadAloudElementRangeDto?> ranges,
  }) = _ReaderReadAloudElementRangesDto;

  const ReaderReadAloudElementRangesDto._();

  factory ReaderReadAloudElementRangesDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderReadAloudElementRangesDtoFromJson(json);

  List<ReaderReadAloudElementRangeEntity?> toDomain() => ranges
      .map((ReaderReadAloudElementRangeDto? range) => range?.toDomain())
      .toList();
}
