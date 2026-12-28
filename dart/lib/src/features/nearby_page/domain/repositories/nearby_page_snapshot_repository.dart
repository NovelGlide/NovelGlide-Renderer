import 'dart:ui' as ui;

import 'package:novel_glide_renderer/src/features/nearby_page/domain/entities/nearby_page_picture_entity.dart';

/// Takes pictures of the reader's pages, for the page-turn animation. The
/// WebView draws them itself.
abstract class NearbyPageSnapshotRepository {
  /// The visible part of the page in view. The picture waits until every change
  /// made to the page so far (a turn, a jump, a setting) is ready to be drawn,
  /// so it never shows the page before, and until the app is in sight. Null
  /// when none could be taken.
  Future<ui.Image?> captureViewportSnapshot();

  /// The page [pageOffset] pages on from the one in view, negative for one
  /// before it.
  ///
  /// The page shows in the WebView for as long as that takes: cover it, with a
  /// picture of the page in view, until this answers. Page turns asked for
  /// meanwhile wait for it. Asking for [captureViewportSnapshot] calls off one
  /// whose page isn't shown yet.
  ///
  /// Null when there is no such page to show: the book ends, the page is past
  /// the chapter beside the one in view, or the reader has moved on.
  Future<NearbyPagePictureEntity?> captureNearbyPage(int pageOffset);
}
