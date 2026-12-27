import 'dart:async';
import 'dart:convert';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:log_system/log_system.dart';
import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_webview_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_chapter_load_failure_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_footnote_data_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_footnote_href_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_nearby_page_shown_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_search_result_data_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_set_state_data_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spine_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_text_selection_data_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_word_tapped_data_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/nearby_page_picture_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_book_script.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_text_selection_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_render_failed_exception.dart';
import 'package:novel_glide_renderer/src/webview_snapshot/webview_snapshot_data_source.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

class ReaderWebViewDataSourceImpl implements ReaderWebViewDataSource {
  factory ReaderWebViewDataSourceImpl(
    WebViewController controller,
    WebViewSnapshotDataSource webViewSnapshotDataSource,
    IosWebViewScrollLockDataSource iosWebViewScrollLockDataSource,
    IosWebViewSelectionMenuDataSource iosWebViewSelectionMenuDataSource, {
    bool isInspectable = kProfileMode,
  }) {
    final ReaderWebViewDataSourceImpl instance = ReaderWebViewDataSourceImpl._(
      controller,
      webViewSnapshotDataSource,
    );

    controller.enableZoom(false);
    // Transparent: the host paints the page behind the WebView.
    controller.setBackgroundColor(const Color(0x00000000));
    controller.setJavaScriptMode(JavaScriptMode.unrestricted);
    controller.addJavaScriptChannel(
      _channelName,
      onMessageReceived: instance._receive,
    );

    // WKWebView-only setup. Fire-and-forget like the setup calls above:
    // nothing waits on it.
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      final Object platform = controller.platform;
      if (platform is WebKitWebViewController) {
        // The reader never scrolls natively, and a scrollable WKWebView takes
        // the swipes that turn the page while the keyboard is up.
        unawaited(
          iosWebViewScrollLockDataSource.disableScroll(
            webViewIdentifier: platform.webViewIdentifier,
          ),
        );
        // The link this menu item copies from a book opens nothing.
        unawaited(
          iosWebViewSelectionMenuDataSource.hideCopyLinkWithHighlight(
            webViewIdentifier: platform.webViewIdentifier,
          ),
        );
        // A profile build lets Safari's Web Inspector attach to the reader,
        // so a renderer fault on a test device can be read where it happened.
        // Release and debug builds keep the WebKit default. [isInspectable] is
        // a parameter only because `kProfileMode` is fixed false under
        // `flutter test`; production wiring never passes it.
        if (isInspectable) {
          unawaited(platform.setInspectable(true));
        }
      }
    }

