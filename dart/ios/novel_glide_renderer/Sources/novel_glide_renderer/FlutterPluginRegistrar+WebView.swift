import Flutter
import Foundation
import WebKit
import webview_flutter_wkwebview

extension FlutterPluginRegistrar {
  /// The `webview_flutter` WKWebView that [call]'s `identifier` argument names.
  ///
  /// Without one it answers [result] with an error, `<errorPrefix>_BAD_ARGS` or
  /// `<errorPrefix>_NO_WEBVIEW`, and returns nil; the caller then only returns.
  func findWebView(
    for call: FlutterMethodCall,
    errorPrefix: String,
    result: FlutterResult
  ) -> WKWebView? {
    guard let args = call.arguments as? [String: Any],
          let identifier = args["identifier"] as? Int else {
      result(FlutterError(
        code: "\(errorPrefix)_BAD_ARGS",
        message: "\(call.method) requires an int 'identifier' argument",
        details: nil
      ))
      return nil
    }
    guard let webView = FWFWebViewFlutterWKWebViewExternalAPI.webView(
      forIdentifier: Int64(identifier),
      withPluginRegistrar: self
    ) else {
      result(FlutterError(
        code: "\(errorPrefix)_NO_WEBVIEW",
        message: "no WKWebView for the given identifier",
        details: nil
      ))
      return nil
    }
    return webView
  }
}
