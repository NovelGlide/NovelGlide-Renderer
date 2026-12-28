import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/ios_web_view_settings/data/data_sources/ios_web_view_settings_data_source_impl.dart';

/// Unit coverage for [IosWebViewSettingsDataSourceImpl].
///
/// `defaultTargetPlatform` drives the branch, overridden per test through
/// `debugDefaultTargetPlatformOverride`; the native side is mocked through
/// the binary-messenger hook, as in
/// `test/src/core/web_view_snapshot/data/data_sources/web_view_snapshot_data_source_impl_test.dart`.
void main() {
  group('disableScroll', () {
    _runSettingTests(
      channelName: 'novel_glide_renderer/webview_scroll_lock',
      methodName: 'disableScroll',
      invokeSetting: (IosWebViewSettingsDataSourceImpl dataSource, int id) =>
          dataSource.disableScroll(webViewIdentifier: id),
    );
  });

  group('hideCopyLinkWithHighlight', () {
    _runSettingTests(
      channelName: 'novel_glide_renderer/webview_selection_menu',
      methodName: 'hideCopyLinkWithHighlight',
      invokeSetting: (IosWebViewSettingsDataSourceImpl dataSource, int id) =>
          dataSource.hideCopyLinkWithHighlight(webViewIdentifier: id),
    );
  });
}

/// What both settings share: each is asked for over its own channel, on iOS
/// only, and a native side that fails never fails the caller.
void _runSettingTests({
  required String channelName,
  required String methodName,
  required Future<void> Function(IosWebViewSettingsDataSourceImpl, int)
  invokeSetting,
}) {
  late TestDefaultBinaryMessengerBinding binding;

  setUp(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    binding = TestDefaultBinaryMessengerBinding.instance;
  });

  tearDown(() {
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      MethodChannel(channelName),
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
      'TC-IWS-1 [Equivalence]: does not call the channel on ${platform.name}',
      () async {
        debugDefaultTargetPlatformOverride = platform;
        int callCount = 0;
        binding.defaultBinaryMessenger.setMockMethodCallHandler(
          MethodChannel(channelName),
          (MethodCall call) async {
            callCount += 1;
            return null;
          },
        );

        await invokeSetting(IosWebViewSettingsDataSourceImpl(), 1);

        expect(callCount, 0);
      },
    );
  }

  test('TC-IWS-2 [Equivalence]: on iOS asks the native side to run '
      'it on the given WebView', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    MethodCall? capturedCall;
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      MethodChannel(channelName),
      (MethodCall call) async {
        capturedCall = call;
        return null;
      },
    );

    await invokeSetting(IosWebViewSettingsDataSourceImpl(), 42);

    expect(capturedCall?.method, methodName);
    expect(capturedCall?.arguments, <String, int>{'identifier': 42});
  });

  test('TC-IWS-3 [FMEA]: a native failure completes normally', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      MethodChannel(channelName),
      (MethodCall call) async {
        throw PlatformException(code: 'NO_WEBVIEW');
      },
    );

    await expectLater(
      invokeSetting(IosWebViewSettingsDataSourceImpl(), 1),
      completes,
    );
  });

  test('TC-IWS-4 [FMEA]: a channel nobody registered completes '
      'normally', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;

    await expectLater(
      invokeSetting(IosWebViewSettingsDataSourceImpl(), 1),
      completes,
    );
  });

  // Technique: Boundary value analysis on the 2 s `.timeout()` bound.
  test('TC-IWS-5 [Boundary]: a native side that never answers is given up '
      'on at 2 s, not before', () {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    fakeAsync((FakeAsync async) {
      binding.defaultBinaryMessenger.setMockMethodCallHandler(
        MethodChannel(channelName),
        (MethodCall call) => Completer<Object?>().future,
      );

      bool completed = false;
      invokeSetting(
        IosWebViewSettingsDataSourceImpl(),
        1,
      ).then<void>((_) => completed = true);

      async.elapse(const Duration(milliseconds: 1999));
      async.flushMicrotasks();
      expect(completed, isFalse);

      async.elapse(const Duration(milliseconds: 1));
      async.flushMicrotasks();
      expect(completed, isTrue);
    });
  });
}
