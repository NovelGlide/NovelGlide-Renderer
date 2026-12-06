import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/ios_webview_snapshot/ios_webview_snapshot_data_source_impl.dart';

/// Unit coverage for [IosWebViewSnapshotDataSourceImpl].
///
/// `defaultTargetPlatform` drives the branch, so both the off-iOS guard
/// (the test environment's own default, `TargetPlatform.android`) and every
/// on-iOS arm (success, `PlatformException`, `MissingPluginException`,
/// timeout — driven via `debugDefaultTargetPlatformOverride`) are driveable
/// from the host regardless of which OS the test suite actually runs on.
/// Following the platform-channel seam precedent in
/// `test/core/ios_backup_exclusion/ios_backup_exclusion_data_source_impl_test.dart`,
/// the native side is mocked via the binary-messenger hook, not a `Mock
/// implements MethodChannel`.
void main() {
  const String channelName = 'novel_glide_renderer/webview_snapshot';

  late TestDefaultBinaryMessengerBinding binding;

  setUp(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    binding = TestDefaultBinaryMessengerBinding.instance;
  });

  tearDown(() {
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel(channelName),
      null,
    );
  });

  // Technique: Equivalence partitioning — off-iOS guard class.
  test('does not invoke the platform channel off iOS and returns null '
      '(equivalence partitioning — off-iOS guard class)', () async {
    final IosWebViewSnapshotDataSourceImpl dataSource =
        IosWebViewSnapshotDataSourceImpl();
    int callCount = 0;
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel(channelName),
      (MethodCall call) async {
        callCount += 1;
        return null;
      },
    );

    final Uint8List? result = await dataSource.takeSnapshot(
      webViewIdentifier: 1,
    );

    expect(result, isNull);
    expect(callCount, 0);
  });

  // Decision table over every remaining off-iOS `TargetPlatform` value: the
  // guard's off-iOS arm is a four-way `||` pattern (fuchsia / linux / macOS /
  // windows), and pattern matching short-circuits like boolean `||` — the
  // test environment's own default (`android`, above) only drives the first
  // alternative, leaving the rest unexecuted.
  for (final TargetPlatform platform in <TargetPlatform>[
    TargetPlatform.fuchsia,
    TargetPlatform.linux,
    TargetPlatform.macOS,
    TargetPlatform.windows,
  ]) {
    test(
      'does not invoke the platform channel on ${platform.name} and '
      'returns null (equivalence partitioning — off-iOS guard class)',
      () async {
        debugDefaultTargetPlatformOverride = platform;
        try {
          final IosWebViewSnapshotDataSourceImpl dataSource =
              IosWebViewSnapshotDataSourceImpl();
          int callCount = 0;
          binding.defaultBinaryMessenger.setMockMethodCallHandler(
            const MethodChannel(channelName),
            (MethodCall call) async {
              callCount += 1;
              return null;
            },
          );

          final Uint8List? result = await dataSource.takeSnapshot(
            webViewIdentifier: 1,
          );

          expect(result, isNull);
          expect(callCount, 0);
        } finally {
          // A plain `test()` gets no framework check for a leaked foundation debug
          // variable — only `testWidgets` asserts on one — so this `finally` is
          // the only thing keeping the override out of the next test.
          debugDefaultTargetPlatformOverride = null;
        }
      },
    );
  }

  // Technique: Equivalence partitioning — on-iOS success class.
  test('invokes the platform channel and returns the captured bytes on iOS '
      '(equivalence partitioning — on-iOS success class)', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    try {
      final IosWebViewSnapshotDataSourceImpl dataSource =
          IosWebViewSnapshotDataSourceImpl();
      final Uint8List bytes = Uint8List.fromList(<int>[1, 2, 3]);
      MethodCall? capturedCall;
      binding.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel(channelName),
        (MethodCall call) async {
          capturedCall = call;
          return bytes;
        },
      );

      final Uint8List? result = await dataSource.takeSnapshot(
        webViewIdentifier: 42,
      );

      expect(result, bytes);
      expect(capturedCall?.method, 'takeSnapshot');
      expect(capturedCall?.arguments, <String, int>{'identifier': 42});
    } finally {
      // A plain `test()` gets no framework check for a leaked foundation debug
      // variable — only `testWidgets` asserts on one — so this `finally` is
      // the only thing keeping the override out of the next test.
      debugDefaultTargetPlatformOverride = null;
    }
  });

  // Technique: Equivalence partitioning — on-iOS PlatformException class.
  test('returns null when the native handler raises a PlatformException '
      '(equivalence partitioning — on-iOS PlatformException class)', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    try {
      final IosWebViewSnapshotDataSourceImpl dataSource =
          IosWebViewSnapshotDataSourceImpl();
      binding.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel(channelName),
        (MethodCall call) async {
          throw PlatformException(code: 'capture_failed');
        },
      );

      final Uint8List? result = await dataSource.takeSnapshot(
        webViewIdentifier: 1,
      );

      expect(result, isNull);
    } finally {
      // A plain `test()` gets no framework check for a leaked foundation debug
      // variable — only `testWidgets` asserts on one — so this `finally` is
      // the only thing keeping the override out of the next test.
      debugDefaultTargetPlatformOverride = null;
    }
  });

  // Technique: Equivalence partitioning — on-iOS MissingPluginException class.
  test(
    'returns null when the native handler is not registered '
    '(equivalence partitioning — on-iOS MissingPluginException class)',
    () async {
      debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
      try {
        final IosWebViewSnapshotDataSourceImpl dataSource =
            IosWebViewSnapshotDataSourceImpl();
        // No handler set on the channel: `invokeMethod` itself raises
        // MissingPluginException, so the catch arm is exercised without a
        // handler stub.

        final Uint8List? result = await dataSource.takeSnapshot(
          webViewIdentifier: 1,
        );

        expect(result, isNull);
      } finally {
        // A plain `test()` gets no framework check for a leaked foundation debug
        // variable — only `testWidgets` asserts on one — so this `finally` is
        // the only thing keeping the override out of the next test.
        debugDefaultTargetPlatformOverride = null;
      }
    },
  );

  // Technique: Boundary value analysis on the 2s `.timeout()` safety net.
  //
  // Driven under `package:fake_async` (a declared dev_dependency), so the
  // timer fires without the suite waiting 2 real seconds — same seam as
  // `reader_webview_data_source_impl_test.dart`'s render-timeout coverage.
  test('returns null once the 2s native round-trip timeout elapses '
      '(boundary value analysis on the timeout bound)', () {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    try {
      fakeAsync((FakeAsync async) {
        final IosWebViewSnapshotDataSourceImpl dataSource =
            IosWebViewSnapshotDataSourceImpl();
        binding.defaultBinaryMessenger.setMockMethodCallHandler(
          const MethodChannel(channelName),
          // Never resolves within the fake clock's 2s bound.
          (MethodCall call) => Completer<Uint8List?>().future,
        );

        Uint8List? result;
        bool completed = false;
        dataSource.takeSnapshot(webViewIdentifier: 1).then<void>((
          Uint8List? value,
        ) {
          result = value;
          completed = true;
        });

        // Just inside the bound: the safety net must not have fired yet, or a
        // shortened timeout would pass this test unnoticed.
        async.elapse(const Duration(milliseconds: 1999));
        async.flushMicrotasks();
        expect(completed, isFalse);

        async.elapse(const Duration(milliseconds: 1));
        async.flushMicrotasks();

        expect(completed, isTrue);
        expect(result, isNull);
      });
    } finally {
      // A plain `test()` gets no framework check for a leaked foundation debug
      // variable — only `testWidgets` asserts on one — so this `finally` is
      // the only thing keeping the override out of the next test.
      debugDefaultTargetPlatformOverride = null;
    }
  });
}
