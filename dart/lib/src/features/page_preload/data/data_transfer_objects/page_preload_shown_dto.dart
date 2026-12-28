import 'package:freezed_annotation/freezed_annotation.dart';

part 'page_preload_shown_dto.freezed.dart';
part 'page_preload_shown_dto.g.dart';

/// Wire shape of the bridge's `preloadedPageShown` reply: which page is shown.
/// [sectionCfi] and [chapterCurrentPage] are both null when none is.
@Freezed(toJson: false)
abstract class PagePreloadShownDto with _$PagePreloadShownDto {
  const factory PagePreloadShownDto({
    required String requestId,
    required String? sectionCfi,
    required int? chapterCurrentPage,
  }) = _PagePreloadShownDto;

  factory PagePreloadShownDto.fromJson(Map<String, dynamic> json) =>
      _$PagePreloadShownDtoFromJson(json);
}
