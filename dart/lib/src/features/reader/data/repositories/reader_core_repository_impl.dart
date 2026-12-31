import 'dart:async';

import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_sources/bridge_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_message_dto.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_payload_extension.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/extensions/bridge_route_extension.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/repositories/column_layout_repository.dart';
import 'package:novel_glide_renderer/src/features/formula/domain/repositories/formula_repository.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_transfer_objects/reader_chapter_load_failure_dto.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/exceptions/reader_render_failed_exception.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/repositories/reader_core_repository.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/repositories/reader_server_repository.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_notation_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_word_list_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/repositories/wide_content_repository.dart';
import 'package:webview_flutter/webview_flutter.dart';

class ReaderCoreRepositoryImpl implements ReaderCoreRepository {
  ReaderCoreRepositoryImpl(
    this._controller,
    this._dataSource,
    this._serverRepository,
    this._columnLayoutRepository,
    this._formulaRepository,
    this._wideContentRepository,
  );

  /// Upper bound on a render attempt. The renderer's explicit `loadFailed`
  /// handles a corrupt-book failure fast; this only guards a signal-less
  /// hang (load never ended / JS locked) so the reader can never spin
  /// forever. Generous so a slow-but-valid render on a low-end device is
  /// not mistaken for a hang.
  static const Duration _renderTimeout = Duration(seconds: 20);

  final WebViewController _controller;
  final BridgeWebViewDataSource _dataSource;
  final ReaderServerRepository _serverRepository;
  final ColumnLayoutRepository _columnLayoutRepository;
  final FormulaRepository _formulaRepository;
  final WideContentRepository _wideContentRepository;

  /// Message Subscriptions
  final Set<StreamSubscription<dynamic>> _subscriptionSet =
      <StreamSubscription<dynamic>>{};

  /// The tokenized server URL captured at [initialize]. [reload] reuses it —
  /// the server stays alive for the session, and `start()` is not idempotent
  /// (it mints a fresh capability token per call), so re-calling it would
  /// strand the loaded page's token.
  Uri? _serverUri;

  /// The initial `main` destination (CFI or page id) captured at [initialize]
  /// and replayed on every renderer `channelReady` — including a [reload]'s
  /// fresh page load, which re-fires `channelReady` and must re-bootstrap to
  /// the same spot.
  String? _destination;

  /// The resolved spread mode captured at [initialize] and delivered with the
  /// `main` bootstrap on every renderer `channelReady`. Sending it before the
  /// render (not after, in the cubit's finalize) makes the book paginate in the
  /// right layout from the first frame — a post-render `setSpreadMode` reflows
  /// and races an immediate page turn.
  ColumnLayoutSpreadModeEnum? _spreadMode;

  /// The text for a formula that can't be drawn, captured at [initialize] and
  /// sent before `main` on every `channelReady`: the first chapter's formulas
  /// are drawn as the book opens.
  String? _formulaErrorText;

  /// What a screen reader calls the icon that opens a formula, and a table.
  /// Captured at [initialize] and sent before `main` on every `channelReady`:
  /// the first chapter's icons are drawn as the book opens.
  String? _openFormulaLabel;
  String? _openTableLabel;

  /// The notations the server has a reading file of, told to the page
  /// on every `channelReady`.
  final Set<ReadingAidNotationEnum> _servedNotations =
      <ReadingAidNotationEnum>{};

  /// The Chinese word lists the server has, told to the page on every
  /// `channelReady`.
  final Set<ReadingAidWordListEnum> _servedWordLists =
      <ReadingAidWordListEnum>{};

  /// Whether the page is ready to receive messages: from its `channelReady`
  /// until it is loaded again.
  bool _isPageReady = false;

  /// Completes when the renderer signals `loadDone`, or completes with a
  /// [ReaderRenderFailedException] on `loadFailed`. Re-armed by [_loadPage]
  /// so a retry (page reload) can await a fresh render.
  Completer<void> _loadDoneCompleter = Completer<void>();

