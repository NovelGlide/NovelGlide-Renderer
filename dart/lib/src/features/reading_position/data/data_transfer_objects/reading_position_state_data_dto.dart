import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_epub_cfi_converter.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_state_entity.dart';

part 'reading_position_state_data_dto.freezed.dart';
part 'reading_position_state_data_dto.g.dart';

/// Wire shape of the WebView bridge's `setState` message; mapped to
/// the [ReadingPositionStateEntity] domain entity by [toDomain].
@freezed
abstract class ReadingPositionStateDataDto with _$ReadingPositionStateDataDto {
  const factory ReadingPositionStateDataDto({
    String? breadcrumb,
    String? chapterIdentifier,
    @BridgeEpubCfiConverter() EpubCfiEntity? startCfi,
    int? chapterCurrentPage,
    int? chapterTotalPage,
    @JsonKey(defaultValue: false) bool? atStart,
    @JsonKey(defaultValue: false) bool? atEnd,
    @JsonKey(defaultValue: 1) int? actualColumnCount,
    bool? canSpread,
    double? bookFraction,
    @BridgeEpubCfiConverter() List<EpubCfiEntity>? pageCfis,
    @JsonKey(defaultValue: false) bool? isFixedLayout,
    @JsonKey(defaultValue: false) bool? isRtl,
  }) = _ReadingPositionStateDataDto;

  const ReadingPositionStateDataDto._();

  factory ReadingPositionStateDataDto.fromJson(Map<String, dynamic> json) =>
      _$ReadingPositionStateDataDtoFromJson(json);

  ReadingPositionStateEntity toDomain() => ReadingPositionStateEntity(
    breadcrumb: breadcrumb,
    chapterIdentifier: chapterIdentifier,
    startCfi: startCfi,
    chapterCurrentPage: chapterCurrentPage,
    chapterTotalPage: chapterTotalPage,
    atStart: atStart ?? false,
    atEnd: atEnd ?? false,
    actualColumnCount: actualColumnCount ?? 1,
    canSpread: canSpread,
    bookFraction: bookFraction,
    pageCfis: pageCfis ?? const <EpubCfiEntity>[],
    isFixedLayout: isFixedLayout ?? false,
    isRtl: isRtl ?? false,
  );
}
