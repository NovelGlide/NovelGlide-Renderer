import 'dart:async';
import 'dart:convert';
import 'dart:ui' as ui;

import 'package:fake_async/fake_async.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:logger/logger.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';
import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/impl/reader_webview_data_source_impl.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spine_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spine_section_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/nearby_page_picture_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_book_script.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_text_selection_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_render_failed_exception.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_platform_interface/webview_flutter_platform_interface.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

import '../../../../../helpers/log_capture.dart';

/// `ReaderWebViewDataSourceImpl` is a concrete leaf collaborator (no
/// Stream-exposing constructor param), so `Mock implements WebViewController`
/// is Rule-3-compliant here: `WebViewController` carries no cubit-facing
/// Stream/Listenable surface Rule 3 Prong B cares about — the seam this
/// suite tests
/// is the class's own `Completer` re-arm, driven directly.
class MockWebViewController extends Mock implements WebViewController {}

/// `PlatformWebViewController` extends `PlatformInterface` — no
/// Stream/Listenable surface — so a plain `Mock` stands in for "whatever
/// platform controller the package has no native side for".
class MockPlatformWebViewController extends Mock
    implements PlatformWebViewController {}

/// `WebViewSnapshotDataSource` returns only `Future`s — no Stream
/// exposure — so a plain `Mock` is Rule-3-compliant.
class MockWebViewSnapshotDataSource extends Mock
    implements WebViewSnapshotDataSource {}

/// `IosWebViewScrollLockDataSource` returns `Future<void>` — no Stream
/// exposure — so a plain `Mock` is Rule-3-compliant.
class MockIosWebViewScrollLockDataSource extends Mock
    implements IosWebViewScrollLockDataSource {}

/// `Future<void>`-returning too, so a plain `Mock` is enough here as well.
class MockIosWebViewSelectionMenuDataSource extends Mock
    implements IosWebViewSelectionMenuDataSource {}

/// `WebKitWebViewController` (the iOS platform controller) exposes no Stream /
/// Listenable member and inherits none — `PlatformWebViewController` extends
/// `PlatformInterface` — so a plain `Mock` is Rule-3-compliant here too. It
/// stands in for "the platform controller resolved on iOS" so the
/// `captureViewportSnapshot` WebKit branch is reachable without a device:
/// nothing calls `PlatformInterface.verify` on this instance, and
/// `webViewIdentifier` (whose real body resolves a live native handle) is
/// stubbed through `noSuchMethod`.
class MockWebKitWebViewController extends Mock
    implements WebKitWebViewController {}

/// The same for Android.
class MockAndroidWebViewController extends Mock
    implements AndroidWebViewController {}

/// Upper bound on waiting for a route event that is expected to arrive.
const Duration _routeEventTimeout = Duration(seconds: 1);

