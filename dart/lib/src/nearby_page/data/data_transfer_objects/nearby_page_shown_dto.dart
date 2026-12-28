import 'package:freezed_annotation/freezed_annotation.dart';

part 'nearby_page_shown_dto.freezed.dart';
part 'nearby_page_shown_dto.g.dart';

/// Wire shape of the bridge's `nearbyPageShown` reply: which page is shown.
/// [sectionCfi] and [chapterCurrentPage] are both null when none is.
@Freezed(toJson: false)
abstract class NearbyPageShownDto with _$NearbyPageShownDto {
  const factory NearbyPageShownDto({
    required String requestId,
    required String? sectionCfi,
    required int? chapterCurrentPage,
  }) = _NearbyPageShownDto;

  factory NearbyPageShownDto.fromJson(Map<String, dynamic> json) =>
      _$NearbyPageShownDtoFromJson(json);
}
