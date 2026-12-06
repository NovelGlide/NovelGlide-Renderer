/// Turns off native scrolling on a `webview_flutter` WKWebView via a native
/// MethodChannel, keyed by the `webViewIdentifier` the Dart
/// `WebKitWebViewController` exposes.
///
/// iOS-only by purpose: while the keyboard is up, WKWebView gives its own
/// scroll view room to scroll, and that scroll view then takes every drag for
/// itself. Android's WebView has no such scroll view in the way, so this does
/// nothing off iOS.
abstract class IosWebViewScrollLockDataSource {
  Future<void> disableScroll({required int webViewIdentifier});
}
