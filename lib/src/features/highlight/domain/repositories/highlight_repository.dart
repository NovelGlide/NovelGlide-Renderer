import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_text_selection_entity.dart';

/// Draws the user's highlights and tells of taps on them, and of the text the
/// reader selects to make one.
abstract class HighlightRepository {
  void loadHighlights(List<HighlightEntity> highlights);

  void addHighlight(HighlightEntity highlight);

  void removeHighlight(String id);

  void updateHighlight(HighlightEntity highlight);

  /// Whether the reader is editing highlights. While they are, a tap on a
  /// highlight emits on [onHighlightTapped], a tap anywhere else on the text on
  /// [onTappedOutsideHighlights], and no word is looked up. Otherwise a tap
  /// looks the word up, on a highlight too, and no highlight stays picked.
  void setHighlightEditing({required bool isEditing});

  /// Draws a frame, in `TextMarkRepository.markOutlineColor`, round the
  /// highlight [id] names, in place of the one framed before. It stays through
  /// page turns and layout changes until the highlight is removed,
  /// [clearPickedHighlight] is called or the editing ends.
  void pickHighlight(String id);

  /// Takes the frame [pickHighlight] drew away.
  void clearPickedHighlight();

  /// The id of each highlight tapped while highlights are edited.
  Stream<String> get onHighlightTapped;

  /// Emits when the reader, editing highlights, taps where none is. A tap on a
  /// link, a control or a picture does its own work instead. Carries no
  /// payload.
  Stream<void> get onTappedOutsideHighlights;

  /// Clears the native text selection in the WebView.
  void clearSelection();

  Stream<HighlightTextSelectionEntity> get onTextSelected;

  Stream<void> get onSelectionDismissed;
}
