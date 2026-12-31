/// Holds what every mark drawn over the page's text shares: the colours it is
/// drawn with, and the news that the marks on the page have changed.
abstract class TextMarkRepository {
  /// The colour (ARGB) the page is painted behind the transparent WebView.
  /// The renderer keeps it in a CSS variable on the outer page; a section's
  /// frame reads it only while a read-aloud mark is drawn there, so the mark
  /// that inverts what is under it has the page to invert. The renderer also
  /// writes it on every chapter document's root, where the stroke around the
  /// read-aloud text takes its colour from it. The colours of the text, of the
  /// highlights and of the other marks are chosen to stand out from it too.
  set pageColor(int argb);

  /// The colour, as ARGB, of the frame `HighlightRepository.pickHighlight`
  /// draws. The renderer draws it darker or lighter where it can't be made out
  /// on the page.
  set markOutlineColor(int argb);

  /// Emits once a change to what is drawn over the page's text is on the page:
  /// a text selection that went away, a highlight, a search mark or the
  /// readings. Any picture of the page taken before it is stale. Carries no
  /// payload.
  Stream<void> get onPageMarksRepainted;
}
