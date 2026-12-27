import Flutter
import Foundation
import WebKit
import webview_flutter_wkwebview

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
      guard call.method == "disableScroll" else {
        result(FlutterMethodNotImplemented)
        return
      }
      guard let args = call.arguments as? [String: Any],
            let identifier = args["identifier"] as? Int else {
        result(FlutterError(
          code: "SCROLL_LOCK_BAD_ARGS",
          message: "disableScroll requires an int 'identifier' argument",
          details: nil
        ))
        return
      }
      guard let self = self,
            let registrar = self.pluginRegistrar,
            let webView = FWFWebViewFlutterWKWebViewExternalAPI.webView(
              forIdentifier: Int64(identifier),
              withPluginRegistrar: registrar
            ) else {
        result(FlutterError(
          code: "SCROLL_LOCK_NO_WEBVIEW",
          message: "no WKWebView for the given identifier",
          details: nil
        ))
        return
      }

      webView.scrollView.isScrollEnabled = false
      result(nil)
    }
  }
}
