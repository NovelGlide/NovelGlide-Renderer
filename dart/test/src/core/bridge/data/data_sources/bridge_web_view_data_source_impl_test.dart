import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:logger/logger.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source_impl.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_platform_interface/webview_flutter_platform_interface.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

import '../../../../../helpers/log_capture.dart';
import '../../../../../helpers/reader_mocks.dart';

/// `BridgeWebViewDataSourceImpl` is a concrete leaf collaborator (no
/// Stream-exposing constructor param), so `Mock implements WebViewController`
/// is Rule-3-compliant here: `WebViewController` carries no cubit-facing
/// Stream/Listenable surface Rule 3 Prong B cares about.
class MockWebViewController extends Mock implements WebViewController {}

/// `PlatformWebViewController` extends `PlatformInterface` — no
/// Stream/Listenable surface — so a plain `Mock` stands in for "whatever
/// platform controller the package has no native side for".
class MockPlatformWebViewController extends Mock
    implements PlatformWebViewController {}

/// `WebKitWebViewController` (the iOS platform controller) exposes no Stream /
/// Listenable member and inherits none — `PlatformWebViewController` extends
/// `PlatformInterface` — so a plain `Mock` is Rule-3-compliant here too. It
/// stands in for "the platform controller resolved on iOS" so the
/// WebKit branches is reachable without a device:
/// nothing calls `PlatformInterface.verify` on this instance, and
/// `webViewIdentifier` (whose real body resolves a live native handle) is
/// stubbed through `noSuchMethod`.
class MockWebKitWebViewController extends Mock
    implements WebKitWebViewController {}

/// The same for Android.
class MockAndroidWebViewController extends Mock
    implements AndroidWebViewController {}

