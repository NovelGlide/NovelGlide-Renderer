import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/search/domain/entities/search_result_entity.dart';

part 'search_result_data_dto.freezed.dart';
part 'search_result_data_dto.g.dart';

/// Wire shape of one entry in the WebView bridge's
/// `setSearchResultList.searchResultList` array; mapped to the
/// [SearchResultEntity] domain entity by [toDomain].
@freezed
abstract class SearchResultDataDto with _$SearchResultDataDto {
  const factory SearchResultDataDto({
    @JsonKey(name: 'cfi') required String destination,
    required String excerpt,
  }) = _SearchResultDataDto;

  const SearchResultDataDto._();

  factory SearchResultDataDto.fromJson(Map<String, dynamic> json) =>
      _$SearchResultDataDtoFromJson(json);

  SearchResultEntity toDomain() =>
      SearchResultEntity(destination: destination, excerpt: excerpt);
}
