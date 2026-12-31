import 'dart:async';

import 'package:fake_async/fake_async.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/features/column_layout/data/repositories/column_layout_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/features/formula/data/repositories/formula_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reader/data/repositories/reader_core_repository_impl.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_render_failed_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';
import 'package:novel_glide_renderer/src/features/wide_content/data/repositories/wide_content_repository_impl.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_platform_interface/webview_flutter_platform_interface.dart';

import '../../../../../helpers/common_fixtures.dart';
import '../../../../../helpers/log_capture.dart';
import '../../../../../helpers/reader_mocks.dart';

// ── Mock WebViewController ──────────────────────────────────────────────────

class MockWebViewController extends Mock implements WebViewController {}

// Fake (not a real construction) — constructing a real NavigationDelegate
// requires WebViewPlatform.instance to be set, which plain `flutter test`
// unit tests don't initialize. Fake's blanket noSuchMethod never touches the
// real constructor, so this is a safe mocktail fallback-value instance.
class _FakeNavigationDelegate extends Fake implements NavigationDelegate {}

// Real WebView platform-interface plumbing needs `WebViewPlatform.instance`
// registered before any real `NavigationDelegate(...)` can be constructed —
// `ReaderCoreRepositoryImpl.init` builds one for real (unlike the
// mockable `WebViewController` it.s attached to). `MockPlatformInterfaceMixin`
// (from package:plugin_platform_interface, the SAME escape hatch mocktail
// suggests) bypasses the anti-spoofing `PlatformInterface.verify` check;
// every setter NavigationDelegate.fromPlatform calls is a deliberate no-op
// via noSuchMethod — this test never exercises a real navigation event.
class _FakePlatformNavigationDelegate
    with MockPlatformInterfaceMixin
    implements PlatformNavigationDelegate {
  @override
  dynamic noSuchMethod(Invocation invocation) => Future<void>.value();
}

class _TestWebViewPlatform extends WebViewPlatform {
  @override
  PlatformNavigationDelegate createPlatformNavigationDelegate(
    PlatformNavigationDelegateCreationParams params,
  ) {
    return _FakePlatformNavigationDelegate();
  }
}

