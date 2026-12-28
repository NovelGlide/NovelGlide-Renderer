import 'dart:ui' as ui;

/// A picture of a page near the one in view, as it looks once the reader turns
/// to it.
class ReaderNearbyPagePictureEntity {
  const ReaderNearbyPagePictureEntity({
    required this.sectionCfi,
    required this.chapterCurrentPage,
    required this.picture,
  });

  /// The CFI of the section the page is in.
  final String sectionCfi;

  /// Which page of its chapter it is, from 1, counted as the page in view is.
  final int chapterCurrentPage;

  /// Whoever is given the entity disposes of it.
  final ui.Image picture;
}
