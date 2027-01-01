/// The page numbers printed in the bottom margin of a reflowed book's pages.
abstract class PageNumberRepository {
  /// How large the numbers are, in logical pixels, the system's text size
  /// included. The page draws them no taller than its margin holds. They are 12
  /// until this is set.
  set fontSize(double fontSize);
}
