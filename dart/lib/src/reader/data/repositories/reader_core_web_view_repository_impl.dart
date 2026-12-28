import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_web_view_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_follow_cfi_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_lookup_highlight_extent_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_highlight_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_reading_aid_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spine_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spread_mode_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/extensions/reader_color_css_extension.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_book_script_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_element_range_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turns_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentences_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spine_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_text_selection_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_zh_reading_mode_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_no_reply_exception.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_footnote_load_exception.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_render_failed_exception.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_section_text_exception.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_core_repository.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_server_repository.dart';
import 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_language_enum.dart';
import 'package:webview_flutter/webview_flutter.dart';

class ReaderCoreWebViewRepositoryImpl implements ReaderCoreRepository {
  ReaderCoreWebViewRepositoryImpl(
    this._controller,
    this._dataSource,
    this._serverRepository,
  );

  /// How long [getReadAloudSentences], [getReadAloudSentenceBefore],
  /// [getElementRanges] and [getOffsetInRange] wait for any reply from the
  /// renderer.
  ///
  /// The renderer fetches the section's one entry and aborts that fetch after
  /// 30 s (`FETCH_TIMEOUT_MS` in `FoliateBookEntryLoader.ts`), then answers
  /// `readAloudSentencesFailed`, so a slow entry still gets a reply. This wait
  /// only fires when no reply comes at all, such as a WebView that is gone. It
  /// is longer than 30 s so it never races that failed reply, and leaves room
  /// to parse the section after a slow fetch.
  static const Duration _sectionTextReplyTimeout = Duration(seconds: 60);

  /// How long [getFootnote] waits for any reply from the renderer. The
  /// note is laid out from its section, which the renderer fetches with the
  /// same 30 s abort as [_sectionTextReplyTimeout] describes, then answers
  /// `footnoteContentFailed`; this wait only fires when no reply comes at all.
  static const Duration _footnoteReplyTimeout = Duration(seconds: 60);

  final WebViewController _controller;
  final ReaderWebViewDataSource _dataSource;
  final ReaderServerRepository _serverRepository;

  /// Message Subscriptions
  final Set<StreamSubscription<dynamic>> _subscriptionSet =
      <StreamSubscription<dynamic>>{};

  /// The number of read-aloud section requests sent so far, of all four
  /// routes; each takes the next number as its `requestId`, which the
  /// renderer's reply repeats. One count for all, because they share the
  /// `readAloudSentencesFailed` reply.
  int _readAloudSentencesRequestCount = 0;

  /// The tokenized server URL captured at [initialize]. [reload] reuses it — the
  /// server stays alive for the session, and `start()` is not idempotent (it
  /// mints a fresh capability token per call), so re-calling it would strand
  /// the loaded page's token.
  Uri? _serverUri;

  /// The initial `main` destination (CFI or page id) captured at [initialize] and
  /// replayed on every renderer `channelReady` — including a [reload]'s fresh
  /// page load, which re-fires `channelReady` and must re-bootstrap to the same
  /// spot.
  String? _destination;

  /// The resolved spread mode captured at [initialize] and delivered with the `main`
  /// bootstrap on every renderer `channelReady`. Sending it before the render (not
  /// after, in the cubit's finalize) makes the book paginate in the right
  /// layout from the first frame — a post-render `setSpreadMode` reflows and
  /// races an immediate page turn.
  ReaderSpreadModeEnum? _spreadMode;

  /// The book's reading order, asked of the renderer once per session; a
  /// question it did not answer is asked again next time.
  Future<ReaderSpineEntity>? _spine;

  /// The chapter titles by section file name, as the renderer sends them once
  /// per book open; each send replaces the whole map, so it never holds more
  /// than the book's sections.
  Map<String, String> _chapterTitles = const <String, String>{};

  /// Whether each section [getFirstReadableSection] asked about has text: a
  /// section's text does not change while the book is open. Holds at most one
  /// entry per spine section.
  final Map<String, Future<bool>> _hasTextBySection = <String, Future<bool>>{};

