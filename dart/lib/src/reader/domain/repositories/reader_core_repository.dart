import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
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
import 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_language_enum.dart';

abstract class ReaderCoreRepository {
  /// Opens the EPUB file at [bookPath] in the renderer, at [cfi], or else at
  /// [pageIdentifier]: a content document's URL from the container's root, as
  /// the book writes it (`OEBPS/ch%201.xhtml#p2`), or its bare file name,
  /// decoded, as the oldest bookmarks hold. Where the file has no such place,
  /// the book opens at the file's first page; where the book has no such file,
  /// at the book's. `onNavigationFailed` tells of both.
  Future<void> initialize({
    required String bookPath,
    required ReaderSpreadModeEnum spreadMode,
    String? pageIdentifier,
    EpubCfiEntity? cfi,
  });

  Future<void> goTo({String? pageIdentifier, EpubCfiEntity? cfi});

  /// Re-attempt the current book's render in place after a render failure:
  /// re-arm the load-done signal and reload the WebView page on the existing
  /// controller + still-running server (a fresh renderer bootstrap). Throws
  /// [ReaderRenderFailedException] on the same terms as [initialize].
  Future<void> reload();

  /// Turns to the next page in reading order. A host maps left and right to it
  /// with [ReaderSetStateEntity.isRtl].
  Future<void> goToNextPage();

  /// Turns to the previous page in reading order. A host maps left and right to
  /// it with [ReaderSetStateEntity.isRtl].
  Future<void> goToPreviousPage();

  /// Up to [count] consecutive sentences of the spine section named
  /// [sectionHref] (its decoded container-relative file name), from the one holding the first read character not before
  /// [cfi], or from the section's first sentence when [cfi] is null; fewer
  /// when the section ends first, none when it has nothing to read from there
  /// on. Works for a section the reader is not on.
  ///
  /// Throws [ReaderSectionTextException] when the renderer cannot read the
  /// section or the position, and [ReaderBridgeNoReplyException] when it does
  /// not answer.
  Future<ReaderReadAloudSentencesEntity> getReadAloudSentences({
    required String sectionHref,
    required String? cfi,
    required int count,
  });

  /// The sentence of the spine section named [sectionHref] that comes before
  /// [cfi], or the section's last sentence when [cfi] is null.
  ///
  /// Throws [ReaderSectionTextException] when the renderer cannot read the
  /// section or the position, and [ReaderBridgeNoReplyException] when it does
  /// not answer.
  Future<ReaderReadAloudSentenceBeforeEntity> getReadAloudSentenceBefore({
    required String sectionHref,
    required String? cfi,
  });

  /// The read range of each element of the spine section named [sectionHref]
  /// whose id is in [elementIds], one entry per id in the same order; null
  /// for an id the section does not have, or an element with nothing to read.
  /// Its positions compare with the section's sentence positions.
  ///
  /// Throws [ReaderSectionTextException] when the renderer cannot read the
  /// section, and [ReaderBridgeNoReplyException] when it does not answer.
  Future<List<ReaderReadAloudElementRangeEntity?>> getElementRanges({
    required String sectionHref,
    required List<String> elementIds,
  });

  /// How many read characters of the spine section named [sectionHref] lie
  /// from [startCfi] (included) up to [cfi] (left out), counted as
  /// [ReaderReadAloudElementRangeEntity.length] is: 0 when [cfi] is at or
  /// before [startCfi], and no more than the count up to [endCfi].
  ///
  /// Throws [ReaderSectionTextException] when the renderer cannot read the
  /// section or a position, and [ReaderBridgeNoReplyException] when it does
  /// not answer.
  Future<int> getOffsetInRange({
    required String sectionHref,
    required String startCfi,
    required String endCfi,
    required String cfi,
  });

  /// Every section of the book's spine in spine order, each marked linear or
  /// not: the files the reader pages through, which the table of contents
  /// does not list when a chapter spans several files, and the non-linear
  /// ones a link leads to. Asked of the renderer once per session.
  ///
  /// Throws [ReaderBridgeNoReplyException] when the renderer does not answer,
  /// or as soon as the reader closes; the next call asks again.
  Future<ReaderSpineEntity> getSpine();

  /// The first of [sectionHrefs], in their order, that has text a voice speaks
  /// (the renderer finds a sentence in it), so a cover page before the first
  /// chapter is passed over. Null when none has text. Each section is asked of
  /// the renderer once per session.
  ///
  /// Throws [ReaderSectionTextException] at a section the renderer cannot lay
  /// out, which is not passed over (it has text no voice can get), and
  /// [ReaderBridgeNoReplyException] when the renderer does not answer; either
  /// way, the next call asks again.
  Future<String?> getFirstReadableSection(List<String> sectionHrefs);

