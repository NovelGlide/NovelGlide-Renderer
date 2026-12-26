import Foundation

/// What the native side does for the Dart `WebViewSnapshotDataSource`. The Dart
/// and Kotlin interfaces of the same name have the same methods, one for one:
/// change all three together.
///
/// Each `completion` is called once, on the main thread.
protocol WebViewSnapshotNativeApi: AnyObject {
  /// Completes once what the page holds now is ready to be shown. Only for who
  /// needs no picture: `takeSnapshot` waits by itself.
  func waitForPaint(
    webViewIdentifier: Int64,
    completion: @escaping (Result<Void, WebViewSnapshotError>) -> Void
  )

  /// Completes with a picture of the page as it is now, taken once that is
  /// drawn.
  func takeSnapshot(
    webViewIdentifier: Int64,
    completion: @escaping (Result<WebViewSnapshot, WebViewSnapshotError>) -> Void
  )

  /// Gives back the texture a picture came in.
  func releaseSnapshot(textureId: Int64)
}