    return instance;
  }

  ReaderWebViewDataSourceImpl._(
    this._controller,
    this._webViewSnapshotDataSource,
  );

  static const String _channelName = 'appApi';

  /// Upper bound on a render attempt. The renderer's explicit `loadFailed`
  /// handles a corrupt-book failure fast; this only guards a signal-less
  /// hang (load never ended / JS locked) so the reader can never spin
  /// forever. Generous so a slow-but-valid render on a low-end device is
  /// not mistaken for a hang.
  static const Duration _renderTimeout = Duration(seconds: 20);

  final WebViewController _controller;
  final WebViewSnapshotDataSource _webViewSnapshotDataSource;
  bool _isDisposed = false;

  /// Completes when the renderer signals `loadDone`, or completes with a
  /// [ReaderRenderFailedException] on `loadFailed`. Re-armed by [loadPage]
  /// so a retry (page reload) can await a fresh render.
  Completer<void> _loadDoneCompleter = Completer<void>();

  /// Completes once the picture being taken is there; null while none is. Only
  /// one is taken at a time: a page raised for one would be in the other.
  Completer<void>? _pictureEnd;

  /// Whether a [captureNearbyPage] waits for its page to be shown, the time in
  /// which it can be called off.
  bool _isNearbyPageAwaited = false;

  /// The `showNearbyPage` and `hideNearbyPage` requests without a reply yet, by
  /// request id. A reload of the page or the end of the reader answers them
  /// with null.
  final Map<String, Completer<Map<String, dynamic>?>> _nearbyPageRequests =
      <String, Completer<Map<String, dynamic>?>>{};
  int _nearbyPageRequestCount = 0;

  /// ========== Messages Stream Controllers ==========
  final StreamController<void> _readyStreamController =
      StreamController<void>.broadcast();
  final StreamController<ReaderSetStateEntity> _setStateStreamController =
      StreamController<ReaderSetStateEntity>.broadcast();
  final StreamController<String> _navigationLandedStreamController =
      StreamController<String>.broadcast();
  final StreamController<void> _layoutSettledStreamController =
      StreamController<void>.broadcast();
  final StreamController<void> _pageMarksRepaintedStreamController =
      StreamController<void>.broadcast();
  final StreamController<List<ReaderSearchResultEntity>>
  _searchResultStreamController =
      StreamController<List<ReaderSearchResultEntity>>.broadcast();
  final StreamController<void> _searchFailedStreamController =
      StreamController<void>.broadcast();
  final StreamController<String> _imageClickStreamController =
      StreamController<String>.broadcast();
  final StreamController<bool> _writingModeStreamController =
      StreamController<bool>.broadcast();
  final StreamController<ReaderTextSelectionEntity>
  _textSelectedStreamController =
      StreamController<ReaderTextSelectionEntity>.broadcast();
  final StreamController<ReaderWordTappedEntity> _wordTappedStreamController =
      StreamController<ReaderWordTappedEntity>.broadcast();
  final StreamController<void> _lookupDismissRequestedStreamController =
      StreamController<void>.broadcast();
  final StreamController<String> _highlightTappedStreamController =
      StreamController<String>.broadcast();
  final StreamController<void> _tappedOutsideHighlightsStreamController =
      StreamController<void>.broadcast();
  final StreamController<void> _selectionDismissedStreamController =
      StreamController<void>.broadcast();
  final StreamController<String> _footnoteClickStreamController =
      StreamController<String>.broadcast();
  final StreamController<ReaderFootnoteEntity>
  _footnoteContentStreamController =
      StreamController<ReaderFootnoteEntity>.broadcast();
  final StreamController<String> _footnoteContentFailedStreamController =
      StreamController<String>.broadcast();
  final StreamController<void> _readingAidErrorStreamController =
      StreamController<void>.broadcast();
  final StreamController<void> _navigationFailedStreamController =
      StreamController<void>.broadcast();
  final StreamController<void> _jumpStartedStreamController =
      StreamController<void>.broadcast();
  final StreamController<void> _jumpEndedStreamController =
      StreamController<void>.broadcast();
  final StreamController<ReaderChapterLoadFailureCause>
  _chapterLoadFailedStreamController =
      StreamController<ReaderChapterLoadFailureCause>.broadcast();
  final StreamController<String> _narrationCurrentSectionStreamController =
      StreamController<String>.broadcast();
  final StreamController<Map<String, String>> _chapterTitlesStreamController =
      StreamController<Map<String, String>>.broadcast();
  final StreamController<ReaderSpineDto> _readAloudSpineStreamController =
      StreamController<ReaderSpineDto>.broadcast();
  final StreamController<ReaderReadAloudPageTurnsDto>
  _readAloudPageTurnsStreamController =
      StreamController<ReaderReadAloudPageTurnsDto>.broadcast();
  final StreamController<ReaderReadAloudSentencesDto>
  _readAloudSentencesStreamController =
      StreamController<ReaderReadAloudSentencesDto>.broadcast();
  final StreamController<ReaderReadAloudSentenceBeforeDto>
  _readAloudSentenceBeforeStreamController =
      StreamController<ReaderReadAloudSentenceBeforeDto>.broadcast();
  final StreamController<ReaderReadAloudElementRangesDto>
  _readAloudElementRangesStreamController =
      StreamController<ReaderReadAloudElementRangesDto>.broadcast();
  final StreamController<ReaderReadAloudOffsetInRangeDto>
  _readAloudOffsetInRangeStreamController =
      StreamController<ReaderReadAloudOffsetInRangeDto>.broadcast();
  final StreamController<ReaderReadAloudSentencesFailedDto>
  _readAloudSentencesFailedStreamController =
      StreamController<ReaderReadAloudSentencesFailedDto>.broadcast();
  final StreamController<ReaderBookScript> _setBookScriptStreamController =
      StreamController<ReaderBookScript>.broadcast();

  /// ========== Route Handlers ==========
  /// One entry per JS-bridge route `renderer/` can send. Keys are runtime
  /// strings from JS, not a Dart enum, so this map trades the
  /// compiler-enforced exhaustiveness a `switch` never had here for O(1)
  /// dispatch and a per-route unit `_receive` can stay a lookup + call. An
  /// unregistered route is a silent no-op, matching the prior switch's
  /// fallthrough (no `default` arm). `late` because the entries tear off
  /// instance methods — a plain `final` field initializer runs before
  /// `this` exists, which `implicit_this_reference_in_initializer` forbids.
  late final Map<String, void Function(dynamic)>
  _routeHandlers = <String, void Function(dynamic)>{
    // Renderer connected the message channel + registered every route.
    // The core repo sends the initial `main` on this signal. Broadcast
    // (not a completer) — a page reload re-fires `channelReady` and must
    // re-bootstrap.
    'channelReady': _handleChannelReady,
    'loadDone': _handleLoadDone,
    'loadFailed': _handleLoadFailed,
    'navigationFailed': (dynamic _) =>
        _navigationFailedStreamController.add(null),
    'linkJumpStarted': (dynamic _) => _jumpStartedStreamController.add(null),
    'jumpEnded': (dynamic _) => _jumpEndedStreamController.add(null),
    'chapterLoadFailed': _handleChapterLoadFailed,
    'setState': _handleSetState,
    'navigationLanded': _handleNavigationLanded,
    'layoutSettled': (dynamic _) => _layoutSettledStreamController.add(null),
    'pageMarksRepainted': (dynamic _) =>
        _pageMarksRepaintedStreamController.add(null),
    'nearbyPageShown': _handleNearbyPageReply,
    'nearbyPageHidden': _handleNearbyPageReply,
    'setSearchResultList': _handleSetSearchResultList,
    'searchFailed': (dynamic _) => _searchFailedStreamController.add(null),
    'imageClick': _handleImageClick,
    'setWritingMode': _handleSetWritingMode,
    'infoLog': _handleInfoLog,
    'warningLog': _handleWarningLog,
    'onTextSelected': _handleOnTextSelected,
    'onWordTapped': _handleOnWordTapped,
    'onLookupDismissRequested': (dynamic _) =>
        _lookupDismissRequestedStreamController.add(null),
    'onHighlightTapped': _handleOnHighlightTapped,
    'onTappedOutsideHighlights': (dynamic _) =>
        _tappedOutsideHighlightsStreamController.add(null),
    'onSelectionDismissed': (dynamic _) =>
        _selectionDismissedStreamController.add(null),
    'narrationCurrentSection': _handleNarrationCurrentSection,
    'narrationToc': _handleChapterTitles,
    'readAloudSpine': _handleReadAloudSpine,
    'readAloudPageTurns': _handleReadAloudPageTurns,
    'readAloudSentences': _handleReadAloudSentences,
    'readAloudSentenceBefore': _handleReadAloudSentenceBefore,
    'readAloudElementRanges': _handleReadAloudElementRanges,
    'readAloudOffsetInRange': _handleReadAloudOffsetInRange,
    'readAloudSentencesFailed': _handleReadAloudSentencesFailed,
    // Payload-less by contract — the renderer never forwards EPUB
    // text on this route (privacy F-1).
    'onReadingAidError': (dynamic _) =>
        _readingAidErrorStreamController.add(null),
    'setBookScript': _handleSetBookScript,
    'footnoteClick': _handleFootnoteClick,
    'footnoteContent': _handleFootnoteContent,
    'footnoteContentFailed': _handleFootnoteContentFailed,
    'reportError': _handleReportError,
  };

  void _receive(JavaScriptMessage message) {
    // Decode the raw JS payload.
    final Map<String, dynamic> data = jsonDecode(message.message);

    if (data['route'] is String) {
      if (data['route'] != 'debugLog') {
        LogSystem.debug("Reader: Receive - ${data['route']} ${data['data']}");
      }

      final ReaderWebMessageDto message = ReaderWebMessageDto(
        route: data['route'],
        data: data['data'],
      );

      // Dispatch to the route's handler, if one is registered.
      _routeHandlers[message.route]?.call(message.data);
    }
  }

  void _handleChannelReady(dynamic _) {
    // The page that owed these replies is gone.
    _dropNearbyPageRequests();
    _readyStreamController.add(null);
  }

  void _handleNearbyPageReply(dynamic data) {
    if (data is Map<String, dynamic>) {
      _nearbyPageRequests.remove(data['requestId'])?.complete(data);
    }
  }

  void _dropNearbyPageRequests() {
    for (final Completer<Map<String, dynamic>?> request
        in _nearbyPageRequests.values) {
      request.complete(null);
    }
    _nearbyPageRequests.clear();
  }

  // Completer guard: a late loadDone can arrive after the render already
  // failed (loadFailed / timeout completed the completer) or after a retry
  // re-armed it — drop the stale signal, don't double-complete.
  void _handleLoadDone(dynamic data) {
    if (!_loadDoneCompleter.isCompleted) {
      _loadDoneCompleter.complete();
    }
  }

  // Initial-open failure: the renderer caught an open-time exception
  // (corrupt / unparseable EPUB). Fail the render await so the cubit
  // surfaces the error state.
  void _handleLoadFailed(dynamic data) {
    if (!_loadDoneCompleter.isCompleted) {
      _loadDoneCompleter.completeError(const ReaderRenderFailedException());
    }
  }

  void _handleSetState(dynamic data) {
    if (data is Map<String, dynamic>) {
      _setStateStreamController.add(
        ReaderSetStateDataDto.fromJson(data).toDomain(),
      );
    }
  }

  void _handleNavigationLanded(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String? cfi = data['cfi'] as String?;
      if (cfi != null) {
        _navigationLandedStreamController.add(cfi);
      }
    }
  }

  /// What the native side finds the WebView by; null on a platform the package
  /// has no native side for.
  int? get _webViewIdentifier {
    final Object platform = _controller.platform;
    return switch (platform) {
      WebKitWebViewController() => platform.webViewIdentifier,
      AndroidWebViewController() => platform.webViewIdentifier,
      _ => null,
    };
  }

  void _handleSetSearchResultList(dynamic data) {
    if (data is Map<String, dynamic>) {
      _searchResultStreamController.add(
        (data['searchResultList'] as List<dynamic>)
            .map<ReaderSearchResultEntity>(
              (dynamic e) => ReaderSearchResultDataDto.fromJson(
                e as Map<String, dynamic>,
              ).toDomain(),
            )
            .toList(),
      );
    }
  }

  void _handleImageClick(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String? src = data['src'] as String?;
      if (src != null) {
        _imageClickStreamController.add(src);
      }
    }
  }

  void _handleSetWritingMode(dynamic data) {
    if (data is Map<String, dynamic>) {
      final bool isVerticalRl = (data['isVerticalRl'] as bool?) ?? false;
      _writingModeStreamController.add(isVerticalRl);
    }
  }

  void _handleInfoLog(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String msg = (data['message'] as String?) ?? '';
      // Renderer's own info channel is free-form dev diagnostics —
      // device-local only (debug is release-suppressed), never egressed
      // to a remote sink where the arbitrary content would risk PII.
      LogSystem.debug('Renderer: $msg');
    }
  }

  void _handleWarningLog(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String msg = (data['message'] as String?) ?? '';
      // Renderer's own warning channel is free-form text we don't fully
      // control; kept device-local (debug). Genuine renderer faults
      // arrive via 'reportError' below and do reach the remote sink.
      LogSystem.debug('Renderer: $msg');
    }
  }

  void _handleOnTextSelected(dynamic data) {
    if (data is Map<String, dynamic>) {
      final ReaderTextSelectionEntity selection =
          ReaderTextSelectionDataDto.fromJson(data).toDomain();
      _textSelectedStreamController.add(selection);
    }
  }

  void _handleOnWordTapped(dynamic data) {
    if (data is Map<String, dynamic>) {
      final ReaderWordTappedEntity? word = ReaderWordTappedDataDto.fromJson(
        data,
      ).toDomain();
      if (word == null) {
        // A language this build does not know: a renderer out of step with
        // the Dart side. Looking the word up in another language's
        // dictionary would show the reader a wrong entry.
        LogSystem.warning('Reader: a tapped word named no known language');
        return;
      }
      _wordTappedStreamController.add(word);
    }
  }

  void _handleOnHighlightTapped(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String? id = data['id'] as String?;
      if (id != null) {
        _highlightTappedStreamController.add(id);
      }
    }
  }

  void _handleNarrationCurrentSection(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String? sectionHref = data['sectionHref'] as String?;
      if (sectionHref != null) {
        _narrationCurrentSectionStreamController.add(sectionHref);
      }
    }
  }

  void _handleChapterTitles(dynamic data) {
    if (data is Map<String, dynamic>) {
      final Object? sections = data['sections'];
      if (sections is Map<String, dynamic>) {
        // Keep only string-valued entries; a section whose title is
        // absent / non-string has no title.
        final Map<String, String> tocBySectionHref = <String, String>{};
        for (final MapEntry<String, dynamic> entry in sections.entries) {
          final Object? title = entry.value;
          if (title is String) {
            tocBySectionHref[entry.key] = title;
          }
        }
        _chapterTitlesStreamController.add(tocBySectionHref);
      }
    }
  }

  void _handleReadAloudSpine(dynamic data) {
    if (data is Map<String, dynamic>) {
      _readAloudSpineStreamController.add(ReaderSpineDto.fromJson(data));
    }
  }

  void _handleReadAloudPageTurns(dynamic data) {
    if (data is Map<String, dynamic>) {
      _readAloudPageTurnsStreamController.add(
        ReaderReadAloudPageTurnsDto.fromJson(data),
      );
    }
  }

  void _handleReadAloudSentences(dynamic data) {
    if (data is Map<String, dynamic>) {
      _readAloudSentencesStreamController.add(
        ReaderReadAloudSentencesDto.fromJson(data),
      );
    }
  }

  void _handleReadAloudSentenceBefore(dynamic data) {
    if (data is Map<String, dynamic>) {
      _readAloudSentenceBeforeStreamController.add(
        ReaderReadAloudSentenceBeforeDto.fromJson(data),
      );
    }
  }

  void _handleReadAloudElementRanges(dynamic data) {
    if (data is Map<String, dynamic>) {
      _readAloudElementRangesStreamController.add(
        ReaderReadAloudElementRangesDto.fromJson(data),
      );
    }
  }

  void _handleReadAloudOffsetInRange(dynamic data) {
    if (data is Map<String, dynamic>) {
      _readAloudOffsetInRangeStreamController.add(
        ReaderReadAloudOffsetInRangeDto.fromJson(data),
      );
    }
  }

  void _handleReadAloudSentencesFailed(dynamic data) {
    if (data is Map<String, dynamic>) {
      _readAloudSentencesFailedStreamController.add(
        ReaderReadAloudSentencesFailedDto.fromJson(data),
      );
    }
  }

  void _handleChapterLoadFailed(dynamic data) {
    if (data is Map<String, dynamic>) {
      final ReaderChapterLoadFailureCause? cause =
          ReaderChapterLoadFailureDto.fromJson(data).cause;
      if (cause == null) {
        // A cause this build does not know — a renderer out of step with the
        // Dart side. No notice fits it; the server logged the read failure.
        LogSystem.warning(
          'Reader: a chapter load failure named no known cause',
        );
        return;
      }
      _chapterLoadFailedStreamController.add(cause);
    }
  }

  void _handleSetBookScript(dynamic data) {
    if (data is Map<String, dynamic>) {
      final String? script = data['script'] as String?;
      // Parse the wire string; an unrecognised / absent value
      // maps to `unknown`, which the Dart gate already treats as
      // the safe Hanyu-Pinyin path.
      _setBookScriptStreamController.add(_parseBookScript(script));
    }
  }

  void _handleFootnoteClick(dynamic data) {
    if (data is Map<String, dynamic>) {
      _footnoteClickStreamController.add(
        ReaderFootnoteHrefDto.fromJson(data).href,
      );
    }
  }

  void _handleFootnoteContent(dynamic data) {
    if (data is Map<String, dynamic>) {
      _footnoteContentStreamController.add(
        ReaderFootnoteDataDto.fromJson(data).toDomain(),
      );
    }
  }

  void _handleFootnoteContentFailed(dynamic data) {
    if (data is Map<String, dynamic>) {
      _footnoteContentFailedStreamController.add(
        ReaderFootnoteHrefDto.fromJson(data).href,
      );
    }
  }

  void _handleReportError(dynamic data) {
    if (data is Map<String, dynamic>) {
      // Extract the fields the renderer sent.
      final String errorMessage =
          (data['message'] as String?) ?? 'Unknown renderer error';
      final String? source = data['source'] as String?;
      final int? line = data['line'] as int?;
      final int? column = data['column'] as int?;

      // Build the location suffix out of whichever of source/line/column
      // the renderer actually sent.
      final StringBuffer details = StringBuffer(errorMessage);
      if (source != null) {
        details.write(' at $source');
        if (line != null) {
          details.write(':$line');
          if (column != null) {
            details.write(':$column');
          }
        }
      }

      // Literal breadcrumb; the free-form renderer error text +
      // source location ride the error: channel — printed in full on
      // the device console, reduced to a type-name surrogate at the
      // remote-sink boundary (CWE-532). The renderer-supplied JS stack
      // is deliberately NOT forwarded: the foliate content iframe is
      // same-origin + allow-scripts, so EPUB-embedded script can throw
      // an attacker-controlled message that leads `Error.stack`, and
      // the stackTrace: channel is NOT redacted — forwarding it would
      // re-open the very CWE-532 egress this boundary closes.
      //
      // So that the reports can still be told apart off the device, the
      // message names two things that never come from the book: the class
      // of the error, only when it is one the platform defines, and whether
      // the error was thrown by the page or by a book document.
      final _RendererErrorName name = _RendererErrorName.fromWire(
        data['name'] as String?,
      );
      final _RendererErrorOrigin origin = _RendererErrorOrigin.fromSource(
        source,
      );
      LogSystem.error(
        'Renderer error: $name from $origin',
        error: details.toString(),
      );
    }
  }

  @override
  Future<void> loadPage(Uri uri) {
    // Fresh signal per attempt: every load (first open or a retry, including
    // one after a timeout that left the prior completer pending) awaits a new
    // completer, never a prior attempt's. `loadRequest` tears down the prior
    // page, so a superseded attempt sends no more signals.
    _loadDoneCompleter = Completer<void>();
    _dropNearbyPageRequests();

    _controller.loadRequest(uri);

    // Safety net: if the renderer neither signals loadDone nor
    // loadFailed within the bound, surface a render failure so the reader can't
    // hang forever.
    return _loadDoneCompleter.future.timeout(
      _renderTimeout,
      onTimeout: () => throw const ReaderRenderFailedException(),
    );
  }

  @override
  void notifyJumpStarted() {
    // The reader can close before the jump is asked for.
    if (!_jumpStartedStreamController.isClosed) {
      _jumpStartedStreamController.add(null);
    }
  }

  @override
  void send(ReaderWebMessageDto message) {
    _controller.runJavaScript(
      'window.communicationService.receive("${message.route}", '
      '${message.data != null ? jsonEncode(message.data) : 'undefined'})',
    );
  }

  @override
  Stream<void> get onReady => _readyStreamController.stream;

  @override
  Stream<ReaderSetStateEntity> get onSetState =>
      _setStateStreamController.stream;

  @override
  Stream<String> get onNavigationLanded =>
      _navigationLandedStreamController.stream;

  @override
  Stream<void> get onLayoutSettled => _layoutSettledStreamController.stream;

  @override
  Stream<void> get onPageMarksRepainted =>
      _pageMarksRepaintedStreamController.stream;

  @override
  Stream<List<ReaderSearchResultEntity>> get onSetSearchResultList =>
      _searchResultStreamController.stream;

  @override
  Stream<void> get onSearchFailed => _searchFailedStreamController.stream;

  @override
  Stream<String> get onImageClick => _imageClickStreamController.stream;

  @override
  Stream<bool> get onSetWritingMode => _writingModeStreamController.stream;

  @override
  Stream<ReaderTextSelectionEntity> get onTextSelected =>
      _textSelectedStreamController.stream;

  @override
  Stream<ReaderWordTappedEntity> get onWordTapped =>
      _wordTappedStreamController.stream;

  @override
  Stream<void> get onLookupDismissRequested =>
      _lookupDismissRequestedStreamController.stream;

  @override
  Stream<String> get onHighlightTapped =>
      _highlightTappedStreamController.stream;

  @override
  Stream<void> get onTappedOutsideHighlights =>
      _tappedOutsideHighlightsStreamController.stream;

  @override
  Stream<void> get onSelectionDismissed =>
      _selectionDismissedStreamController.stream;

  @override
  Stream<String> get onFootnoteClick => _footnoteClickStreamController.stream;

  @override
  Stream<ReaderFootnoteEntity> get onFootnoteContent =>
      _footnoteContentStreamController.stream;

  @override
  Stream<String> get onFootnoteContentFailed =>
      _footnoteContentFailedStreamController.stream;

  @override
  Stream<void> get onReadingAidError => _readingAidErrorStreamController.stream;

  @override
  Stream<void> get onNavigationFailed =>
      _navigationFailedStreamController.stream;

  @override
  Stream<void> get onJumpStarted => _jumpStartedStreamController.stream;

  @override
  Stream<void> get onJumpEnded => _jumpEndedStreamController.stream;

  @override
  Stream<ReaderChapterLoadFailureCause> get onChapterLoadFailed =>
      _chapterLoadFailedStreamController.stream;

  @override
  Stream<String> get onNarrationCurrentSection =>
      _narrationCurrentSectionStreamController.stream;

  @override
  Stream<Map<String, String>> get onChapterTitles =>
      _chapterTitlesStreamController.stream;

  @override
  Stream<ReaderSpineDto> get onReadAloudSpine =>
      _readAloudSpineStreamController.stream;

  @override
  Stream<ReaderReadAloudPageTurnsDto> get onReadAloudPageTurns =>
      _readAloudPageTurnsStreamController.stream;

  @override
  Stream<ReaderReadAloudSentencesDto> get onReadAloudSentences =>
      _readAloudSentencesStreamController.stream;

  @override
  Stream<ReaderReadAloudSentenceBeforeDto> get onReadAloudSentenceBefore =>
      _readAloudSentenceBeforeStreamController.stream;

  @override
  Stream<ReaderReadAloudElementRangesDto> get onReadAloudElementRanges =>
      _readAloudElementRangesStreamController.stream;

  @override
  Stream<ReaderReadAloudOffsetInRangeDto> get onReadAloudOffsetInRange =>
      _readAloudOffsetInRangeStreamController.stream;

  @override
  Stream<ReaderReadAloudSentencesFailedDto> get onReadAloudSentencesFailed =>
      _readAloudSentencesFailedStreamController.stream;

  @override
  Stream<ReaderBookScript> get onSetBookScript =>
      _setBookScriptStreamController.stream;

  static ReaderBookScript _parseBookScript(String? wire) {
    switch (wire) {
      case 'hant':
        return ReaderBookScript.hant;
      case 'hans':
        return ReaderBookScript.hans;
      default:
        return ReaderBookScript.unknown;
    }
  }

  @override
  Future<ui.Image?> captureViewportSnapshot() async {
    if (_isNearbyPageAwaited) {
      _isNearbyPageAwaited = false;
      // Ends the renderer's wait for the page, so its answer comes at once.
      unawaited(_requestNearbyPage('hideNearbyPage'));
    }
    final Completer<void> end = await _startPicture();
    try {
      return await _takePicture();
    } finally {
      _endPicture(end);
    }
  }

  @override
  Future<NearbyPagePictureEntity?> captureNearbyPage(int pageOffset) async {
    final Completer<void> end = await _startPicture();
    try {
      _isNearbyPageAwaited = true;
      final Map<String, dynamic>? reply = await _requestNearbyPage(
        'showNearbyPage',
        <String, dynamic>{'pageOffset': pageOffset},
      );
      final bool isWanted = _isNearbyPageAwaited;
      _isNearbyPageAwaited = false;
      if (reply == null) {
        return null;
      }
      final ReaderNearbyPageShownDto shown = ReaderNearbyPageShownDto.fromJson(
        reply,
      );
      final String? sectionCfi = shown.sectionCfi;
      final int? chapterCurrentPage = shown.chapterCurrentPage;
      if (sectionCfi == null || chapterCurrentPage == null) {
        return null;
      }
      final ui.Image? picture = await _takeNearbyPicture(isWanted: isWanted);
      return picture == null
          ? null
          : NearbyPagePictureEntity(
              sectionCfi: sectionCfi,
              chapterCurrentPage: chapterCurrentPage,
              picture: picture,
            );
    } finally {
      _endPicture(end);
    }
  }

  /// Takes the picture of the nearby page now shown, unless it was called off,
  /// and has the page put away again whatever comes of it.
  Future<ui.Image?> _takeNearbyPicture({required bool isWanted}) async {
    ui.Image? picture;
    try {
      picture = isWanted ? await _takePictureInSight() : null;
    } finally {
      await _requestNearbyPage('hideNearbyPage');
    }
    if (_isDisposed) {
      picture?.dispose();
      return null;
    }
    return picture;
  }

  /// Takes a picture, or answers null once the app goes out of sight. The
  /// picture would wait until the app is back, and with it every page move,
  /// also one of read-aloud, which goes on in the background.
  Future<ui.Image?> _takePictureInSight() async {
    if (_isAppOutOfSight) {
      return null;
    }
    final Completer<ui.Image?> appLeft = Completer<ui.Image?>();
    final AppLifecycleListener lifecycleListener = AppLifecycleListener(
      onHide: () {
        if (!appLeft.isCompleted) {
          appLeft.complete(null);
        }
      },
    );
    try {
      return await Future.any(<Future<ui.Image?>>[
        _takePictureBefore(appLeft),
        appLeft.future,
      ]);
    } finally {
      lifecycleListener.dispose();
    }
  }

  /// The listener tells only of the app leaving, not that it has left.
  bool get _isAppOutOfSight => switch (WidgetsBinding.instance.lifecycleState) {
    AppLifecycleState.hidden ||
    AppLifecycleState.paused ||
    AppLifecycleState.detached => true,
    AppLifecycleState.resumed || AppLifecycleState.inactive || null => false,
  };

  /// Takes a picture, and releases one that comes after [end].
  Future<ui.Image?> _takePictureBefore(Completer<ui.Image?> end) async {
    final ui.Image? picture = await _takePicture();
    if (end.isCompleted) {
      picture?.dispose();
      return null;
    }
    return picture;
  }

  /// Sends a nearby page request and answers its reply; null when the page or
  /// the reader goes before there is one.
  Future<Map<String, dynamic>?> _requestNearbyPage(
    String route, [
    Map<String, dynamic> data = const <String, dynamic>{},
  ]) async {
    if (_isDisposed) {
      return null;
    }
    _nearbyPageRequestCount++;
    final String requestId = '$_nearbyPageRequestCount';
    final Completer<Map<String, dynamic>?> reply =
        _nearbyPageRequests[requestId] = Completer<Map<String, dynamic>?>();
    send(
      ReaderWebMessageDto(
        route: route,
        data: <String, dynamic>{'requestId': requestId, ...data},
      ),
    );
    return reply.future;
  }

  /// Waits for the picture being taken, if any, and starts the next one, which
  /// [_endPicture] ends.
  Future<Completer<void>> _startPicture() async {
    while (_pictureEnd != null) {
      await _pictureEnd!.future;
    }
    return _pictureEnd = Completer<void>();
  }

  void _endPicture(Completer<void> end) {
    _pictureEnd = null;
    end.complete();
  }

  Future<ui.Image?> _takePicture() async {
    final int? webViewIdentifier = _webViewIdentifier;
    if (webViewIdentifier == null) {
      return null;
    }
    final ui.Image? picture = await _webViewSnapshotDataSource.takeSnapshot(
      webViewIdentifier: webViewIdentifier,
    );
    if (_isDisposed) {
      // The reader closed meanwhile: nobody is left to show it.
      picture?.dispose();
      return null;
    }
    return picture;
  }

  @override
  Future<void> dispose() async {
    _isDisposed = true;
    _dropNearbyPageRequests();
    // Disconnect the source before closing the sinks: removing the JS channel
    // stops `_receive` from firing, so no late channel message can add to a
    // stream controller after it is closed below. Order is load-bearing.
    await _controller.removeJavaScriptChannel(_channelName);

    // Close every message sink now that no late channel message can reach them.
    await _readyStreamController.close();
    await _setStateStreamController.close();
    await _layoutSettledStreamController.close();
    await _pageMarksRepaintedStreamController.close();
    await _navigationLandedStreamController.close();
    await _searchResultStreamController.close();
    await _searchFailedStreamController.close();
    await _imageClickStreamController.close();
    await _writingModeStreamController.close();
    await _textSelectedStreamController.close();
    await _wordTappedStreamController.close();
    await _lookupDismissRequestedStreamController.close();
    await _highlightTappedStreamController.close();
    await _tappedOutsideHighlightsStreamController.close();
    await _selectionDismissedStreamController.close();
    await _footnoteClickStreamController.close();
    await _footnoteContentStreamController.close();
    await _footnoteContentFailedStreamController.close();
    await _readingAidErrorStreamController.close();
    await _navigationFailedStreamController.close();
    await _jumpStartedStreamController.close();
    await _jumpEndedStreamController.close();
    await _chapterLoadFailedStreamController.close();
    await _narrationCurrentSectionStreamController.close();
    await _chapterTitlesStreamController.close();
    await _readAloudSpineStreamController.close();
    await _readAloudPageTurnsStreamController.close();
    await _readAloudSentencesStreamController.close();
    await _readAloudSentenceBeforeStreamController.close();
    await _readAloudElementRangesStreamController.close();
    await _readAloudOffsetInRangeStreamController.close();
    await _readAloudSentencesFailedStreamController.close();
    await _setBookScriptStreamController.close();
  }
}

