import 'dart:ui' as ui;

/// What the native side of a `webview_flutter` WebView knows of the page it
/// shows, keyed by the `webViewIdentifier` its platform controller exposes.
///
/// Both answers come from the WebView itself. The page can't tell when it is
/// drawn (an animation frame runs before the drawing), and a Flutter frame can
/// still hold the page before.
abstract class WebViewSnapshotDataSource {
  /// Completes once what the page holds now is ready to be shown.
  ///
  /// Completes at once while the app is out of sight, where a WebView draws
  /// nothing, and when the native side fails: whoever waits must go on.
  Future<void> waitForPaint({required int webViewIdentifier});

  /// A picture of the visible part of what the WebView draws now, transparent
  /// where the page is; null when none could be taken. It doesn't wait: after a
  /// change to the page, wait with [waitForPaint] first.
  Future<ui.Image?> takeSnapshot({required int webViewIdentifier});
}