  @override
  Future<void> initialize({
    required String bookPath,
    required ReaderSpreadModeEnum spreadMode,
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
    _subscriptionSet.add(_dataSource.onReady.listen(_onRendererReady));
    // The renderer sends the titles once, as it opens the book.
    _subscriptionSet.add(
      _dataSource.onChapterTitles.listen(_onChapterTitlesSent),
    );

    // Load the page.
    await _dataSource.loadPage(serverUri);

    // Keep the local server alive for the whole reading session. The
    // reading-aid tokenizer dictionary (`dict/`) is fetched lazily over
    // this same-origin server when the user enables furigana — which can
    // happen mid-session, long after the page finished loading. Stopping
    // the server here would make that fetch fail silently. The server is
    // torn down in [dispose] (and on app detach by the web-server repo's
    // lifecycle listener).
  }

  void _onRendererReady(void _) {
    // Set the resolved layout BEFORE opening the book, so foliate builds the
    // first paginator in the right column count. Delivering it after `main`
    // instead lets the book render single-column then reflow to spread — the
    // reflow's relocate races an immediate page turn (device-verified flaky).
    // Captured at [initialize]; non-null once initialize has run, which always precedes a
    // `channelReady`. Reuses the `spreadMode` setter (single `setSpreadMode`
    // message).
    final ReaderSpreadModeEnum? initialSpreadMode = _spreadMode;
    if (initialSpreadMode != null) {
      spreadMode = initialSpreadMode;
    }

    // Renderer's `communicationService` is up and connected → deliver the
    // initial book/page. Guaranteed to reach a live receiver, so the send can
    // never hit an undefined `communicationService`.
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'main',
        data: <String, String?>{'destination': _destination},
      ),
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
    await _dataSource.loadPage(serverUri);
  }

