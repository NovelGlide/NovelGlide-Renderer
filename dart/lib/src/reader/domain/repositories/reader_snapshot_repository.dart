import 'dart:ui' as ui;

/// Takes a picture of the visible part of the reader's page, for the page-turn
/// animation. The WebView draws it itself, so it shows what the page holds now;
/// null when none could be taken.
abstract class ReaderSnapshotRepository {
  Future<ui.Image?> captureViewportSnapshot();
}