void main() {
  late MockWebViewController mockController;
  late MockIosWebViewSettingsDataSource mockWebViewSettingsDataSource;
  late MockAndroidWebViewSettingsDataSource mockAndroidSettingsDataSource;
  late void Function(JavaScriptMessage) onMessageReceived;

  /// Every `runJavaScript` argument, in call order — a plain recorder rather
  /// than repeated `verify()` calls on the same mock method, because
  /// mocktail's `verify()` marks matched invocations as consumed: a second
  /// `verify(() => mockController.runJavaScript(any()))` in the same test
  /// only sees calls made *since* the prior `verify`, not the running total.
  late List<String> runJavaScriptCalls;

  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    registerFallbackValue(Uri.parse('http://localhost:8080/'));
    registerFallbackValue(const Color(0x00000000));
    registerFallbackValue(JavaScriptMode.unrestricted);
  });

  setUp(() {
    mockController = MockWebViewController();
    mockWebViewSettingsDataSource = MockIosWebViewSettingsDataSource();
    mockAndroidSettingsDataSource = MockAndroidWebViewSettingsDataSource();
    when(
      () => mockAndroidSettingsDataSource.removeMinimumFontSize(
        webViewIdentifier: any(named: 'webViewIdentifier'),
      ),
    ).thenAnswer((_) async {});
    when(
      () => mockWebViewSettingsDataSource.hideCopyLinkWithHighlight(
        webViewIdentifier: any(named: 'webViewIdentifier'),
      ),
    ).thenAnswer((_) async {});
    when(
      () => mockWebViewSettingsDataSource.disableScroll(
        webViewIdentifier: any(named: 'webViewIdentifier'),
      ),
    ).thenAnswer((_) async {});
    when(
      () => mockController.platform,
    ).thenReturn(MockPlatformWebViewController());
    when(() => mockController.enableZoom(any())).thenAnswer((_) async {});
    when(
      () => mockController.setBackgroundColor(any()),
    ).thenAnswer((_) async {});
    when(
      () => mockController.setJavaScriptMode(any()),
    ).thenAnswer((_) async {});
    when(
      () => mockController.addJavaScriptChannel(
        any(),
        onMessageReceived: any(named: 'onMessageReceived'),
      ),
    ).thenAnswer((_) async {});
    when(() => mockController.loadRequest(any())).thenAnswer((_) async {});
    when(
      () => mockController.removeJavaScriptChannel(any()),
    ).thenAnswer((_) async {});
    runJavaScriptCalls = <String>[];
    when(() => mockController.runJavaScript(any())).thenAnswer((
      Invocation invocation,
    ) async {
      runJavaScriptCalls.add(invocation.positionalArguments.first as String);
    });
  });

  /// Builds the data source and captures the `onMessageReceived` callback
  /// the factory registered via `addJavaScriptChannel` — the only way a
  /// test can simulate a renderer → Flutter message (`_receive` is private).
  BridgeWebViewDataSourceImpl buildDataSource() {
    final BridgeWebViewDataSourceImpl instance = BridgeWebViewDataSourceImpl(
      mockController,
      mockWebViewSettingsDataSource,
      mockAndroidSettingsDataSource,
    );
    onMessageReceived =
        verify(
              () => mockController.addJavaScriptChannel(
                any(),
                onMessageReceived: captureAny(named: 'onMessageReceived'),
              ),
            ).captured.last
            as void Function(JavaScriptMessage);
    return instance;
  }

  void sendMessage(String route, [Map<String, dynamic>? data]) {
    onMessageReceived(
      JavaScriptMessage(
        message: jsonEncode(<String, dynamic>{'route': route, 'data': data}),
      ),
    );
  }

  // ──────────────────────────────────────────────────────────────────────
  // Factory-time WebView configuration. The factory issues four calls on the
  // controller before handing the instance back, and three of them have no
  // downstream consequence anywhere else in this suite: every test here
  // drives `_receive` by invoking the captured channel callback directly, so
  // nothing depends on JS actually being enabled, on the background being
  // see-through, or on zoom being off. That is exactly why they need
  // pinning — dropping one ships a reader with pinch-zoom on, an opaque
  // WebView covering the Flutter page background, or JavaScript disabled
  // entirely (the renderer never boots).
  //
  // Technique: state-based verification on the collaborator, with LITERAL
  // arguments rather than `any()`, so the argument value is pinned too.
  // ──────────────────────────────────────────────────────────────────────
  group('BridgeWebViewDataSourceImpl — factory WebView configuration', () {
    test(
      'TC-WVDS-CFG-1 [Scenario]: the factory disables pinch-zoom on the '
      'WebView — the renderer owns typography, gestures must not scale it',
      () {
        buildDataSource();

        verify(() => mockController.enableZoom(false)).called(1);
      },
    );

    test('TC-WVDS-CFG-2 [Scenario]: the factory makes the WebView background '
        'transparent so the Flutter page background shows through', () {
      buildDataSource();

      verify(
        () => mockController.setBackgroundColor(const Color(0x00000000)),
      ).called(1);
    });

    test(
      'TC-WVDS-CFG-3 [Scenario]: the factory enables unrestricted JavaScript '
      '— the renderer cannot boot without it',
      () {
        buildDataSource();

        verify(
          () => mockController.setJavaScriptMode(JavaScriptMode.unrestricted),
        ).called(1);
      },
    );

    // The WKWebView setup runs on iOS only; Web Inspector access also
    // follows the build mode (`kProfileMode`, false under `flutter test`),
    // passed in as `isInspectable`. Decision table over (platform, WebKit
    // controller, isInspectable).
    group('WKWebView setup', () {
      late MockWebKitWebViewController webKit;

      setUp(() {
        webKit = MockWebKitWebViewController();
        when(() => webKit.webViewIdentifier).thenReturn(42);
        when(() => webKit.setInspectable(any())).thenAnswer((_) async {});
        when(() => mockController.platform).thenReturn(webKit);
      });

      tearDown(() {
        debugDefaultTargetPlatformOverride = null;
      });

      test('TC-WVDS-CFG-4 [Decision table]: a profile build on iOS turns '
          'native scrolling off, takes the link item out of the selection menu '
          'and makes the WebView inspectable', () {
        debugDefaultTargetPlatformOverride = TargetPlatform.iOS;

        BridgeWebViewDataSourceImpl(
          mockController,
          mockWebViewSettingsDataSource,
          mockAndroidSettingsDataSource,
          isInspectable: true,
        );

        verify(
          () => mockWebViewSettingsDataSource.disableScroll(
            webViewIdentifier: 42,
          ),
        ).called(1);
        verify(
          () => mockWebViewSettingsDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: 42,
          ),
        ).called(1);
        verify(() => webKit.setInspectable(true)).called(1);
        verifyNever(
          () => mockAndroidSettingsDataSource.removeMinimumFontSize(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
      });

      test('TC-WVDS-CFG-4b [Decision table]: any other build on iOS still '
          'turns native scrolling off and takes the link item out, but leaves '
          'the inspector off', () {
        debugDefaultTargetPlatformOverride = TargetPlatform.iOS;

        BridgeWebViewDataSourceImpl(
          mockController,
          mockWebViewSettingsDataSource,
          mockAndroidSettingsDataSource,
        );

        verify(
          () => mockWebViewSettingsDataSource.disableScroll(
            webViewIdentifier: 42,
          ),
        ).called(1);
        verify(
          () => mockWebViewSettingsDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: 42,
          ),
        ).called(1);
        verifyNever(() => webKit.setInspectable(any()));
      });

      test('TC-WVDS-CFG-5 [Decision table]: on iOS with a controller that is '
          'not WebKit, nothing is set up', () {
        debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
        when(
          () => mockController.platform,
        ).thenReturn(MockPlatformWebViewController());

        expect(
          () => BridgeWebViewDataSourceImpl(
            mockController,
            mockWebViewSettingsDataSource,
            mockAndroidSettingsDataSource,
            isInspectable: true,
          ),
          returnsNormally,
        );
        verifyNever(
          () => mockWebViewSettingsDataSource.disableScroll(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
        verifyNever(
          () => mockWebViewSettingsDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
      });

      test('TC-WVDS-CFG-6 [Decision table]: on Android only the minimum font '
          'size is lifted, even in a profile build', () {
        debugDefaultTargetPlatformOverride = TargetPlatform.android;
        final MockAndroidWebViewController android =
            MockAndroidWebViewController();
        when(() => android.webViewIdentifier).thenReturn(8);
        when(() => mockController.platform).thenReturn(android);

        BridgeWebViewDataSourceImpl(
          mockController,
          mockWebViewSettingsDataSource,
          mockAndroidSettingsDataSource,
          isInspectable: true,
        );

        verify(
          () => mockAndroidSettingsDataSource.removeMinimumFontSize(
            webViewIdentifier: 8,
          ),
        ).called(1);
        verifyNever(
          () => mockWebViewSettingsDataSource.disableScroll(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
        verifyNever(
          () => mockWebViewSettingsDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
      });

      test('TC-WVDS-CFG-7 [Decision table]: on Android with a controller that '
          'is not the Android one, nothing is set up', () {
        debugDefaultTargetPlatformOverride = TargetPlatform.android;
        when(
          () => mockController.platform,
        ).thenReturn(MockPlatformWebViewController());

        BridgeWebViewDataSourceImpl(
          mockController,
          mockWebViewSettingsDataSource,
          mockAndroidSettingsDataSource,
        );

        verifyNever(
          () => mockAndroidSettingsDataSource.removeMinimumFontSize(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
      });
    });
  });

  group('BridgeWebViewDataSourceImpl.loadPage', () {
    // Pins the actual side effect, and the exact `Uri` it was issued with.
    test('TC-WVDS-7, 8 [Scenario]: each loadPage navigates the WebView to the '
        'requested uri, not merely to some uri', () {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();
      final Uri firstUri = Uri.parse('http://localhost:8080/a');
      final Uri secondUri = Uri.parse('http://localhost:8080/b');

      dataSource
        ..loadPage(firstUri)
        ..loadPage(secondUri);

      verifyInOrder(<void Function()>[
        () => mockController.loadRequest(firstUri),
        () => mockController.loadRequest(secondUri),
      ]);
    });
  });

  // The reader can be closed while its server is still starting, and the page
  // is loaded once that is up.
  test(
    'loadPage after dispose() still navigates, and does not throw',
    () async {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();
      final Uri uri = Uri.parse('http://localhost:8080/a');
      await dataSource.dispose();

      expect(() => dataSource.loadPage(uri), returnsNormally);

      verify(() => mockController.loadRequest(uri)).called(1);
    },
  );

  group('BridgeWebViewDataSourceImpl.onPageGone', () {
    test('tells of the page gone when another is loaded, when a new one is '
        'ready, and when the reader closes, and of nothing else', () async {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();
      int goneCount = 0;
      dataSource.onPageGone.listen((_) => goneCount++);

      dataSource.send(const BridgeMessageDto(route: 'nextPage'));
      sendMessage('loadDone');
      await pumpEventQueue();
      expect(goneCount, 0);

      dataSource.loadPage(Uri.parse('http://localhost:8080/a'));
      await pumpEventQueue();
      expect(goneCount, 1);

      sendMessage('channelReady');
      await pumpEventQueue();
      expect(goneCount, 2);

      await dataSource.dispose();
      expect(goneCount, 3);
    });
  });

  group('BridgeWebViewDataSourceImpl.webViewIdentifier', () {
    test('a platform with no native side has none', () {
      expect(buildDataSource().webViewIdentifier, isNull);
    });

    test('on iOS it is the WKWebView\'s', () {
      final MockWebKitWebViewController platform =
          MockWebKitWebViewController();
      when(() => platform.webViewIdentifier).thenReturn(7);
      when(() => mockController.platform).thenReturn(platform);

      expect(buildDataSource().webViewIdentifier, 7);
    });

    test('on Android it is the WebView\'s', () {
      final MockAndroidWebViewController platform =
          MockAndroidWebViewController();
      when(() => platform.webViewIdentifier).thenReturn(8);
      when(() => mockController.platform).thenReturn(platform);

      expect(buildDataSource().webViewIdentifier, 8);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // `channelReady` route (bootstrap reorder) — the renderer's own
  // `communicationService`-up signal, replacing the retired WebView
  // `onPageFinished` hook (which fired too early / for `about:blank` on
  // iOS). It is an ordinary message on the broadcast stream (not a
  // Completer) because a page reload re-fires it and the repository must re-bootstrap each time.
  // ──────────────────────────────────────────────────────────────────────
  group('BridgeWebViewDataSourceImpl — channelReady route', () {
    test('TC-WVDS-READY-1 [Scenario]: a `channelReady` message emits once on '
        'onMessage', () async {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<void> future = dataSource.onMessage.firstWhere(
        (BridgeMessageDto message) => message.route == 'channelReady',
      );

      sendMessage('channelReady');

      await expectLater(future, completes);
    });

    // State transition: proves the signal is a broadcast stream (every
    // renderer `channelReady` re-bootstraps), not a one-shot Completer that
    // would silently swallow a second emission.
    test(
      'TC-WVDS-READY-2 [State Transition]: channelReady fires again on a '
      'page reload — the stream is not consumed by its first emission',
      () async {
        final BridgeWebViewDataSourceImpl dataSource = buildDataSource();
        int readyCount = 0;
        dataSource.onMessage.listen((_) => readyCount++);

        sendMessage('channelReady');
        await pumpEventQueue();
        sendMessage('channelReady');
        await pumpEventQueue();

        expect(readyCount, 2);
      },
    );

    // TC-WVDS-READY-3 [FMEA / Ordering]: `dispose()` disconnects the SOURCE
    // (removes the JS channel) BEFORE closing the SINKS (the stream
    // controllers) — the structural fix that makes a late `_receive`-after-
    // close impossible: the platform can no longer invoke `_receive` once
    // the channel is removed, so no controller ever sees an add-after-close.
    // Mutation pin: swapping the order (close controllers first, remove the
    // channel after) re-opens the emit-after-close race this ordering
    // exists to prevent.
    test(
      'TC-WVDS-READY-3 [FMEA/Ordering]: dispose() awaits '
      'removeJavaScriptChannel(appApi) BEFORE closing the stream controllers',
      () async {
        final Completer<void> removeChannelCompleter = Completer<void>();
        when(
          () => mockController.removeJavaScriptChannel(any()),
        ).thenAnswer((_) => removeChannelCompleter.future);
        final BridgeWebViewDataSourceImpl dataSource = buildDataSource();

        final Future<void> disposeFuture = dataSource.dispose();
        await pumpEventQueue();

        verify(
          () => mockController.removeJavaScriptChannel('appApi'),
        ).called(1);

        // While the channel removal is still pending, dispose() must not
        // yet have closed the stream controllers — a message that arrives
        // in this window (the real device's residual in-flight-message
        // race) is still accepted, not thrown as "add after close".
        expect(() => sendMessage('channelReady'), returnsNormally);

        // Let the pending removal settle; dispose() can now finish closing
        // the controllers.
        removeChannelCompleter.complete();
        await disposeFuture;

        // Now that dispose() has fully completed, the controllers ARE
        // closed.
        expect(() => sendMessage('channelReady'), throwsStateError);
      },
    );
  });

  // ──────────────────────────────────────────────────────────────────────
  // `send` — direct dispatch, no buffer. The former defer-until-
  // `channelReady` FIFO buffer (`_pendingSends`) that guarded against the
  // iOS `FWFEvaluateJavaScriptError` (a settings send issued before the
  // renderer's `communicationService` existed) has been REMOVED from this
  // data source — the ordering fix now lives with the caller, which sends a
  // setting only once the page has loaded. `send` is back to a
  // thin, unconditional pass-through: whatever the caller sends reaches
  // `runJavaScript` immediately, whether or not `channelReady` has fired
  // yet.
  // ──────────────────────────────────────────────────────────────────────
  group('BridgeWebViewDataSourceImpl.send — direct dispatch', () {
    test('TC-WVDS-SEND-1 [Scenario]: send calls runJavaScript immediately, '
        'with no `channelReady` gate — the data source no longer defers or '
        'buffers', () async {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();

      dataSource.send(const BridgeMessageDto(route: 'setFontSize', data: 16));

      expect(runJavaScriptCalls, <String>[
        'window.communicationService.receive("setFontSize", 16)',
      ]);
    });

    test('TC-WVDS-SEND-2 [Scenario]: multiple sends before any `channelReady` '
        'each call runJavaScript immediately, in call order — proving there '
        'is no buffer holding them back', () async {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();

      dataSource.send(const BridgeMessageDto(route: 'setFontSize', data: 16));
      dataSource.send(
        const BridgeMessageDto(route: 'setLineHeightScale', data: 1.5),
      );

      expect(runJavaScriptCalls, <String>[
        'window.communicationService.receive("setFontSize", 16)',
        'window.communicationService.receive("setLineHeightScale", 1.5)',
      ]);

      // A `channelReady` message afterwards must not replay/re-send
      // anything — there is no buffer left to flush.
      sendMessage('channelReady');
      expect(runJavaScriptCalls, hasLength(2));
    });

    test('TC-WVDS-SEND-3 [EG — null data]: a message with null data encodes '
        '`undefined`, not the literal string "null"', () async {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();

      dataSource.send(const BridgeMessageDto(route: 'clearSelection'));

      expect(runJavaScriptCalls, <String>[
        'window.communicationService.receive("clearSelection", undefined)',
      ]);
    });
  });

  group('BridgeWebViewDataSourceImpl.onMessage', () {
    test('what the page tells of is passed on in its order, and asks the '
        'WebView nothing', () async {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();
      final List<BridgeMessageDto> received = <BridgeMessageDto>[];
      dataSource.onMessage.listen(received.add);

      sendMessage('navigationLanded', <String, dynamic>{'cfi': 'x'});
      sendMessage('jumpEnded');
      sendMessage('someRouteNoFeatureReads');
      sendMessage('layoutSettled');
      await pumpEventQueue();

      expect(received, const <BridgeMessageDto>[
        BridgeMessageDto(
          route: 'navigationLanded',
          data: <String, dynamic>{'cfi': 'x'},
        ),
        BridgeMessageDto(route: 'jumpEnded'),
        BridgeMessageDto(route: 'someRouteNoFeatureReads'),
        BridgeMessageDto(route: 'layoutSettled'),
      ]);
      expect(runJavaScriptCalls, isEmpty);
    });

    // The `data['route'] is String` guard: a message whose envelope carries
    // no route (or a non-string one) is dropped before any dispatch, without
    // throwing on the missing key.
    test('TC-WVDS-SIG-8 [EG]: a message whose `route` is absent or non-string '
        'is dropped without throwing', () async {
      final BridgeWebViewDataSourceImpl dataSource = buildDataSource();
      final List<Object?> emitted = <Object?>[];
      final StreamSubscription<BridgeMessageDto> sub = dataSource.onMessage
          .listen(emitted.add);

      expect(
        () => onMessageReceived(
          const JavaScriptMessage(message: '{"data":{"a":1}}'),
        ),
        returnsNormally,
      );
      expect(
        () => onMessageReceived(
          const JavaScriptMessage(message: '{"route":42,"data":null}'),
        ),
        returnsNormally,
      );
      await pumpEventQueue();

      expect(emitted, isEmpty);
      await sub.cancel();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // `dispose()` — sink closure. TC-WVDS-READY-3 above pins the ORDER (the JS
  // channel is removed before any sink closes). Every stream a feature reads
  // is made of these two, so a sink left open would keep all of them live past
  // teardown, EPUB text included.
  // ──────────────────────────────────────────────────────────────────────
  group('BridgeWebViewDataSourceImpl.dispose — sink closure', () {
    test(
      'TC-WVDS-DISPOSE-1 [FMEA]: dispose() closes both sinks and says so',
      () async {
        final BridgeWebViewDataSourceImpl dataSource = buildDataSource();
        expect(dataSource.isDisposed, isFalse);
        final Future<void> messagesEnded = expectLater(
          dataSource.onMessage,
          emitsDone,
        );
        final Future<void> pageGoneEnded = expectLater(
          dataSource.onPageGone,
          emitsInOrder(<Matcher>[anything, emitsDone]),
        );

        await dataSource.dispose();

        expect(dataSource.isDisposed, isTrue);
        await messagesEnded;
        await pageGoneEnded;
      },
    );

    // The sinks are closed only AFTER the awaited channel removal, so a
    // dispose() that never completes would leave them open — this pins that
    // the whole teardown actually settles, and that the two observable
    // halves agree: the channel is gone and a late message can no longer
    // reach a controller.
    test(
      'TC-WVDS-DISPOSE-2 [FMEA]: dispose() completes, having removed the JS '
      'channel, after which a late renderer message can reach no sink',
      () async {
        final BridgeWebViewDataSourceImpl dataSource = buildDataSource();

        await dataSource.dispose();

        verify(
          () => mockController.removeJavaScriptChannel('appApi'),
        ).called(1);
        expect(
          () => sendMessage('narrationCurrentSection', <String, dynamic>{
            'sectionHref': 'OEBPS/ch1.xhtml',
          }),
          throwsStateError,
        );
      },
    );
  });

  // ──────────────────────────────────────────────────────────────────────
  // Logging-only routes. These three handlers have no stream, no state and
  // no return value — the log line IS the whole effect, so `LogCapture`
  // is the only observable
  // that tells them apart from empty bodies. The local listener alongside it
  // reads the `error:` payload, which `LogCapture` deliberately does not
  // expose (the redacted sink route drops it, the console route keeps it).
  //
  // Placed LAST in the file on purpose: wiring `LogSystem` is process-global
  // and once wired every later test prints its console output.
  //
  // Technique: decision table over `reportError`'s nested source/line/column
  // suffix + equivalence partitioning on the two device-local channels.
  // ──────────────────────────────────────────────────────────────────────
  group('BridgeWebViewDataSourceImpl — logging-only routes', () {
    final LogCapture logCapture = LogCapture();
    final List<LogEvent> events = <LogEvent>[];
    void onCollect(LogEvent event) => events.add(event);

    setUp(() {
      logCapture.start();
      events.clear();
      Logger.addLogListener(onCollect);
    });

    tearDown(() {
      Logger.removeLogListener(onCollect);
      logCapture.stop();
    });

    String? findErrorPayloadOf(Level level) {
      for (final LogEvent event in events) {
        if (event.level == level && event.error != null) {
          return '${event.error}';
        }
      }
      return null;
    }

    test("TC-WVDS-LOG-1 [EP]: `infoLog` writes the renderer's message to the "
        'device-local debug channel, never to a level that egresses', () {
      buildDataSource();

      sendMessage('infoLog', <String, dynamic>{'message': 'engine booted'});

      expect(logCapture.containsDebug('Renderer: engine booted'), isTrue);
      expect(logCapture.containsInfo('Renderer: engine booted'), isFalse);
      expect(logCapture.containsWarning('Renderer: engine booted'), isFalse);
    });

    test(
      'TC-WVDS-LOG-2 [EP]: `warningLog` also writes to the device-local debug '
      'channel — a renderer warning is free-form text that must not reach '
      'the crash reporter',
      () {
        buildDataSource();

        sendMessage('warningLog', <String, dynamic>{'message': 'slow layout'});

        expect(logCapture.containsDebug('Renderer: slow layout'), isTrue);
        expect(logCapture.containsWarning('Renderer: slow layout'), isFalse);
      },
    );

    // Boundary: an absent `message` key. The handler substitutes the empty
    // string rather than dropping the line, so the channel still records that
    // the renderer said something.
    test('TC-WVDS-LOG-3 [Boundary]: a log route with no `message` key logs the '
        'bare prefix rather than being dropped', () {
      buildDataSource();

      sendMessage('infoLog', <String, dynamic>{});

      expect(logCapture.containsDebug('Renderer: '), isTrue);
    });

    test('TC-WVDS-LOG-4 [Decision table]: `reportError` with source, line and '
        'column builds the full `message at source:line:column` location', () {
      buildDataSource();

      sendMessage('reportError', <String, dynamic>{
        'message': 'TypeError: x is undefined',
        'source': 'index.js',
        'line': 42,
        'column': 7,
      });

      expect(logCapture.containsError('Renderer error'), isTrue);
      expect(
        findErrorPayloadOf(Level.error),
        'TypeError: x is undefined at index.js:42:7',
      );
    });

    // The message is what a crash report shows off the device, so it names
    // the error's class and where it was thrown, never anything the book
    // could write.
    test('TC-WVDS-LOG-4a [Decision table]: `reportError` names a class the '
        'platform defines and a script in a book document', () {
      buildDataSource();

      sendMessage('reportError', <String, dynamic>{
        'message': 'x is undefined',
        'source': 'blob:http://localhost/1234',
        'line': 3,
        'name': 'TypeError',
      });

      expect(
        logCapture.containsError('Renderer error: TypeError from book'),
        isTrue,
      );
    });

    test('TC-WVDS-LOG-4b [Decision table]: `reportError` from the page\'s own '
        'script names it as the page', () {
      buildDataSource();

      sendMessage('reportError', <String, dynamic>{
        'message': 'boom',
        'source': 'http://localhost/abc/index.js',
        'name': 'RangeError',
      });

      expect(
        logCapture.containsError('Renderer error: RangeError from page'),
        isTrue,
      );
    });

    test('TC-WVDS-LOG-4c [EG]: a class name the platform does not define is '
        'reported as `other`, so a book cannot write it into the report', () {
      buildDataSource();

      sendMessage('reportError', <String, dynamic>{
        'message': 'boom',
        'name': 'SecretChapterTitleError',
      });

      expect(
        logCapture.containsError('Renderer error: other from unknown'),
        isTrue,
      );
      expect(logCapture.containsError('SecretChapterTitleError'), isFalse);
    });

    test('TC-WVDS-LOG-4d [Boundary]: a report with no error object and no '
        'script says so', () {
      buildDataSource();

      sendMessage('reportError', <String, dynamic>{
        'message': 'boom',
        'source': '',
      });

      expect(
        logCapture.containsError('Renderer error: none from unknown'),
        isTrue,
      );
    });

    test(
      'TC-WVDS-LOG-5 [Decision table]: `reportError` with source and line but '
      'no column stops the location at the line',
      () {
        buildDataSource();

        sendMessage('reportError', <String, dynamic>{
          'message': 'boom',
          'source': 'index.js',
          'line': 42,
        });

        expect(findErrorPayloadOf(Level.error), 'boom at index.js:42');
      },
    );

    test('TC-WVDS-LOG-6 [Decision table]: `reportError` with a source but no '
        'line stops the location at the source', () {
      buildDataSource();

      sendMessage('reportError', <String, dynamic>{
        'message': 'boom',
        'source': 'index.js',
        'column': 7,
      });

      expect(findErrorPayloadOf(Level.error), 'boom at index.js');
    });

    // The nesting is source-first: line and column are meaningless without
    // the file they point into, so a payload carrying them WITHOUT a source
    // must produce no location suffix at all.
    test(
      'TC-WVDS-LOG-7 [Decision table]: `reportError` with line and column but '
      'no source produces no location suffix',
      () {
        buildDataSource();

        sendMessage('reportError', <String, dynamic>{
          'message': 'boom',
          'line': 42,
          'column': 7,
        });

        expect(findErrorPayloadOf(Level.error), 'boom');
      },
    );

    // Boundary: the renderer failed to say what broke. The fallback text is
    // what keeps the remote report from being a bare location.
    test('TC-WVDS-LOG-8 [Boundary]: `reportError` with no `message` falls back '
        'to the unknown-error text', () {
      buildDataSource();

      sendMessage('reportError', <String, dynamic>{'source': 'index.js'});

      expect(
        findErrorPayloadOf(Level.error),
        'Unknown renderer error at index.js',
      );
    });

    test('TC-WVDS-LOG-9 [Scenario]: a message from the page leaves a receive '
        'breadcrumb', () {
      buildDataSource();

      sendMessage('navigationFailed');
      expect(
        logCapture.containsDebug('Reader: Receive - navigationFailed'),
        isTrue,
      );
    });
  });
}