/// The class of a renderer error, kept only when the platform defines it:
/// the page's own error classes, and anything a book's script throws, could
/// carry a name that quotes the book.
enum _RendererErrorName {
  error('Error'),
  aggregateError('AggregateError'),
  evalError('EvalError'),
  rangeError('RangeError'),
  referenceError('ReferenceError'),
  syntaxError('SyntaxError'),
  typeError('TypeError'),
  uriError('URIError'),
  abortError('AbortError'),
  dataCloneError('DataCloneError'),
  encodingError('EncodingError'),
  hierarchyRequestError('HierarchyRequestError'),
  indexSizeError('IndexSizeError'),
  invalidAccessError('InvalidAccessError'),
  invalidCharacterError('InvalidCharacterError'),
  invalidStateError('InvalidStateError'),
  networkError('NetworkError'),
  notAllowedError('NotAllowedError'),
  notFoundError('NotFoundError'),
  notSupportedError('NotSupportedError'),
  quotaExceededError('QuotaExceededError'),
  securityError('SecurityError'),
  timeoutError('TimeoutError'),

  /// An error class the platform does not define.
  other(null),

  /// No error object came with the report.
  none(null);

  const _RendererErrorName(this.wireName);

  /// The `name` the page sends for this class.
  final String? wireName;

  static _RendererErrorName fromWire(String? wireName) {
    if (wireName == null) {
      return none;
    }
    for (final _RendererErrorName name in values) {
      if (name.wireName == wireName) {
        return name;
      }
    }
    return other;
  }

  /// The class as the page names it, so a report reads `TypeError`.
  @override
  String toString() => wireName ?? name;
}

/// Where a renderer error was thrown.
enum _RendererErrorOrigin {
  /// The renderer page's own script.
  page,

  /// A book document: foliate loads each section from a `blob:` URL.
  book,

  /// The report names no script, as a logged or rejected error doesn't.
  unknown;

  static _RendererErrorOrigin fromSource(String? source) {
    if (source == null || source.isEmpty) {
      return unknown;
    }
    if (source.startsWith('blob:')) {
      return book;
    }
    return page;
  }

  @override
  String toString() => name;
}
