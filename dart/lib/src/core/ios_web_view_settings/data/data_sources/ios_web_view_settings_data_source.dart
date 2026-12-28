/// Changes two settings of a `webview_flutter` WKWebView that the Dart plugin
/// doesn't offer, each via a native MethodChannel, keyed by the
/// `webViewIdentifier` the Dart `WebKitWebViewController` exposes.
///
/// iOS-only by purpose, so both do nothing off iOS.
abstract class IosWebViewSettingsDataSource {
  /// Turns off native scrolling. While the keyboard is up, WKWebView gives its
  /// own scroll view room to scroll, and that scroll view then takes every drag
  /// for itself. Android's WebView has no such scroll view in the way.
  Future<void> disableScroll({required int webViewIdentifier});

  /// Takes "Copy Link with Highlight" out of the text selection menu. Only
  /// WebKit adds the item, and the link it copies from a book opens nothing.
  Future<void> hideCopyLinkWithHighlight({required int webViewIdentifier});
}