void main() {
  late MockWebViewController mockController;
  late MockWebViewSnapshotDataSource mockSnapshotDataSource;
  late MockIosWebViewScrollLockDataSource mockScrollLockDataSource;
  late MockIosWebViewSelectionMenuDataSource mockSelectionMenuDataSource;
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
    mockSnapshotDataSource = MockWebViewSnapshotDataSource();
    mockScrollLockDataSource = MockIosWebViewScrollLockDataSource();
    mockSelectionMenuDataSource = MockIosWebViewSelectionMenuDataSource();
    when(
      () => mockSelectionMenuDataSource.hideCopyLinkWithHighlight(
        webViewIdentifier: any(named: 'webViewIdentifier'),
      ),
    ).thenAnswer((_) async {});
    when(
      () => mockScrollLockDataSource.disableScroll(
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
  ReaderWebViewDataSourceImpl buildDataSource() {
    final ReaderWebViewDataSourceImpl instance = ReaderWebViewDataSourceImpl(
      mockController,
      mockSnapshotDataSource,
      mockScrollLockDataSource,
      mockSelectionMenuDataSource,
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

  /// Sends a hand-built JSON payload rather than round-tripping through
  /// [jsonEncode] — needed for the non-finite-position boundary case:
  /// `double.infinity` / `double.nan` cannot be [jsonEncode]d (JSON has no
  /// literal for them), but a numeric literal that **overflows** to
  /// infinity when parsed (`1e400`) is valid JSON syntax and reaches
  /// [_receive] via the exact same [jsonDecode] the real channel uses.
  void sendRawMessage(String route, String rawDataJson) {
    onMessageReceived(
      JavaScriptMessage(message: '{"route":"$route","data":$rawDataJson}'),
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
  group('ReaderWebViewDataSourceImpl — factory WebView configuration', () {
    test(
      'TC-WVDS-CFG-1 [Scenario]: the factory disables pinch-zoom on the '
      'WebView — the renderer owns typography, gestures must not scale it',
      () {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        expect(dataSource, isNotNull);

        verify(() => mockController.enableZoom(false)).called(1);
      },
    );

    test('TC-WVDS-CFG-2 [Scenario]: the factory makes the WebView background '
        'transparent so the Flutter page background shows through', () {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

      verify(
        () => mockController.setBackgroundColor(const Color(0x00000000)),
      ).called(1);
    });

    test(
      'TC-WVDS-CFG-3 [Scenario]: the factory enables unrestricted JavaScript '
      '— the renderer cannot boot without it',
      () {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        expect(dataSource, isNotNull);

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

        ReaderWebViewDataSourceImpl(
          mockController,
          mockSnapshotDataSource,
          mockScrollLockDataSource,
          mockSelectionMenuDataSource,
          isInspectable: true,
        );

        verify(
          () => mockScrollLockDataSource.disableScroll(webViewIdentifier: 42),
        ).called(1);
        verify(
          () => mockSelectionMenuDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: 42,
          ),
        ).called(1);
        verify(() => webKit.setInspectable(true)).called(1);
      });

      test('TC-WVDS-CFG-4b [Decision table]: any other build on iOS still '
          'turns native scrolling off and takes the link item out, but leaves '
          'the inspector off', () {
        debugDefaultTargetPlatformOverride = TargetPlatform.iOS;

        ReaderWebViewDataSourceImpl(
          mockController,
          mockSnapshotDataSource,
          mockScrollLockDataSource,
          mockSelectionMenuDataSource,
        );

        verify(
          () => mockScrollLockDataSource.disableScroll(webViewIdentifier: 42),
        ).called(1);
        verify(
          () => mockSelectionMenuDataSource.hideCopyLinkWithHighlight(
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
          () => ReaderWebViewDataSourceImpl(
            mockController,
            mockSnapshotDataSource,
            mockScrollLockDataSource,
            mockSelectionMenuDataSource,
            isInspectable: true,
          ),
          returnsNormally,
        );
        verifyNever(
          () => mockScrollLockDataSource.disableScroll(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
        verifyNever(
          () => mockSelectionMenuDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
      });

      test('TC-WVDS-CFG-6 [Decision table]: off iOS the platform controller '
          'is never touched, even in a profile build', () {
        debugDefaultTargetPlatformOverride = TargetPlatform.android;

        ReaderWebViewDataSourceImpl(
          mockController,
          mockSnapshotDataSource,
          mockScrollLockDataSource,
          mockSelectionMenuDataSource,
          isInspectable: true,
        );

        verifyNever(() => mockController.platform);
        verifyNever(
          () => mockScrollLockDataSource.disableScroll(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
        verifyNever(
          () => mockSelectionMenuDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: any(named: 'webViewIdentifier'),
          ),
        );
      });
    });
  });

  group('ReaderWebViewDataSourceImpl.loadPage — completer re-arm', () {
    // TC-WVDS-1 [Scenario / happy path]: loadDone resolves the awaited
    // loadPage future.
    test(
      'TC-WVDS-1 [Scenario]: loadDone resolves the awaited loadPage future',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

        final Future<void> future = dataSource.loadPage(
          Uri.parse('http://localhost:8080/a'),
        );
        sendMessage('loadDone');

        await expectLater(future, completes);
      },
    );

    // TC-WVDS-2 [Scenario / FMEA]: loadFailed completes the loadPage future
    // with ReaderRenderFailedException (the initial-open failure contract
    // a caller's first open catches).
    test('TC-WVDS-2 [FMEA]: loadFailed completes loadPage with '
        'ReaderRenderFailedException', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      final Future<void> future = dataSource.loadPage(
        Uri.parse('http://localhost:8080/a'),
      );
      sendMessage('loadFailed');

      await expectLater(future, throwsA(isA<ReaderRenderFailedException>()));
    });

    // TC-WVDS-3 [State Transition]: two consecutive loadPage calls (the
    // retry path — first open fails, retry reloads) each get their own
    // awaitable settled by the NEXT loadDone/loadFailed, proving the
    // completer is re-armed rather than reused-while-completed (which would
    // make the second `await` resolve instantly with the FIRST attempt's
    // stale outcome, or throw a "Future already completed" state error).
    test('TC-WVDS-3 [State Transition]: completer re-arms across two '
        'consecutive loadPage calls (retry path)', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      // First attempt fails.
      final Future<void> first = dataSource.loadPage(
        Uri.parse('http://localhost:8080/a'),
      );
      sendMessage('loadFailed');
      await expectLater(first, throwsA(isA<ReaderRenderFailedException>()));

      // Retry: a fresh loadPage call must re-arm a fresh completer, not
      // reuse the already-completed (errored) one.
      final Future<void> second = dataSource.loadPage(
        Uri.parse('http://localhost:8080/a'),
      );
      sendMessage('loadDone');

      await expectLater(second, completes);
    });

    // TC-WVDS-4 [FMEA — emit-after-close class]: a late loadDone that
    // arrives after the completer has already settled (via loadFailed) is
    // dropped by the `isCompleted` guard — it must not throw a
    // "Future already completed" state error and must not corrupt the NEXT
    // loadPage's fresh completer.
    test('TC-WVDS-4 [FMEA]: a late loadDone after the completer already '
        'settled is dropped (isCompleted guard), and does not leak into the '
        'next loadPage call', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      final Future<void> first = dataSource.loadPage(
        Uri.parse('http://localhost:8080/a'),
      );
      sendMessage('loadFailed');
      await expectLater(first, throwsA(isA<ReaderRenderFailedException>()));

      // Late/stale loadDone from the first (already-failed) attempt.
      // Must not throw synchronously (StateError: Future already
      // completed) and must not be swallowed by a fresh completer either.
      expect(() => sendMessage('loadDone'), returnsNormally);

      // A subsequent loadPage re-arms its OWN completer — the stale
      // loadDone above must not have pre-completed it.
      final Future<void> second = dataSource.loadPage(
        Uri.parse('http://localhost:8080/a'),
      );
      sendMessage('loadFailed');
      await expectLater(second, throwsA(isA<ReaderRenderFailedException>()));
    });

    // ── The 20s render-timeout safety net ────────────────────────────────
    //
    // Driven under `package:fake_async` (a declared dev_dependency), so the
    // timer fires without the suite waiting 20 real seconds. The awaited
    // future is deliberately NEVER awaited inside the fake zone — a
    // `.timeout(...)`-bearing await inside fake-async hangs with no output
    // and no failure to report; the outcome is captured through an
    // `onError` callback and asserted after the clock has been advanced.
    //
    // Technique: boundary value analysis on `_renderTimeout` — just below the
    // bound nothing has fired, at the bound the failure surfaces.
    test('TC-WVDS-5 [Boundary]: a render that signals neither loadDone nor '
        'loadFailed fails with ReaderRenderFailedException once the render '
        'timeout elapses', () {
      fakeAsync((FakeAsync async) {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        Object? caught;
        bool completed = false;

        dataSource
            .loadPage(Uri.parse('http://localhost:8080/a'))
            .then<void>(
              (void _) => completed = true,
              onError: (Object error) => caught = error,
            );

        // Just below the bound: a slow-but-valid render is still in flight
        // and must not have been failed yet.
        async.elapse(const Duration(seconds: 19, milliseconds: 999));
        async.flushMicrotasks();
        expect(caught, isNull);
        expect(completed, isFalse);

        // At the bound the safety net fires.
        async.elapse(const Duration(milliseconds: 1));
        async.flushMicrotasks();
        expect(caught, isA<ReaderRenderFailedException>());
        expect(completed, isFalse);
      });
    });

    // A `loadDone` that lands inside the window must win over the timer — the
    // safety net exists for a signal-less hang, not to cap a slow render.
    test(
      'TC-WVDS-6 [Boundary]: a loadDone just inside the timeout window '
      'resolves the future and the elapsed timer never fails it afterwards',
      () {
        fakeAsync((FakeAsync async) {
          final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
          Object? caught;
          bool completed = false;

          dataSource
              .loadPage(Uri.parse('http://localhost:8080/a'))
              .then<void>(
                (void _) => completed = true,
                onError: (Object error) => caught = error,
              );

          async.elapse(const Duration(seconds: 19));
          sendMessage('loadDone');
          async.flushMicrotasks();
          expect(completed, isTrue);

          // Past the original bound — the fired timer must not re-settle an
          // already-completed future.
          async.elapse(const Duration(seconds: 10));
          async.flushMicrotasks();
          expect(caught, isNull);
        });
      },
    );

    // The navigation itself. Every case above settles its completer by hand
    // (a fired `loadDone` / `loadFailed`, or an elapsed fake clock), so none
    // of them observes whether the WebView was ever told to go anywhere —
    // the future resolves identically over a blank page. This one pins the
    // actual side effect, and the exact `Uri` it was issued with.
    test(
      'TC-WVDS-7 [Scenario]: loadPage navigates the WebView to the requested '
      'uri, not merely to some uri',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Uri uri = Uri.parse('http://localhost:8080/book-1/index.html');

        final Future<void> future = dataSource.loadPage(uri);
        sendMessage('loadDone');
        await expectLater(future, completes);

        verify(() => mockController.loadRequest(uri)).called(1);
      },
    );

    // The retry half of TC-WVDS-3: re-arming the completer is only half the
    // contract — a retry must actually re-navigate, otherwise the second
    // await hangs on a page that was never reloaded (and the re-armed
    // completer would have nothing left to signal it).
    test(
      'TC-WVDS-8 [State Transition]: a retry re-navigates the WebView to the '
      'new uri rather than only re-arming the completer',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Uri firstUri = Uri.parse('http://localhost:8080/a');
        final Uri secondUri = Uri.parse('http://localhost:8080/b');

        final Future<void> firstAttempt = dataSource.loadPage(firstUri);
        sendMessage('loadFailed');
        await expectLater(
          firstAttempt,
          throwsA(isA<ReaderRenderFailedException>()),
        );

        final Future<void> secondAttempt = dataSource.loadPage(secondUri);
        sendMessage('loadDone');
        await expectLater(secondAttempt, completes);

        verify(() => mockController.loadRequest(firstUri)).called(1);
        verify(() => mockController.loadRequest(secondUri)).called(1);
      },
    );
  });

  // ──────────────────────────────────────────────────────────────────────
  // `narrationCurrentSection` route (Phases D+E) — the ONE narration inbound
  // route the native-player rearchitecture keeps on the WebView bridge: the
  // renderer's section-in-view push. All other inbound narration signals
  // (playback state / position / track / error / remote command) moved to the
  // native player and are gone from this data source. The route emits only a
  // non-null `sectionHref`; a missing / non-string key is dropped (no default).
  // ──────────────────────────────────────────────────────────────────────
  group('ReaderWebViewDataSourceImpl — narration current-section mapping', () {
    test('TC-WVDS-SECTION-1 [Scenario]: a non-null sectionHref maps straight '
        'through to onNarrationCurrentSection', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<String> future = dataSource.onNarrationCurrentSection.first;

      sendMessage('narrationCurrentSection', <String, dynamic>{
        'sectionHref': 'OEBPS/chapter2.xhtml',
      });

      await expectLater(future, completion('OEBPS/chapter2.xhtml'));
    });

    test(
      'TC-WVDS-SECTION-2 [Boundary]: an empty sectionHref string is a valid '
      'value (only null is dropped) — the renderer owns emptiness semantics',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<String> future =
            dataSource.onNarrationCurrentSection.first;

        sendMessage('narrationCurrentSection', <String, dynamic>{
          'sectionHref': '',
        });

        await expectLater(future, completion(''));
      },
    );

    test(
      'TC-WVDS-SECTION-3 [EG]: a missing `sectionHref` key (null) is dropped '
      '— no event is emitted for it',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final List<String> received = <String>[];
        dataSource.onNarrationCurrentSection.listen(received.add);

        sendMessage('narrationCurrentSection', <String, dynamic>{
          'sectionHref': null,
        });
        await Future<void>.delayed(Duration.zero);
        expect(received, isEmpty);

        // A subsequent well-formed push still lands — the drop did not wedge
        // the stream.
        sendMessage('narrationCurrentSection', <String, dynamic>{
          'sectionHref': 'OEBPS/ch1.xhtml',
        });
        await Future<void>.delayed(Duration.zero);
        expect(received, <String>['OEBPS/ch1.xhtml']);
      },
    );

    test('TC-WVDS-SECTION-4 [EG]: a non-Map `data` payload is dropped — the '
        'route-body `is Map` guard rejects it without throwing', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<String> received = <String>[];
      dataSource.onNarrationCurrentSection.listen(received.add);

      // `data` present but not an object (a bare string) — must not throw.
      expect(
        () => sendRawMessage('narrationCurrentSection', '"OEBPS/ch1.xhtml"'),
        returnsNormally,
      );
      await Future<void>.delayed(Duration.zero);

      expect(received, isEmpty);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // `narrationToc` route (review-fix) — the renderer pushes the book's TOC
  // titles once per open as `{sections: {sectionHref: title}}`; the data
  // source projects a `Map<String, String>` onto `onChapterTitles`, keeping
  // only string-valued entries and dropping any malformed payload without
  // throwing.
  // ──────────────────────────────────────────────────────────────────────
  group('ReaderWebViewDataSourceImpl — narration TOC mapping', () {
    test('TC-WVDS-TOC-1 [Scenario]: a well-formed sections map maps straight '
        'through to onChapterTitles as {sectionHref: title}', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<Map<String, String>> future =
          dataSource.onChapterTitles.first;

      sendMessage('narrationToc', <String, dynamic>{
        'sections': <String, dynamic>{
          'OEBPS/ch1.xhtml': 'Chapter One',
          'OEBPS/ch2.xhtml': 'Chapter Two',
        },
      });

      await expectLater(
        future,
        completion(<String, String>{
          'OEBPS/ch1.xhtml': 'Chapter One',
          'OEBPS/ch2.xhtml': 'Chapter Two',
        }),
      );
    });

    test('TC-WVDS-TOC-2 [EG / Boundary]: non-string title values are filtered '
        'out — only string-valued entries survive; the map still emits (with '
        'just the valid entries)', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<Map<String, String>> future =
          dataSource.onChapterTitles.first;

      sendMessage('narrationToc', <String, dynamic>{
        'sections': <String, dynamic>{
          'OEBPS/ch1.xhtml': 'Chapter One',
          'OEBPS/ch2.xhtml': 42,
          'OEBPS/ch3.xhtml': null,
          'OEBPS/ch4.xhtml': <String, dynamic>{'nested': 'x'},
          'OEBPS/ch5.xhtml': 'Chapter Five',
        },
      });

      await expectLater(
        future,
        completion(<String, String>{
          'OEBPS/ch1.xhtml': 'Chapter One',
          'OEBPS/ch5.xhtml': 'Chapter Five',
        }),
      );
    });

    test(
      'TC-WVDS-TOC-3 [EG]: a payload missing the `sections` key is dropped — '
      'no event emitted, no throw; a subsequent well-formed push still lands',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final List<Map<String, String>> received = <Map<String, String>>[];
        dataSource.onChapterTitles.listen(received.add);

        // `data` is a Map but carries no `sections` key.
        sendMessage('narrationToc', <String, dynamic>{'other': 'x'});
        await Future<void>.delayed(Duration.zero);
        expect(received, isEmpty);

        sendMessage('narrationToc', <String, dynamic>{
          'sections': <String, dynamic>{'OEBPS/ch1.xhtml': 'One'},
        });
        await Future<void>.delayed(Duration.zero);
        expect(received, <Map<String, String>>[
          <String, String>{'OEBPS/ch1.xhtml': 'One'},
        ]);
      },
    );

    test('TC-WVDS-TOC-4 [EG]: a non-Map `data` payload (bare string) and a '
        'non-Map `sections` value are both dropped without throwing', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<Map<String, String>> received = <Map<String, String>>[];
      dataSource.onChapterTitles.listen(received.add);

      // `data` itself is not an object.
      expect(
        () => sendRawMessage('narrationToc', '"OEBPS/ch1.xhtml"'),
        returnsNormally,
      );
      // `sections` present but not an object.
      expect(
        () => sendMessage('narrationToc', <String, dynamic>{'sections': 7}),
        returnsNormally,
      );
      await Future<void>.delayed(Duration.zero);

      expect(received, isEmpty);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // `channelReady` route (bootstrap reorder) — the renderer's own
  // `communicationService`-up signal, replacing the retired WebView
  // `onPageFinished` hook (which fired too early / for `about:blank` on
  // iOS). `onReady` is broadcast (not a Completer) because a page reload
  // re-fires `channelReady` and the repository must re-bootstrap each time.
  // ──────────────────────────────────────────────────────────────────────
  group('ReaderWebViewDataSourceImpl — channelReady route', () {
    test('TC-WVDS-READY-1 [Scenario]: a `channelReady` message emits once on '
        'onReady', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<void> future = dataSource.onReady.first;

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
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        int readyCount = 0;
        dataSource.onReady.listen((void _) => readyCount++);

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
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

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
  group('ReaderWebViewDataSourceImpl.send — direct dispatch', () {
    test('TC-WVDS-SEND-1 [Scenario]: send calls runJavaScript immediately, '
        'with no `channelReady` gate — the data source no longer defers or '
        'buffers', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      dataSource.send(
        const ReaderWebMessageDto(route: 'setFontSize', data: 16),
      );

      expect(runJavaScriptCalls, <String>[
        'window.communicationService.receive("setFontSize", 16)',
      ]);
    });

    test('TC-WVDS-SEND-2 [Scenario]: multiple sends before any `channelReady` '
        'each call runJavaScript immediately, in call order — proving there '
        'is no buffer holding them back', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      dataSource.send(
        const ReaderWebMessageDto(route: 'setFontSize', data: 16),
      );
      dataSource.send(
        const ReaderWebMessageDto(route: 'setLineHeight', data: 1.5),
      );

      expect(runJavaScriptCalls, <String>[
        'window.communicationService.receive("setFontSize", 16)',
        'window.communicationService.receive("setLineHeight", 1.5)',
      ]);

      // A `channelReady` message afterwards must not replay/re-send
      // anything — there is no buffer left to flush.
      sendMessage('channelReady');
      expect(runJavaScriptCalls, hasLength(2));
    });

    test('TC-WVDS-SEND-3 [EG — null data]: a message with null data encodes '
        '`undefined`, not the literal string "null"', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      dataSource.send(const ReaderWebMessageDto(route: 'clearSelection'));

      expect(runJavaScriptCalls, <String>[
        'window.communicationService.receive("clearSelection", undefined)',
      ]);
    });
  });

  group('ReaderWebViewDataSourceImpl.captureViewportSnapshot', () {
    test('a platform with no native side has no picture', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      expect(await dataSource.captureViewportSnapshot(), isNull);
      verifyNever(
        () => mockSnapshotDataSource.takeSnapshot(
          webViewIdentifier: any(named: 'webViewIdentifier'),
        ),
      );
    });

    test('on iOS the picture is the one its WebView draws', () async {
      final MockWebKitWebViewController platform =
          MockWebKitWebViewController();
      when(() => platform.webViewIdentifier).thenReturn(7);
      when(() => mockController.platform).thenReturn(platform);
      final ui.Image picture = await createTestImage(cache: false);
      addTearDown(picture.dispose);
      when(
        () => mockSnapshotDataSource.takeSnapshot(webViewIdentifier: 7),
      ).thenAnswer((_) async => picture);
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      expect(await dataSource.captureViewportSnapshot(), same(picture));
    });

    test('on Android the picture is the one its WebView draws', () async {
      final MockAndroidWebViewController platform =
          MockAndroidWebViewController();
      when(() => platform.webViewIdentifier).thenReturn(8);
      when(() => mockController.platform).thenReturn(platform);
      final ui.Image picture = await createTestImage(cache: false);
      addTearDown(picture.dispose);
      when(
        () => mockSnapshotDataSource.takeSnapshot(webViewIdentifier: 8),
      ).thenAnswer((_) async => picture);
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      expect(await dataSource.captureViewportSnapshot(), same(picture));
    });

    test('a picture that could not be taken is null', () async {
      final MockAndroidWebViewController platform =
          MockAndroidWebViewController();
      when(() => platform.webViewIdentifier).thenReturn(9);
      when(() => mockController.platform).thenReturn(platform);
      when(
        () => mockSnapshotDataSource.takeSnapshot(webViewIdentifier: 9),
      ).thenAnswer((_) async => null);
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      expect(await dataSource.captureViewportSnapshot(), isNull);
    });

    test('a picture that lands after the reader closed is let go of', () async {
      final MockAndroidWebViewController platform =
          MockAndroidWebViewController();
      when(() => platform.webViewIdentifier).thenReturn(10);
      when(() => mockController.platform).thenReturn(platform);
      final Completer<ui.Image?> pictureCompleter = Completer<ui.Image?>();
      when(
        () => mockSnapshotDataSource.takeSnapshot(webViewIdentifier: 10),
      ).thenAnswer((_) => pictureCompleter.future);
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      final Future<ui.Image?> taking = dataSource.captureViewportSnapshot();
      await dataSource.dispose();
      final ui.Image picture = await createTestImage(cache: false);
      pictureCompleter.complete(picture);

      expect(await taking, isNull);
      expect(picture.clone, throwsStateError);
    });
  });

  group('ReaderWebViewDataSourceImpl.captureNearbyPage', () {
    const int webViewIdentifier = 11;
    late ReaderWebViewDataSourceImpl dataSource;

    /// The pictures the WebView is asked for and has not taken yet, in order.
    late List<Completer<ui.Image?>> pictures;

    setUp(() {
      final MockAndroidWebViewController platform =
          MockAndroidWebViewController();
      when(() => platform.webViewIdentifier).thenReturn(webViewIdentifier);
      when(() => mockController.platform).thenReturn(platform);
      pictures = <Completer<ui.Image?>>[];
      when(
        () => mockSnapshotDataSource.takeSnapshot(
          webViewIdentifier: webViewIdentifier,
        ),
      ).thenAnswer((_) {
        final Completer<ui.Image?> picture = Completer<ui.Image?>();
        pictures.add(picture);
        return picture.future;
      });
      dataSource = buildDataSource();
    });

    Future<ui.Image> buildPicture() async {
      final ui.Image picture = await createTestImage(cache: false);
      addTearDown(picture.dispose);
      return picture;
    }

    String showCall(String requestId, int pageOffset) =>
        'window.communicationService.receive("showNearbyPage", '
        '{"requestId":"$requestId","pageOffset":$pageOffset})';

    String hideCall(String requestId) =>
        'window.communicationService.receive("hideNearbyPage", '
        '{"requestId":"$requestId"})';

    void answerShown(String requestId) {
      sendMessage('nearbyPageShown', <String, dynamic>{
        'requestId': requestId,
        'sectionCfi': 'epubcfi(/6/8)',
        'chapterCurrentPage': 2,
      });
    }

    void answerMissing(String requestId) {
      sendMessage('nearbyPageShown', <String, dynamic>{
        'requestId': requestId,
        'sectionCfi': null,
        'chapterCurrentPage': null,
      });
    }

    void answerHidden(String requestId) {
      sendMessage('nearbyPageHidden', <String, dynamic>{
        'requestId': requestId,
      });
    }

    test('the page is shown, photographed and put away, in that order, and '
        'answered only once the page in view is back', () async {
      NearbyPagePictureEntity? page;
      bool isDone = false;
      Future<void> capture() async {
        page = await dataSource.captureNearbyPage(-2);
        isDone = true;
      }

      unawaited(capture());
      await pumpEventQueue();
      expect(runJavaScriptCalls, <String>[showCall('1', -2)]);
      expect(pictures, isEmpty);

      answerShown('1');
      await pumpEventQueue();
      expect(pictures, hasLength(1));
      expect(runJavaScriptCalls, hasLength(1));

      final ui.Image picture = await buildPicture();
      pictures.single.complete(picture);
      await pumpEventQueue();
      expect(runJavaScriptCalls, <String>[showCall('1', -2), hideCall('2')]);
      expect(isDone, isFalse);

      answerHidden('2');
      await pumpEventQueue();
      expect(isDone, isTrue);
      expect(page!.sectionCfi, 'epubcfi(/6/8)');
      expect(page!.chapterCurrentPage, 2);
      expect(page!.picture, same(picture));
    });

    test('with no page to show there is no picture and nothing to put '
        'away', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();
      answerMissing('1');

      expect(await page, isNull);
      expect(pictures, isEmpty);
      expect(runJavaScriptCalls, <String>[showCall('1', 1)]);
    });

    test('a page that could not be photographed is put away all the '
        'same', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();
      answerShown('1');
      await pumpEventQueue();
      pictures.single.complete(null);
      await pumpEventQueue();
      answerHidden('2');

      expect(await page, isNull);
      expect(runJavaScriptCalls.last, hideCall('2'));
    });

    test('a reply to another request, or one that names none, answers '
        'nothing', () async {
      bool isDone = false;
      Future<void> capture() async {
        await dataSource.captureNearbyPage(1);
        isDone = true;
      }

      unawaited(capture());
      await pumpEventQueue();

      answerShown('9');
      sendMessage('nearbyPageShown');
      sendMessage('nearbyPageShown', <String, dynamic>{});
      await pumpEventQueue();

      expect(isDone, isFalse);
      expect(pictures, isEmpty);
    });

    test('asked for twice at once, the second page is shown after the first is '
        'put away', () async {
      final Future<NearbyPagePictureEntity?> first = dataSource
          .captureNearbyPage(1);
      final Future<NearbyPagePictureEntity?> second = dataSource
          .captureNearbyPage(2);
      await pumpEventQueue();
      expect(runJavaScriptCalls, <String>[showCall('1', 1)]);

      answerMissing('1');
      expect(await first, isNull);
      await pumpEventQueue();
      expect(runJavaScriptCalls.last, showCall('2', 2));
      answerMissing('2');
      expect(await second, isNull);
    });

    test('a picture of the page in view calls off a page not shown yet, and is '
        'taken once that has ended', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();

      final Future<ui.Image?> viewport = dataSource.captureViewportSnapshot();
      await pumpEventQueue();
      expect(runJavaScriptCalls, <String>[showCall('1', 1), hideCall('2')]);
      expect(pictures, isEmpty);

      answerMissing('1');
      answerHidden('2');
      expect(await page, isNull);
      await pumpEventQueue();
      expect(pictures, hasLength(1));
      final ui.Image picture = await buildPicture();
      pictures.single.complete(picture);
      expect(await viewport, same(picture));
    });

    test('a page called off that was shown all the same is put away without a '
        'picture', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();
      final Future<ui.Image?> viewport = dataSource.captureViewportSnapshot();
      await pumpEventQueue();

      answerShown('1');
      answerHidden('2');
      await pumpEventQueue();
      expect(pictures, isEmpty);
      expect(runJavaScriptCalls.last, hideCall('3'));

      answerHidden('3');
      expect(await page, isNull);
      await pumpEventQueue();
      pictures.single.complete(null);
      expect(await viewport, isNull);
    });

    test('a page already shown is not called off: the picture of the page in '
        'view waits for it', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();
      answerShown('1');
      await pumpEventQueue();

      final Future<ui.Image?> viewport = dataSource.captureViewportSnapshot();
      await pumpEventQueue();
      expect(runJavaScriptCalls, hasLength(1));
      expect(pictures, hasLength(1));

      pictures.first.complete(await buildPicture());
      await pumpEventQueue();
      answerHidden('2');
      expect(await page, isNotNull);
      await pumpEventQueue();
      expect(pictures, hasLength(2));
      pictures.last.complete(null);
      expect(await viewport, isNull);
    });

    for (final bool isPictureFailing in <bool>[false, true]) {
      test(
        'the app leaving puts the page away at once, and a late '
        '${isPictureFailing ? 'failure is dropped' : 'picture is released'}',
        () async {
          final Future<NearbyPagePictureEntity?> page = dataSource
              .captureNearbyPage(1);
          await pumpEventQueue();
          answerShown('1');
          await pumpEventQueue();

          final TestWidgetsFlutterBinding binding =
              TestWidgetsFlutterBinding.instance;
          addTearDown(binding.resetInternalState);
          <AppLifecycleState>[
            AppLifecycleState.inactive,
            AppLifecycleState.hidden,
            AppLifecycleState.paused,
            AppLifecycleState.hidden,
          ].forEach(binding.handleAppLifecycleStateChanged);
          await pumpEventQueue();
          expect(runJavaScriptCalls.last, hideCall('2'));
          answerHidden('2');
          expect(await page, isNull);

          final ui.Image picture = await buildPicture();
          final ui.Image latePicture = picture.clone();
          if (isPictureFailing) {
            pictures.single.completeError(StateError('gone'));
          } else {
            pictures.single.complete(latePicture);
          }
          await pumpEventQueue();
          if (isPictureFailing) {
            latePicture.dispose();
          } else {
            expect(latePicture.clone, throwsStateError);
          }
        },
      );
    }

    test('the app having left before the page is shown puts it away without '
        'a picture', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();
      final TestWidgetsFlutterBinding binding =
          TestWidgetsFlutterBinding.instance;
      addTearDown(binding.resetInternalState);
      <AppLifecycleState>[
        AppLifecycleState.inactive,
        AppLifecycleState.hidden,
      ].forEach(binding.handleAppLifecycleStateChanged);

      answerShown('1');
      await pumpEventQueue();
      expect(runJavaScriptCalls.last, hideCall('2'));
      answerHidden('2');

      expect(await page, isNull);
      expect(pictures, isEmpty);
    });

    test('a picture that fails puts the page away and tells of the '
        'failure', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      final Future<void> failure = expectLater(page, throwsStateError);
      await pumpEventQueue();
      answerShown('1');
      await pumpEventQueue();
      pictures.single.completeError(StateError('gone'));
      await pumpEventQueue();
      expect(runJavaScriptCalls.last, hideCall('2'));
      answerHidden('2');
      await failure;
    });

    test('the page reloading before it answers ends the request', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();

      sendMessage('channelReady');

      expect(await page, isNull);
    });

    test('the reader closing before the page is shown ends the '
        'request', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();

      await dataSource.dispose();

      expect(await page, isNull);
      expect(await dataSource.captureNearbyPage(1), isNull);
      expect(runJavaScriptCalls, hasLength(1));
    });

    test('the reader closing while the page is put away lets go of the '
        'picture', () async {
      final Future<NearbyPagePictureEntity?> page = dataSource
          .captureNearbyPage(1);
      await pumpEventQueue();
      answerShown('1');
      await pumpEventQueue();
      final ui.Image picture = await createTestImage(cache: false);
      pictures.single.complete(picture);
      await pumpEventQueue();

      await dataSource.dispose();

      expect(await page, isNull);
      expect(picture.clone, throwsStateError);
    });
  });

  test('what the page tells of is passed on at once, in its order, and asks '
      'the WebView nothing', () async {
    final MockAndroidWebViewController platform =
        MockAndroidWebViewController();
    when(() => platform.webViewIdentifier).thenReturn(5);
    when(() => mockController.platform).thenReturn(platform);
    final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
    final List<String> received = <String>[];
    final List<StreamSubscription<dynamic>> subs =
        <StreamSubscription<dynamic>>[
          dataSource.onNavigationLanded.listen(received.add),
          dataSource.onJumpEnded.listen((_) => received.add('jumpEnded')),
          dataSource.onLayoutSettled.listen(
            (_) => received.add('layoutSettled'),
          ),
          dataSource.onPageMarksRepainted.listen(
            (_) => received.add('pageMarksRepainted'),
          ),
        ];

    sendMessage('navigationLanded', <String, dynamic>{'cfi': 'x'});
    sendMessage('jumpEnded');
    sendMessage('layoutSettled');
    sendMessage('pageMarksRepainted');
    await pumpEventQueue();

    expect(received, <String>[
      'x',
      'jumpEnded',
      'layoutSettled',
      'pageMarksRepainted',
    ]);
    verifyZeroInteractions(mockSnapshotDataSource);
    for (final StreamSubscription<dynamic> sub in subs) {
      await sub.cancel();
    }
  });

  group('ReaderWebViewDataSourceImpl — layoutSettled route', () {
    // The consumer half of a bridge string whose producer lives in
    // `renderer/src/reading-position/ReadingPositionService.ts` (pinned in `renderer/test/app/ReaderRoutes.test.ts` by TC-RA-LS-01). Both ends
    // spell it independently, so a rename on either side compiles cleanly and
    // fails only at runtime, silently disabling every post-resize cache
    // reseed — the failure this pair exists to convert into a red test.
    test('TC-WVDS-LS-1 [Scenario]: a `layoutSettled` message emits on '
        'onLayoutSettled', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      final Future<void> received = dataSource.onLayoutSettled.first;
      sendMessage('layoutSettled');

      await expectLater(received, completes);
    });

    test('TC-WVDS-LS-2 [Mutation]: an unrelated message does NOT emit on '
        'onLayoutSettled — the route is keyed on the string, not on "some '
        'message arrived"', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      bool emitted = false;
      final StreamSubscription<void> sub = dataSource.onLayoutSettled.listen(
        (void _) => emitted = true,
      );
      sendMessage('loadDone');
      await Future<void>.delayed(Duration.zero);

      expect(emitted, isFalse);
      await sub.cancel();
    });
  });

  test('TC-WVDS-PMR-1 [Scenario]: a `pageMarksRepainted` message emits on '
      'onPageMarksRepainted and on no other repaint stream', () async {
    final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
    final List<String> emitted = <String>[];
    dataSource.onPageMarksRepainted.listen((void _) => emitted.add('marks'));
    dataSource.onLayoutSettled.listen((void _) => emitted.add('layout'));

    sendMessage('pageMarksRepainted');
    await pumpEventQueue();

    expect(emitted, <String>['marks']);
  });

  // ──────────────────────────────────────────────────────────────────────
  // Payload-less routes — the renderer signals only that something
  // happened; the Dart side reads its own state for the rest. Each is a
  // one-line `_routeHandlers` entry, so the whole failure space is "is this
  // route string wired to this controller".
  //
  // Technique: equivalence partitioning (one case per route) + a shared
  // mutation pin (`TC-WVDS-SIG-7`) proving the dispatch is keyed on the
  // route string rather than on "a message arrived".
  // ──────────────────────────────────────────────────────────────────────
  // ──────────────────────────────────────────────────────────────────────
  // `chapterLoadFailed` — the cause the reader server put in its refusal,
  // handed back by the renderer once the refused entry was a chapter.
  //
  // Technique: equivalence partitioning over the cause (one case per member,
  // each sent as the literal string the renderer sends) plus the
  // error-guessing partition of a cause this build does not know.
  // ──────────────────────────────────────────────────────────────────────
  group('ReaderWebViewDataSourceImpl — chapterLoadFailed', () {
    const Map<String, ReaderChapterLoadFailureCause> causeOfCode =
        <String, ReaderChapterLoadFailureCause>{
          'tooLarge': ReaderChapterLoadFailureCause.tooLarge,
          'unsupportedCompression':
              ReaderChapterLoadFailureCause.unsupportedCompression,
          'damaged': ReaderChapterLoadFailureCause.damaged,
          'unreadable': ReaderChapterLoadFailureCause.unreadable,
        };

    test('TC-WVDS-CLF-0 [Census]: the cases below cover every cause', () {
      expect(
        causeOfCode.values.toSet(),
        ReaderChapterLoadFailureCause.values.toSet(),
      );
    });

    for (final MapEntry<String, ReaderChapterLoadFailureCause> entry
        in causeOfCode.entries) {
      test('TC-WVDS-CLF-1 [EP]: cause "${entry.key}" emits '
          '${entry.value}', () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<ReaderChapterLoadFailureCause> received =
            dataSource.onChapterLoadFailed.first;

        sendMessage('chapterLoadFailed', <String, dynamic>{'cause': entry.key});

        expect(await received, entry.value);
      });
    }

    test('TC-WVDS-CLF-2 [Error guessing]: a cause this build does not know, '
        'or none, emits nothing', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<ReaderChapterLoadFailureCause> emitted =
          <ReaderChapterLoadFailureCause>[];
      final StreamSubscription<ReaderChapterLoadFailureCause> sub = dataSource
          .onChapterLoadFailed
          .listen(emitted.add);

      sendMessage('chapterLoadFailed', <String, dynamic>{'cause': 'melted'});
      sendMessage('chapterLoadFailed', <String, dynamic>{});
      await Future<void>.delayed(Duration.zero);

      expect(emitted, isEmpty);
      await sub.cancel();
    });
  });

  group('ReaderWebViewDataSourceImpl — payload-less signal routes', () {
    test(
      'TC-WVDS-SIG-1 [EP]: `navigationFailed` emits on onNavigationFailed',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<void> received = dataSource.onNavigationFailed.first;

        sendMessage('navigationFailed');

        await expectLater(received, completes);
      },
    );

    test('TC-WVDS-SIG-9 [EP]: `linkJumpStarted` and `jumpEnded` each emit '
        'on their own stream', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<String> heard = <String>[];
      final List<StreamSubscription<void>> subs = <StreamSubscription<void>>[
        dataSource.onJumpStarted.listen((_) => heard.add('started')),
        dataSource.onJumpEnded.listen((_) => heard.add('ended')),
      ];

      sendMessage('linkJumpStarted');
      await pumpEventQueue();
      expect(heard, <String>['started']);

      sendMessage('jumpEnded');
      await pumpEventQueue();
      expect(heard, <String>['started', 'ended']);
      for (final StreamSubscription<void> sub in subs) {
        await sub.cancel();
      }
    });

    test('TC-WVDS-SIG-10 [EP]: a jump starts when the host tells of it, not '
        'when a message is sent', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      int startCount = 0;
      final StreamSubscription<void> sub = dataSource.onJumpStarted.listen(
        (_) => startCount++,
      );

      dataSource.send(const ReaderWebMessageDto(route: 'goto', data: 'a'));
      await pumpEventQueue();
      expect(startCount, 0);

      dataSource.notifyJumpStarted();
      await pumpEventQueue();
      expect(startCount, 1);
      await sub.cancel();
    });

    test('TC-WVDS-SIG-11 [Boundary]: telling of a jump after dispose does '
        'nothing', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      await dataSource.dispose();

      expect(dataSource.notifyJumpStarted, returnsNormally);
    });

    test('TC-WVDS-SIG-4 [EP]: `onSelectionDismissed` emits on '
        'onSelectionDismissed', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<void> received = dataSource.onSelectionDismissed.first;

      sendMessage('onSelectionDismissed');

      await expectLater(received, completes);
    });

    test('TC-WVDS-SIG-4a [EP]: `onTappedOutsideHighlights` emits on '
        'onTappedOutsideHighlights', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<void> received = dataSource.onTappedOutsideHighlights.first;

      sendMessage('onTappedOutsideHighlights');

      await expectLater(received, completes);
    });

    test('TC-WVDS-SIG-4b [EP]: `onLookupDismissRequested` emits on '
        'onLookupDismissRequested', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<void> received = dataSource.onLookupDismissRequested.first;

      sendMessage('onLookupDismissRequested');

      await expectLater(received, completes);
    });

    test(
      'TC-WVDS-SIG-4c [EP]: `onSearchFailed` emits on searchFailed',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<void> received = dataSource.onSearchFailed.first;

        sendMessage('searchFailed');

        await expectLater(received, completes);
      },
    );

    // Payload-less BY CONTRACT (privacy F-1): the renderer never forwards
    // EPUB text on this route, so a payload — if one ever appeared — must
    // still produce a bare signal and nothing else.
    test('TC-WVDS-SIG-5 [EP]: `onReadingAidError` emits on onReadingAidError '
        'and carries no payload', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<void> received = dataSource.onReadingAidError.first;

      sendMessage('onReadingAidError', <String, dynamic>{
        'surface': 'should be ignored',
      });

      await expectLater(received, completes);
    });

    // Mutation pin for the whole dispatch map: an UNREGISTERED route is a
    // silent no-op (the map lookup's `?.call`), and it must not spill onto
    // any other route's controller. Deleting a route's entry, or replacing
    // the lookup with a catch-all, turns this red.
    test('TC-WVDS-SIG-7 [Mutation sensitivity]: an unregistered route is a '
        'silent no-op — it neither throws nor emits on any stream', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<Object?> emitted = <Object?>[];
      final List<StreamSubscription<dynamic>> subs =
          <StreamSubscription<dynamic>>[
            dataSource.onReady.listen(emitted.add),
            dataSource.onNavigationFailed.listen(emitted.add),
            dataSource.onSelectionDismissed.listen(emitted.add),
            dataSource.onLookupDismissRequested.listen(emitted.add),
            dataSource.onReadingAidError.listen(emitted.add),
            dataSource.onLayoutSettled.listen(emitted.add),
            dataSource.onPageMarksRepainted.listen(emitted.add),
          ];

      expect(
        () => sendMessage('someRouteTheRendererNeverRegistered'),
        returnsNormally,
      );
      await pumpEventQueue();

      expect(emitted, isEmpty);
      for (final StreamSubscription<dynamic> sub in subs) {
        await sub.cancel();
      }
    });

    // The `data['route'] is String` guard: a message whose envelope carries
    // no route (or a non-string one) is dropped before any dispatch, without
    // throwing on the missing key.
    test('TC-WVDS-SIG-8 [EG]: a message whose `route` is absent or non-string '
        'is dropped without throwing', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<Object?> emitted = <Object?>[];
      final StreamSubscription<void> sub = dataSource.onReady.listen(
        emitted.add,
      );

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
  // Structured routes — each maps a JSON object onto a typed domain entity
  // and drops a payload that is not a JSON object. Two axes per route: the
  // well-formed mapping, and the guard that keeps a malformed renderer
  // payload from throwing inside the platform channel callback (where
  // nothing would catch it).
  //
  // Technique: equivalence partitioning (well-formed / malformed) +
  // boundary value analysis on the optional keys + FMEA-lite on the
  // renderer-sends-garbage failure mode.
  // ──────────────────────────────────────────────────────────────────────
  group('ReaderWebViewDataSourceImpl — structured route mapping', () {
    test('TC-WVDS-MAP-1 [Scenario]: `setState` maps the renderer frame onto '
        'onSetState', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<ReaderSetStateEntity> received = dataSource.onSetState.first;

      sendMessage('setState', <String, dynamic>{
        'breadcrumb': 'Chapter 1',
        'chapterIdentifier': 'ch1.xhtml',
        'startCfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        'chapterCurrentPage': 2,
        'chapterTotalPage': 9,
        'atStart': false,
        'atEnd': true,
        'actualColumnCount': 2,
        'canSpread': true,
        'bookFraction': 0.25,
      });

      final ReaderSetStateEntity data = await received;
      expect(data.breadcrumb, 'Chapter 1');
      expect(data.chapterIdentifier, 'ch1.xhtml');
      expect(
        data.startCfi,
        const EpubCfi(
          cfiString: 'epubcfi(/6/4[chap01]!/4/2/1:0)',
          chapterIdRef: 'chap01',
        ),
      );
      expect(data.chapterCurrentPage, 2);
      expect(data.chapterTotalPage, 9);
      expect(data.atStart, isFalse);
      expect(data.atEnd, isTrue);
      expect(data.actualColumnCount, 2);
      expect(data.canSpread, isTrue);
      expect(data.bookFraction, 0.25);
    });

    // Boundary: the renderer's minimal frame. Every optional key absent —
    // the DTO defaults (atStart/atEnd false, one column) must apply rather
    // than the event being dropped.
    test('TC-WVDS-MAP-2 [Boundary]: a `setState` frame with every optional key '
        'absent still emits, with the documented defaults', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<ReaderSetStateEntity> received = dataSource.onSetState.first;

      sendMessage('setState', <String, dynamic>{});

      final ReaderSetStateEntity data = await received;
      expect(data.atStart, isFalse);
      expect(data.atEnd, isFalse);
      expect(data.actualColumnCount, 1);
      expect(data.startCfi, isNull);
      expect(data.bookFraction, isNull);
    });

    test(
      'TC-WVDS-MAP-3 [EG]: a non-object `setState` payload is dropped without '
      'throwing',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final List<ReaderSetStateEntity> received = <ReaderSetStateEntity>[];
        final StreamSubscription<ReaderSetStateEntity> sub = dataSource
            .onSetState
            .listen(received.add);

        expect(
          () => sendRawMessage('setState', '"not-an-object"'),
          returnsNormally,
        );
        await pumpEventQueue();

        expect(received, isEmpty);
        await sub.cancel();
      },
    );

    test(
      'TC-WVDS-MAP-4 [Scenario]: `navigationLanded` emits the confirmed CFI',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<String> received = dataSource.onNavigationLanded.first;

        sendMessage('navigationLanded', <String, dynamic>{
          'cfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        });

        expect(await received, 'epubcfi(/6/4[chap01]!/4/2/1:0)');
      },
    );

    // The inner null guard: a frame with no `cfi` is dropped rather than
    // emitting an empty destination that would clear a fresher cached frame.
    test(
      'TC-WVDS-MAP-5 [EG]: a `navigationLanded` frame with no `cfi` is dropped, '
      'and a later well-formed one still lands',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final List<String> received = <String>[];
        final StreamSubscription<String> sub = dataSource.onNavigationLanded
            .listen(received.add);

        sendMessage('navigationLanded', <String, dynamic>{'cfi': null});
        await pumpEventQueue();
        expect(received, isEmpty);

        sendMessage('navigationLanded', <String, dynamic>{'cfi': 'x'});
        await pumpEventQueue();
        expect(received, <String>['x']);
        await sub.cancel();
      },
    );

    test(
      'TC-WVDS-MAP-7 [Scenario]: `setSearchResultList` maps each wire entry '
      "onto the domain list, renaming the wire's `cfi` to `destination`",
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<List<ReaderSearchResultEntity>> received =
            dataSource.onSetSearchResultList.first;

        sendMessage('setSearchResultList', <String, dynamic>{
          'searchResultList': <Map<String, dynamic>>[
            <String, dynamic>{
              'cfi': 'cfi-1',
              'excerpt': 'first',
              'targetIndex': 3,
            },
            <String, dynamic>{'cfi': 'cfi-2', 'excerpt': 'second'},
          ],
        });

        expect(await received, const <ReaderSearchResultEntity>[
          ReaderSearchResultEntity(
            destination: 'cfi-1',
            excerpt: 'first',
            targetIndex: 3,
          ),
          ReaderSearchResultEntity(destination: 'cfi-2', excerpt: 'second'),
        ]);
      },
    );

    // Boundary: a search that matched nothing emits an EMPTY list, not
    // nothing — the UI needs the "0 results" frame to leave its spinner.
    test('TC-WVDS-MAP-8 [Boundary]: an empty `searchResultList` emits an empty '
        'list rather than being dropped', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<List<ReaderSearchResultEntity>> received =
          dataSource.onSetSearchResultList.first;

      sendMessage('setSearchResultList', <String, dynamic>{
        'searchResultList': <Map<String, dynamic>>[],
      });

      expect(await received, isEmpty);
    });

    test(
      'TC-WVDS-MAP-9 [Scenario]: `imageClick` emits the tapped image src',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<String> received = dataSource.onImageClick.first;

        sendMessage('imageClick', <String, dynamic>{'src': 'images/cover.jpg'});

        expect(await received, 'images/cover.jpg');
      },
    );

    test('TC-WVDS-MAP-10 [EG]: an `imageClick` with no `src` is dropped, and a '
        'later well-formed one still lands', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<String> received = <String>[];
      final StreamSubscription<String> sub = dataSource.onImageClick.listen(
        received.add,
      );

      sendMessage('imageClick', <String, dynamic>{'src': null});
      await pumpEventQueue();
      expect(received, isEmpty);

      sendMessage('imageClick', <String, dynamic>{'src': 'a.png'});
      await pumpEventQueue();
      expect(received, <String>['a.png']);
      await sub.cancel();
    });

    test('TC-WVDS-MAP-11 [Decision table]: `setWritingMode` emits the '
        'vertical-rl flag for both values', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<bool> received = <bool>[];
      final StreamSubscription<bool> sub = dataSource.onSetWritingMode.listen(
        received.add,
      );

      sendMessage('setWritingMode', <String, dynamic>{'isVerticalRl': true});
      sendMessage('setWritingMode', <String, dynamic>{'isVerticalRl': false});
      await pumpEventQueue();

      expect(received, <bool>[true, false]);
      await sub.cancel();
    });

    // Boundary: unlike the other routes' null guards, this one has a DEFAULT
    // — an absent flag means horizontal, and the event still emits. Deleting
    // the `?? false` would make the field nullable and fail to compile, so
    // this case is the behavioural half: absent must mean `false`, never
    // "drop the frame".
    test('TC-WVDS-MAP-12 [Boundary]: a `setWritingMode` with no `isVerticalRl` '
        'key emits false rather than dropping the event', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<bool> received = dataSource.onSetWritingMode.first;

      sendMessage('setWritingMode', <String, dynamic>{});

      expect(await received, isFalse);
    });

    test('TC-WVDS-MAP-13 [Scenario]: `onTextSelected` maps both CFIs and the '
        'selected text', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<ReaderTextSelectionEntity> received =
          dataSource.onTextSelected.first;

      sendMessage('onTextSelected', <String, dynamic>{
        'startCfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        'endCfi': 'epubcfi(/6/4[chap01]!/4/2/1:9)',
        'text': 'selected run',
      });

      final ReaderTextSelectionEntity selection = await received;
      expect(selection.startCfi.cfiString, 'epubcfi(/6/4[chap01]!/4/2/1:0)');
      expect(selection.endCfi.cfiString, 'epubcfi(/6/4[chap01]!/4/2/1:9)');
      expect(selection.text, 'selected run');
    });

    test(
      'TC-WVDS-MAP-14 [Scenario]: `onWordTapped` maps the tapped token, its '
      "anchor rect and the wire language tag onto the dictionary's locale",
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<ReaderWordTappedEntity> received =
            dataSource.onWordTapped.first;

        sendMessage('onWordTapped', <String, dynamic>{
          'surface': '猫',
          'cfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
          'lang': 'ja',
          'rect': <String, dynamic>{
            'x': 1.5,
            'y': 2.5,
            'width': 10.0,
            'height': 20.0,
          },
          'readingPerChar': <String>['ネコ'],
          'reading': 'ネコ',
          'runs': <Map<String, dynamic>>[
            <String, dynamic>{'text': '猫', 'reading': 'ねこ'},
          ],
        });

        final ReaderWordTappedEntity word = await received;
        expect(word.surface, '猫');
        expect(word.lang, ReaderWordLanguage.japanese);
        expect(word.rect.x, 1.5);
        expect(word.rect.height, 20.0);
        expect(word.readingPerChar, <String>['ネコ']);
        expect(word.reading, 'ネコ');
        expect(word.runs, const <ReaderRubyRunEntity>[
          ReaderRubyRunEntity(text: '猫', reading: 'ねこ'),
        ]);
      },
    );

    // Equivalence partition on the wire language tag: the DTO's ternary maps
    // 'ja' to the Japanese partition and everything else to the Chinese one,
    // so 'zh' is the other class this route can produce.
    test("TC-WVDS-MAP-15 [EP]: an `onWordTapped` tagged 'zh' resolves to the "
        'Chinese dictionary partition', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<ReaderWordTappedEntity> received =
          dataSource.onWordTapped.first;

      sendMessage('onWordTapped', <String, dynamic>{
        'surface': '貓',
        'cfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        'lang': 'zh',
        'rect': <String, dynamic>{
          'x': 0.0,
          'y': 0.0,
          'width': 1.0,
          'height': 1.0,
        },
      });

      expect((await received).lang, ReaderWordLanguage.chinese);
    });

    test(
      'TC-WVDS-MAP-16 [Scenario]: `onHighlightTapped` emits the highlight id',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final Future<String> received = dataSource.onHighlightTapped.first;

        sendMessage('onHighlightTapped', <String, dynamic>{'id': 'hl-1'});

        expect(await received, 'hl-1');
      },
    );

    test('TC-WVDS-MAP-17 [EG]: an `onHighlightTapped` with no `id` is dropped, '
        'and a later well-formed one still lands', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<String> received = <String>[];
      final StreamSubscription<String> sub = dataSource.onHighlightTapped
          .listen(received.add);

      sendMessage('onHighlightTapped', <String, dynamic>{'id': null});
      await pumpEventQueue();
      expect(received, isEmpty);

      sendMessage('onHighlightTapped', <String, dynamic>{'id': 'hl-2'});
      await pumpEventQueue();
      expect(received, <String>['hl-2']);
      await sub.cancel();
    });

    // `setBookScript`'s parser is a closed vocabulary with a default-deny
    // arm: only the two recognised wire strings unlock their scripts and
    // everything else — including an absent key — resolves to `unknown`,
    // which the Dart gate treats as the safe Hanyu-Pinyin path.
    //
    // Technique: decision table over the parser's arms, one case per arm.
    test('TC-WVDS-MAP-20 [Decision table]: `setBookScript` resolves each wire '
        'value to its script, defaulting unrecognised and absent values to '
        'unknown', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<ReaderBookScript> received = <ReaderBookScript>[];
      final StreamSubscription<ReaderBookScript> sub = dataSource
          .onSetBookScript
          .listen(received.add);

      sendMessage('setBookScript', <String, dynamic>{'script': 'hant'});
      sendMessage('setBookScript', <String, dynamic>{'script': 'hans'});
      sendMessage('setBookScript', <String, dynamic>{'script': 'latin'});
      sendMessage('setBookScript', <String, dynamic>{});
      await pumpEventQueue();

      expect(received, <ReaderBookScript>[
        ReaderBookScript.hant,
        ReaderBookScript.hans,
        ReaderBookScript.unknown,
        ReaderBookScript.unknown,
      ]);
      await sub.cancel();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // The reading order the read-aloud voices walk: projected onto its own
  // stream, a payload that is not an object dropped without throwing.
  // ──────────────────────────────────────────────────────────────────────
  group('ReaderWebViewDataSourceImpl — spine', () {
    test('[spine] passes every section on in spine order, each marked linear '
        'or not', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<ReaderSpineDto> future = dataSource.onReadAloudSpine.first;

      sendMessage('readAloudSpine', <String, dynamic>{
        'sections': <Map<String, dynamic>>[
          <String, dynamic>{'href': 'OPS/b.xhtml', 'isLinear': true},
          <String, dynamic>{'href': 'OPS/notes.xhtml', 'isLinear': false},
          <String, dynamic>{'href': 'OPS/a.xhtml', 'isLinear': true},
        ],
      });

      await expectLater(
        future,
        completion(
          const ReaderSpineDto(
            sections: <ReaderSpineSectionDto>[
              ReaderSpineSectionDto(href: 'OPS/b.xhtml', isLinear: true),
              ReaderSpineSectionDto(href: 'OPS/notes.xhtml', isLinear: false),
              ReaderSpineSectionDto(href: 'OPS/a.xhtml', isLinear: true),
            ],
          ),
        ),
      );
    });

    test('[spine] a payload that is not an object is dropped', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<ReaderSpineDto> received = <ReaderSpineDto>[];
      dataSource.onReadAloudSpine.listen(received.add);

      expect(
        () => sendRawMessage('readAloudSpine', '"OPS/a.xhtml"'),
        returnsNormally,
      );
      await Future<void>.delayed(Duration.zero);

      expect(received, isEmpty);
    });
  });

  group('ReaderWebViewDataSourceImpl — read-aloud sentence replies', () {
    const Map<String, dynamic> sentenceJson = <String, dynamic>{
      'text': '他問。',
      'startCfi': 'epubcfi(/6/4!/4/2/1:0)',
      'endCfi': 'epubcfi(/6/4!/4/2/1:3)',
    };
    const ReaderReadAloudSentenceDto sentence = ReaderReadAloudSentenceDto(
      text: '他問。',
      startCfi: 'epubcfi(/6/4!/4/2/1:0)',
      endCfi: 'epubcfi(/6/4!/4/2/1:3)',
    );

    test('[readAloudSentences] passes the decoded reply on', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<ReaderReadAloudSentencesDto> future = dataSource
          .onReadAloudSentences
          .first
          .timeout(_routeEventTimeout);

      sendMessage('readAloudSentences', <String, dynamic>{
        'requestId': 'r-1',
        'sentences': <Map<String, dynamic>>[sentenceJson],
        'readFromOffset': 2,
        'isSectionStart': false,
        'isSectionEnd': true,
      });

      await expectLater(
        future,
        completion(
          const ReaderReadAloudSentencesDto(
            requestId: 'r-1',
            sentences: <ReaderReadAloudSentenceDto>[sentence],
            readFromOffset: 2,
            isSectionStart: false,
            isSectionEnd: true,
          ),
        ),
      );
    });

    test('[readAloudSentenceBefore] passes the decoded reply on', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<ReaderReadAloudSentenceBeforeDto> future = dataSource
          .onReadAloudSentenceBefore
          .first
          .timeout(_routeEventTimeout);

      sendMessage('readAloudSentenceBefore', <String, dynamic>{
        'requestId': 'r-2',
        'sentence': sentenceJson,
        'isSectionStart': true,
      });

      await expectLater(
        future,
        completion(
          const ReaderReadAloudSentenceBeforeDto(
            requestId: 'r-2',
            sentence: sentence,
            isSectionStart: true,
          ),
        ),
      );
    });

    test('[readAloudSentencesFailed] passes the failed requestId on', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final Future<ReaderReadAloudSentencesFailedDto> future = dataSource
          .onReadAloudSentencesFailed
          .first
          .timeout(_routeEventTimeout);

      sendMessage('readAloudSentencesFailed', <String, dynamic>{
        'requestId': 'r-4',
      });

      await expectLater(
        future,
        completion(const ReaderReadAloudSentencesFailedDto(requestId: 'r-4')),
      );
    });

    for (final String route in <String>[
      'readAloudSentences',
      'readAloudSentenceBefore',
      'readAloudSentencesFailed',
    ]) {
      test('[$route] a payload that is not an object is dropped without '
          'throwing', () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        final List<Object> received = <Object>[];
        dataSource.onReadAloudSentences.listen(received.add);
        dataSource.onReadAloudSentenceBefore.listen(received.add);
        dataSource.onReadAloudSentencesFailed.listen(received.add);

        expect(() => sendRawMessage(route, '"r-1"'), returnsNormally);
        await Future<void>.delayed(Duration.zero);

        expect(received, isEmpty);
      });
    }
  });

  // ──────────────────────────────────────────────────────────────────────
  // `dispose()` — sink closure. TC-WVDS-READY-3 above pins the ORDER (the JS
  // channel is removed before any sink closes) and observes exactly ONE
  // controller through it (`onReady`, via the post-dispose add-after-close
  // throw). The others are unobserved there: a sink left open leaks a live
  // broadcast controller past teardown, and for `onTextSelected` /
  // `onSetBookScript` that is EPUB text still reachable after the reader
  // closed.
  //
  // Technique: a table over the data source's entire public stream surface,
  // asserted as one set so a single leaked sink names itself in the failure
  // message instead of hiding behind a passing sibling.
  // ──────────────────────────────────────────────────────────────────────
  group('ReaderWebViewDataSourceImpl.dispose — sink closure', () {
    test('TC-WVDS-DISPOSE-1 [FMEA]: dispose() closes EVERY message sink — none '
        'is left open past teardown', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

      // The whole public stream surface, one entry per controller closed
      // in `dispose()`.
      final Map<String, Stream<dynamic>> sinks = <String, Stream<dynamic>>{
        'onReady': dataSource.onReady,
        'onSetState': dataSource.onSetState,
        'onLayoutSettled': dataSource.onLayoutSettled,
        'onPageMarksRepainted': dataSource.onPageMarksRepainted,
        'onNavigationLanded': dataSource.onNavigationLanded,
        'onSetSearchResultList': dataSource.onSetSearchResultList,
        'onSearchFailed': dataSource.onSearchFailed,
        'onImageClick': dataSource.onImageClick,
        'onSetWritingMode': dataSource.onSetWritingMode,
        'onTextSelected': dataSource.onTextSelected,
        'onWordTapped': dataSource.onWordTapped,
        'onLookupDismissRequested': dataSource.onLookupDismissRequested,
        'onHighlightTapped': dataSource.onHighlightTapped,
        'onTappedOutsideHighlights': dataSource.onTappedOutsideHighlights,
        'onSelectionDismissed': dataSource.onSelectionDismissed,
        'onFootnoteClick': dataSource.onFootnoteClick,
        'onFootnoteContent': dataSource.onFootnoteContent,
        'onFootnoteContentFailed': dataSource.onFootnoteContentFailed,
        'onReadingAidError': dataSource.onReadingAidError,
        'onNavigationFailed': dataSource.onNavigationFailed,
        'onJumpStarted': dataSource.onJumpStarted,
        'onJumpEnded': dataSource.onJumpEnded,
        'onChapterLoadFailed': dataSource.onChapterLoadFailed,
        'onNarrationCurrentSection': dataSource.onNarrationCurrentSection,
        'onChapterTitles': dataSource.onChapterTitles,
        'onReadAloudSpine': dataSource.onReadAloudSpine,
        'onReadAloudPageTurns': dataSource.onReadAloudPageTurns,
        'onReadAloudSentences': dataSource.onReadAloudSentences,
        'onReadAloudSentenceBefore': dataSource.onReadAloudSentenceBefore,
        'onReadAloudSentencesFailed': dataSource.onReadAloudSentencesFailed,
        'onSetBookScript': dataSource.onSetBookScript,
      };

      // Every sink starts in the "still open" set and removes itself the
      // moment its done event lands, so whatever remains at the end names
      // the controller `dispose()` failed to close.
      final List<String> stillOpen = sinks.keys.toList();
      final List<StreamSubscription<dynamic>> subs =
          <StreamSubscription<dynamic>>[];
      for (final MapEntry<String, Stream<dynamic>> entry in sinks.entries) {
        subs.add(
          entry.value.listen(
            null,
            onDone: () {
              stillOpen.remove(entry.key);
            },
          ),
        );
      }

      await dataSource.dispose();
      await pumpEventQueue();

      expect(stillOpen, isEmpty);

      for (final StreamSubscription<dynamic> sub in subs) {
        await sub.cancel();
      }
    });

    // The sinks are closed only AFTER the awaited channel removal, so a
    // dispose() that never completes would leave them open — this pins that
    // the whole teardown actually settles, and that the two observable
    // halves agree: the channel is gone and a late message can no longer
    // reach a controller.
    test(
      'TC-WVDS-DISPOSE-2 [FMEA]: dispose() completes, having removed the JS '
      'channel, after which a late renderer message can reach no sink',
      () async {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();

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
  group('ReaderWebViewDataSourceImpl — logging-only routes', () {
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
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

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
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        expect(dataSource, isNotNull);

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
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

      sendMessage('infoLog', <String, dynamic>{});

      expect(logCapture.containsDebug('Renderer: '), isTrue);
    });

    test('TC-WVDS-LOG-4 [Decision table]: `reportError` with source, line and '
        'column builds the full `message at source:line:column` location', () {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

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
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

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
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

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
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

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
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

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
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        expect(dataSource, isNotNull);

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
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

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
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        expect(dataSource, isNotNull);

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
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

      sendMessage('reportError', <String, dynamic>{'source': 'index.js'});

      expect(
        findErrorPayloadOf(Level.error),
        'Unknown renderer error at index.js',
      );
    });

    // The `debugLog` route carries the renderer's own verbose tracing; the
    // receive-side breadcrumb is suppressed for it so a trace-heavy session
    // does not double every line. Every OTHER route keeps its breadcrumb.
    test(
      'TC-WVDS-LOG-9 [Decision table]: the receive breadcrumb is written for '
      'an ordinary route and suppressed for `debugLog`',
      () {
        final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
        expect(dataSource, isNotNull);

        sendMessage('navigationFailed');
        expect(
          logCapture.containsDebug('Reader: Receive - navigationFailed'),
          isTrue,
        );

        sendMessage('debugLog', <String, dynamic>{'message': 'trace'});
        expect(logCapture.containsDebug('Reader: Receive - debugLog'), isFalse);
      },
    );

    // The cause's decoder and the handler both see an unknown cause; only
    // the handler may log it, or one event reaches the breadcrumbs twice.
    test('TC-WVDS-LOG-10 [EG]: `chapterLoadFailed` naming no known cause logs '
        'one warning, without the cause it was sent', () {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      expect(dataSource, isNotNull);

      sendMessage('chapterLoadFailed', <String, dynamic>{'cause': 'melted'});

      expect(
        events.where((LogEvent event) => event.level == Level.warning),
        hasLength(1),
      );
      expect(
        logCapture.containsWarning(
          'Reader: a chapter load failure named no known cause',
        ),
        isTrue,
      );
      expect(logCapture.containsWarning('melted'), isFalse);
    });

    test('TC-WVDS-LOG-11 [EG]: `onWordTapped` naming no known language '
        'logs one warning and passes no word on', () async {
      final ReaderWebViewDataSourceImpl dataSource = buildDataSource();
      final List<ReaderWordTappedEntity> words = <ReaderWordTappedEntity>[];
      dataSource.onWordTapped.listen(words.add);

      sendMessage('onWordTapped', <String, dynamic>{
        'surface': 'zebra',
        'cfi': 'epubcfi(/6/4[chap01]!/4/2/1:0)',
        'lang': 'ko',
        'rect': <String, dynamic>{
          'x': 0.0,
          'y': 0.0,
          'width': 1.0,
          'height': 1.0,
        },
      });
      await Future<void>.delayed(Duration.zero);

      expect(words, isEmpty);
      expect(
        events.where((LogEvent event) => event.level == Level.warning),
        hasLength(1),
      );
      expect(
        logCapture.containsWarning(
          'Reader: a tapped word named no known language',
        ),
        isTrue,
      );
      expect(logCapture.containsWarning('zebra'), isFalse);
    });
  });
}