  @override
  Future<void> initialize({
    required String bookPath,
    required ColumnLayoutSpreadModeEnum spreadMode,
    required String formulaErrorText,
    required String openFormulaLabel,
    required String openTableLabel,
    String? pageIdentifier,
    EpubCfiEntity? cfi,
  }) async {
    // Start up the local server
    final Uri serverUri = await _serverRepository.start(bookPath);
    _serverUri = serverUri;

    // Capture the bootstrap config (destination + layout), replayed on every
    // `channelReady`.
    _destination = cfi?.cfiString ?? pageIdentifier;
    _spreadMode = spreadMode;
    _formulaErrorText = formulaErrorText;
    _openFormulaLabel = openFormulaLabel;
    _openTableLabel = openTableLabel;

    // Navigation delegate: origin allow-list only. The renderer bootstrap is
    // driven by the `channelReady` signal below (subscribed before the load),
    // NOT `onPageFinished` — that fires too early / for the initial
    // `about:blank` on iOS, before the renderer's `communicationService` exists
    // (renderer gotchas #26/#28).
    _controller.setNavigationDelegate(
      NavigationDelegate(
        onNavigationRequest: (NavigationRequest request) {
          // Allow navigation to the reader server origin (not the full
          // tokenized path) + foliate's srcdoc iframes. The token guards
          // other apps' access to the server; it must not narrow the
          // WebView's own same-origin navigations (sub-pages / dict).
          final bool isUrlAllowed = <String>[
            serverUri.origin,
            'about:srcdoc',
          ].any((String url) => request.url.startsWith(url));
          return isUrlAllowed
              ? NavigationDecision.navigate
              : NavigationDecision.prevent;
        },
      ),
    );

    // Bootstrap trigger: deliver the initial `main` when the renderer announces
    // it is ready to receive. Subscribe before loadPage so the signal — which
    // fires once index.js connects the channel (after Flutter injects it) — is
    // never missed.
    _subscriptionSet.add(
      _dataSource.watchSignal('channelReady').listen(_onRendererReady),
    );
    // How the render ended.
    _subscriptionSet.add(
      _dataSource.watchSignal('loadDone').listen(_onRenderDone),
    );
    _subscriptionSet.add(
      _dataSource.watchSignal('loadFailed').listen(_onRenderFailed),
    );

    // Load the page.
    await _loadPage(serverUri);

    // Keep the local server alive for the whole reading session. The
    // reading-aid tokenizer dictionary (`dict/`) is fetched lazily over
    // this same-origin server when the user enables furigana — which can
    // happen mid-session, long after the page finished loading. Stopping
    // the server here would make that fetch fail silently. The server is
    // torn down in [dispose] (and on app detach by the web-server repo's
    // lifecycle listener).
  }

  @override
  void setReadingFile({
    required ReadingAidNotationEnum notation,
    required String filePath,
  }) {
    _serverRepository.setReadingFile(notation, filePath);
    _servedNotations.add(notation);
    if (_isPageReady) {
      _sendReadingData(notation);
    }
  }

