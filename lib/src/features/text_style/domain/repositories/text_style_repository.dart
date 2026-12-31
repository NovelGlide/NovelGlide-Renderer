/// Sets the look of the text of a reflowed book.
abstract class TextStyleRepository {
  set fontColor(int fontColorArgb);

  set fontSize(double fontSize);

  /// How many times the book's own line height the lines stand apart; 1 is the
  /// book's, and a book that sets none counts as 1.5 times the text.
  set lineHeightScale(double lineHeightScale);

  /// The least [lineHeightScale] that changes the section in view, sent when it
  /// changes. It is 1 in a section with readings, which need the book's line
  /// height at least; a smaller scale counts as 1 there.
  Stream<double> get onSetMinLineHeightScale;

  set justified(bool justified);
}