  @override
  Future<void> goTo({String? pageIdentifier, EpubCfiEntity? cfi}) async {
    _dataSource.notifyJumpStarted();
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'goto',
        data: cfi?.cfiString ?? pageIdentifier,
      ),
    );
  }

  @override
  Future<void> goToNextPage() async {
    _dataSource.send(const ReaderWebMessageDto(route: 'nextPage'));
  }

  @override
  Future<void> goToPreviousPage() async {
    _dataSource.send(const ReaderWebMessageDto(route: 'prevPage'));
  }

  @override
  Future<void> readAloudHighlight({
    required String startCfi,
    required String endCfi,
    required String? elementId,
  }) async {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'readAloudHighlight',
        data: ReaderReadAloudHighlightDto(
          startCfi: startCfi,
          endCfi: endCfi,
          elementId: elementId,
        ).toJson(),
      ),
    );
  }

  @override
  Future<void> readAloudClearHighlight() async {
    _dataSource.send(
      const ReaderWebMessageDto(route: 'readAloudClearHighlight'),
    );
  }

  @override
  Stream<ReaderReadAloudPageTurnsEntity> get onReadAloudPageTurns => _dataSource
      .onReadAloudPageTurns
      .map((ReaderReadAloudPageTurnsDto turns) => turns.toDomain());

  @override
  Future<ReaderReadAloudSentencesEntity> getReadAloudSentences({
    required String sectionHref,
    required String? cfi,
    required int count,
  }) {
    final String requestId = _createReadAloudSentencesRequestId();
    final ReaderReadAloudSentencesRequestDto request =
        ReaderReadAloudSentencesRequestDto(
          requestId: requestId,
          sectionHref: sectionHref,
          cfi: cfi,
          count: count,
        );
    return _askReadAloudSentences<ReaderReadAloudSentencesEntity>(
      requestId: requestId,
      request: ReaderWebMessageDto(
        route: 'readAloudSentences',
        data: request.toJson(),
      ),
      replies: _dataSource.onReadAloudSentences
          .where((ReaderReadAloudSentencesDto reply) {
            return reply.requestId == requestId;
          })
          .map((ReaderReadAloudSentencesDto reply) => reply.toDomain()),
    );
  }

  @override
  Future<ReaderReadAloudSentenceBeforeEntity> getReadAloudSentenceBefore({
    required String sectionHref,
    required String? cfi,
  }) {
    final String requestId = _createReadAloudSentencesRequestId();
    return _askReadAloudSentences<ReaderReadAloudSentenceBeforeEntity>(
      requestId: requestId,
      request: ReaderWebMessageDto(
        route: 'readAloudSentenceBefore',
        data: ReaderReadAloudSentenceBeforeRequestDto(
          requestId: requestId,
          sectionHref: sectionHref,
          cfi: cfi,
        ).toJson(),
      ),
      replies: _dataSource.onReadAloudSentenceBefore
          .where((ReaderReadAloudSentenceBeforeDto reply) {
            return reply.requestId == requestId;
          })
          .map((ReaderReadAloudSentenceBeforeDto reply) => reply.toDomain()),
    );
  }

  @override
  Future<List<ReaderReadAloudElementRangeEntity?>> getElementRanges({
    required String sectionHref,
    required List<String> elementIds,
  }) {
    final String requestId = _createReadAloudSentencesRequestId();
    return _askReadAloudSentences<List<ReaderReadAloudElementRangeEntity?>>(
      requestId: requestId,
      request: ReaderWebMessageDto(
        route: 'readAloudElementRanges',
        data: ReaderReadAloudElementRangesRequestDto(
          requestId: requestId,
          sectionHref: sectionHref,
          elementIds: elementIds,
        ).toJson(),
      ),
      replies: _dataSource.onReadAloudElementRanges
          .where((ReaderReadAloudElementRangesDto reply) {
            return reply.requestId == requestId;
          })
          .map((ReaderReadAloudElementRangesDto reply) => reply.toDomain()),
    );
  }

  @override
  Future<int> getOffsetInRange({
    required String sectionHref,
    required String startCfi,
    required String endCfi,
    required String cfi,
  }) {
    final String requestId = _createReadAloudSentencesRequestId();
    return _askReadAloudSentences<int>(
      requestId: requestId,
      request: ReaderWebMessageDto(
        route: 'readAloudOffsetInRange',
        data: ReaderReadAloudOffsetInRangeRequestDto(
          requestId: requestId,
          sectionHref: sectionHref,
          startCfi: startCfi,
          endCfi: endCfi,
          cfi: cfi,
        ).toJson(),
      ),
      replies: _dataSource.onReadAloudOffsetInRange
          .where((ReaderReadAloudOffsetInRangeDto reply) {
            return reply.requestId == requestId;
          })
          .map((ReaderReadAloudOffsetInRangeDto reply) => reply.offset),
    );
  }

  String _createReadAloudSentencesRequestId() {
    _readAloudSentencesRequestCount++;
    return '$_readAloudSentencesRequestCount';
  }

  /// Sends [request] and answers the first of [replies], the replies to
  /// [requestId]; a `readAloudSentencesFailed` for [requestId] throws
  /// [ReaderSectionTextException] instead, and the reader closing first
  /// throws [ReaderBridgeNoReplyException].
  Future<T> _askReadAloudSentences<T>({
    required String requestId,
    required ReaderWebMessageDto request,
    required Stream<T> replies,
  }) async {
    // Listen before sending, so a reply cannot arrive ahead of the listeners.
    // A second message for the request can still arrive before they are
    // cancelled below, so each one completes the answer only once.
    final Completer<T> answer = Completer<T>();

    void onCompleteWithReply(T reply) {
      if (!answer.isCompleted) {
        answer.complete(reply);
      }
    }

    void onCompleteWithFailure(ReaderReadAloudSentencesFailedDto _) {
      if (!answer.isCompleted) {
        answer.completeError(const ReaderSectionTextException());
      }
    }

    // The data source closes its streams only when the reader closes, all of
    // them together, so either one ending means no answer is coming.
    void onCompleteWithNoReply() {
      if (!answer.isCompleted) {
        answer.completeError(const ReaderBridgeNoReplyException());
      }
    }

    final StreamSubscription<T> replySubscription = replies.listen(
      onCompleteWithReply,
      onDone: onCompleteWithNoReply,
    );
    final StreamSubscription<ReaderReadAloudSentencesFailedDto>
    failedSubscription = _dataSource.onReadAloudSentencesFailed
        .where((ReaderReadAloudSentencesFailedDto failed) {
          return failed.requestId == requestId;
        })
        .listen(onCompleteWithFailure, onDone: onCompleteWithNoReply);

    try {
      _dataSource.send(request);
      return await answer.future.timeout(
        _sectionTextReplyTimeout,
        onTimeout: () => throw const ReaderBridgeNoReplyException(),
      );
    } finally {
      await replySubscription.cancel();
      await failedSubscription.cancel();
    }
  }

  @override
  Future<ReaderSpineEntity> getSpine() async {
    final Future<ReaderSpineEntity> spine = _spine ??= _askSpine();
    try {
      return await spine;
    } on ReaderBridgeNoReplyException {
      // Not cached: the next caller asks again. A newer question may already
      // have replaced this one.
      if (identical(_spine, spine)) {
        _spine = null;
      }
      rethrow;
    }
  }

  Future<ReaderSpineEntity> _askSpine() async {
    // Listen before sending, so the reply cannot arrive ahead of the listener.
    final Completer<ReaderSpineEntity> reply = Completer<ReaderSpineEntity>();

    // The data source closes the stream only when the reader closes.
    void onCompleteWithNoReply() {
      if (!reply.isCompleted) {
        reply.completeError(const ReaderBridgeNoReplyException());
      }
    }

    final StreamSubscription<ReaderSpineDto> subscription = _dataSource
        .onReadAloudSpine
        .listen((ReaderSpineDto spine) {
          if (!reply.isCompleted) {
            reply.complete(spine.toDomain());
          }
        }, onDone: onCompleteWithNoReply);

    try {
      _dataSource.send(const ReaderWebMessageDto(route: 'readAloudSpine'));
      return await reply.future.timeout(
        const Duration(seconds: 10),
        onTimeout: () => throw const ReaderBridgeNoReplyException(),
      );
    } finally {
      await subscription.cancel();
    }
  }

  @override
  String? getChapterTitle(String sectionHref) => _chapterTitles[sectionHref];

  void _onChapterTitlesSent(Map<String, String> chapterTitles) {
    _chapterTitles = chapterTitles;
  }

  @override
  Future<String?> getFirstReadableSection(List<String> sectionHrefs) async {
    String? firstReadableHref;
    for (final String sectionHref in sectionHrefs) {
      if (await _findSectionTextOnce(sectionHref)) {
        // The first one with text is the answer; the rest are not asked.
        firstReadableHref = sectionHref;
        break;
      }
    }
    return firstReadableHref;
  }

  /// [_hasSectionText] for [sectionHref], asked of the renderer once per
  /// session.
  Future<bool> _findSectionTextOnce(String sectionHref) async {
    final Future<bool> hasText = _hasTextBySection[sectionHref] ??=
        _hasSectionText(sectionHref);
    try {
      return await hasText;
    } on ReaderBridgeNoReplyException {
      _forgetSectionText(sectionHref, hasText);
      rethrow;
    } on ReaderSectionTextException {
      _forgetSectionText(sectionHref, hasText);
      rethrow;
    }
  }

  /// Drops [hasText], a question about [sectionHref] that got no answer to
  /// keep, so the next call asks again, as in [getSpine].
  void _forgetSectionText(String sectionHref, Future<bool> hasText) {
    if (identical(_hasTextBySection[sectionHref], hasText)) {
      _hasTextBySection.remove(sectionHref);
    }
  }

  Future<bool> _hasSectionText(String sectionHref) async {
    final ReaderReadAloudSentencesEntity reply = await getReadAloudSentences(
      sectionHref: sectionHref,
      cfi: null,
      count: 1,
    );
    return reply.sentences.isNotEmpty;
  }

  @override
  Future<void> followCfiIfOffScreen(String cfi) async {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'narrationFollowCfi',
        data: ReaderFollowCfiRequestDto(cfi: cfi).toJson(),
      ),
    );
  }

  @override
  Future<void> searchInWholeBook(String query) async {
    _dataSource.send(
      ReaderWebMessageDto(route: 'searchInWholeBook', data: query),
    );
  }

  @override
  Future<void> clearSearch() async {
    _dataSource.send(const ReaderWebMessageDto(route: 'clearSearch'));
  }

  @override
  Future<void> setCurrentSearchResult(String cfi) async {
    _dataSource.send(
      ReaderWebMessageDto(route: 'setCurrentSearchResult', data: cfi),
    );
  }

  @override
  set fontColor(int argb) {
    _dataSource.send(
      ReaderWebMessageDto(route: 'setFontColor', data: Color(argb).toCssRgba()),
    );
  }

  @override
  set fontSize(double fontSize) {
    _dataSource.send(ReaderWebMessageDto(route: 'setFontSize', data: fontSize));
  }

  @override
  set lineHeight(double lineHeight) {
    _dataSource.send(
      ReaderWebMessageDto(route: 'setLineHeight', data: lineHeight),
    );
  }

  @override
  set justified(bool justified) {
    _dataSource.send(
      ReaderWebMessageDto(route: 'setJustified', data: justified),
    );
  }

  @override
  void setReadingAid({
    required bool enabled,
    required ReaderZhReadingModeEnum zhReadingMode,
    required ReadingAidLanguageEnum language,
    required bool toneSandhi,
  }) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'setReadingAid',
        data: ReaderReadingAidDto(
          enabled: enabled,
          zhReadingMode: zhReadingMode,
          language: language,
          toneSandhi: toneSandhi,
        ).toJson(),
      ),
    );
  }

  @override
  set spreadMode(ReaderSpreadModeEnum mode) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'setSpreadMode',
        data: ReaderSpreadModeDto(mode: mode).toJson(),
      ),
    );
  }

  @override
  set maxInlineSize(int pixels) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'setMaxInlineSize',
        data: <String, dynamic>{'pixels': pixels},
      ),
    );
  }

  @override
  Stream<ReaderSetStateEntity> get onSetState => _dataSource.onSetState;

  @override
  Stream<String> get onCurrentSection => _dataSource.onNarrationCurrentSection;

  @override
  Stream<String> get onNavigationLanded => _dataSource.onNavigationLanded;

  @override
  Stream<void> get onLayoutSettled => _dataSource.onLayoutSettled;

  @override
  Stream<void> get onPageMarksRepainted => _dataSource.onPageMarksRepainted;

  @override
  Stream<List<ReaderSearchResultEntity>> get onSetSearchResultList =>
      _dataSource.onSetSearchResultList;

  @override
  Stream<void> get onSearchFailed => _dataSource.onSearchFailed;

  @override
  Stream<String> get onImageClick => _dataSource.onImageClick;

  @override
  Stream<bool> get onSetWritingMode => _dataSource.onSetWritingMode;

  @override
  Stream<ReaderTextSelectionEntity> get onTextSelected =>
      _dataSource.onTextSelected;

  @override
  Stream<ReaderWordTappedEntity> get onWordTapped => _dataSource.onWordTapped;

  @override
  Stream<void> get onLookupDismissRequested =>
      _dataSource.onLookupDismissRequested;

  @override
  Stream<void> get onSelectionDismissed => _dataSource.onSelectionDismissed;

  @override
  Stream<String> get onFootnoteClick => _dataSource.onFootnoteClick;

  @override
  Future<ReaderFootnoteEntity> getFootnote(String href) async {
    final Completer<ReaderFootnoteEntity> reply =
        Completer<ReaderFootnoteEntity>();

    void onCompleteWithFailure() {
      if (!reply.isCompleted) {
        reply.completeError(const ReaderFootnoteLoadException());
      }
    }

    // The data source closes its streams only when the reader closes, so
    // either one ending means no answer is coming.
    final StreamSubscription<ReaderFootnoteEntity> contentSubscription =
        _dataSource.onFootnoteContent
            .where((ReaderFootnoteEntity footnote) => footnote.href == href)
            .listen((ReaderFootnoteEntity footnote) {
              if (!reply.isCompleted) {
                reply.complete(footnote);
              }
            }, onDone: onCompleteWithFailure);
    final StreamSubscription<String> failedSubscription = _dataSource
        .onFootnoteContentFailed
        .where((String failedHref) => failedHref == href)
        .listen(
          (String _) => onCompleteWithFailure(),
          onDone: onCompleteWithFailure,
        );

    try {
      return await reply.future.timeout(_footnoteReplyTimeout);
    } on TimeoutException catch (_, stackTrace) {
      Error.throwWithStackTrace(
        const ReaderFootnoteLoadException(),
        stackTrace,
      );
    } finally {
      await contentSubscription.cancel();
      await failedSubscription.cancel();
    }
  }

  @override
  Stream<void> get onReadingAidError => _dataSource.onReadingAidError;

  @override
  Stream<void> get onNavigationFailed => _dataSource.onNavigationFailed;

  @override
  Stream<void> get onJumpStarted => _dataSource.onJumpStarted;

  @override
  Stream<void> get onJumpEnded => _dataSource.onJumpEnded;

  @override
  Stream<ReaderChapterLoadFailureCauseEnum> get onChapterLoadFailed =>
      _dataSource.onChapterLoadFailed;

  @override
  Stream<ReaderBookScriptEnum> get onSetBookScript =>
      _dataSource.onSetBookScript;

  @override
  void clearSelection() {
    _dataSource.send(const ReaderWebMessageDto(route: 'clearSelection'));
  }

  @override
  set lookupHighlightColor(int argb) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'setLookupHighlightColor',
        data: Color(argb).toCssRgba(),
      ),
    );
  }

  @override
  set pageColor(int argb) {
    _dataSource.send(
      ReaderWebMessageDto(route: 'setPageColor', data: Color(argb).toCssRgba()),
    );
  }

  @override
  void setLookupHighlightExtent({
    required EpubCfiEntity cfi,
    int wordsBefore = 0,
    int wordsAfter = 0,
    bool isCompound = false,
  }) {
    _dataSource.send(
      ReaderWebMessageDto(
        route: 'setLookupHighlightExtent',
        data: ReaderLookupHighlightExtentDto(
          cfi: cfi.cfiString,
          wordsBefore: wordsBefore,
          wordsAfter: wordsAfter,
          isCompound: isCompound,
        ).toJson(),
      ),
    );
  }

  @override
  void clearLookupHighlight() {
    _dataSource.send(const ReaderWebMessageDto(route: 'clearLookupHighlight'));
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
