import Flutter
import Foundation
import WebKit
import webview_flutter_wkwebview

/// Captures the visible viewport of a `webview_flutter` WKWebView as PNG bytes
/// over the `novel_glide_renderer/webview_snapshot` MethodChannel. iOS
/// composites WKWebView as a native platform view above the Flutter surface, so
/// Flutter's own `RepaintBoundary.toImage()` rasterizes a transparent hole where
/// the web view sits; `WKWebView.takeSnapshot` reads the rendered web content
/// directly. The Dart page-turn animator invokes this to screenshot the current
/// page for the flip animation.
///
/// `NovelGlideRendererPlugin.register(with:)` calls `register(with:)` once per launch;
/// the registrar resolves `WebViewFlutterPlugin`, published by the webview plugin,
/// — and resolves the identifier the Dart side reads off
/// `WebKitWebViewController.webViewIdentifier` back to the native `WKWebView`.
final class WebViewSnapshotModule {
  private let channelName = "novel_glide_renderer/webview_snapshot"
  private var pluginRegistrar: FlutterPluginRegistrar?

  func register(with registrar: FlutterPluginRegistrar) {
    pluginRegistrar = registrar
    let channel = FlutterMethodChannel(
      name: channelName,
      binaryMessenger: registrar.messenger()
    )
    channel.setMethodCallHandler { [weak self] call, result in
      guard call.method == "takeSnapshot" else {
        result(FlutterMethodNotImplemented)
        return
      }
      guard let args = call.arguments as? [String: Any],
            let identifier = args["identifier"] as? Int else {
        // Known method, malformed args → FlutterError (surfaces as a
        // PlatformException on the Dart side), not FlutterMethodNotImplemented.
        result(FlutterError(
          code: "SNAPSHOT_BAD_ARGS",
          message: "takeSnapshot requires an int 'identifier' argument",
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
        // Identifier no longer resolves to a live WKWebView (view torn down or
        // plugin unregistered) — surface as a Dart-visible failure, never nil
        // bytes; the animator falls back to its last warm frame.
        result(FlutterError(
          code: "SNAPSHOT_NO_WEBVIEW",
          message: "no WKWebView for the given identifier",
          details: nil
        ))
        return
      }

      // Default configuration snapshots the visible viewport at screen scale
      // (physical resolution), matching the Android RepaintBoundary.toImage
      // path's device-pixel-ratio output.
      let configuration = WKSnapshotConfiguration()
      webView.takeSnapshot(with: configuration) { image, error in
        if let error = error {
          result(FlutterError(
            code: "SNAPSHOT_FAILED",
            message: "takeSnapshot failed",
            details: (error as NSError).code
          ))
          return
        }
        // Encoding a full-screen PNG takes several frames. WebKit calls back
        // on the main thread, which Flutter also draws from, so encoding here
        // would freeze the page turn the snapshot is for. Only the answer goes
        // back to the main thread, where a channel's result must be called.
        DispatchQueue.global(qos: .userInitiated).async {
          let data = image?.pngData()
          DispatchQueue.main.async {
            guard let data = data else {
              // Snapshot succeeded but produced no CGImage-backed encodable image.
              result(FlutterError(
                code: "SNAPSHOT_ENCODE_FAILED",
                message: "snapshot produced no encodable image",
                details: nil
              ))
              return
            }
            result(FlutterStandardTypedData(bytes: data))
          }
        }
      }
    }
  }
}
