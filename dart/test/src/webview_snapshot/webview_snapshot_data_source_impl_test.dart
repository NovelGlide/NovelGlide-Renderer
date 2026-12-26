import 'dart:async';
import 'dart:ui' as ui;

import 'package:fake_async/fake_async.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source_impl.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_native_api_impl.dart';

/// Coverage for [WebViewSnapshotDataSourceImpl] and the
/// [WebViewSnapshotNativeApiImpl] it calls: the native side is mocked through
/// the binary messenger, so a channel or an argument that is renamed on one
/// side only fails here.
void main() {
  const MethodChannel channel = MethodChannel(
    'novel_glide_renderer/webview_snapshot',
  );
  final TestWidgetsFlutterBinding binding =
      TestWidgetsFlutterBinding.ensureInitialized();
  late WebViewSnapshotDataSourceImpl dataSource;
  late List<MethodCall> calls;

  void answerWith(Future<Object?> Function() answer) {
    binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (
      MethodCall call,
    ) {
      calls.add(call);
      return answer();
    });
  }

  /// Walks the app through the states between, as the engine does.
  void moveAppTo(List<AppLifecycleState> states) =>
      states.forEach(binding.handleAppLifecycleStateChanged);

  setUp(() {
    dataSource = WebViewSnapshotDataSourceImpl(WebViewSnapshotNativeApiImpl());
    calls = <MethodCall>[];
  });

  tearDown(() {
    binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, null);
    binding.resetInternalState();
  });

  group('waitForPaint', () {
    Future<void> waitAndMark(void Function() onPainted) async {
      await dataSource.waitForPaint(webViewIdentifier: 42);
      onPainted();
    }

    test('ends when the WebView says so, not before', () async {
      final Completer<Object?> paintCompleter = Completer<Object?>();
      answerWith(() => paintCompleter.future);
      bool isPainted = false;

      final Future<void> waiting = waitAndMark(() => isPainted = true);
      await pumpEventQueue();
      expect(calls.single.method, 'waitForPaint');
      expect(calls.single.arguments, <String, int>{'webViewIdentifier': 42});
      expect(isPainted, isFalse);

      paintCompleter.complete();
      await waiting;
      expect(isPainted, isTrue);
    });

    for (final List<AppLifecycleState> states in <List<AppLifecycleState>>[
      <AppLifecycleState>[AppLifecycleState.hidden],
      <AppLifecycleState>[AppLifecycleState.hidden, AppLifecycleState.paused],
      <AppLifecycleState>[AppLifecycleState.detached],
    ]) {
      test('asks nothing while the app is ${states.last.name}', () async {
        answerWith(() => Completer<Object?>().future);
        moveAppTo(states);

        await dataSource.waitForPaint(webViewIdentifier: 1);

        expect(calls, isEmpty);
      });
    }

    test('ends when the app is hidden meanwhile', () async {
      answerWith(() => Completer<Object?>().future);
      moveAppTo(<AppLifecycleState>[
        AppLifecycleState.resumed,
        AppLifecycleState.inactive,
      ]);

      final Future<void> waiting = dataSource.waitForPaint(
        webViewIdentifier: 1,
      );
      await pumpEventQueue();
      expect(calls, hasLength(1));
      moveAppTo(<AppLifecycleState>[AppLifecycleState.hidden]);

      await expectLater(waiting, completes);
    });

    test('ends when the native side fails', () async {
      answerWith(() async => throw PlatformException(code: 'not_found'));

      await expectLater(
        dataSource.waitForPaint(webViewIdentifier: 1),
        completes,
      );
    });

    test('ends when the platform has no native side', () async {
      await expectLater(
        dataSource.waitForPaint(webViewIdentifier: 1),
        completes,
      );
    });

    test('ends after 2 seconds when the native side never answers', () {
      fakeAsync((FakeAsync async) {
        answerWith(() => Completer<Object?>().future);
        bool isOver = false;
        dataSource
            .waitForPaint(webViewIdentifier: 1)
            .then((_) => isOver = true);

        async.elapse(const Duration(milliseconds: 1999));
        expect(isOver, isFalse);

        async.elapse(const Duration(milliseconds: 1));
        expect(isOver, isTrue);
      });
    });
  });

  group('takeSnapshot', () {
    test('Android answers with a texture, which is given back', () async {
      answerWith(
        () async => <String, Object>{'width': 2, 'height': 1, 'textureId': 7},
      );

      final ui.Image? picture = await dataSource.takeSnapshot(
        webViewIdentifier: 42,
      );
      addTearDown(picture!.dispose);
      await pumpEventQueue();

      expect((picture.width, picture.height), (2, 1));
      expect(calls.map((MethodCall call) => call.method), <String>[
        'takeSnapshot',
        'releaseSnapshot',
      ]);
      expect(calls.last.arguments, <String, int>{'textureId': 7});
    });

    test('Android before 13 answers with bare pixels', () async {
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

    test('a texture that lands after 2 seconds is still given back', () {
      fakeAsync((FakeAsync async) {
        final Completer<Object?> snapshotCompleter = Completer<Object?>();
        answerWith(() => snapshotCompleter.future);
        ui.Image? picture;
        bool isOver = false;
        dataSource.takeSnapshot(webViewIdentifier: 1).then((ui.Image? taken) {
          picture = taken;
          isOver = true;
        });

        async.elapse(const Duration(seconds: 2));
        expect(isOver, isTrue);
        expect(picture, isNull);
        expect(calls, hasLength(1));

        snapshotCompleter.complete(<String, Object>{
          'width': 2,
          'height': 1,
          'textureId': 7,
        });
        async.flushMicrotasks();
        expect(calls.last.method, 'releaseSnapshot');
        expect(calls.last.arguments, <String, int>{'textureId': 7});
      });
    });

    test('waits for the app to be back while it is out of sight', () async {
      answerWith(
        () async => <String, Object>{'width': 2, 'height': 1, 'textureId': 7},
      );
      moveAppTo(<AppLifecycleState>[
        AppLifecycleState.hidden,
        AppLifecycleState.paused,
      ]);

      final Future<ui.Image?> taking = dataSource.takeSnapshot(
        webViewIdentifier: 1,
      );
      await pumpEventQueue();
      expect(calls, isEmpty);

      moveAppTo(<AppLifecycleState>[AppLifecycleState.hidden]);
      await pumpEventQueue();
      expect(calls, isEmpty);

      moveAppTo(<AppLifecycleState>[
        AppLifecycleState.inactive,
        AppLifecycleState.resumed,
      ]);
      final ui.Image? picture = await taking;
      addTearDown(picture!.dispose);
      expect((picture.width, picture.height), (2, 1));
    });

    test('is taken again when the app was hidden meanwhile, and the texture '
        'that lands later is given back', () async {
      final List<Completer<Object?>> snapshotCompleters =
          <Completer<Object?>>[];
      binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (
        MethodCall call,
      ) async {
        calls.add(call);
        if (call.method != 'takeSnapshot') {
          return null;
        }
        final Completer<Object?> snapshotCompleter = Completer<Object?>();
        snapshotCompleters.add(snapshotCompleter);
        return snapshotCompleter.future;
      });

      final Future<ui.Image?> taking = dataSource.takeSnapshot(
        webViewIdentifier: 1,
      );
      await pumpEventQueue();
      moveAppTo(<AppLifecycleState>[
        AppLifecycleState.resumed,
        AppLifecycleState.inactive,
        AppLifecycleState.hidden,
      ]);
      await pumpEventQueue();
      expect(snapshotCompleters, hasLength(1));

      moveAppTo(<AppLifecycleState>[AppLifecycleState.inactive]);
      await pumpEventQueue();
      expect(snapshotCompleters, hasLength(2));

      snapshotCompleters.first.complete(<String, Object>{
        'width': 2,
        'height': 1,
        'textureId': 7,
      });
      await pumpEventQueue();
      expect(calls.last.method, 'releaseSnapshot');
      expect(calls.last.arguments, <String, int>{'textureId': 7});

      snapshotCompleters.last.complete(<String, Object>{
        'width': 3,
        'height': 1,
        'textureId': 8,
      });
      final ui.Image? picture = await taking;
      addTearDown(picture!.dispose);
      expect((picture.width, picture.height), (3, 1));
    });

    test('is null when the WebView has no size', () async {
      answerWith(() async => null);

      expect(await dataSource.takeSnapshot(webViewIdentifier: 1), isNull);
    });

    test('is null when the native side fails', () async {
      answerWith(() async => throw PlatformException(code: 'capture_failed'));

      expect(await dataSource.takeSnapshot(webViewIdentifier: 1), isNull);
    });
  });
}
