import 'dart:typed_data';

/// Captures the visible viewport of a `webview_flutter` WKWebView as PNG bytes
/// via a native `WKWebView.takeSnapshot` MethodChannel, keyed by the
/// `webViewIdentifier` the Dart `WebKitWebViewController` exposes.
///
/// iOS-only by purpose: on iOS the WKWebView is a native platform view
/// composited above the Flutter surface, so Flutter's own
/// `RepaintBoundary.toImage()` cannot rasterize it (returns a transparent
/// hole). Every other platform captures through the Flutter layer instead, so
/// this returns `null` off iOS.
abstract class IosWebViewSnapshotDataSource {
  Future<Uint8List?> takeSnapshot({required int webViewIdentifier});
}
