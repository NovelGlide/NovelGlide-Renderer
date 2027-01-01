/// What a piece of a page is to a screen reader.
enum ScreenReaderPieceKindEnum {
  text,
  heading,
  link,
  image,
  formula,

  /// The badge that opens a shrunk table or formula.
  badge,
  pageNumber,
}
