import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';

/// The one channel between the app and the renderer's page. It loads the page
/// and passes messages both ways, and knows no feature: a feature's repository
/// sends its own messages and reads its own routes, with
/// `BridgeRouteExtension`.
abstract class BridgeWebViewDataSource {
  /// The native WebView's identifier, by which the platform side finds it; null
  /// on a platform without one.
  int? get webViewIdentifier;

  /// Whether [dispose] has been called: nothing sent after it gets an answer.
  bool get isDisposed;

  /// Loads the page at [uri]. The renderer tells how that went with `loadDone`
  /// or `loadFailed`.
  void loadPage(Uri uri);

  void send(BridgeMessageDto message);

  /// Every message the renderer sends, in its order. It ends when the reader
  /// closes, and with it every stream read off it.
  Stream<BridgeMessageDto> get onMessage;

  /// Emits when the page that was asked something is gone and will not answer:
  /// another is loading, a new one is ready, or the reader closes.
  Stream<void> get onPageGone;

  Future<void> dispose();
}
