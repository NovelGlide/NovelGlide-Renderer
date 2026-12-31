import 'dart:async';
import 'dart:convert';

import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/android_web_view_settings/data/data_sources/android_web_view_settings_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/ios_web_view_settings/data/data_sources/ios_web_view_settings_data_source.dart';
import 'package:novel_glide_renderer/src/core/web_view_snapshot/data/data_sources/web_view_snapshot_data_source.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/repositories/reader_server_repository.dart';

// A mock of an interface that exposes a Stream or a Listenable is a class that
// extends this marker's proxy and hand-wires each such getter to a real
// controller, so a test can push events through it; the rest of the surface
// falls through to `Mock.noSuchMethod`, so `verify()` and `when()` work on it.
abstract class _StreamlessSurface {}

class _StreamlessMockProxy extends Mock implements _StreamlessSurface {}

/// The bridge with the renderer played by the test: [addMessage] is a message
/// from the page, and `verify(() => dataSource.send(…))` reads what went to it.
class MockBridgeWebViewDataSource extends _StreamlessMockProxy
    implements BridgeWebViewDataSource {
  final StreamController<BridgeMessageDto> _messageController =
      StreamController<BridgeMessageDto>.broadcast();
  final StreamController<void> _pageGoneController =
      StreamController<void>.broadcast();

  /// How many subscriptions to [onMessage] are open.
  int listenerCount = 0;

  @override
  bool isDisposed = false;

  @override
  Stream<BridgeMessageDto> get onMessage => Stream<BridgeMessageDto>.multi((
    MultiStreamController<BridgeMessageDto> listener,
  ) {
    listenerCount++;
    final StreamSubscription<BridgeMessageDto> subscription = _messageController
        .stream
        .listen(listener.addSync, onDone: listener.closeSync);
    listener.onCancel = () {
      listenerCount--;
      return subscription.cancel();
    };
  }, isBroadcast: true);

  @override
  Stream<void> get onPageGone => _pageGoneController.stream;

  /// Sends a message from the page. [data] goes through JSON, as it does on
  /// the real channel.
  void addMessage(String route, [Object? data]) {
    _messageController.add(
      BridgeMessageDto(route: route, data: jsonDecode(jsonEncode(data))),
    );
  }

  /// Tells that the page is gone, as a reload does.
  void addPageGone() => _pageGoneController.add(null);

  /// Ends every stream, as the reader closing does.
  Future<void> closeReader() async {
    isDisposed = true;
    addPageGone();
    await _pageGoneController.close();
    await _messageController.close();
  }
}

// `ReaderServerRepository` and the platform data sources are narrow
// Future-returning interfaces with no Stream or Listenable surface, so a plain
// `Mock` is enough.
class MockReaderServerRepository extends Mock
    implements ReaderServerRepository {}

class MockWebViewSnapshotDataSource extends Mock
    implements WebViewSnapshotDataSource {}

class MockIosWebViewSettingsDataSource extends Mock
    implements IosWebViewSettingsDataSource {}

class MockAndroidWebViewSettingsDataSource extends Mock
    implements AndroidWebViewSettingsDataSource {}
