import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source_impl.dart';

/// Unit coverage for [IosWebViewSelectionMenuDataSourceImpl].
///
/// `defaultTargetPlatform` drives the branch, overridden per test through
/// `debugDefaultTargetPlatformOverride`; the native side is mocked through
/// the binary-messenger hook, as in
/// `test/src/ios_webview_snapshot/ios_webview_snapshot_data_source_impl_test.dart`.
void main() {
  const String channelName = 'novel_glide_renderer/webview_selection_menu';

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
      'TC-IWSM-1 [Equivalence]: does not call the channel on ${platform.name}',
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

        await IosWebViewSelectionMenuDataSourceImpl().hideCopyLinkWithHighlight(
          webViewIdentifier: 1,
        );

        expect(callCount, 0);
      },
    );
  }

  test('TC-IWSM-2 [Equivalence]: on iOS asks the native side to take '
      'the item out for the given WebView', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    MethodCall? capturedCall;
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel(channelName),
      (MethodCall call) async {
        capturedCall = call;
        return null;
      },
    );

    await IosWebViewSelectionMenuDataSourceImpl().hideCopyLinkWithHighlight(
      webViewIdentifier: 42,
    );

    expect(capturedCall?.method, 'hideCopyLinkWithHighlight');
    expect(capturedCall?.arguments, <String, int>{'identifier': 42});
  });

  test('TC-IWSM-3 [FMEA]: a native failure completes normally', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel(channelName),
      (MethodCall call) async {
        throw PlatformException(code: 'SELECTION_MENU_NO_WEBVIEW');
      },
    );

    await expectLater(
      IosWebViewSelectionMenuDataSourceImpl().hideCopyLinkWithHighlight(
        webViewIdentifier: 1,
      ),
      completes,
    );
  });

  test('TC-IWSM-4 [FMEA]: a channel nobody registered completes '
      'normally', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;

    await expectLater(
      IosWebViewSelectionMenuDataSourceImpl().hideCopyLinkWithHighlight(
        webViewIdentifier: 1,
      ),
      completes,
    );
  });

  // Technique: Boundary value analysis on the 2 s `.timeout()` bound.
  test('TC-IWSM-5 [Boundary]: a native side that never answers is given up '
      'on at 2 s, not before', () {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    fakeAsync((FakeAsync async) {
      binding.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel(channelName),
        (MethodCall call) => Completer<Object?>().future,
      );

      bool completed = false;
      IosWebViewSelectionMenuDataSourceImpl()
          .hideCopyLinkWithHighlight(webViewIdentifier: 1)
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
