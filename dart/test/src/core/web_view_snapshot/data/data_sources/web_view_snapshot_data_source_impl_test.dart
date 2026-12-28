import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/web_view_snapshot/data/data_sources/web_view_snapshot_data_source_impl.dart';

import '../../../../../helpers/log_capture.dart';

/// Coverage for [WebViewSnapshotDataSourceImpl]: the native side is mocked
/// through the binary messenger, so a channel or an argument that is renamed
/// on the Dart side only fails here.
void main() {
  const MethodChannel channel = MethodChannel(
    'novel_glide_renderer/webview_snapshot',
  );
  final TestWidgetsFlutterBinding binding =
      TestWidgetsFlutterBinding.ensureInitialized();
  late WebViewSnapshotDataSourceImpl dataSource;
  late List<MethodCall> calls;
  late LogCapture logs;

  void answerWith(Future<Object?> Function() answer) {
    binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (
      MethodCall call,
    ) {
      calls.add(call);
      return answer();
    });
  }

  setUp(() {
    dataSource = WebViewSnapshotDataSourceImpl();
    calls = <MethodCall>[];
    logs = LogCapture()..start();
  });

  tearDown(() {
    logs.stop();
    binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, null);
  });

  group('takeSnapshot', () {
    test('Android answers with bare pixels', () async {
      answerWith(
        () async => <String, Object>{
          'width': 2,
          'height': 1,
          'pixels': Uint8List.fromList(<int>[255, 0, 0, 255, 0, 0, 0, 0]),
        },
      );

      final ui.Image? picture = await dataSource.takeSnapshot(
        webViewIdentifier: 42,
      );
      addTearDown(picture!.dispose);

      expect(calls.single.method, 'takeSnapshot');
      expect(calls.single.arguments, <String, int>{'webViewIdentifier': 42});
      expect((picture.width, picture.height), (2, 1));
      final ByteData? pixels = await picture.toByteData();
      expect(pixels!.buffer.asUint8List(), <int>[255, 0, 0, 255, 0, 0, 0, 0]);
    });

    test('iOS answers with an encoded picture', () async {
      final ui.Image source = await createTestImage(
        width: 3,
        height: 2,
        cache: false,
      );
      addTearDown(source.dispose);
      final ByteData? png = await source.toByteData(
        format: ui.ImageByteFormat.png,
      );
      answerWith(
        () async => <String, Object>{'png': png!.buffer.asUint8List()},
      );

      final ui.Image? picture = await dataSource.takeSnapshot(
        webViewIdentifier: 1,
      );
      addTearDown(picture!.dispose);

      expect((picture.width, picture.height), (3, 2));
    });

    for (final (String reason, Object? Function() answer)
        in <(String, Object? Function())>[
          ('the native side answers with no picture', () => null),
          (
            'the native side fails',
            () => throw PlatformException(code: 'SNAPSHOT_FAILED'),
          ),
        ]) {
      test('is null and logged when $reason', () async {
        answerWith(() async => answer());

        expect(await dataSource.takeSnapshot(webViewIdentifier: 1), isNull);
        expect(logs.contains('WebView snapshot failed'), isTrue);
      });
    }

    test('is null and logged when the platform has no native side', () async {
      expect(await dataSource.takeSnapshot(webViewIdentifier: 1), isNull);
      expect(logs.contains('WebView snapshot failed'), isTrue);
    });

    test('can be taken again after one that failed', () async {
      answerWith(() async => throw PlatformException(code: 'SNAPSHOT_FAILED'));
      expect(await dataSource.takeSnapshot(webViewIdentifier: 1), isNull);

      answerWith(
        () async => <String, Object>{
          'width': 1,
          'height': 1,
          'pixels': Uint8List(4),
        },
      );
      final ui.Image? picture = await dataSource.takeSnapshot(
        webViewIdentifier: 1,
      );
      addTearDown(picture!.dispose);
      expect((picture.width, picture.height), (1, 1));
    });
  });
}
