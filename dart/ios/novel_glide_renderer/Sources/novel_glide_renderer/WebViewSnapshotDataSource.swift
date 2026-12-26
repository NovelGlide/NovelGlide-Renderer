import UIKit

/// Pictures of what a WKWebView shows.
protocol WebViewSnapshotDataSource: AnyObject {
  /// Answers once, on the main thread, with a picture of the visible part of
  /// the page, transparent where the page is.
  ///
  /// It waits until every change made to the page so far is drawn, and, while
  /// the app is in the background, until the app is back. It fails when the
  /// web view is gone or doesn't draw.
  func takeSnapshot(
    webViewIdentifier: Int64,
    completion: @escaping (Result<UIImage, Error>) -> Void
  )
}
