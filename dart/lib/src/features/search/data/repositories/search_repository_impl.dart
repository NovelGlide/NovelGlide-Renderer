import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/features/search/data/data_transfer_objects/search_result_data_dto.dart';
import 'package:novel_glide_renderer/src/features/search/domain/entities/search_result_entity.dart';
import 'package:novel_glide_renderer/src/features/search/domain/repositories/search_repository.dart';

class SearchRepositoryImpl implements SearchRepository {
  SearchRepositoryImpl(this._dataSource);

  final BridgeWebViewDataSource _dataSource;

  @override
  Future<void> searchInWholeBook(String query) async {
    _dataSource.send(BridgeMessageDto(route: 'searchInWholeBook', data: query));
  }

  @override
  Future<void> clearSearch() async {
    _dataSource.send(const BridgeMessageDto(route: 'clearSearch'));
  }

  @override
  Future<void> setCurrentSearchResult(String cfi) async {
    _dataSource.send(
      BridgeMessageDto(route: 'setCurrentSearchResult', data: cfi),
    );
  }

  @override
  Stream<List<SearchResultEntity>> get onSetSearchResultList => _dataSource
      .watchPayload('setSearchResultList')
      .map(
        (Map<String, dynamic> data) =>
            (data['searchResultList'] as List<dynamic>)
                .map<SearchResultEntity>(
                  (dynamic e) => SearchResultDataDto.fromJson(
                    e as Map<String, dynamic>,
                  ).toDomain(),
                )
                .toList(),
      )
      .skipMalformed();

  @override
  Stream<void> get onSearchFailed => _dataSource.watchSignal('searchFailed');
}
