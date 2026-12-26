import Flutter
import Foundation
import WebKit
import webview_flutter_wkwebview

/// Tells when a `webview_flutter` WKWebView has drawn its page, and takes
/// pictures of its visible viewport.
///
/// iOS composites WKWebView as a native platform view above the Flutter surface,
/// so Flutter's own `RepaintBoundary.toImage()` rasterizes a transparent hole
/// where the web view sits; `WKWebView.takeSnapshot` reads the rendered web
/// content directly. By default it waits for the page's latest changes to be
/// drawn, which is also the only public way to ask WebKit when that is.
///
/// The registrar resolves `WebViewFlutterPlugin`, published by the webview
/// plugin, and with it the identifier the Dart side reads off
/// `WebKitWebViewController.webViewIdentifier` back to the native `WKWebView`.
final class WebViewSnapshotModule: WebViewSnapshotNativeApi {
  private let channel = WebViewSnapshotNativeApiChannel()
  private var pluginRegistrar: FlutterPluginRegistrar?

  func register(with registrar: FlutterPluginRegistrar) {
    pluginRegistrar = registrar
    channel.register(messenger: registrar.messenger(), nativeApi: self)
  }

  /// A snapshot of one point costs next to nothing, and WebKit takes it only
  /// after the page's latest changes are drawn.
  func waitForPaint(
    webViewIdentifier: Int64,
    completion: @escaping (Result<Void, WebViewSnapshotError>) -> Void
  ) {
    guard let webView = findWebView(webViewIdentifier) else {
      completion(.failure(Self.noWebViewError))
      return
    }
    let configuration = WKSnapshotConfiguration()
    configuration.rect = CGRect(x: 0, y: 0, width: 1, height: 1)
    webView.takeSnapshot(with: configuration) { _, error in
      if let error = error {
        completion(.failure(Self.makeSnapshotError(error)))
      } else {
        completion(.success(()))
      }
    }
  }

  func takeSnapshot(
    webViewIdentifier: Int64,
    completion: @escaping (Result<WebViewSnapshot, WebViewSnapshotError>) -> Void
  ) {
    guard let webView = findWebView(webViewIdentifier) else {
      completion(.failure(Self.noWebViewError))
      return
    }
    // Default configuration snapshots the visible viewport at screen scale
    // (physical resolution), matching the Android snapshot's, and waits for the
    // page's latest changes to be drawn (`afterScreenUpdates`).
    webView.takeSnapshot(with: WKSnapshotConfiguration()) { image, error in
      if let error = error {
        completion(.failure(Self.makeSnapshotError(error)))
        return
      }
      // Encoding a full-screen PNG takes several frames. WebKit calls back
      // on the main thread, which Flutter also draws from, so encoding here
      // would freeze the page turn the snapshot is for. Only the answer goes
      // back to the main thread, where a channel's result must be called.
      DispatchQueue.global(qos: .userInitiated).async {
        let png = image?.pngData()
        DispatchQueue.main.async {
          guard let png = png else {
            // Snapshot succeeded but produced no CGImage-backed encodable image.
            completion(.failure(WebViewSnapshotError(
              code: "SNAPSHOT_ENCODE_FAILED",
              message: "snapshot produced no encodable image",
              details: nil
            )))
            return
          }
          completion(.success(WebViewSnapshot(png: png)))
        }
      }
    }
  }

  /// Nothing to give back: a picture is sent as a PNG here, not as a texture.
  func releaseSnapshot(textureId: Int64) {}

  private func findWebView(_ webViewIdentifier: Int64) -> WKWebView? {
    guard let registrar = pluginRegistrar else {
      return nil
    }
    return FWFWebViewFlutterWKWebViewExternalAPI.webView(
      forIdentifier: webViewIdentifier,
      withPluginRegistrar: registrar
    )
  }

  /// The identifier no longer resolves to a live WKWebView: the view was torn
  /// down, or the plugin unregistered.
  private static let noWebViewError = WebViewSnapshotError(
    code: "SNAPSHOT_NO_WEBVIEW",
    message: "no WKWebView for the given identifier",
    details: nil
  )

  private static func makeSnapshotError(_ error: Error) -> WebViewSnapshotError {
    WebViewSnapshotError(
      code: "SNAPSHOT_FAILED",
      message: "takeSnapshot failed",
      details: (error as NSError).code
    )
  }
}
