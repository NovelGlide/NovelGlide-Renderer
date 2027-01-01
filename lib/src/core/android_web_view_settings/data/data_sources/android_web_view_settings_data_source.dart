/// Changes a setting of a `webview_flutter` Android WebView that the Dart
/// plugin doesn't offer, via a native MethodChannel, keyed by the
/// `webViewIdentifier` the Dart `AndroidWebViewController` exposes.
///
/// Android-only by purpose, so it does nothing off Android.
abstract class AndroidWebViewSettingsDataSource {
  /// Lets the page draw text under 8 px, which a WebView draws at 8 px unless
  /// told otherwise. A table shrunk to the page's width may need smaller text
  /// than that. WebKit has no such limit.
  Future<void> removeMinimumFontSize({required int webViewIdentifier});
}
