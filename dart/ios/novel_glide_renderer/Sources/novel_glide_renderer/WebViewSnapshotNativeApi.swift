import Foundation

/// What the native side does for the Dart `WebViewSnapshotDataSource`. The Dart
/// and Kotlin interfaces of the same name have the same methods, one for one:
/// change all three together.
///
/// Each `completion` is called once, on the main thread.
protocol WebViewSnapshotNativeApi: AnyObject {
  /// Completes once what the page holds now is ready to be shown.
  func waitForPaint(
    webViewIdentifier: Int64,
    completion: @escaping (Result<Void, WebViewSnapshotError>) -> Void
  )

  /// Completes with a picture of what the web view draws now.
  func takeSnapshot(
    webViewIdentifier: Int64,
    completion: @escaping (Result<WebViewSnapshot, WebViewSnapshotError>) -> Void
  )

  /// Gives back the texture a picture came in.
  func releaseSnapshot(textureId: Int64)
}
