/// Takes "Copy Link with Highlight" out of a `webview_flutter` WKWebView's text
/// selection menu via a native MethodChannel, keyed by the `webViewIdentifier`
/// the Dart `WebKitWebViewController` exposes.
///
/// iOS-only by purpose: only WebKit adds the item to the menu, and the link it
/// copies from a book opens nothing. This does nothing off iOS.
abstract class IosWebViewSelectionMenuDataSource {
  Future<void> hideCopyLinkWithHighlight({required int webViewIdentifier});
}
