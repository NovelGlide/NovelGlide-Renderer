import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_dto.dart';

/// What the native side does for [WebViewSnapshotDataSource]. The Kotlin and
/// Swift interfaces of the same name have the same methods, one for one: change
/// all three together.
///
/// Every method throws a `PlatformException` when the native side fails, and a
/// `MissingPluginException` on a platform that has none.
abstract class WebViewSnapshotNativeApi {
  /// Completes once what the page holds now is ready to be shown.
  Future<void> waitForPaint({required int webViewIdentifier});

  /// A picture of what the WebView draws now; null when it has no size.
  Future<WebViewSnapshotDto?> takeSnapshot({required int webViewIdentifier});

  /// Gives back the texture a picture came in.
  Future<void> releaseSnapshot({required int textureId});
}
