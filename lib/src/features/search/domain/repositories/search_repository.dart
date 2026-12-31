import 'package:novel_glide_renderer/src/features/search/domain/entities/search_result_entity.dart';

/// Searches the whole book and marks the matches.
abstract class SearchRepository {
  Future<void> searchInWholeBook(String query);

  Future<void> clearSearch();

  Future<void> setCurrentSearchResult(String cfi);

  Stream<List<SearchResultEntity>> get onSetSearchResultList;

  /// Fires when the renderer's current whole-book search failed before it
  /// finished; it then sends no result list.
  Stream<void> get onSearchFailed;
}