  /// The chapter title the book's table of contents gives the spine section
  /// named [sectionHref]: its own entry, or for a section with none (a
  /// chapter split over several files) the entry the reader labels its pages
  /// with. Null when no entry covers the section, the book has no table of
  /// contents, or the renderer has not sent it yet.
  String? getChapterTitle(String sectionHref);

  /// Shows [cfi] only when its first character is not on the visible page; a
  /// position already on screen leaves the reader where it is.
  Future<void> followCfiIfOffScreen(String cfi);

  /// Highlights the sentence from [startCfi] (its first character) to [endCfi]
  /// (just after its last), replacing any earlier one, and brings the page to
  /// it when that is not in view. Where it then goes on to a following page
  /// arrives on [onReadAloudPageTurns].
  ///
  /// With an [elementId], the element of that id in the sentence's section is
  /// highlighted whole instead, and its page turns are measured over the
  /// element's text; an id the section does not have leaves the sentence
  /// highlighted. Null for a voice that reads sentences, not elements.
  Future<void> readAloudHighlight({
    required String startCfi,
    required String endCfi,
    required String? elementId,
  });

  /// Removes the highlight [readAloudHighlight] drew.
  Future<void> readAloudClearHighlight();

  /// The measure of each [readAloudHighlight] not replaced or cleared before
  /// it landed.
  Stream<ReaderReadAloudPageTurnsEntity> get onReadAloudPageTurns;

  Future<void> searchInWholeBook(String query);

  Future<void> clearSearch();

  Future<void> setCurrentSearchResult(String cfi);

  set fontColor(int fontColorArgb);

  set fontSize(double fontSize);

  set lineHeight(double lineHeight);

  set justified(bool justified);

  /// Toggle the CJK reading-aid overlay (furigana / pinyin), pick the
  /// resolved Chinese notation mode, and pick the per-book language
  /// override. Coupled values, so a method rather than scalar setters.
  /// [zhReadingMode] is already resolved by the cubit — never
  /// [ReaderZhReadingModeEnum.auto].
  void setReadingAid({
    required bool enabled,
    required ReaderZhReadingModeEnum zhReadingMode,
    required ReadingAidLanguageEnum language,
    required bool toneSandhi,
  });

  set spreadMode(ReaderSpreadModeEnum mode);

  /// Pin the renderer's per-column max inline size (CSS pixels). Locks
  /// the spread-feasibility threshold inside Flutter's contract space
  /// rather than inheriting foliate-js's default. Idempotent on the
  /// renderer side; safe to call once at reader init.
  set maxInlineSize(int pixels);

  Stream<ReaderSetStateEntity> get onSetState;

  /// Emits the file name of the spine section on screen whenever it changes,
  /// in the form the book's chapter list uses. Unlike
  /// [ReaderSetStateEntity.chapterIdentifier], which names the TOC entry and is
  /// empty on a page no entry covers, this always names the section shown.
  Stream<String> get onCurrentSection;

  /// Emits the CFI of the page in view once a navigation is over: a page turn,
  /// a voice's follow, a tapped link's jump, a [goTo] or the opening of a book.
  /// One that failed emits too, with the page then in view; [onNavigationFailed]
  /// also tells of a failed [goTo] or link, or a book opened at a lost place. A
  /// book that fails to open emits none. The WebView may not have drawn the page
  /// yet; a picture of it waits for that by itself. Use as the gate signal for
  /// post-nav overlay clear / recapture.
  Stream<String> get onNavigationLanded;

  /// Emits once the viewport has stopped resizing and the page is laid out
  /// again. Carries no payload. Separate from [onNavigationLanded]
  /// because the two carry opposite cache policies: a navigation must not
  /// clobber a fresher cached frame, a resize invalidates every cached frame.
  Stream<void> get onLayoutSettled;

  /// Emits once a change to what is drawn over the page's text is on the page: a
  /// text selection that went away, a highlight, a search mark or the readings.
  /// Any picture of the page taken before it is stale. Carries no payload.
  Stream<void> get onPageMarksRepainted;

  Stream<List<ReaderSearchResultEntity>> get onSetSearchResultList;

  /// Fires when the renderer's current whole-book search failed before it
  /// finished; it then sends no result list.
  Stream<void> get onSearchFailed;

  Stream<String> get onImageClick;

  Stream<bool> get onSetWritingMode;

  Stream<ReaderTextSelectionEntity> get onTextSelected;

