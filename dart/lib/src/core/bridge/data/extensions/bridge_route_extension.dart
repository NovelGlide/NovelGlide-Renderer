import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';

/// Reads the messages of one route off the bridge.
extension BridgeRouteExtension on BridgeWebViewDataSource {
  /// Emits for each message of [route], whatever it carries.
  Stream<void> watchSignal(String route) => onMessage
      .where((BridgeMessageDto message) => message.route == route)
      .map((BridgeMessageDto _) {});

  /// The payload of each message of [route]. One that isn't an object is
  /// dropped.
  Stream<Map<String, dynamic>> watchPayload(String route) =>
      onMessage.expand((BridgeMessageDto message) {
        final Object? data = message.data;
        return <Map<String, dynamic>>[
          if (message.route == route && data is Map<String, dynamic>) data,
        ];
      });
}