void main() {
  WebViewPlatform.instance = _TestWebViewPlatform();

  late MockWebViewController mockController;
  late MockBridgeWebViewDataSource mockDataSource;
  late MockReaderServerRepository mockServerRepository;

  setUp(() {
    mockController = MockWebViewController();
    mockDataSource = MockBridgeWebViewDataSource();
    mockServerRepository = MockReaderServerRepository();
  });

  setUpAll(() {
    registerFallbackValue(const BridgeMessageDto(route: 'test'));
    registerFallbackValue(Uri.parse('http://localhost:8080/fallback'));
    registerFallbackValue(_FakeNavigationDelegate());
  });

  ReaderCoreRepositoryImpl buildRepo() {
    return ReaderCoreRepositoryImpl(
      mockController,
      mockDataSource,
      mockServerRepository,
      // The real one, so the message it sends can be put in order with `main`.
      ColumnLayoutRepositoryImpl(mockDataSource),
      FormulaRepositoryImpl(mockDataSource),
      WideContentRepositoryImpl(mockDataSource),
    );
  }

  /// Has the renderer answer every load with a rendered book.
  void stubLoadedPage() {
    when(
      () => mockDataSource.loadPage(any()),
    ).thenAnswer((_) => mockDataSource.addMessage('loadDone'));
  }

  group('ReaderCoreRepositoryImpl', () {
    test('should be instantiable', () {
      expect(() => buildRepo(), returnsNormally);
    });

    group('init / reload (Phase D retry contract)', () {
      final Uri serverUri = Uri.parse('http://localhost:8080/book-1');

      setUp(() {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => serverUri);
        stubLoadedPage();
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
      });

      test('TC-RCWV-5 [Scenario]: init starts the server and loads the '
          'returned server URI', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo();

        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: 'no formula',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );

        verify(() => mockServerRepository.start('book-1')).called(1);
        verify(() => mockDataSource.loadPage(serverUri)).called(1);
      });

      // The navigation delegate is this file's only security control — the
      // origin allow-list standing between an EPUB's own (untrusted) markup
      // and where the WebView is allowed to go. The allow-list group below
      // reaches that callback through a capture helper, so nothing there
      // asserts the INSTALLATION itself; dropping the
      // `setNavigationDelegate(...)` call would surface only as a bare
      // "No element" from `.single`. This case pins the installation as a
      // behaviour: exactly one delegate is installed, and the object that was
      // installed actually gates (a foreign origin is refused, the server
      // origin is admitted) rather than merely existing.
      test('TC-RCWV-58 [Negative/FMEA]: init installs exactly one '
          'NavigationDelegate, and the installed delegate refuses a foreign '
          'origin while admitting the reader server origin', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo();

        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: 'no formula',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );

        final List<dynamic> captured = verify(
          () => mockController.setNavigationDelegate(captureAny()),
        ).captured;
        expect(
          captured,
          hasLength(1),
          reason: 'init must install exactly one NavigationDelegate',
        );

        final NavigationDelegate delegate =
            captured.single as NavigationDelegate;
        final NavigationRequestCallback? onRequest =
            delegate.onNavigationRequest;
        expect(
          onRequest,
          isNotNull,
          reason: 'the installed delegate must carry the origin allow-list',
        );

        final NavigationRequestCallback gate = onRequest!;
        expect(
          await gate(
            const NavigationRequest(
              url: 'https://example.com/tracker',
              isMainFrame: true,
            ),
          ),
          NavigationDecision.prevent,
        );
        expect(
          await gate(
            const NavigationRequest(
              url: 'http://localhost:8080/book-1/index.html',
              isMainFrame: true,
            ),
          ),
          NavigationDecision.navigate,
        );
      });

      // TC-RCWV-6 [Negative / FMEA]: reload() called before a completed
      // init() finds `_serverUri` still null — a lifecycle bug per the
      // production comment, surfaced as ReaderRenderFailedException (the
      // same exception a caller's retry already catches) rather than a
      // null-check crash.
      test('TC-RCWV-6 [Negative/FMEA]: reload() before init() throws '
          'ReaderRenderFailedException and never calls loadPage', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo();

        await expectLater(
          repo.reload(),
          throwsA(isA<ReaderRenderFailedException>()),
        );
        verifyNever(() => mockDataSource.loadPage(any()));
      });

      // TC-RCWV-7 [State Transition]: reload() after init() reuses the
      // SAME server URI captured at init — the server is not restarted
      // (its `start()` is not idempotent; re-calling it would strand the
      // loaded page's capability token per the production comment).
      test('TC-RCWV-7 [State Transition]: reload() after init() re-loads the '
          'SAME server URI without restarting the server', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: 'no formula',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );

        await repo.reload();

        verify(() => mockServerRepository.start(any())).called(1);
        verify(() => mockDataSource.loadPage(serverUri)).called(2);
      });
    });

    // ── Renderer `ready` handshake bootstrap ────────────────────────────────
    //
    // Replaces the retired `onPageFinished` origin gate: the WebView's
    // `onPageFinished` fired too early (and for the initial `about:blank` on
    // iOS), before the renderer's `communicationService` existed, causing a
    // fire-and-forget `runJavaScript` rejection to escalate to an uncaught
    // async error. The reorder instead subscribes to the page's `channelReady`
    // BEFORE calling `loadPage`, so the bootstrap `main` message is only ever
    // sent once the renderer itself announces it can receive.
    //
    // Technique: decision table (cfi vs pageIdentifier destination) +
    // FMEA (no bootstrap before the signal) + state transition
    // (subscribe-before-load ordering; broadcast re-fire across reload).
    // `mockDataSource` is the hand-written `_StreamlessMockProxy` fake
    // (`test/helpers/reader_mocks.dart`) backed by a REAL broadcast
    // `StreamController` for `channelReady` — pushing through
    // `mockDataSource.addMessage('channelReady')` exercises the repo's
    // actual subscription, not a stubbed return value.
    group('renderer ready handshake bootstrap', () {
      final Uri serverUri = Uri.parse('http://localhost:8080/book-1/tok3n');

      setUp(() {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => serverUri);
        when(() => mockDataSource.send(any())).thenReturn(null);
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
      });

      test('TC-RCWV-8 [Decision table]: pageIdentifier-only init — a `ready` '
          'emission sends `main` with {destination: pageIdentifier} exactly '
          'once', () async {
        stubLoadedPage();
        final ReaderCoreRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          pageIdentifier: 'p1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: 'no formula',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );

        mockDataSource.addMessage('channelReady');
        await pumpEventQueue();

        verify(
          () => mockDataSource.send(
            const BridgeMessageDto(
              route: 'main',
              data: <String, String?>{'destination': 'p1'},
            ),
          ),
        ).called(1);
      });

      test(
        'TC-RCWV-9 [Decision table]: cfi takes precedence over pageIdentifier '
        '— a `ready` emission sends `main` with {destination: cfi.cfiString}',
        () async {
          stubLoadedPage();
          final ReaderCoreRepositoryImpl repo = buildRepo();
          await repo.initialize(
            bookPath: 'book-1',
            pageIdentifier: 'p1',
            cfi: testCfi,
            spreadMode: ColumnLayoutSpreadModeEnum.single,
            formulaErrorText: 'no formula',
            openFormulaLabel: '放大方程式',
            openTableLabel: '放大表格',
          );

          mockDataSource.addMessage('channelReady');
          await pumpEventQueue();

          verify(
            () => mockDataSource.send(
              BridgeMessageDto(
                route: 'main',
                data: <String, String?>{'destination': testCfi.cfiString},
              ),
            ),
          ).called(1);
        },
      );

      test(
        'TC-RCWV-10 [Negative/FMEA]: no `main` is sent before `ready` fires',
        () async {
          stubLoadedPage();
          final ReaderCoreRepositoryImpl repo = buildRepo();

          await repo.initialize(
            bookPath: 'book-1',
            pageIdentifier: 'p1',
            spreadMode: ColumnLayoutSpreadModeEnum.single,
            formulaErrorText: 'no formula',
            openFormulaLabel: '放大方程式',
            openTableLabel: '放大表格',
          );

          verifyNever(() => mockDataSource.send(any()));
        },
      );

      // Mutation pin: subscribing to `channelReady` only AFTER the load leaves
      // nobody listening when the mock's `loadPage` answer sends it, so no
      // `main` goes out and this test fails.
      test(
        'TC-RCWV-11 [Mutation sensitivity]: the channelReady subscription is '
        'live BEFORE loadPage is called — never missing a ready signal that '
        'fires as soon as index.js runs',
        () async {
          when(() => mockDataSource.loadPage(any())).thenAnswer((_) {
            mockDataSource
              ..addMessage('channelReady')
              ..addMessage('loadDone');
          });
          final ReaderCoreRepositoryImpl repo = buildRepo();

          await repo.initialize(
            bookPath: 'book-1',
            pageIdentifier: 'p1',
            spreadMode: ColumnLayoutSpreadModeEnum.single,
            formulaErrorText: 'no formula',
            openFormulaLabel: '放大方程式',
            openTableLabel: '放大表格',
          );

          verify(
            () => mockDataSource.send(
              const BridgeMessageDto(
                route: 'main',
                data: <String, String?>{'destination': 'p1'},
              ),
            ),
          ).called(1);
        },
      );

      test('TC-RCWV-12 [State transition]: ready re-fires after a reload '
          '(broadcast, not a completer) — each emission re-sends main with '
          'the original destination', () async {
        stubLoadedPage();
        final ReaderCoreRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          pageIdentifier: 'p1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: 'no formula',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );

        mockDataSource.addMessage('channelReady');
        await repo.reload();
        mockDataSource.addMessage('channelReady');
        await pumpEventQueue();

        verify(
          () => mockDataSource.send(
            const BridgeMessageDto(
              route: 'main',
              data: <String, String?>{'destination': 'p1'},
            ),
          ),
        ).called(2);
      });

      // ── Spread-mode pre-render delivery (this round's contract) ──────────
      //
      // The initial spread mode used to ride the cubit's post-`loaded`
      // `_renderAndFinalize` (a `setSpreadMode` push after the WebView had
      // already rendered) — device testing showed that reflows the page and
      // races an immediate page turn. It now rides the SAME pre-render `ready`
      // handshake as `main`, but delivered BEFORE it: the renderer must cache
      // the spread column count before the book opens so the first section
      // lays out correctly. Captured at `init`, applied via the repo's own
      // `spreadMode` setter right before `main` is sent, on every `ready`
      // (including a `reload`'s re-fired `ready`).
      //
      // Technique: Scenario (ordering) + State transition (reload re-fire).
      // Mutation pin: swapping the order in `_onRendererReady` back to
      // `main`-then-`setSpreadMode`, or dropping the
      // `spreadMode = initialSpreadMode` assignment entirely, flips
      // TC-RCWV-13 red; making `_spreadMode` a one-shot (cleared after the
      // first `ready`) flips TC-RCWV-14 red.
      test(
        'TC-RCWV-13 [Scenario]: init(spreadMode: X) delivers `setSpreadMode` '
        'carrying X THEN `main` on the renderer `ready` signal — the '
        'resolved layout is cached before the book opens, not as a '
        'post-render reflow',
        () async {
          stubLoadedPage();
          final ReaderCoreRepositoryImpl repo = buildRepo();
          await repo.initialize(
            bookPath: 'book-1',
            pageIdentifier: 'p1',
            spreadMode: ColumnLayoutSpreadModeEnum.spread,
            formulaErrorText: 'no formula',
            openFormulaLabel: '放大方程式',
            openTableLabel: '放大表格',
          );

          mockDataSource.addMessage('channelReady');
          await pumpEventQueue();

          verifyInOrder(<void Function()>[
            () => mockDataSource.send(
              const BridgeMessageDto(
                route: 'setSpreadMode',
                data: <String, dynamic>{'mode': 'spread'},
              ),
            ),
            () => mockDataSource.send(
              const BridgeMessageDto(
                route: 'main',
                data: <String, String?>{'destination': 'p1'},
              ),
            ),
          ]);
        },
      );

      test('the app\'s texts for formulas and tables arrive before `main`, '
          'on the first load and again on a reload', () async {
        stubLoadedPage();
        final ReaderCoreRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: '無法顯示方程式',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );

        for (int load = 0; load < 2; load++) {
          mockDataSource.addMessage('channelReady');
          await pumpEventQueue();

          verifyInOrder(<void Function()>[
            () => mockDataSource.send(
              const BridgeMessageDto(
                route: 'setFormulaErrorText',
                data: '無法顯示方程式',
              ),
            ),
            () => mockDataSource.send(
              const BridgeMessageDto(
                route: 'setWideContentOpenLabels',
                data: <String, String>{'formula': '放大方程式', 'table': '放大表格'},
              ),
            ),
            () => mockDataSource.send(
              const BridgeMessageDto(
                route: 'main',
                data: <String, String?>{'destination': null},
              ),
            ),
          ]);
          await repo.reload();
        }
      });

      test('TC-RCWV-14 [State transition]: a reload() re-fires `ready` and '
          're-delivers BOTH `setSpreadMode` (with the ORIGINAL captured spread '
          'mode) and `main`, in the SAME setSpreadMode-before-main order as '
          'the initial bootstrap — the stored mode survives a fresh renderer '
          'bootstrap the same way `_destination` does', () async {
        stubLoadedPage();
        final ReaderCoreRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          pageIdentifier: 'p1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: 'no formula',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );

        mockDataSource.addMessage('channelReady');
        await pumpEventQueue();

        verifyInOrder(<void Function()>[
          () => mockDataSource.send(
            const BridgeMessageDto(
              route: 'setSpreadMode',
              data: <String, dynamic>{'mode': 'single'},
            ),
          ),
          () => mockDataSource.send(
            const BridgeMessageDto(
              route: 'main',
              data: <String, String?>{'destination': 'p1'},
            ),
          ),
        ]);

        // Isolate the reload's re-fired `ready` from the initial bootstrap
        // above so the second verifyInOrder below can't be satisfied by
        // reusing the first firing's already-consumed calls.
        clearInteractions(mockDataSource);

        await repo.reload();
        mockDataSource.addMessage('channelReady');
        await pumpEventQueue();

        verifyInOrder(<void Function()>[
          () => mockDataSource.send(
            const BridgeMessageDto(
              route: 'setSpreadMode',
              data: <String, dynamic>{'mode': 'single'},
            ),
          ),
          () => mockDataSource.send(
            const BridgeMessageDto(
              route: 'main',
              data: <String, String?>{'destination': 'p1'},
            ),
          ),
        ]);
      });
    });

    group('setReadingFile', () {
      const BridgeMessageDto zhuyinReady = BridgeMessageDto(
        route: 'setReadingData',
        data: <String, String>{'notation': 'taiwanZhuyin'},
      );

      setUp(() {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => Uri.parse('http://localhost:8080'));
        when(() => mockDataSource.send(any())).thenReturn(null);
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
        stubLoadedPage();
      });

      test('a file given before the page is ready is served at once and told '
          'to the page on each ready, before `main`', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo()
          ..setReadingFile(
            notation: ReadingAidNotationEnum.taiwanZhuyin,
            filePath: '/readings/zhuyin.gz',
          );
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: '',
          openFormulaLabel: 'Enlarge equation',
          openTableLabel: 'Enlarge table',
        );
        verify(
          () => mockServerRepository.setReadingFile(
            ReadingAidNotationEnum.taiwanZhuyin,
            '/readings/zhuyin.gz',
          ),
        ).called(1);
        verifyNever(() => mockDataSource.send(any()));

        for (int load = 0; load < 2; load += 1) {
          mockDataSource.addMessage('channelReady');
          await pumpEventQueue();
          verifyInOrder(<void Function()>[
            () => mockDataSource.send(zhuyinReady),
            () => mockDataSource.send(
              const BridgeMessageDto(
                route: 'main',
                data: <String, String?>{'destination': null},
              ),
            ),
          ]);
          clearInteractions(mockDataSource);
          await repo.reload();
          verifyNever(() => mockDataSource.send(any()));
        }
      });

      test('a file that arrives in an open book is told to the page at '
          'once', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: '',
          openFormulaLabel: 'Enlarge equation',
          openTableLabel: 'Enlarge table',
        );
        mockDataSource.addMessage('channelReady');
        await pumpEventQueue();
        verifyNever(() => mockDataSource.send(zhuyinReady));

        repo.setReadingFile(
          notation: ReadingAidNotationEnum.taiwanZhuyin,
          filePath: '/readings/zhuyin.gz',
        );

        verify(() => mockDataSource.send(zhuyinReady)).called(1);
      });
    });

    group('setWordListFile', () {
      const BridgeMessageDto wordListReady = BridgeMessageDto(
        route: 'setWordList',
        data: <String, String>{'script': 'hant'},
      );

      setUp(() {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => Uri.parse('http://localhost:8080'));
        when(() => mockDataSource.send(any())).thenReturn(null);
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
        stubLoadedPage();
      });

      Future<void> openBook(ReaderCoreRepositoryImpl repo) async {
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: '',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );
        mockDataSource.addMessage('channelReady');
        await pumpEventQueue();
      }

      test('a list given before the page is ready is served at once and told '
          'to the page when it is', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo()
          ..setWordListFile(
            wordList: ReadingAidWordListEnum.traditionalChinese,
            filePath: '/words/hant.tar',
          );
        verify(
          () => mockServerRepository.setWordListFile(
            ReadingAidWordListEnum.traditionalChinese,
            '/words/hant.tar',
          ),
        ).called(1);
        verifyNever(() => mockDataSource.send(wordListReady));

        await openBook(repo);

        verify(() => mockDataSource.send(wordListReady)).called(1);
      });

      test('a list that arrives in an open book is told to the page at '
          'once', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo();
        await openBook(repo);
        verifyNever(() => mockDataSource.send(wordListReady));

        repo.setWordListFile(
          wordList: ReadingAidWordListEnum.traditionalChinese,
          filePath: '/words/hant.tar',
        );

        verify(() => mockDataSource.send(wordListReady)).called(1);
      });
    });

    group('dispose', () {
      test('should dispose data source and stop server', () async {
        when(() => mockDataSource.dispose()).thenAnswer((_) async {});
        when(() => mockServerRepository.stop()).thenAnswer((_) async {});

        final ReaderCoreRepositoryImpl repo = buildRepo();

        await repo.dispose();

        verify(() => mockDataSource.dispose()).called(1);
        verify(() => mockServerRepository.stop()).called(1);
      });

      // The `_subscriptionSet` loop only has something to cancel once `init`
      // has registered the `channelReady` subscription — a `dispose()` on a repo
      // that never initialised walks an empty set and proves nothing about
      // teardown. The mock's count of open subscriptions is the observable: it
      // drops to zero only if each one was genuinely cancelled, so dropping `await subscription.cancel()` from production
      // turns this red.
      test(
        'TC-RCWV-15 [FMEA-lite]: dispose() after init() cancels the channelReady '
        'subscription before tearing the data source and server down',
        () async {
          when(
            () => mockServerRepository.start(any()),
          ).thenAnswer((_) async => Uri.parse('http://localhost:8080/book-1'));
          stubLoadedPage();
          when(
            () => mockController.setNavigationDelegate(any()),
          ).thenAnswer((_) async {});
          when(() => mockDataSource.dispose()).thenAnswer((_) async {});
          when(() => mockServerRepository.stop()).thenAnswer((_) async {});

          final ReaderCoreRepositoryImpl repo = buildRepo();
          await repo.initialize(
            bookPath: 'book-1',
            spreadMode: ColumnLayoutSpreadModeEnum.single,
            formulaErrorText: 'no formula',
            openFormulaLabel: '放大方程式',
            openTableLabel: '放大表格',
          );
          expect(mockDataSource.listenerCount, isPositive);

          await repo.dispose();

          expect(mockDataSource.listenerCount, isZero);
          verify(() => mockDataSource.dispose()).called(1);
          verify(() => mockServerRepository.stop()).called(1);
        },
      );

      // A `ready` that lands after teardown must reach nothing: the cancelled
      // subscription is the only thing standing between a late renderer signal
      // and a `send` on a disposed data source.
      test('TC-RCWV-16 [FMEA-lite]: a `ready` emitted AFTER dispose() sends no '
          'bootstrap message', () async {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => Uri.parse('http://localhost:8080/book-1'));
        stubLoadedPage();
        when(() => mockDataSource.send(any())).thenReturn(null);
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
        when(() => mockDataSource.dispose()).thenAnswer((_) async {});
        when(() => mockServerRepository.stop()).thenAnswer((_) async {});

        final ReaderCoreRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          pageIdentifier: 'p1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: 'no formula',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );
        await repo.dispose();

        mockDataSource.addMessage('channelReady');
        await pumpEventQueue();

        verifyNever(() => mockDataSource.send(any()));
      });
    });

    // ── Navigation allow-list (the WebView's origin gate) ───────────────────
    //
    // `init` installs a NavigationDelegate whose `onNavigationRequest` is the
    // only guard between the book's own (untrusted) markup and where the
    // WebView is allowed to go. The delegate object is captured off the
    // controller and its callback invoked directly — `NavigationDelegate`
    // keeps `onNavigationRequest` as a public final field, so no platform
    // event plumbing is needed.
    //
    // Technique: equivalence partitioning over the allow-list's three classes
    // (server origin · foliate's srcdoc iframes · everything else).
    group('navigation delegate allow-list', () {
      final Uri serverUri = Uri.parse('http://localhost:8080/book-1/tok3n');

      Future<NavigationRequestCallback> installDelegate() async {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => serverUri);
        stubLoadedPage();
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});

        final ReaderCoreRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ColumnLayoutSpreadModeEnum.single,
          formulaErrorText: 'no formula',
          openFormulaLabel: '放大方程式',
          openTableLabel: '放大表格',
        );

        final List<dynamic> captured = verify(
          () => mockController.setNavigationDelegate(captureAny()),
        ).captured;
        // Stated rather than left to `.single`'s bare "No element": an init
        // that installs no delegate is a missing security control, and the
        // failure must read as one.
        expect(
          captured,
          hasLength(1),
          reason: 'init must install exactly one NavigationDelegate',
        );
        final NavigationDelegate delegate =
            captured.single as NavigationDelegate;
        final NavigationRequestCallback? onRequest =
            delegate.onNavigationRequest;
        expect(onRequest, isNotNull);
        return onRequest!;
      }

      Future<NavigationDecision> decide(
        NavigationRequestCallback onRequest,
        String url,
      ) async {
        return onRequest(NavigationRequest(url: url, isMainFrame: true));
      }

      test(
        'TC-RCWV-17 [EP]: a same-origin URL under the reader server is allowed '
        '— the capability token in the loaded path must not narrow the '
        "WebView's own sub-page navigations",
        () async {
          final NavigationRequestCallback onRequest = await installDelegate();

          expect(
            await decide(
              onRequest,
              'http://localhost:8080/book-1/dict/ja.json',
            ),
            NavigationDecision.navigate,
          );
        },
      );

      test(
        'TC-RCWV-18 [EP]: `about:srcdoc` (foliate renders each section into a '
        'srcdoc iframe) is allowed',
        () async {
          final NavigationRequestCallback onRequest = await installDelegate();

          expect(
            await decide(onRequest, 'about:srcdoc'),
            NavigationDecision.navigate,
          );
        },
      );

      test('TC-RCWV-19 [EP]: a foreign origin is prevented — an EPUB is '
          'untrusted input and must not be able to steer the reader WebView off '
          'the local server', () async {
        final NavigationRequestCallback onRequest = await installDelegate();

        expect(
          await decide(onRequest, 'https://example.com/tracker'),
          NavigationDecision.prevent,
        );
      });

      // Boundary: same host, DIFFERENT port. `Uri.origin` carries the port, so
      // this sits just outside the allowed set — the case a scheme-or-host-only
      // comparison would wrongly admit.
      test(
        'TC-RCWV-20 [Boundary]: the same host on a different port is '
        'prevented — the origin, not the host, is the allow-list unit',
        () async {
          final NavigationRequestCallback onRequest = await installDelegate();

          expect(
            await decide(onRequest, 'http://localhost:9999/book-1/index.html'),
            NavigationDecision.prevent,
          );
        },
      );

      // `about:blank` is what the WebView shows before the first real load
      // (and what iOS navigates to on init); it is NOT on the allow-list, and
      // the delegate is only installed once the real server URI is known.
      test(
        'TC-RCWV-21 [Error guessing]: `about:blank` is prevented — only '
        '`about:srcdoc` is whitelisted, not the whole `about:` scheme',
        () async {
          final NavigationRequestCallback onRequest = await installDelegate();

          expect(
            await decide(onRequest, 'about:blank'),
            NavigationDecision.prevent,
          );
        },
      );
    });

    // ── How a render ends ───────────────────────────────────────────────────
    //
    // Technique: state transition over the render's outcome (done, failed, no
    // answer) and the retry, plus the boundary of the 20-second bound.
    group('render outcome', () {
      setUp(() {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => Uri.parse('http://localhost:8080/book-1'));
        when(() => mockDataSource.loadPage(any())).thenReturn(null);
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
      });

      Future<void> open(ReaderCoreRepositoryImpl repo) => repo.initialize(
        bookPath: 'book-1',
        spreadMode: ColumnLayoutSpreadModeEnum.single,
        formulaErrorText: 'no formula',
        openFormulaLabel: '放大方程式',
        openTableLabel: '放大表格',
      );

      test('TC-WVDS-1 [Scenario]: the opening is over at loadDone, not '
          'before', () async {
        bool isOpen = false;
        final Future<void> opening = open(
          buildRepo(),
        ).whenComplete(() => isOpen = true);
        await pumpEventQueue();
        expect(isOpen, isFalse);

        mockDataSource.addMessage('loadDone');

        await opening;
        expect(isOpen, isTrue);
      });

      test('TC-WVDS-2 [FMEA]: loadFailed fails the opening with '
          'ReaderRenderFailedException', () async {
        final Future<void> failure = expectLater(
          open(buildRepo()),
          throwsA(isA<ReaderRenderFailedException>()),
        );
        await pumpEventQueue();

        mockDataSource.addMessage('loadFailed');

        await failure;
      });

      test('TC-WVDS-3 [State Transition]: a retry waits for its own loadDone, '
          'not for the outcome of the failed opening', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo();
        final Future<void> failure = expectLater(
          open(repo),
          throwsA(isA<ReaderRenderFailedException>()),
        );
        await pumpEventQueue();
        mockDataSource.addMessage('loadFailed');
        await failure;

        bool isLoaded = false;
        final Future<void> retry = repo.reload().whenComplete(
          () => isLoaded = true,
        );
        await pumpEventQueue();
        expect(isLoaded, isFalse);
        mockDataSource.addMessage('loadDone');

        await retry;
        expect(isLoaded, isTrue);
      });

      test('TC-WVDS-4 [FMEA]: a late loadDone after the opening failed is '
          'dropped, and does not leak into the retry', () async {
        final ReaderCoreRepositoryImpl repo = buildRepo();
        final Future<void> failure = expectLater(
          open(repo),
          throwsA(isA<ReaderRenderFailedException>()),
        );
        await pumpEventQueue();
        mockDataSource.addMessage('loadFailed');
        await failure;

        // An uncaught "Future already completed" here would fail the test.
        mockDataSource.addMessage('loadDone');
        await pumpEventQueue();

        final Future<void> retryFailure = expectLater(
          repo.reload(),
          throwsA(isA<ReaderRenderFailedException>()),
        );
        mockDataSource.addMessage('loadFailed');
        await retryFailure;
      });

      // The awaited future is deliberately never awaited inside the fake zone:
      // the outcome is read through callbacks once the clock has moved.
      test('TC-WVDS-5 [Boundary]: a render that signals neither loadDone nor '
          'loadFailed fails with ReaderRenderFailedException at 20 '
          'seconds', () {
        fakeAsync((FakeAsync async) {
          Object? caught;
          bool isOpen = false;
          open(buildRepo()).then<void>(
            (void _) => isOpen = true,
            onError: (Object error) => caught = error,
          );
          async.flushMicrotasks();

          async.elapse(const Duration(seconds: 19, milliseconds: 999));
          expect(caught, isNull);

          async.elapse(const Duration(milliseconds: 1));
          expect(caught, isA<ReaderRenderFailedException>());
          expect(isOpen, isFalse);
        });
      });

      test('TC-WVDS-6 [Boundary]: a loadDone just inside the bound opens the '
          'book, and the bound never fails it afterwards', () {
        fakeAsync((FakeAsync async) {
          // Built inside the fake zone, so its streams run on its clock.
          mockDataSource = MockBridgeWebViewDataSource();
          when(() => mockDataSource.loadPage(any())).thenReturn(null);
          Object? caught;
          bool isOpen = false;
          open(buildRepo()).then<void>(
            (void _) => isOpen = true,
            onError: (Object error) => caught = error,
          );
          async.flushMicrotasks();

          async.elapse(const Duration(seconds: 19));
          mockDataSource.addMessage('loadDone');
          async.flushMicrotasks();
          expect(isOpen, isTrue);

          async.elapse(const Duration(seconds: 10));
          expect(caught, isNull);
        });
      });
    });

    group('onChapterLoadFailed', () {
      late ReaderCoreRepositoryImpl repository;

      setUp(() => repository = buildRepo());

      const Map<String, ReaderChapterLoadFailureCauseEnum> causeOfCode =
          <String, ReaderChapterLoadFailureCauseEnum>{
            'tooLarge': ReaderChapterLoadFailureCauseEnum.tooLarge,
            'unsupportedCompression':
                ReaderChapterLoadFailureCauseEnum.unsupportedCompression,
            'damaged': ReaderChapterLoadFailureCauseEnum.damaged,
            'unreadable': ReaderChapterLoadFailureCauseEnum.unreadable,
          };

      test('TC-WVDS-CLF-0 [Census]: the cases below cover every cause', () {
        expect(
          causeOfCode.values.toSet(),
          ReaderChapterLoadFailureCauseEnum.values.toSet(),
        );
      });

      for (final MapEntry<String, ReaderChapterLoadFailureCauseEnum> entry
          in causeOfCode.entries) {
        test('TC-WVDS-CLF-1 [EP]: cause "${entry.key}" emits '
            '${entry.value}', () async {
          final Future<ReaderChapterLoadFailureCauseEnum> received =
              repository.onChapterLoadFailed.first;

          mockDataSource.addMessage('chapterLoadFailed', <String, dynamic>{
            'cause': entry.key,
          });

          expect(await received, entry.value);
        });
      }

      test('TC-WVDS-CLF-2 [Error guessing]: a cause this build does not know, '
          'or none, emits nothing', () async {
        final List<ReaderChapterLoadFailureCauseEnum> emitted =
            <ReaderChapterLoadFailureCauseEnum>[];
        final StreamSubscription<ReaderChapterLoadFailureCauseEnum> sub =
            repository.onChapterLoadFailed.listen(emitted.add);

        mockDataSource.addMessage('chapterLoadFailed', <String, dynamic>{
          'cause': 'melted',
        });
        mockDataSource.addMessage('chapterLoadFailed', <String, dynamic>{});
        await Future<void>.delayed(Duration.zero);

        expect(emitted, isEmpty);
        await sub.cancel();
      });

      // The cause's decoder and the handler both see an unknown cause; only
      // the handler may log it, or one event reaches the breadcrumbs twice.
      test(
        'TC-WVDS-LOG-10 [EG]: `chapterLoadFailed` naming no known cause logs '
        'one warning, without the cause it was sent',
        () async {
          final LogCapture logCapture = LogCapture()..start();
          addTearDown(logCapture.stop);

          repository.onChapterLoadFailed.listen(null);
          mockDataSource.addMessage('chapterLoadFailed', <String, dynamic>{
            'cause': 'melted',
          });
          await pumpEventQueue();

          expect(logCapture.warnings, hasLength(1));
          expect(
            logCapture.containsWarning(
              'Reader: a chapter load failure named no known cause',
            ),
            isTrue,
          );
          expect(logCapture.containsWarning('melted'), isFalse);
        },
      );

      test('every stream ends when the reader closes', () async {
        final List<Stream<Object?>> streams = <Stream<Object?>>[
          repository.onChapterLoadFailed,
        ];
        final Future<void> ended = Future.wait(<Future<void>>[
          for (final Stream<Object?> stream in streams)
            expectLater(stream, emitsDone),
        ]);

        await mockDataSource.closeReader();

        await ended;
      });
    });
  });
}
