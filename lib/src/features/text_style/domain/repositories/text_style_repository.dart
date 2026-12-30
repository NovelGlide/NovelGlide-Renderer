/// Sets the look of the text of a reflowed book.
abstract class TextStyleRepository {
  set fontColor(int fontColorArgb);

  set fontSize(double fontSize);

  set lineHeight(double lineHeight);

  set justified(bool justified);
}
