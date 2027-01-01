import Flutter
import Foundation
import WebKit

/// Turns off native scrolling on a `webview_flutter` WKWebView over the
/// `novel_glide_renderer/webview_scroll_lock` MethodChannel.
///
/// The reader never scrolls the WKWebView natively: foliate lays the book out
/// in columns inside a fixed page, and every page turn is a Flutter gesture.
/// While the keyboard is up (the reader's search field), WKWebView gives its
/// scroll view room to scroll vertically, and once it can scroll, its pan
/// recognizer claims any drag — the WebView slides up and down and Flutter
/// never sees the swipe that would have turned the page.
///
/// `NovelGlideRendererPlugin.register(with:)` calls `register(with:)` once per launch;
/// AFTER `GeneratedPluginRegistrant.register` has published
/// `WebViewFlutterPlugin`, like `WebViewSnapshotDataSourceImpl`.
final class WebViewScrollLockModule {
  private let channelName = "novel_glide_renderer/webview_scroll_lock"
  private var pluginRegistrar: FlutterPluginRegistrar?

  func register(with registrar: FlutterPluginRegistrar) {
    pluginRegistrar = registrar
    let channel = FlutterMethodChannel(
      name: channelName,
      binaryMessenger: registrar.messenger()
    )
    channel.setMethodCallHandler { [weak self] call, result in
      guard call.method == "disableScroll",
            let registrar = self?.pluginRegistrar else {
        result(FlutterMethodNotImplemented)
        return
      }
      guard let webView = registrar.findWebView(
        for: call,
        errorPrefix: "SCROLL_LOCK",
        result: result
      ) else {
        return
      }

      webView.scrollView.isScrollEnabled = false
      result(nil)
    }
  }
}