  /// Tells the page that the server has the reading file of [notation].
  void _sendReadingData(ReadingAidNotationEnum notation) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setReadingData',
        data: <String, String>{
          'notation': const ReadingAidNotationConverter().toJson(notation),
        },
      ),
    );
  }

  @override
  void setWordListFile({
    required ReadingAidWordListEnum wordList,
    required String filePath,
  }) {
    _serverRepository.setWordListFile(wordList, filePath);
    _servedWordLists.add(wordList);
    if (_isPageReady) {
      _sendWordList(wordList);
    }
  }

  /// Tells the page that the server has the Chinese [wordList].
  void _sendWordList(ReadingAidWordListEnum wordList) {
    _dataSource.send(
      BridgeMessageDto(
        route: 'setWordList',
        data: <String, String>{
          'script': const ReadingAidWordListConverter().toJson(wordList),
        },
      ),
    );
  }

  void _onRendererReady(void _) {
    _isPageReady = true;

    // Set the resolved layout BEFORE opening the book, so foliate builds the
    // first paginator in the right column count. Delivering it after `main`
    // instead lets the book render single-column then reflow to spread — the
    // reflow's relocate races an immediate page turn (device-verified flaky).
    // Captured at [initialize]; non-null once initialize has run, which always precedes a
    // `channelReady`. Reuses the `spreadMode` setter (single `setSpreadMode`
    // message).
    final ColumnLayoutSpreadModeEnum? initialSpreadMode = _spreadMode;
    if (initialSpreadMode != null) {
      _columnLayoutRepository.spreadMode = initialSpreadMode;
    }
    final String? formulaErrorText = _formulaErrorText;
    if (formulaErrorText != null) {
      _formulaRepository.errorText = formulaErrorText;
    }
    final String? openFormulaLabel = _openFormulaLabel;
    final String? openTableLabel = _openTableLabel;
    if (openFormulaLabel != null && openTableLabel != null) {
      _wideContentRepository.setOpenLabels(
        formula: openFormulaLabel,
        table: openTableLabel,
      );
    }

    _servedNotations.forEach(_sendReadingData);
    _servedWordLists.forEach(_sendWordList);

    // Renderer's `communicationService` is up and connected → deliver the
    // initial book/page. Guaranteed to reach a live receiver, so the send can
    // never hit an undefined `communicationService`.
    _dataSource.send(
      BridgeMessageDto(
        route: 'main',
        data: <String, String?>{'destination': _destination},
      ),
    );
  }

  // Completer guard: a late loadDone can arrive after the render already
  // failed (loadFailed / timeout completed the completer) or after a retry
  // re-armed it — drop the stale signal, don't double-complete.
  void _onRenderDone(void _) {
    if (!_loadDoneCompleter.isCompleted) {
      _loadDoneCompleter.complete();
    }
  }

  // Initial-open failure: the renderer caught an open-time exception
  // (corrupt / unparseable EPUB). Fail the render await so the cubit
  // surfaces the error state.
  void _onRenderFailed(void _) {
    if (!_loadDoneCompleter.isCompleted) {
      _loadDoneCompleter.completeError(const ReaderRenderFailedException());
    }
  }

  /// Loads the page at [uri] and waits until the renderer has rendered the
  /// book.
  Future<void> _loadPage(Uri uri) {
    // Fresh signal per attempt: every load (first open or a retry, including
    // one after a timeout that left the prior completer pending) awaits a new
    // completer, never a prior attempt's. Loading tears down the prior page, so
    // a superseded attempt sends no more signals.
    _loadDoneCompleter = Completer<void>();
    _isPageReady = false;
    _dataSource.loadPage(uri);

    // Safety net: if the renderer neither signals loadDone nor
    // loadFailed within the bound, surface a render failure so the reader can't
    // hang forever.
    return _loadDoneCompleter.future.timeout(
      _renderTimeout,
      onTimeout: () => throw const ReaderRenderFailedException(),
    );
  }

  @override
  Future<void> reload() async {
    // Capture the server URL pinned at initialize.
    final Uri? serverUri = _serverUri;

    // Contract guard: reload only follows a completed initialize, which sets
    // _serverUri. A null here is a lifecycle bug, not a user condition.
    if (serverUri == null) {
      throw const ReaderRenderFailedException();
    }

    // Reuse the still-running server + persistent navigation delegate; a
    // fresh page load re-fires the renderer's `channelReady` → re-sends 'main'
    // with the original destination, giving a clean renderer bootstrap.
    await _loadPage(serverUri);
  }

  @override
  Stream<ReaderChapterLoadFailureCauseEnum> get onChapterLoadFailed =>
      _dataSource
          .watchPayload('chapterLoadFailed')
          .expand(_parseChapterLoadFailure)
          .skipMalformed();

  /// The cause, or none when this build does not know it.
  Iterable<ReaderChapterLoadFailureCauseEnum> _parseChapterLoadFailure(
    Map<String, dynamic> data,
  ) {
    final ReaderChapterLoadFailureCauseEnum? cause =
        ReaderChapterLoadFailureDto.fromJson(data).cause;
    if (cause == null) {
      // A renderer out of step with the Dart side. No notice fits it; the
      // server logged the read failure.
      LogSystem.warning('Reader: a chapter load failure named no known cause');
      return const <ReaderChapterLoadFailureCauseEnum>[];
    }
    return <ReaderChapterLoadFailureCauseEnum>[cause];
  }

  @override
  Future<void> dispose() async {
    // Subscriptions
    for (StreamSubscription<dynamic> subscription in _subscriptionSet) {
      await subscription.cancel();
    }

    // Data sources
    await _dataSource.dispose();

    // Repositories
    await _serverRepository.stop();
  }
}
