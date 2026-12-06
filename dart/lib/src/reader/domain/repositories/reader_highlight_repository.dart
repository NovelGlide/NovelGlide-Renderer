import 'package:novel_glide_renderer/src/reader/domain/entities/reader_highlight_entity.dart';

/// Per-open bridge for the user-highlight overlay in the renderer. Segregated
/// from [ReaderCoreRepository] so the highlight authoring surface depends only
/// on the four renderer-push routes plus the tap-back stream — not the whole
/// reader bridge. Shares the same per-open [ReaderWebViewDataSource] the core
/// repository wraps.
abstract class ReaderHighlightRepository {
  void loadHighlights(List<ReaderHighlightEntity> highlights);

  void addHighlight(ReaderHighlightEntity highlight);

  void removeHighlight(String id);

  void updateHighlight(ReaderHighlightEntity highlight);

  Stream<String> get onHighlightTapped;
}
