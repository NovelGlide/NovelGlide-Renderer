import 'dart:ui' as ui;

/// Pictures of what a `webview_flutter` WebView shows, keyed by the
/// `webViewIdentifier` its platform controller exposes. The WebView draws them
/// itself: a Flutter frame can still hold the page before.
abstract class WebViewSnapshotDataSource {
  /// A picture of the visible part of the page, transparent where the page is.
  ///
  /// The native side does all of the waiting: until every change made to the
  /// page so far can be drawn, and, while the app is out of sight, where a
  /// WebView draws nothing, until the app is back.
  ///
  /// Null when none could be taken. Asking again is fine.
  Future<ui.Image?> takeSnapshot({required int webViewIdentifier});
}
