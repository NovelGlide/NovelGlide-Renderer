import 'dart:ui' as ui;

/// Takes a picture of the visible part of the reader's page, for the page-turn
/// animation. The WebView draws it itself. The picture waits until every change
/// made to the page so far (a turn, a jump, a setting) is ready to be drawn, so
/// it never shows the page before, and until the app is in sight. Null when none
/// could be taken.
abstract class ReaderSnapshotRepository {
  Future<ui.Image?> captureViewportSnapshot();
}
