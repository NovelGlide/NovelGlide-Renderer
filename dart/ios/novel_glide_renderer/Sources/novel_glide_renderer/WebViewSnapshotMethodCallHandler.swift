import Flutter
import UIKit

/// Hands the calls of the Dart `WebViewSnapshotDataSourceImpl` on to a
/// `WebViewSnapshotDataSource`, and its answers back. The names and arguments
/// the channel carries are written only here and there.
final class WebViewSnapshotMethodCallHandler {
  private let dataSource: WebViewSnapshotDataSource

  init(messenger: FlutterBinaryMessenger, dataSource: WebViewSnapshotDataSource) {
    self.dataSource = dataSource
    let channel = FlutterMethodChannel(
      name: "novel_glide_renderer/webview_snapshot",
      binaryMessenger: messenger
    )
    channel.setMethodCallHandler { [weak self] call, result in
      guard let self = self else {
        result(Self.makeFlutterError("the plugin is gone"))
        return
      }
      self.handle(call, result: result)
    }
  }

  private func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    switch call.method {
    case "takeSnapshot":
      takeSnapshot(call, result: result)
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private func takeSnapshot(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard let arguments = call.arguments as? [String: Any],
          let webViewIdentifier = arguments["webViewIdentifier"] as? Int64 else {
      result(Self.makeFlutterError(
        "takeSnapshot requires an int 'webViewIdentifier' argument"
      ))
      return
    }
    dataSource.takeSnapshot(webViewIdentifier: webViewIdentifier) { answer in
      switch answer {
      case .success(let image):
        Self.sendPng(of: image, to: result)
      case .failure(let error):
        result(Self.makeFlutterError(error.localizedDescription))
      }
    }
  }

  /// Encoding a full-screen PNG takes several frames. On the main thread, which
  /// Flutter also draws from, that would freeze the page turn the picture is
  /// for. Only the answer goes back there, where a channel must be answered.
  private static func sendPng(of image: UIImage, to result: @escaping FlutterResult) {
    DispatchQueue.global(qos: .userInitiated).async {
      let png = image.pngData()
      DispatchQueue.main.async {
        guard let png = png else {
          result(makeFlutterError("the picture can't be encoded"))
          return
        }
        result(["png": FlutterStandardTypedData(bytes: png)])
      }
    }
  }

  private static func makeFlutterError(_ message: String) -> FlutterError {
    FlutterError(code: "SNAPSHOT_FAILED", message: message, details: nil)
  }
}
