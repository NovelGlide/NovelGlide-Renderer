import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/extensions/reader_color_css_extension.dart';
import 'package:novel_glide_renderer/src/reader/data/repositories/reader_core_web_view_repository_impl.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_book_script_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_rect_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_text_selection_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_zh_reading_mode_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_render_failed_exception.dart';
import 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_language_enum.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_platform_interface/webview_flutter_platform_interface.dart';

import '../../../../helpers/common_fixtures.dart';
import '../../../../helpers/reader_mocks.dart';

// ── Mock WebViewController ──────────────────────────────────────────────────

class MockWebViewController extends Mock implements WebViewController {}

/// The shared `MockReaderWebViewDataSource` (`test/helpers/reader_mocks.dart`)
/// hand-wires a real broadcast controller for most of the data source's stream
/// getters, but not for `onLayoutSettled` / `onSetBookScript` — those still
/// fall through to `Mock.noSuchMethod`, which returns `null` for a
/// non-nullable `Stream` return type and throws the moment the repository's
/// passthrough getter reads it. This file-local extension supplies the two
/// missing controllers so the passthroughs can be exercised for real (a real
/// event pushed through a real subscription) instead of stubbed.
///
/// Kept local rather than widened in the shared helper: adding a concrete
/// getter there would take those two members out of `noSuchMethod`'s reach
/// for every importer at once.
class _TestReaderWebViewDataSource extends MockReaderWebViewDataSource {
  final StreamController<void> onLayoutSettledController =
      StreamController<void>.broadcast();
  final StreamController<void> onPageMarksRepaintedController =
      StreamController<void>.broadcast();
  final StreamController<ReaderBookScriptEnum> onSetBookScriptController =
      StreamController<ReaderBookScriptEnum>.broadcast();

  @override
  Stream<void> get onLayoutSettled => onLayoutSettledController.stream;

  @override
  Stream<void> get onPageMarksRepainted =>
      onPageMarksRepaintedController.stream;

  @override
  Stream<ReaderBookScriptEnum> get onSetBookScript =>
      onSetBookScriptController.stream;
}

// Fake (not a real construction) — constructing a real NavigationDelegate
// requires WebViewPlatform.instance to be set, which plain `flutter test`
// unit tests don't initialize. Fake's blanket noSuchMethod never touches the
// real constructor, so this is a safe mocktail fallback-value instance.
class _FakeNavigationDelegate extends Fake implements NavigationDelegate {}

