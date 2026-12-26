import Flutter
import UIKit
import WebKit
import webview_flutter_wkwebview

/// Has the web view take the picture itself.
///
/// iOS composites WKWebView as a native platform view above the Flutter surface,
/// so Flutter's own `RepaintBoundary.toImage()` rasterizes a transparent hole
/// where the web view sits; `WKWebView.takeSnapshot` reads the rendered web
/// content directly.
///
/// The registrar resolves `WebViewFlutterPlugin`, published by the webview
/// plugin, and with it the identifier the Dart side reads off
/// `WebKitWebViewController.webViewIdentifier` back to the native `WKWebView`.
final class WebViewSnapshotDataSourceImpl: WebViewSnapshotDataSource {
  private let registrar: FlutterPluginRegistrar

  /// The pictures still to be answered with. Main thread only, like all of the
  /// state here.
  private var pendingRequests: [WebViewSnapshotRequest] = []

  /// Kept from the notifications rather than read when asked: while the app
  /// comes back, `applicationState` still says `background`.
  private var isAppInBackground = UIApplication.shared.applicationState == .background

  init(registrar: FlutterPluginRegistrar) {
    self.registrar = registrar
    let notificationCenter = NotificationCenter.default
    notificationCenter.addObserver(
      self,
      selector: #selector(onAppLeft),
      name: UIApplication.didEnterBackgroundNotification,
      object: nil
    )
    // The second is for an app that says `background` while it launches.
    for name in [
      UIApplication.willEnterForegroundNotification,
      UIApplication.didBecomeActiveNotification,
    ] {
      notificationCenter.addObserver(
        self,
        selector: #selector(onAppCameBack),
        name: name,
        object: nil
      )
    }
  }

  func takeSnapshot(
    webViewIdentifier: Int64,
    completion: @escaping (Result<UIImage, Error>) -> Void
  ) {
    guard let webView = FWFWebViewFlutterWKWebViewExternalAPI.webView(
      forIdentifier: webViewIdentifier,
      withPluginRegistrar: registrar
    ) else {
      completion(.failure(WebViewSnapshotError.webViewGone))
      return
    }
    let request = WebViewSnapshotRequest(webView: webView)
    request.onAnswer = { [weak self] answered, answer in
      self?.pendingRequests.removeAll { $0 === answered }
      completion(answer)
    }
    pendingRequests.append(request)
    if !isAppInBackground {
      request.startAttempt()
    }
  }

  @objc private func onAppLeft() {
    isAppInBackground = true
    pendingRequests.forEach { $0.cancelAttempt() }
  }

  @objc private func onAppCameBack() {
    guard isAppInBackground else {
      return
    }
    isAppInBackground = false
    pendingRequests.forEach { $0.startAttempt() }
  }
}

private enum WebViewSnapshotError: LocalizedError {
  case webViewGone
  case nothingDrawn

  var errorDescription: String? {
    switch self {
    case .webViewGone:
      return "no WKWebView for the given identifier"
    case .nothingDrawn:
      return "the WKWebView drew nothing in time"
    }
  }
}

/// One picture asked for. Leaving the app cancels the attempt at it, and coming
/// back starts another one from the beginning, so the time away doesn't count
/// towards `attemptLimit`.
private final class WebViewSnapshotRequest {
  /// No drawing takes this long; it only keeps a hung web view from holding up
  /// the reader.
  private static let attemptLimit: TimeInterval = 2

  var onAnswer: ((WebViewSnapshotRequest, Result<UIImage, Error>) -> Void)?

  private let webView: WKWebView

  /// Tells the attempt under way from a cancelled one, whose picture may still
  /// come.
  private var attemptId = 0
  private var giveUp: DispatchWorkItem?

  init(webView: WKWebView) {
    self.webView = webView
  }

  func startAttempt() {
    let giveUp = DispatchWorkItem { [weak self] in
      self?.finish(.failure(WebViewSnapshotError.nothingDrawn))
    }
    self.giveUp = giveUp
    DispatchQueue.main.asyncAfter(deadline: .now() + Self.attemptLimit, execute: giveUp)

    attemptId += 1
    let startedAttemptId = attemptId
    // The default configuration takes the visible viewport at screen scale, as
    // Android does, and waits for the page's latest changes to be drawn
    // (`afterScreenUpdates`).
    webView.takeSnapshot(with: WKSnapshotConfiguration()) { [weak self] image, error in
      guard let self = self, self.attemptId == startedAttemptId else {
        return
      }
      if let image = image {
        self.finish(.success(image))
      } else {
        self.finish(.failure(error ?? WebViewSnapshotError.nothingDrawn))
      }
    }
  }

  func cancelAttempt() {
    attemptId += 1
    giveUp?.cancel()
    giveUp = nil
  }

  private func finish(_ answer: Result<UIImage, Error>) {
    cancelAttempt()
    onAnswer?(self, answer)
  }
}
