import Flutter
import Foundation

/// Hands the calls of the Dart `WebViewSnapshotNativeApiImpl` on to a
/// `WebViewSnapshotNativeApi`, and its answers back. The names and arguments the
/// channel carries are written only here and there.
final class WebViewSnapshotNativeApiChannel {
  func register(messenger: FlutterBinaryMessenger, nativeApi: WebViewSnapshotNativeApi) {
    let channel = FlutterMethodChannel(
      name: "novel_glide_renderer/webview_snapshot",
      binaryMessenger: messenger
    )
    channel.setMethodCallHandler { [weak nativeApi] call, result in
      switch call.method {
      case "waitForPaint":
        guard let identifier = Self.readInt64("webViewIdentifier", of: call, result: result) else {
          return
        }
        guard let nativeApi = nativeApi else {
          result(Self.makeFlutterError(Self.goneError))
          return
        }
        nativeApi.waitForPaint(webViewIdentifier: identifier) { outcome in
          switch outcome {
          case .success:
            result(nil)
          case .failure(let error):
            result(Self.makeFlutterError(error))
          }
        }
      case "takeSnapshot":
        guard let identifier = Self.readInt64("webViewIdentifier", of: call, result: result) else {
          return
        }
        guard let nativeApi = nativeApi else {
          result(Self.makeFlutterError(Self.goneError))
          return
        }
        nativeApi.takeSnapshot(webViewIdentifier: identifier) { outcome in
          switch outcome {
          case .success(let snapshot):
            result(["png": FlutterStandardTypedData(bytes: snapshot.png)])
          case .failure(let error):
            result(Self.makeFlutterError(error))
          }
        }
      case "releaseSnapshot":
        guard let textureId = Self.readInt64("textureId", of: call, result: result) else {
          return
        }
        nativeApi?.releaseSnapshot(textureId: textureId)
        result(nil)
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }

  private static let goneError = WebViewSnapshotError(
    code: "SNAPSHOT_NO_PLUGIN",
    message: "the plugin is gone",
    details: nil
  )

  /// The integer argument `name` of `call`; nil once `result` was told it is
  /// missing.
  private static func readInt64(
    _ name: String,
    of call: FlutterMethodCall,
    result: FlutterResult
  ) -> Int64? {
    guard let arguments = call.arguments as? [String: Any],
          let value = arguments[name] as? Int64 else {
      result(FlutterError(
        code: "SNAPSHOT_BAD_ARGS",
        message: "\(call.method) requires an int '\(name)' argument",
        details: nil
      ))
      return nil
    }
    return value
  }

  private static func makeFlutterError(_ error: WebViewSnapshotError) -> FlutterError {
    FlutterError(code: error.code, message: error.message, details: error.details)
  }
}
