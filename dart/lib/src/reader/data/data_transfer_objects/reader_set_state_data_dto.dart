import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_epub_cfi_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';

part 'reader_set_state_data_dto.freezed.dart';
part 'reader_set_state_data_dto.g.dart';

/// Wire shape of the WebView bridge's `setState` message; mapped to
/// the [ReaderSetStateEntity] domain entity by [toDomain].
@freezed
abstract class ReaderSetStateDataDto with _$ReaderSetStateDataDto {
  const factory ReaderSetStateDataDto({
    String? breadcrumb,
    String? chapterIdentifier,
    @ReaderEpubCfiConverter() EpubCfiEntity? startCfi,
    int? chapterCurrentPage,
    int? chapterTotalPage,
    @JsonKey(defaultValue: false) bool? atStart,
    @JsonKey(defaultValue: false) bool? atEnd,
    @JsonKey(defaultValue: 1) int? actualColumnCount,
    bool? canSpread,
    double? bookFraction,
    @ReaderEpubCfiConverter() List<EpubCfiEntity>? pageCfis,
    @JsonKey(defaultValue: false) bool? isFixedLayout,
    @JsonKey(defaultValue: false) bool? isRtl,
  }) = _ReaderSetStateDataDto;

  const ReaderSetStateDataDto._();

  factory ReaderSetStateDataDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderSetStateDataDtoFromJson(json);

  ReaderSetStateEntity toDomain() => ReaderSetStateEntity(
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