  /// Emits when the user single-taps a CJK word, carrying the resolved
  /// lookup surface, CFI, book language, and anchor rect for the
  /// dictionary-lookup popover. A tap is distinct from a text selection
  /// (which flows through [onTextSelected]).
  Stream<ReaderWordTappedEntity> get onWordTapped;

  /// Emits when the user taps the page while the lookup popover is open: the
  /// tap closes the popover instead of looking up the word under it.
  Stream<void> get onLookupDismissRequested;

  Stream<void> get onSelectionDismissed;

  /// The href of a footnote link the reader tapped; its content follows
  /// through [getFootnote].
  Stream<String> get onFootnoteClick;

  /// The content of the footnote [href] names, which the renderer starts
  /// fetching when the link is tapped; this sends nothing. Listen before the
  /// reply can arrive: call it in the same synchronous section that receives
  /// the [onFootnoteClick] event.
  ///
  /// Throws [ReaderFootnoteLoadException] when the renderer cannot get the
  /// content or does not answer, or as soon as the reader closes.
  Future<ReaderFootnoteEntity> getFootnote(String href);

  /// Emits when the renderer failed to render the reading-aid overlay for
  /// the current page (e.g. the tokenizer dictionary could not load).
  /// Carries no payload — reading continues; the UI shows a non-blocking
  /// error chip. The renderer never forwards any EPUB text on this route.
  Stream<void> get onReadingAidError;

  /// Emits when a place can't be found: the target of a [goTo] or of a tapped
  /// in-text link, which leaves the page in view, or the place a book was to
  /// open at, which opens at the start of its chapter, or of the book when no
  /// file holds the place, and emits once the book is open. Carries no payload;
  /// the UI tells the reader. Distinct from an initial-load failure, which surfaces as a
  /// thrown [ReaderRenderFailedException] from [initialize].
  Stream<void> get onNavigationFailed;

  /// Emits when the reader is about to leave the page on screen for another
  /// place in the book: [goTo] was called, or a link in the text was tapped,
  /// which the renderer follows by itself. Each start is answered with one
  /// [onJumpEnded]. A footnote link that opens the note's sheet is no jump.
  Stream<void> get onJumpStarted;

  /// Emits when a jump told of by [onJumpStarted] is over: at its target, or on
  /// the page it started from when the target can't be reached. It comes after
  /// the new page's [onSetState] and [onNavigationLanded].
  Stream<void> get onJumpEnded;

  /// Emits why a chapter the reader navigated to could not be read, so it
  /// shows blank while the rest of the book reads on. Only the chapter
  /// document itself counts: an image or stylesheet that fails is left out
  /// of the page without a notice. Emitted only once the book has loaded.
  Stream<ReaderChapterLoadFailureCauseEnum> get onChapterLoadFailed;

  /// Emits the Chinese script the renderer detected after a Chinese
  /// section loads (`hant` / `hans` / `unknown`). Dart owns the gate
  /// decision: the cubit re-resolves the reading-aid mode + re-applies
  /// when this arrives. An initial `unknown` may precede the real
  /// script once detection completes.
  Stream<ReaderBookScriptEnum> get onSetBookScript;

  /// Clears the native text selection in the WebView.
  void clearSelection();

  /// Fill color (ARGB) for the transient tap-to-lookup selection highlight;
  /// drawn at the overlayer's pale opacity so it reads as「選取中」.
  set lookupHighlightColor(int argb);

  /// The colour (ARGB) the page is painted behind the transparent WebView.
  /// The renderer keeps it in a CSS variable on the outer page; a section's
  /// frame reads it only while a read-aloud mark is drawn there, so the mark
  /// that inverts what is under it has the page to invert. The renderer also
  /// writes it on every chapter document's root, where the stroke around the
  /// read-aloud text takes its colour from it.
  set pageColor(int argb);

  /// Sets how far the highlight of the English word tapped at [cfi] reaches
  /// once it has been looked up: over [wordsBefore] and [wordsAfter] of the
  /// words around it (a phrase, counted in the words the tap was sent with),
  /// or over the whole hyphenated word it is part of when [isCompound].
  /// Neither covers the tapped part alone, as the tap left it. The page drops
  /// it when that word is no longer the one highlighted.
  void setLookupHighlightExtent({
    required EpubCfiEntity cfi,
    int wordsBefore = 0,
    int wordsAfter = 0,
    bool isCompound = false,
  });

  /// Removes the transient tap-to-lookup selection highlight (popover dismissed).
  void clearLookupHighlight();

  Future<void> dispose();
}
