import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';

import '../../../../../helpers/reader_mocks.dart';

void main() {
  late MockBridgeWebViewDataSource dataSource;

  setUp(() => dataSource = MockBridgeWebViewDataSource());

  group('BridgeRouteExtension.watchSignal', () {
    test('emits once for each message of its route, whatever it '
        'carries', () async {
      int signalCount = 0;
      dataSource.watchSignal('layoutSettled').listen((_) => signalCount++);

      dataSource
        ..addMessage('layoutSettled')
        ..addMessage('layoutSettled', <String, dynamic>{'surface': 'x'})
        ..addMessage('layoutSettled', 7);
      await pumpEventQueue();

      expect(signalCount, 3);
    });

    test('says nothing of another route', () async {
      int signalCount = 0;
      dataSource.watchSignal('layoutSettled').listen((_) => signalCount++);

      dataSource.addMessage('jumpEnded');
      await pumpEventQueue();

      expect(signalCount, 0);
    });
  });

  group('BridgeRouteExtension.watchPayload', () {
    test('gives the payload of its own route only', () async {
      final List<Map<String, dynamic>> payloads = <Map<String, dynamic>>[];
      dataSource.watchPayload('imageClick').listen(payloads.add);

      dataSource
        ..addMessage('footnoteClick', <String, dynamic>{'href': 'a'})
        ..addMessage('imageClick', <String, dynamic>{'name': 'b'});
      await pumpEventQueue();

      expect(payloads, <Map<String, dynamic>>[
        <String, dynamic>{'name': 'b'},
      ]);
    });

    for (final Object? data in <Object?>[
      null,
      7,
      'text',
      <int>[1],
    ]) {
      test('drops a payload that is not an object: $data', () async {
        final List<Map<String, dynamic>> payloads = <Map<String, dynamic>>[];
        dataSource.watchPayload('imageClick').listen(payloads.add);

        dataSource.addMessage('imageClick', data);
        await pumpEventQueue();

        expect(payloads, isEmpty);
      });
    }
  });

  test('both end when the reader closes', () async {
    final Future<void> ended = Future.wait(<Future<void>>[
      expectLater(dataSource.watchSignal('imageClick'), emitsDone),
      expectLater(dataSource.watchPayload('imageClick'), emitsDone),
    ]);

    await dataSource.closeReader();

    await ended;
  });
}
