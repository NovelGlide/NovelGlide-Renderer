import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/android_web_view_settings/data/data_sources/android_web_view_settings_data_source_impl.dart';

/// Unit coverage for [AndroidWebViewSettingsDataSourceImpl]: the call it makes,
/// on Android only, and a native side that fails never failing the caller.
///
/// Techniques: equivalence partitioning (every platform but Android is one
/// class), FMEA (each way the channel fails), boundary value analysis (the 2 s
/// limit).
void main() {
  const MethodChannel channel = MethodChannel(
    'novel_glide_renderer/webview_font_size',
  );
  late TestDefaultBinaryMessenger messenger;

  setUp(() {
    messenger =
        TestWidgetsFlutterBinding.ensureInitialized().defaultBinaryMessenger;
    debugDefaultTargetPlatformOverride = TargetPlatform.android;
  });

  tearDown(() {
    messenger.setMockMethodCallHandler(channel, null);
    // A plain `test()` gets no framework check for a leaked foundation debug
    // variable.
    debugDefaultTargetPlatformOverride = null;
  });

  test('on Android it asks for the limit of the given WebView to go', () async {
    final List<MethodCall> calls = <MethodCall>[];
    messenger.setMockMethodCallHandler(channel, (MethodCall call) async {
      calls.add(call);
      return null;
    });

    await AndroidWebViewSettingsDataSourceImpl().removeMinimumFontSize(
      webViewIdentifier: 42,
    );

    expect(calls, hasLength(1));
    expect(calls.single.method, 'removeMinimumFontSize');
    expect(calls.single.arguments, <String, int>{'webViewIdentifier': 42});
  });

  for (final TargetPlatform platform in TargetPlatform.values.where(
    (TargetPlatform platform) => platform != TargetPlatform.android,
  )) {
    test('it asks for nothing on ${platform.name}', () async {
      debugDefaultTargetPlatformOverride = platform;
      int callCount = 0;
      messenger.setMockMethodCallHandler(channel, (MethodCall call) async {
        callCount += 1;
        return null;
      });

      await AndroidWebViewSettingsDataSourceImpl().removeMinimumFontSize(
        webViewIdentifier: 1,
      );

      expect(callCount, 0);
    });
  }

  test('a native failure completes normally', () async {
    messenger.setMockMethodCallHandler(channel, (MethodCall call) async {
      throw PlatformException(code: 'FONT_SIZE_FAILED');
    });

    await expectLater(
      AndroidWebViewSettingsDataSourceImpl().removeMinimumFontSize(
        webViewIdentifier: 1,
      ),
      completes,
    );
  });

  test('a channel nobody registered completes normally', () async {
    await expectLater(
      AndroidWebViewSettingsDataSourceImpl().removeMinimumFontSize(
        webViewIdentifier: 1,
      ),
      completes,
    );
  });

  test('a native side that never answers is given up on at 2 s, not '
      'before', () {
    fakeAsync((FakeAsync async) {
      messenger.setMockMethodCallHandler(
        channel,
        (MethodCall call) => Completer<Object?>().future,
      );

      bool isCompleted = false;
      AndroidWebViewSettingsDataSourceImpl()
          .removeMinimumFontSize(webViewIdentifier: 1)
          .then<void>((_) => isCompleted = true);

      async.elapse(const Duration(milliseconds: 1999));
      async.flushMicrotasks();
      expect(isCompleted, isFalse);

      async.elapse(const Duration(milliseconds: 1));
      async.flushMicrotasks();
      expect(isCompleted, isTrue);
    });
  });
}
