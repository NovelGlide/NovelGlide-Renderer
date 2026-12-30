/// Sets what the reader shows for the formulas of a book.
abstract class FormulaRepository {
  /// The text that stands in for a formula the renderer can't draw, in the
  /// app's language. Set before the book opens: a chapter keeps the text it was
  /// loaded with.
  set errorText(String text);
}
