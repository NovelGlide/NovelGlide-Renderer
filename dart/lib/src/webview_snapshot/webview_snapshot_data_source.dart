import 'dart:ui' as ui;

/// What the native side of a `webview_flutter` WebView knows of the page it
/// shows, keyed by the `webViewIdentifier` its platform controller exposes.
///
/// Both answers come from the WebView itself. The page can't tell when it is
/// drawn (an animation frame runs before the drawing), and a Flutter frame can
/// still hold the page before.
abstract class WebViewSnapshotDataSource {
  /// Completes once what the page holds now is ready to be shown. Only for who
  /// needs no picture: [takeSnapshot] waits by itself.
  ///
  /// Completes at once while the app is out of sight, where a WebView draws
  /// nothing, and when the native side fails: whoever waits must go on.
  Future<void> waitForPaint({required int webViewIdentifier});

  /// A picture of the visible part of the page as it is now, transparent where
  /// the page is. It is taken once the page is ready to be drawn, so it never
  /// shows the page before.
  ///
  /// While the app is out of sight a WebView draws nothing, so the picture waits
  /// until the app is back. Null when none could be taken.
  Future<ui.Image?> takeSnapshot({required int webViewIdentifier});
}
