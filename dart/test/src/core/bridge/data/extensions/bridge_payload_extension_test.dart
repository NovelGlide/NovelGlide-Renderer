import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';

import '../../../../../helpers/log_capture.dart';
import '../../../../../helpers/reader_mocks.dart';

void main() {
  group('BridgePayloadExtension.skipMalformed', () {
    test('a payload that cannot be read is skipped, and the ones after it '
        'still come', () async {
      final MockBridgeWebViewDataSource dataSource =
          MockBridgeWebViewDataSource();
      final List<String> hrefs = <String>[];
      final List<Object> errors = <Object>[];
      dataSource
          .watchPayload('footnoteClick')
          .map((Map<String, dynamic> data) => data['href'] as String)
          .skipMalformed()
          .listen(hrefs.add, onError: errors.add);

      dataSource
        ..addMessage('footnoteClick', <String, dynamic>{'href': 7})
        ..addMessage('footnoteClick', <String, dynamic>{'href': 'a'});
      await pumpEventQueue();

      expect(hrefs, <String>['a']);
      expect(errors, isEmpty);
    });

    test('leaves only the kind of the error in the device log, never its '
        'text, which may quote the book', () async {
      final LogCapture logCapture = LogCapture()..start();
      addTearDown(logCapture.stop);

      await Stream<String>.error(
        const FormatException('once upon a time'),
      ).skipMalformed().drain<void>();

      expect(logCapture.containsDebug('FormatException'), isTrue);
      expect(logCapture.containsDebug('once upon a time'), isFalse);
      expect(logCapture.warnings, isEmpty);
    });
  });
}
