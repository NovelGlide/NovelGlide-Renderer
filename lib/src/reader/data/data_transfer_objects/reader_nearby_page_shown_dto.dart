import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_nearby_page_shown_dto.freezed.dart';
part 'reader_nearby_page_shown_dto.g.dart';

/// Wire shape of the bridge's `nearbyPageShown` reply: which page is shown.
/// [sectionCfi] and [chapterCurrentPage] are both null when none is.
@Freezed(toJson: false)
abstract class ReaderNearbyPageShownDto with _$ReaderNearbyPageShownDto {
  const factory ReaderNearbyPageShownDto({
    required String requestId,
    required String? sectionCfi,
    required int? chapterCurrentPage,
  }) = _ReaderNearbyPageShownDto;

  factory ReaderNearbyPageShownDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderNearbyPageShownDtoFromJson(json);
}
