import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source_impl.dart';

/// Unit coverage for [IosWebViewScrollLockDataSourceImpl].
///
/// `defaultTargetPlatform` drives the branch, overridden per test through
/// `debugDefaultTargetPlatformOverride`; the native side is mocked through
/// the binary-messenger hook, as in
/// `test/core/ios_webview_snapshot/ios_webview_snapshot_data_source_impl_test.dart`.
void main() {
  const String channelName = 'novel_glide_renderer/webview_scroll_lock';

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
    // A plain `test()` gets no framework check for a leaked foundation debug
    // variable, so this reset is the only thing keeping the override out of
    // the next test.
    debugDefaultTargetPlatformOverride = null;
  });

  // Technique: Equivalence partitioning — every off-iOS platform is one class,
  // listed whole because the guard's `||` pattern short-circuits.
  for (final TargetPlatform platform in <TargetPlatform>[
    TargetPlatform.android,
    TargetPlatform.fuchsia,
    TargetPlatform.linux,
    TargetPlatform.macOS,
    TargetPlatform.windows,
  ]) {
    test(
      'TC-IWSL-1 [Equivalence]: does not call the channel on ${platform.name}',
      () async {
        debugDefaultTargetPlatformOverride = platform;
        int callCount = 0;
        binding.defaultBinaryMessenger.setMockMethodCallHandler(
          const MethodChannel(channelName),
          (MethodCall call) async {
            callCount += 1;
            return null;
          },
        );

        await IosWebViewScrollLockDataSourceImpl().disableScroll(
          webViewIdentifier: 1,
        );

        expect(callCount, 0);
      },
    );
  }

  test('TC-IWSL-2 [Equivalence]: on iOS asks the native side to turn '
      'scrolling off for the given WebView', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    MethodCall? capturedCall;
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel(channelName),
      (MethodCall call) async {
        capturedCall = call;
        return null;
      },
    );

    await IosWebViewScrollLockDataSourceImpl().disableScroll(
      webViewIdentifier: 42,
    );

    expect(capturedCall?.method, 'disableScroll');
    expect(capturedCall?.arguments, <String, int>{'identifier': 42});
  });

  test('TC-IWSL-3 [FMEA]: a native failure completes normally', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel(channelName),
      (MethodCall call) async {
        throw PlatformException(code: 'SCROLL_LOCK_NO_WEBVIEW');
      },
    );

    await expectLater(
      IosWebViewScrollLockDataSourceImpl().disableScroll(webViewIdentifier: 1),
      completes,
    );
  });

  test('TC-IWSL-4 [FMEA]: a channel nobody registered completes '
      'normally', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;

    await expectLater(
      IosWebViewScrollLockDataSourceImpl().disableScroll(webViewIdentifier: 1),
      completes,
    );
  });

  // Technique: Boundary value analysis on the 2 s `.timeout()` bound.
  test('TC-IWSL-5 [Boundary]: a native side that never answers is given up '
      'on at 2 s, not before', () {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    fakeAsync((FakeAsync async) {
      binding.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel(channelName),
        (MethodCall call) => Completer<Object?>().future,
      );

      bool completed = false;
      IosWebViewScrollLockDataSourceImpl()
          .disableScroll(webViewIdentifier: 1)
          .then<void>((_) => completed = true);

      async.elapse(const Duration(milliseconds: 1999));
      async.flushMicrotasks();
      expect(completed, isFalse);

      async.elapse(const Duration(milliseconds: 1));
      async.flushMicrotasks();
      expect(completed, isTrue);
    });
  });
}
