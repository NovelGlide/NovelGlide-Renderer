import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';

part 'reader_search_result_data_dto.freezed.dart';
part 'reader_search_result_data_dto.g.dart';

/// Wire shape of one entry in the WebView bridge's
/// `setSearchResultList.searchResultList` array; mapped to the
/// [ReaderSearchResultEntity] domain entity by [toDomain].
@freezed
abstract class ReaderSearchResultDataDto with _$ReaderSearchResultDataDto {
  const factory ReaderSearchResultDataDto({
    @JsonKey(name: 'cfi') required String destination,
    required String excerpt,
    int? targetIndex,
  }) = _ReaderSearchResultDataDto;

  const ReaderSearchResultDataDto._();

  factory ReaderSearchResultDataDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderSearchResultDataDtoFromJson(json);

  ReaderSearchResultEntity toDomain() => ReaderSearchResultEntity(
    destination: destination,
    excerpt: excerpt,
    targetIndex: targetIndex,
  );
}