// Real WebView platform-interface plumbing needs `WebViewPlatform.instance`
// registered before any real `NavigationDelegate(...)` can be constructed —
// `ReaderCoreWebViewRepositoryImpl.init` builds one for real (unlike the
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
  late _TestReaderWebViewDataSource mockDataSource;
  late MockReaderServerRepository mockServerRepository;

  setUp(() {
    mockController = MockWebViewController();
    mockDataSource = _TestReaderWebViewDataSource();
    mockServerRepository = MockReaderServerRepository();
  });

  setUpAll(() {
    registerFallbackValue(const ReaderWebMessageDto(route: 'test'));
    registerFallbackValue(Uri.parse('http://localhost:8080/fallback'));
    registerFallbackValue(_FakeNavigationDelegate());
  });

  ReaderCoreWebViewRepositoryImpl buildRepo() {
    return ReaderCoreWebViewRepositoryImpl(
      mockController,
      mockDataSource,
      mockServerRepository,
    );
  }

  group('ReaderCoreWebViewRepositoryImpl', () {
    test('should be instantiable', () {
      expect(() => buildRepo(), returnsNormally);
    });

    group('onSetState', () {
      test('should return data source stream', () {
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
        expect(repo.onSetState, isA<Stream<ReaderSetStateEntity>>());
      });
    });

    group('navigation commands', () {
      late ReaderCoreWebViewRepositoryImpl repo;

      setUp(() {
        repo = buildRepo();
      });

      test('nextPage should send nextPage message', () async {
        when(() => mockDataSource.send(any())).thenReturn(null);

        await repo.goToNextPage();

        verify(
          () =>
              mockDataSource.send(const ReaderWebMessageDto(route: 'nextPage')),
        ).called(1);
      });

      test('previousPage should send prevPage message', () async {
        when(() => mockDataSource.send(any())).thenReturn(null);

        await repo.goToPreviousPage();

        verify(
          () =>
              mockDataSource.send(const ReaderWebMessageDto(route: 'prevPage')),
        ).called(1);
      });

      test('goto should send goto message with cfi', () async {
        when(() => mockDataSource.send(any())).thenReturn(null);

        await repo.goTo(cfi: testCfi);

        verify(
          () => mockDataSource.send(
            ReaderWebMessageDto(route: 'goto', data: testCfi.cfiString),
          ),
        ).called(1);
      });
    });

    // ── Tap-to-lookup selection highlight bridge (route wiring) ───────────
    //
    // Technique: scenario/use-case (one test per route the bridge exposes).
    // Mutation pin: a typo'd route string, or the setter reading the wrong
    // arg / dropping the css conversion, flips these red — the cubit-level
    // tests already pin that the correct ARGB int reaches this seam, so this
    // layer's job is only the DTO route + payload shape.
    group('lookupHighlightColor / clearLookupHighlight', () {
      late ReaderCoreWebViewRepositoryImpl repo;

      setUp(() {
        repo = buildRepo();
        when(() => mockDataSource.send(any())).thenReturn(null);
      });

      test('TC-RCWV-1 [EP]: lookupHighlightColor setter sends '
          'setLookupHighlightColor with the CSS rgba string', () {
        const int argb = 0xFF6750A4;

        repo.lookupHighlightColor = argb;

        verify(
          () => mockDataSource.send(
            ReaderWebMessageDto(
              route: 'setLookupHighlightColor',
              data: const Color(argb).toCssRgba(),
            ),
          ),
        ).called(1);
      });

      // Boundary: fully transparent black — pins that the alpha channel
      // (not just RGB) reaches the renderer through the conversion.
      test('TC-RCWV-2 [Boundary]: lookupHighlightColor setter forwards a '
          'fully-transparent ARGB value through toCssRgba() unchanged', () {
        const int argb = 0x00000000;

        repo.lookupHighlightColor = argb;

        verify(
          () => mockDataSource.send(
            ReaderWebMessageDto(
              route: 'setLookupHighlightColor',
              data: const Color(argb).toCssRgba(),
            ),
          ),
        ).called(1);
      });

      test('setLookupHighlightExtent sends the tapped word and what its '
          'highlight covers', () {
        const EpubCfiEntity cfi = EpubCfiEntity(
          cfiString: 'epubcfi(/6/4!/4/2/1:0)',
          chapterIdRef: '',
        );
        repo
          ..setLookupHighlightExtent(cfi: cfi, wordsBefore: 1, wordsAfter: 2)
          ..setLookupHighlightExtent(cfi: cfi, isCompound: true);

        verifyInOrder(<void Function()>[
          () => mockDataSource.send(
            const ReaderWebMessageDto(
              route: 'setLookupHighlightExtent',
              data: <String, dynamic>{
                'cfi': 'epubcfi(/6/4!/4/2/1:0)',
                'wordsBefore': 1,
                'wordsAfter': 2,
                'isCompound': false,
              },
            ),
          ),
          () => mockDataSource.send(
            const ReaderWebMessageDto(
              route: 'setLookupHighlightExtent',
              data: <String, dynamic>{
                'cfi': 'epubcfi(/6/4!/4/2/1:0)',
                'wordsBefore': 0,
                'wordsAfter': 0,
                'isCompound': true,
              },
            ),
          ),
        ]);
      });

      test('TC-RCWV-3 [Scenario]: clearLookupHighlight sends '
          'clearLookupHighlight with no data payload', () {
        repo.clearLookupHighlight();

        verify(
          () => mockDataSource.send(
            const ReaderWebMessageDto(route: 'clearLookupHighlight'),
          ),
        ).called(1);
      });

      test(
        '[S16] [S4] pageColor sends setPageColor with the ARGB colour as CSS '
        'rgba',
        () {
          repo.pageColor = 0xFF121212;

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'setPageColor',
                data: 'rgba(18.0, 18.0, 18.0, 1.0)',
              ),
            ),
          ).called(1);
        },
      );
    });

    // ── Render-failure error surface (Phase D) — init/reload/onNavigationFailed
    group('onNavigationFailed', () {
      test('TC-RCWV-4 [Scenario]: forwards the data source stream', () {
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
        expect(repo.onNavigationFailed, isA<Stream<void>>());
      });
    });

    group('init / reload (Phase D retry contract)', () {
      final Uri serverUri = Uri.parse('http://localhost:8080/book-1');

      setUp(() {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => serverUri);
        when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
      });

      test('TC-RCWV-5 [Scenario]: init starts the server and loads the '
          'returned server URI', () async {
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();

        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ReaderSpreadModeEnum.single,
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
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();

        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ReaderSpreadModeEnum.single,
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
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();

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
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ReaderSpreadModeEnum.single,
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
    // async error. The reorder instead subscribes to `_dataSource.onReady`
    // BEFORE calling `loadPage`, so the bootstrap `main` message is only ever
    // sent once the renderer itself announces it can receive.
    //
    // Technique: decision table (cfi vs pageIdentifier destination) +
    // FMEA (no bootstrap before the signal) + state transition
    // (subscribe-before-load ordering; broadcast re-fire across reload).
    // `mockDataSource` is the hand-written `_StreamlessMockProxy` fake
    // (`test/helpers/reader_mocks.dart`) backed by a REAL broadcast
    // `StreamController` for `onReady` — pushing through
    // `mockDataSource.onReadyController.add(null)` exercises the repo's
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
        when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          pageIdentifier: 'p1',
          spreadMode: ReaderSpreadModeEnum.single,
        );

        mockDataSource.onReadyController.add(null);
        await pumpEventQueue();

        verify(
          () => mockDataSource.send(
            const ReaderWebMessageDto(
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
          when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
          final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
          await repo.initialize(
            bookPath: 'book-1',
            pageIdentifier: 'p1',
            cfi: testCfi,
            spreadMode: ReaderSpreadModeEnum.single,
          );

          mockDataSource.onReadyController.add(null);
          await pumpEventQueue();

          verify(
            () => mockDataSource.send(
              ReaderWebMessageDto(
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
          when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
          final ReaderCoreWebViewRepositoryImpl repo = buildRepo();

          await repo.initialize(
            bookPath: 'book-1',
            pageIdentifier: 'p1',
            spreadMode: ReaderSpreadModeEnum.single,
          );

          verifyNever(() => mockDataSource.send(any()));
        },
      );

      // Mutation pin: reordering production's `_dataSource.onReady.listen(...)`
      // to AFTER `await _dataSource.loadPage(...)` makes `hasListener` false at
      // the moment the mock's `loadPage` answer runs, failing this test.
      test(
        'TC-RCWV-11 [Mutation sensitivity]: the onReady subscription is live '
        'BEFORE loadPage is called — never missing a ready signal that '
        'fires as soon as index.js runs',
        () async {
          final Completer<void> loadPageCompleter = Completer<void>();
          when(() => mockDataSource.loadPage(any())).thenAnswer((_) {
            expect(mockDataSource.onReadyController.hasListener, isTrue);
            return loadPageCompleter.future;
          });
          final ReaderCoreWebViewRepositoryImpl repo = buildRepo();

          final Future<void> initFuture = repo.initialize(
            bookPath: 'book-1',
            pageIdentifier: 'p1',
            spreadMode: ReaderSpreadModeEnum.single,
          );
          loadPageCompleter.complete();
          await initFuture;
        },
      );

      test('TC-RCWV-12 [State transition]: ready re-fires after a reload '
          '(broadcast, not a completer) — each emission re-sends main with '
          'the original destination', () async {
        when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          pageIdentifier: 'p1',
          spreadMode: ReaderSpreadModeEnum.single,
        );

        mockDataSource.onReadyController.add(null);
        await repo.reload();
        mockDataSource.onReadyController.add(null);
        await pumpEventQueue();

        verify(
          () => mockDataSource.send(
            const ReaderWebMessageDto(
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
          when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
          final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
          await repo.initialize(
            bookPath: 'book-1',
            pageIdentifier: 'p1',
            spreadMode: ReaderSpreadModeEnum.spread,
          );

          mockDataSource.onReadyController.add(null);
          await pumpEventQueue();

          verifyInOrder(<void Function()>[
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'setSpreadMode',
                data: <String, dynamic>{'mode': 'spread'},
              ),
            ),
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'main',
                data: <String, String?>{'destination': 'p1'},
              ),
            ),
          ]);
        },
      );

      test('TC-RCWV-14 [State transition]: a reload() re-fires `ready` and '
          're-delivers BOTH `setSpreadMode` (with the ORIGINAL captured spread '
          'mode) and `main`, in the SAME setSpreadMode-before-main order as '
          'the initial bootstrap — the stored mode survives a fresh renderer '
          'bootstrap the same way `_destination` does', () async {
        when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          pageIdentifier: 'p1',
          spreadMode: ReaderSpreadModeEnum.single,
        );

        mockDataSource.onReadyController.add(null);
        await pumpEventQueue();

        verifyInOrder(<void Function()>[
          () => mockDataSource.send(
            const ReaderWebMessageDto(
              route: 'setSpreadMode',
              data: <String, dynamic>{'mode': 'single'},
            ),
          ),
          () => mockDataSource.send(
            const ReaderWebMessageDto(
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
        mockDataSource.onReadyController.add(null);
        await pumpEventQueue();

        verifyInOrder(<void Function()>[
          () => mockDataSource.send(
            const ReaderWebMessageDto(
              route: 'setSpreadMode',
              data: <String, dynamic>{'mode': 'single'},
            ),
          ),
          () => mockDataSource.send(
            const ReaderWebMessageDto(
              route: 'main',
              data: <String, String?>{'destination': 'p1'},
            ),
          ),
        ]);
      });
    });

    group('getChapterTitle (〈朗讀〉七．2 鎖定畫面的章名)', () {
      late ReaderCoreWebViewRepositoryImpl repo;

      setUp(() async {
        when(
          () => mockServerRepository.start(any()),
        ).thenAnswer((_) async => Uri.parse('http://localhost:8080/book-1'));
        when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
        when(() => mockDataSource.dispose()).thenAnswer((_) async {});
        when(() => mockServerRepository.stop()).thenAnswer((_) async {});
        repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ReaderSpreadModeEnum.single,
        );
      });

      test('names each section by the title the renderer sent for it, the '
          'file name taken as is', () async {
        mockDataSource.onChapterTitlesController.add(<String, String>{
          'OEBPS/ch1.xhtml': 'Chapter One',
          'OEBPS/chapter one.xhtml': 'Chapter Two',
        });
        await pumpEventQueue();

        expect(repo.getChapterTitle('OEBPS/ch1.xhtml'), 'Chapter One');
        expect(repo.getChapterTitle('OEBPS/chapter one.xhtml'), 'Chapter Two');
        expect(repo.getChapterTitle('OEBPS/chapter%20one.xhtml'), isNull);
        await repo.dispose();
      });

      test('a section the renderer sent no title for, or a book with no '
          'table of contents, has none', () async {
        expect(repo.getChapterTitle('OEBPS/ch1.xhtml'), isNull);

        mockDataSource.onChapterTitlesController.add(const <String, String>{});
        await pumpEventQueue();

        expect(repo.getChapterTitle('OEBPS/ch1.xhtml'), isNull);
        await repo.dispose();
      });

      test('a book opened again replaces the titles whole', () async {
        mockDataSource.onChapterTitlesController.add(<String, String>{
          'OEBPS/ch1.xhtml': 'Chapter One',
        });
        await pumpEventQueue();
        mockDataSource.onChapterTitlesController.add(<String, String>{
          'OEBPS/ch2.xhtml': 'Chapter Two',
        });
        await pumpEventQueue();

        expect(repo.getChapterTitle('OEBPS/ch1.xhtml'), isNull);
        expect(repo.getChapterTitle('OEBPS/ch2.xhtml'), 'Chapter Two');
        await repo.dispose();
      });

      test('dispose stops listening for titles', () async {
        expect(mockDataSource.onChapterTitlesController.hasListener, isTrue);

        await repo.dispose();

        expect(mockDataSource.onChapterTitlesController.hasListener, isFalse);
      });
    });

    group('dispose', () {
      test('should dispose data source and stop server', () async {
        when(() => mockDataSource.dispose()).thenAnswer((_) async {});
        when(() => mockServerRepository.stop()).thenAnswer((_) async {});

        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();

        await repo.dispose();

        verify(() => mockDataSource.dispose()).called(1);
        verify(() => mockServerRepository.stop()).called(1);
      });

      // The `_subscriptionSet` loop only has something to cancel once `init`
      // has registered the `onReady` subscription — a `dispose()` on a repo
      // that never initialised walks an empty set and proves nothing about
      // teardown. `hasListener` on the REAL broadcast controller is the
      // observable: it flips false only if the subscription was genuinely
      // cancelled, so dropping `await subscription.cancel()` from production
      // turns this red.
      test(
        'TC-RCWV-15 [FMEA-lite]: dispose() after init() cancels the onReady '
        'subscription before tearing the data source and server down',
        () async {
          when(
            () => mockServerRepository.start(any()),
          ).thenAnswer((_) async => Uri.parse('http://localhost:8080/book-1'));
          when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
          when(
            () => mockController.setNavigationDelegate(any()),
          ).thenAnswer((_) async {});
          when(() => mockDataSource.dispose()).thenAnswer((_) async {});
          when(() => mockServerRepository.stop()).thenAnswer((_) async {});

          final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
          await repo.initialize(
            bookPath: 'book-1',
            spreadMode: ReaderSpreadModeEnum.single,
          );
          expect(mockDataSource.onReadyController.hasListener, isTrue);

          await repo.dispose();

          expect(mockDataSource.onReadyController.hasListener, isFalse);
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
        when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
        when(() => mockDataSource.send(any())).thenReturn(null);
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});
        when(() => mockDataSource.dispose()).thenAnswer((_) async {});
        when(() => mockServerRepository.stop()).thenAnswer((_) async {});

        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          pageIdentifier: 'p1',
          spreadMode: ReaderSpreadModeEnum.single,
        );
        await repo.dispose();

        mockDataSource.onReadyController.add(null);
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
        when(() => mockDataSource.loadPage(any())).thenAnswer((_) async {});
        when(
          () => mockController.setNavigationDelegate(any()),
        ).thenAnswer((_) async {});

        final ReaderCoreWebViewRepositoryImpl repo = buildRepo();
        await repo.initialize(
          bookPath: 'book-1',
          spreadMode: ReaderSpreadModeEnum.single,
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

    // ── Fire-and-forget renderer commands (route + payload only) ────────────
    //
    // Every one of these is a pure marshalling seam: the repository's whole
    // contract is "this call becomes exactly this DTO on the bridge". A typo'd
    // route string, a swapped argument, or a dropped conversion is the entire
    // failure space, so one case per route with the literal expected payload
    // is the case that catches it.
    //
    // Technique: equivalence partitioning (one representative per route) +
    // decision table on the two-valued boolean setters + boundary values where
    // the payload is numeric.
    group('renderer command marshalling', () {
      late ReaderCoreWebViewRepositoryImpl repo;

      setUp(() {
        repo = buildRepo();
        when(() => mockDataSource.send(any())).thenReturn(null);
      });

      test(
        'TC-RCWV-24 [EP]: searchInWholeBook forwards the query verbatim',
        () async {
          await repo.searchInWholeBook('夏目漱石');

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'searchInWholeBook',
                data: '夏目漱石',
              ),
            ),
          ).called(1);
        },
      );

      // Boundary / error guessing: an empty query is a legal user state (the
      // search field cleared) and must still reach the renderer unchanged
      // rather than being silently dropped or coerced to null.
      test(
        'TC-RCWV-25 [Boundary]: searchInWholeBook forwards an empty query as '
        'an empty string, not null',
        () async {
          await repo.searchInWholeBook('');

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(route: 'searchInWholeBook', data: ''),
            ),
          ).called(1);
        },
      );

      // `goto`'s destination is `cfi?.cfiString ?? pageIdentifier` — a
      // two-source fallback the cfi-only case above cannot pin. These two
      // cover the other two rows of that decision table; without the
      // pageIdentifier-only row, deleting the `?? pageIdentifier` fallback
      // changes nothing any test observes (mutation-confirmed survivor).
      test(
        'TC-RCWV-55 [Decision table]: goto(pageIdentifier only) forwards the '
        'page identifier as the destination',
        () async {
          await repo.goTo(pageIdentifier: 'chapter-3');

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(route: 'goto', data: 'chapter-3'),
            ),
          ).called(1);
        },
      );

      test(
        'TC-RCWV-56 [Decision table]: goto(cfi + pageIdentifier) prefers the '
        'cfi — the precise anchor wins over the coarse one',
        () async {
          await repo.goTo(pageIdentifier: 'chapter-3', cfi: testCfi);

          verify(
            () => mockDataSource.send(
              ReaderWebMessageDto(route: 'goto', data: testCfi.cfiString),
            ),
          ).called(1);
        },
      );

      // Boundary: neither anchor supplied — the renderer receives a null
      // destination rather than the repository substituting one.
      test('TC-RCWV-57 [Boundary]: goto() with neither anchor sends a null '
          'destination', () async {
        await repo.goTo();

        verify(
          () => mockDataSource.send(const ReaderWebMessageDto(route: 'goto')),
        ).called(1);
      });

      test('TC-RCWV-57a [Order]: goTo tells of the jump before it asks the '
          'renderer for it', () async {
        await repo.goTo(pageIdentifier: 'chapter-3');

        verifyInOrder(<void Function()>[
          () => mockDataSource.notifyJumpStarted(),
          () => mockDataSource.send(
            const ReaderWebMessageDto(route: 'goto', data: 'chapter-3'),
          ),
        ]);
      });

      test('TC-RCWV-57b [EP]: a page turn is no jump', () async {
        await repo.goToNextPage();
        await repo.goToPreviousPage();

        verifyNever(() => mockDataSource.notifyJumpStarted());
      });

      test('TC-RCWV-26 [EP]: clearSearch sends the clearSearch route with no '
          'payload', () async {
        await repo.clearSearch();

        verify(
          () => mockDataSource.send(
            const ReaderWebMessageDto(route: 'clearSearch'),
          ),
        ).called(1);
      });

      test(
        'TC-RCWV-27 [EP]: setCurrentSearchResult forwards the target CFI',
        () async {
          await repo.setCurrentSearchResult(testCfi.cfiString);

          verify(
            () => mockDataSource.send(
              ReaderWebMessageDto(
                route: 'setCurrentSearchResult',
                data: testCfi.cfiString,
              ),
            ),
          ).called(1);
        },
      );

      test(
        'TC-RCWV-28 [EP]: the fontColor setter converts the ARGB int to a CSS '
        'rgba string',
        () {
          repo.fontColor = 0xFF102030;

          verify(
            () => mockDataSource.send(
              ReaderWebMessageDto(
                route: 'setFontColor',
                data: const Color(0xFF102030).toCssRgba(),
              ),
            ),
          ).called(1);
        },
      );

      // Boundary: fully transparent black exercises the alpha channel, which a
      // conversion that only carried RGB would silently drop.
      test(
        'TC-RCWV-29 [Boundary]: the fontColor setter carries the alpha channel '
        'through the CSS conversion',
        () {
          repo.fontColor = 0x00000000;

          verify(
            () => mockDataSource.send(
              ReaderWebMessageDto(
                route: 'setFontColor',
                data: const Color(0x00000000).toCssRgba(),
              ),
            ),
          ).called(1);
        },
      );

      test(
        'TC-RCWV-30 [EP]: the fontSize setter forwards the double as-is',
        () {
          repo.fontSize = 18.5;

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(route: 'setFontSize', data: 18.5),
            ),
          ).called(1);
        },
      );

      test(
        'TC-RCWV-31 [EP]: the lineHeight setter forwards the double as-is',
        () {
          repo.lineHeight = 1.75;

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(route: 'setLineHeight', data: 1.75),
            ),
          ).called(1);
        },
      );

      test(
        'TC-RCWV-32 [Decision table]: the justified setter forwards true and '
        'false as distinct payloads',
        () {
          repo.justified = true;
          repo.justified = false;

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(route: 'setJustified', data: true),
            ),
          ).called(1);
          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(route: 'setJustified', data: false),
            ),
          ).called(1);
        },
      );

      // `spreadMode` is the one setter whose only other observation route is
      // indirect — through the `ready` handshake's `_onRendererReady`, where
      // it is pinned by `verifyInOrder` (relative order only, no count). This
      // is its direct row, matching how `justified` is
      // pinned: the enum is wire-encoded to its bridge code under a {mode: …}
      // payload, and the two values are distinguishable — a setter that
      // hardcoded one arm, or dropped the send, fails here.
      test(
        'TC-RCWV-59 [Decision table]: the spreadMode setter wire-encodes each '
        'ReaderSpreadModeEnum to its bridge code under a {mode: …} payload',
        () {
          repo.spreadMode = ReaderSpreadModeEnum.spread;
          repo.spreadMode = ReaderSpreadModeEnum.single;

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'setSpreadMode',
                data: <String, dynamic>{'mode': 'spread'},
              ),
            ),
          ).called(1);
          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'setSpreadMode',
                data: <String, dynamic>{'mode': 'single'},
              ),
            ),
          ).called(1);
        },
      );

      test(
        'TC-RCWV-34 [EP]: the maxInlineSize setter wraps the pixel count in a '
        '{pixels: n} payload',
        () {
          repo.maxInlineSize = 720;

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'setMaxInlineSize',
                data: <String, dynamic>{'pixels': 720},
              ),
            ),
          ).called(1);
        },
      );

      // Boundary: a zero-width contract space (the reader laid out before the
      // first real constraint) still has to reach the renderer as 0 rather
      // than being coerced to a default.
      test(
        'TC-RCWV-35 [Boundary]: the maxInlineSize setter forwards 0 unchanged',
        () {
          repo.maxInlineSize = 0;

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'setMaxInlineSize',
                data: <String, dynamic>{'pixels': 0},
              ),
            ),
          ).called(1);
        },
      );

      test(
        'TC-RCWV-36 [EP]: clearSelection sends the clearSelection route with '
        'no payload',
        () {
          repo.clearSelection();

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(route: 'clearSelection'),
            ),
          ).called(1);
        },
      );

      // setReadingAid is the one command with a structured payload: two enums
      // wire-encoded to their bridge codes plus two booleans. Two cases chosen
      // pairwise so every enum value under test and both boolean values
      // appear, and so a payload carrying either enum's code under the other
      // enum-typed field's key shows up as a mismatch.
      test('TC-RCWV-37 [Pairwise]: setReadingAid(enabled, taiwanZhuyin, '
          'japanese, toneSandhi) wire-encodes both enums to their codes', () {
        repo.setReadingAid(
          enabled: true,
          zhReadingMode: ReaderZhReadingModeEnum.taiwanZhuyin,
          language: ReadingAidLanguageEnum.japanese,
          toneSandhi: true,
        );

        verify(
          () => mockDataSource.send(
            const ReaderWebMessageDto(
              route: 'setReadingAid',
              data: <String, dynamic>{
                'enabled': true,
                'zhReadingMode': 'taiwanZhuyin',
                'language': 'japanese',
                'toneSandhi': true,
              },
            ),
          ),
        ).called(1);
      });

      test(
        'TC-RCWV-38 [Pairwise]: setReadingAid(disabled, hanyuPinyin, chinese, '
        'no tone sandhi) sends the complementary payload',
        () {
          repo.setReadingAid(
            enabled: false,
            zhReadingMode: ReaderZhReadingModeEnum.hanyuPinyin,
            language: ReadingAidLanguageEnum.chinese,
            toneSandhi: false,
          );

          verify(
            () => mockDataSource.send(
              const ReaderWebMessageDto(
                route: 'setReadingAid',
                data: <String, dynamic>{
                  'enabled': false,
                  'zhReadingMode': 'hanyuPinyin',
                  'language': 'chinese',
                  'toneSandhi': false,
                },
              ),
            ),
          ).called(1);
        },
      );
    });

    // ── JS → Dart stream passthroughs ──────────────────────────────────────
    //
    // Each getter's whole contract is "the caller subscribes to the data
    // source's stream for this route". Asserting the TYPE only would pass even
    // if two getters were crossed, so every case pushes a distinguishable event
    // through the data source's real broadcast controller and asserts it
    // arrives on the repository's getter — a crossed pair then hangs / fails
    // rather than reading green.
    //
    // Technique: scenario (one event per route) + FMEA-lite (a crossed or
    // dropped forward is the failure mode these exist to catch).
    group('stream passthroughs', () {
      late ReaderCoreWebViewRepositoryImpl repo;

      setUp(() {
        repo = buildRepo();
      });

      test(
        'TC-RCWV-39 [Scenario]: onNavigationLanded forwards the CFI',
        () async {
          final Future<String> received = repo.onNavigationLanded.first;
          mockDataSource.onNavigationLandedController.add(testCfi.cfiString);
          expect(await received, testCfi.cfiString);
        },
      );

      test('TC-RCWV-40 [Scenario]: onLayoutSettled forwards the payload-less '
          'settle signal', () async {
        final Future<void> received = repo.onLayoutSettled.first;
        mockDataSource.onLayoutSettledController.add(null);
        await received;
      });

      test('TC-RCWV-PMR [Scenario]: onPageMarksRepainted forwards the '
          'payload-less repaint signal', () async {
        final Future<void> received = repo.onPageMarksRepainted.first;
        mockDataSource.onPageMarksRepaintedController.add(null);
        await received;
      });

      test('TC-RCWV-60 [Scenario]: onCurrentSection forwards the section in '
          'view', () async {
        final Future<String> received = repo.onCurrentSection.first;
        mockDataSource.onNarrationCurrentSectionController.add(
          'OEBPS/ch2.xhtml',
        );
        expect(await received, 'OEBPS/ch2.xhtml');
      });

      test(
        'TC-RCWV-44 [Scenario]: onSetSearchResultList forwards the result list',
        () async {
          const List<ReaderSearchResultEntity> results =
              <ReaderSearchResultEntity>[
                ReaderSearchResultEntity(destination: 'd1', excerpt: 'e1'),
              ];
          final Future<List<ReaderSearchResultEntity>> received =
              repo.onSetSearchResultList.first;
          mockDataSource.onSetSearchResultListController.add(results);
          expect(await received, results);
        },
      );

      test(
        'TC-RCWV-45 [Scenario]: onImageClick forwards the tapped image CFI',
        () async {
          final Future<String> received = repo.onImageClick.first;
          mockDataSource.onImageClickController.add('image-cfi');
          expect(await received, 'image-cfi');
        },
      );

      test(
        'TC-RCWV-46 [Scenario]: onSetWritingMode forwards the vertical-writing '
        'flag',
        () async {
          final Future<bool> received = repo.onSetWritingMode.first;
          mockDataSource.onSetWritingModeController.add(true);
          expect(await received, isTrue);
        },
      );

      test(
        'TC-RCWV-47 [Scenario]: onTextSelected forwards the selection',
        () async {
          const ReaderTextSelectionEntity selection = ReaderTextSelectionEntity(
            startCfi: testCfi,
            endCfi: testCfi2,
            text: 'selected',
          );
          final Future<ReaderTextSelectionEntity> received =
              repo.onTextSelected.first;
          mockDataSource.onTextSelectedController.add(selection);
          expect(await received, selection);
        },
      );

      test(
        'TC-RCWV-48 [Scenario]: onWordTapped forwards the tapped-word data',
        () async {
          const ReaderWordTappedEntity tapped = ReaderWordTappedEntity(
            surface: '猫',
            cfi: testCfi,
            lang: ReaderWordLanguageEnum.japanese,
            rect: ReaderRectEntity(x: 1, y: 2, width: 3, height: 4),
          );
          final Future<ReaderWordTappedEntity> received =
              repo.onWordTapped.first;
          mockDataSource.onWordTappedController.add(tapped);
          expect(await received, tapped);
        },
      );

      test('TC-RCWV-49 [Scenario]: onSelectionDismissed forwards the dismiss '
          'signal', () async {
        final Future<void> received = repo.onSelectionDismissed.first;
        mockDataSource.onSelectionDismissedController.add(null);
        await received;
      });

      test('TC-RCWV-49b [Scenario]: onLookupDismissRequested forwards the '
          'dismiss request', () async {
        final Future<void> received = repo.onLookupDismissRequested.first;
        mockDataSource.onLookupDismissRequestedController.add(null);
        await received;
      });

      test(
        'TC-RCWV-44b [Scenario]: onSearchFailed forwards the failure',
        () async {
          final Future<void> received = repo.onSearchFailed.first;
          mockDataSource.onSearchFailedController.add(null);
          await received;
        },
      );

      test(
        'TC-RCWV-50 [Scenario]: onFootnoteClick forwards the tapped href',
        () async {
          final Future<String> received = repo.onFootnoteClick.first;
          mockDataSource.onFootnoteClickController.add('ch1.xhtml#fn1');
          expect(await received, 'ch1.xhtml#fn1');
        },
      );

      test('TC-RCWV-51 [Scenario]: onReadingAidError forwards the tokenizer '
          'failure signal', () async {
        final Future<void> received = repo.onReadingAidError.first;
        mockDataSource.onReadingAidErrorController.add(null);
        await received;
      });

      test(
        'TC-RCWV-52 [Scenario]: onNavigationFailed forwards the render-failure '
        'signal',
        () async {
          final Future<void> received = repo.onNavigationFailed.first;
          mockDataSource.onNavigationFailedController.add(null);
          await received;
        },
      );

      test('TC-RCWV-52c [Scenario]: onJumpStarted and onJumpEnded '
          'forward the start and the end of a jump', () async {
        final Future<void> started = repo.onJumpStarted.first;
        final Future<void> ended = repo.onJumpEnded.first;
        mockDataSource.onJumpStartedController.add(null);
        await started;
        mockDataSource.onJumpEndedController.add(null);
        await ended;
      });

      test('TC-RCWV-52b [Scenario]: onChapterLoadFailed forwards the cause '
          'unchanged', () async {
        final Future<ReaderChapterLoadFailureCauseEnum> received =
            repo.onChapterLoadFailed.first;
        mockDataSource.onChapterLoadFailedController.add(
          ReaderChapterLoadFailureCauseEnum.tooLarge,
        );
        expect(await received, ReaderChapterLoadFailureCauseEnum.tooLarge);
      });

      test(
        'TC-RCWV-53 [Scenario]: onSetBookScript forwards the detected script',
        () async {
          final Future<ReaderBookScriptEnum> received =
              repo.onSetBookScript.first;
          mockDataSource.onSetBookScriptController.add(
            ReaderBookScriptEnum.hant,
          );
          expect(await received, ReaderBookScriptEnum.hant);
        },
      );

      test(
        'TC-RCWV-54 [Scenario]: onSetState forwards the renderer state frame',
        () async {
          const ReaderSetStateEntity data = ReaderSetStateEntity(
            atStart: true,
            startCfi: testCfi,
            chapterIdentifier: 'ch1.xhtml',
            chapterCurrentPage: 1,
            chapterTotalPage: 10,
          );
          final Future<ReaderSetStateEntity> received = repo.onSetState.first;
          mockDataSource.onSetStateController.add(data);
          expect(await received, data);
        },
      );
    });
  });
}
