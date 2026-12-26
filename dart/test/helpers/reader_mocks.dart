import 'dart:async';

import 'package:mocktail/mocktail.dart';
import 'package:novel_glide_renderer/src/ios_webview_scroll_lock/ios_webview_scroll_lock_data_source.dart';
import 'package:novel_glide_renderer/src/ios_webview_selection_menu/ios_webview_selection_menu_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_sources/reader_webview_data_source.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_text_selection_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_server_repository.dart';
import 'package:novel_glide_renderer/src/reader/domain/repositories/reader_snapshot_repository.dart';
import 'package:novel_glide_renderer/src/webview_page/webview_page_data_source.dart';

// A mock of an interface that exposes a Stream or a Listenable is a class that
// extends this marker's proxy and hand-wires each such getter to a real
// controller, so a test can push events through it; the rest of the surface
// falls through to `Mock.noSuchMethod`, so `verify()` and `when()` work on it.
abstract class _StreamlessSurface {}

class _StreamlessMockProxy extends Mock implements _StreamlessSurface {}

class MockReaderWebViewDataSource extends _StreamlessMockProxy
    implements ReaderWebViewDataSource {
  /// The renderer's bootstrap-ready signal (replaces the retired
  /// `onPageFinished` gate) — broadcast, not a completer, because a page
  /// reload re-fires it and must re-bootstrap.
  final StreamController<void> onReadyController =
      StreamController<void>.broadcast();
  final StreamController<ReaderSetStateEntity> onSetStateController =
      StreamController<ReaderSetStateEntity>.broadcast();

  /// The renderer's section-in-view push.
  final StreamController<String> onNarrationCurrentSectionController =
      StreamController<String>.broadcast();

  /// The renderer's once-per-book-open TOC push (sectionHref → chapter title).
  final StreamController<Map<String, String>> onChapterTitlesController =
      StreamController<Map<String, String>>.broadcast();

  final StreamController<String> onPaintConfirmedController =
      StreamController<String>.broadcast();
  final StreamController<ReaderReadAloudPageTurnsDto>
  onReadAloudPageTurnsController =
      StreamController<ReaderReadAloudPageTurnsDto>.broadcast();
  final StreamController<ReaderReadAloudSentencesDto>
  onReadAloudSentencesController =
      StreamController<ReaderReadAloudSentencesDto>.broadcast();
  final StreamController<ReaderReadAloudSentenceBeforeDto>
  onReadAloudSentenceBeforeController =
      StreamController<ReaderReadAloudSentenceBeforeDto>.broadcast();
  final StreamController<ReaderReadAloudElementRangesDto>
  onReadAloudElementRangesController =
      StreamController<ReaderReadAloudElementRangesDto>.broadcast();
  final StreamController<ReaderReadAloudOffsetInRangeDto>
  onReadAloudOffsetInRangeController =
      StreamController<ReaderReadAloudOffsetInRangeDto>.broadcast();
  final StreamController<ReaderReadAloudSentencesFailedDto>
  onReadAloudSentencesFailedController =
      StreamController<ReaderReadAloudSentencesFailedDto>.broadcast();
  final StreamController<List<ReaderSearchResultEntity>>
  onSetSearchResultListController =
      StreamController<List<ReaderSearchResultEntity>>.broadcast();
  final StreamController<void> onSearchFailedController =
      StreamController<void>.broadcast();
  final StreamController<String> onImageClickController =
      StreamController<String>.broadcast();
  final StreamController<bool> onSetWritingModeController =
      StreamController<bool>.broadcast();
  final StreamController<ReaderTextSelectionEntity> onTextSelectedController =
      StreamController<ReaderTextSelectionEntity>.broadcast();
  final StreamController<String> onHighlightTappedController =
      StreamController<String>.broadcast();
  final StreamController<void> onTappedOutsideHighlightsController =
      StreamController<void>.broadcast();
  final StreamController<void> onSelectionDismissedController =
      StreamController<void>.broadcast();
  final StreamController<String> onFootnoteClickController =
      StreamController<String>.broadcast();
  final StreamController<ReaderFootnoteEntity> onFootnoteContentController =
      StreamController<ReaderFootnoteEntity>.broadcast();
  final StreamController<String> onFootnoteContentFailedController =
      StreamController<String>.broadcast();
  final StreamController<void> onReadingAidErrorController =
      StreamController<void>.broadcast();
  final StreamController<void> onNavigationFailedController =
      StreamController<void>.broadcast();
  final StreamController<void> onLinkJumpStartedController =
      StreamController<void>.broadcast();
  final StreamController<void> onLinkJumpEndedController =
      StreamController<void>.broadcast();
  final StreamController<ReaderChapterLoadFailureCause>
  onChapterLoadFailedController =
      StreamController<ReaderChapterLoadFailureCause>.broadcast();
  final StreamController<ReaderWordTappedEntity> onWordTappedController =
      StreamController<ReaderWordTappedEntity>.broadcast();
  final StreamController<void> onLookupDismissRequestedController =
      StreamController<void>.broadcast();

  @override
  Stream<void> get onReady => onReadyController.stream;

  @override
  Stream<ReaderSetStateEntity> get onSetState => onSetStateController.stream;

  Completer<void> paintCompleter = Completer<void>()..complete();

  @override
  Future<void> waitForPaint() => paintCompleter.future;

  @override
  Stream<String> get onPaintConfirmed => onPaintConfirmedController.stream;

  @override
  Stream<ReaderReadAloudPageTurnsDto> get onReadAloudPageTurns =>
      onReadAloudPageTurnsController.stream;

  @override
  Stream<ReaderReadAloudSentencesDto> get onReadAloudSentences =>
      onReadAloudSentencesController.stream;

  @override
  Stream<ReaderReadAloudSentenceBeforeDto> get onReadAloudSentenceBefore =>
      onReadAloudSentenceBeforeController.stream;

  @override
  Stream<ReaderReadAloudElementRangesDto> get onReadAloudElementRanges =>
      onReadAloudElementRangesController.stream;

  @override
  Stream<ReaderReadAloudOffsetInRangeDto> get onReadAloudOffsetInRange =>
      onReadAloudOffsetInRangeController.stream;

  @override
  Stream<ReaderReadAloudSentencesFailedDto> get onReadAloudSentencesFailed =>
      onReadAloudSentencesFailedController.stream;

  @override
  Stream<String> get onNarrationCurrentSection =>
      onNarrationCurrentSectionController.stream;

  @override
  Stream<Map<String, String>> get onChapterTitles =>
      onChapterTitlesController.stream;

  @override
  Stream<List<ReaderSearchResultEntity>> get onSetSearchResultList =>
      onSetSearchResultListController.stream;

  @override
  Stream<void> get onSearchFailed => onSearchFailedController.stream;

  @override
  Stream<String> get onImageClick => onImageClickController.stream;

  @override
  Stream<bool> get onSetWritingMode => onSetWritingModeController.stream;

  @override
  Stream<ReaderTextSelectionEntity> get onTextSelected =>
      onTextSelectedController.stream;

  @override
  Stream<String> get onHighlightTapped => onHighlightTappedController.stream;

  @override
  Stream<void> get onTappedOutsideHighlights =>
      onTappedOutsideHighlightsController.stream;

  @override
  Stream<void> get onSelectionDismissed =>
      onSelectionDismissedController.stream;

  @override
  Stream<String> get onFootnoteClick => onFootnoteClickController.stream;

  @override
  Stream<void> get onReadingAidError => onReadingAidErrorController.stream;

  @override
  Stream<void> get onNavigationFailed => onNavigationFailedController.stream;

  @override
  Stream<void> get onLinkJumpStarted => onLinkJumpStartedController.stream;

  @override
  Stream<void> get onLinkJumpEnded => onLinkJumpEndedController.stream;

  @override
  Stream<ReaderChapterLoadFailureCause> get onChapterLoadFailed =>
      onChapterLoadFailedController.stream;

  @override
  Stream<ReaderWordTappedEntity> get onWordTapped =>
      onWordTappedController.stream;

  @override
  Stream<void> get onLookupDismissRequested =>
      onLookupDismissRequestedController.stream;

  @override
  Stream<ReaderFootnoteEntity> get onFootnoteContent =>
      onFootnoteContentController.stream;

  @override
  Stream<String> get onFootnoteContentFailed =>
      onFootnoteContentFailedController.stream;
}

// `ReaderServerRepository`, `ReaderSnapshotRepository` and the iOS data
// sources are narrow Future-returning interfaces with no Stream or Listenable
// surface, so a plain `Mock` is enough.
class MockReaderServerRepository extends Mock
    implements ReaderServerRepository {}

class MockReaderSnapshotRepository extends Mock
    implements ReaderSnapshotRepository {}

class MockWebViewPageDataSource extends Mock implements WebViewPageDataSource {}

class MockIosWebViewScrollLockDataSource extends Mock
    implements IosWebViewScrollLockDataSource {}

class MockIosWebViewSelectionMenuDataSource extends Mock
    implements IosWebViewSelectionMenuDataSource {}
