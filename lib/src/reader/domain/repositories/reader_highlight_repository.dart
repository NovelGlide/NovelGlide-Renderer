import 'package:novel_glide_renderer/src/reader/domain/entities/reader_highlight_entity.dart';

/// Per-open bridge for the user-highlight overlay in the renderer. Segregated
/// from [ReaderCoreRepository] so the highlight authoring surface depends only
/// on the renderer-push routes and the tap-back streams — not the whole
/// reader bridge. Shares the same per-open [ReaderWebViewDataSource] the core
/// repository wraps.
abstract class ReaderHighlightRepository {
  void loadHighlights(List<ReaderHighlightEntity> highlights);

  void addHighlight(ReaderHighlightEntity highlight);

  void removeHighlight(String id);

  void updateHighlight(ReaderHighlightEntity highlight);

  /// Whether the reader is editing highlights. While they are, a tap on a
  /// highlight emits on [onHighlightTapped], a tap anywhere else on the text on
  /// [onTappedOutsideHighlights], and no word is looked up. Otherwise a tap
  /// looks the word up, on a highlight too, and no highlight stays picked.
  void setHighlightEditing({required bool isEditing});

  /// Draws a frame, in [markOutlineColor], round the highlight [id] names, in
  /// place of the one framed before. It stays through page turns and layout
  /// changes until the highlight is removed, [clearPickedHighlight] is called
  /// or the editing ends.
  void pickHighlight(String id);

  /// Takes the frame [pickHighlight] drew away.
  void clearPickedHighlight();

  /// The colour, as ARGB, of the frame [pickHighlight] draws.
  set markOutlineColor(int argb);

  /// The id of each highlight tapped while highlights are edited.
  Stream<String> get onHighlightTapped;

  /// Emits when the reader, editing highlights, taps where none is. A tap on a
  /// link, a control or a picture does its own work instead. Carries no payload.
  Stream<void> get onTappedOutsideHighlights;
}
