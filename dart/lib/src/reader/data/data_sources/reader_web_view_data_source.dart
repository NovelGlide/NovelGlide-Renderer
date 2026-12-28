import 'dart:ui' as ui;

import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spine_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_web_message_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_book_script_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_nearby_page_picture_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_search_result_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_text_selection_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';

abstract class ReaderWebViewDataSource {
  Future<void> loadPage(Uri uri);

  void send(ReaderWebMessageDto message);

  /// Emits once per page load when the renderer's `AppContainer` has created
  /// its `FlutterChannel` and registered its routes — the only reliable
  /// "renderer JS is ready to receive" signal (the WebView's `onPageFinished`
  /// fires too early / for `about:blank` on iOS). The core repository sends the
  /// initial `main` on this, so a bootstrap message can never hit an undefined
  /// `communicationService`.
  Stream<void> get onReady;

  /// A picture of the visible part of the page, which the WebView draws itself:
  /// what Flutter holds of it can be the page before, and on iOS nothing. It
  /// waits by itself until every change made to the page so far is ready to be
  /// drawn. Null when none could be taken.
  ///
  /// It goes before a [captureNearbyPage] whose page is not shown yet, which
  /// then answers null, and after one whose page is.
  Future<ui.Image?> captureViewportSnapshot();

  /// A picture of the page [pageOffset] pages on from the one in view, negative
  /// for one before it. The page is raised over the one in view for as long as
  /// that takes, so the WebView has to be covered until this answers: by then
  /// the page in view is drawn again.
  ///
  /// Null when there is no such page laid out (the book ends, or it is past the
  /// chapter beside the one in view), or none could be taken.
  Future<ReaderNearbyPagePictureEntity?> captureNearbyPage(int pageOffset);

  Stream<ReaderSetStateEntity> get onSetState;

  /// Emits the CFI of the page in view once a navigation is over, also one that
  /// failed; a book that fails to open emits none. The WebView may not have
  /// drawn it yet; [captureViewportSnapshot] waits for that by itself. Unlike
  /// [onSetState], this fires only for nav code paths (`nextPage` / `prevPage` /
  /// `goto` / a voice's follow / a tapped link / the opening of a book), not for
  /// resize / fonts.ready / setSpreadMode reflows. Use this as the gate signal
  /// for post-navigation overlay clear / recapture.
  Stream<String> get onNavigationLanded;

  /// Emits once the renderer's `#container` has stopped resizing and the
  /// layout is re-columnized. Carries no payload — the consumer
  /// reads the current page identity itself. The complement of
  /// [onNavigationLanded]: that one means "a navigation is over", this one
  /// means "the viewport changed and the layout re-settled".
  ///
  /// They are separate routes because their cache policies are opposite — a
  /// navigation must not clobber a fresher cached frame, whereas after a
  /// resize every cached frame is stale by definition. A single route with a
  /// kind field would push that fork into every consumer.
  Stream<void> get onLayoutSettled;

  /// Emits once a change to what is drawn over the page's text is on the page: a
  /// text selection that went away, a highlight, a search mark or the readings.
  /// Any picture of the page taken before it is stale. Carries no payload.
  Stream<void> get onPageMarksRepainted;

  Stream<List<ReaderSearchResultEntity>> get onSetSearchResultList;

  Stream<void> get onSearchFailed;

  Stream<String> get onImageClick;

  Stream<bool> get onSetWritingMode;

  Stream<ReaderTextSelectionEntity> get onTextSelected;

  Stream<ReaderWordTappedEntity> get onWordTapped;

  Stream<void> get onLookupDismissRequested;

  Stream<String> get onHighlightTapped;

  /// Emits when the reader, editing highlights, taps the text where none is.
  Stream<void> get onTappedOutsideHighlights;

  Stream<void> get onSelectionDismissed;

  /// The href of a footnote link the reader tapped. The renderer starts
  /// laying the note out at once and answers on [onFootnoteContent] or
  /// [onFootnoteContentFailed].
  Stream<String> get onFootnoteClick;

  Stream<ReaderFootnoteEntity> get onFootnoteContent;

  /// The href of a tapped footnote whose content the renderer could not get;
  /// sent instead of [onFootnoteContent].
  Stream<String> get onFootnoteContentFailed;

  Stream<void> get onReadingAidError;

  Stream<void> get onNavigationFailed;

  Stream<void> get onJumpStarted;

  /// Tells [onJumpStarted] of a jump the host is about to ask for. Call it
  /// before [send], so the start always comes before the renderer's answer that
  /// the jump has ended. A jump by a tapped link is told of by the renderer.
  void notifyJumpStarted();

  Stream<void> get onJumpEnded;

  /// A chapter of the open book failed to load while the reader was showing
  /// content, so it shows blank; the rest of the book reads on.
  Stream<ReaderChapterLoadFailureCauseEnum> get onChapterLoadFailed;

  /// The container-relative href of the spine section now in view, pushed by the
  /// renderer on section change.
  Stream<String> get onNarrationCurrentSection;

  /// The book's TOC chapter titles keyed by container-relative section href,
  /// pushed once per book open.
  Stream<Map<String, String>> get onChapterTitles;

  /// Every section of the book's spine in spine order, answering a
  /// `readAloudSpine` request.
  Stream<ReaderSpineDto> get onReadAloudSpine;

  /// Where the sentence a `readAloudHighlight` shows crosses onto following
  /// pages, sent once the renderer has measured it.
  Stream<ReaderReadAloudPageTurnsDto> get onReadAloudPageTurns;

  /// A run of sentences answering the `readAloudSentences` request of the
  /// same `requestId`.
  Stream<ReaderReadAloudSentencesDto> get onReadAloudSentences;

  /// The sentence before a position, answering the `readAloudSentenceBefore`
  /// request of the same `requestId`.
  Stream<ReaderReadAloudSentenceBeforeDto> get onReadAloudSentenceBefore;

  /// The read range of each asked element, answering the
  /// `readAloudElementRanges` request of the same `requestId`.
  Stream<ReaderReadAloudElementRangesDto> get onReadAloudElementRanges;

  /// The read characters between two positions, answering the
  /// `readAloudOffsetInRange` request of the same `requestId`.
  Stream<ReaderReadAloudOffsetInRangeDto> get onReadAloudOffsetInRange;

  /// A `readAloudSentences`, `readAloudSentenceBefore`,
  /// `readAloudElementRanges` or `readAloudOffsetInRange` request whose
  /// section or position the renderer could not read; sent instead of its
  /// reply, never with it.
  Stream<ReaderReadAloudSentencesFailedDto> get onReadAloudSentencesFailed;

  Stream<ReaderBookScriptEnum> get onSetBookScript;

  Future<void> dispose();
}
