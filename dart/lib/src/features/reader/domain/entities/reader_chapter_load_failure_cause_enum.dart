/// Why one chapter of an open book could not be read, so it shows blank while
/// the rest of the book reads on. Each cause asks something different of the
/// reader, so each has its own notice.
enum ReaderChapterLoadFailureCauseEnum {
  /// The chapter inflates past the most the app opens one entry to.
  tooLarge,

  /// The chapter is compressed with a method an EPUB may not use; re-exporting
  /// the book from the tool that made it fixes it.
  unsupportedCompression,

  /// The chapter's data in the book file is damaged; an undamaged copy of the
  /// book fixes it.
  damaged,

  /// The book file itself can no longer be read — deleted, moved or made
  /// unreadable while the book was open; adding the book again fixes it.
  unreadable,
}
