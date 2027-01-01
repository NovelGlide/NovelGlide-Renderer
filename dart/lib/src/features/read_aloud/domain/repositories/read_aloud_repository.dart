import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_element_range_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_page_turns_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentences_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_entity.dart';

/// Gives a voice the book's text to read, and marks what it reads on the page.
abstract class ReadAloudRepository {
  /// Up to [count] consecutive sentences of the spine section named
  /// [sectionHref] (its decoded container-relative file name), from the one
  /// holding the first read character not before [cfi], or from the section's
  /// first sentence when [cfi] is null; fewer when the section ends first, none
  /// when it has nothing to read from there on. Works for a section the reader
  /// is not on.
  ///
  /// [withReadings] asks how a voice must read parts of each sentence to read
  /// it as the book does ([ReadAloudSentenceEntity.readings]). Ask only for a
  /// voice that can be told: the first ask may have to load the book's
  /// reading data.
  ///
  /// Throws [ReadAloudSectionTextException] when the renderer cannot read the
  /// section or the position, and [BridgeNoReplyException] when it does
  /// not answer.
  Future<ReadAloudSentencesEntity> getReadAloudSentences({
    required String sectionHref,
    required String? cfi,
    required int count,
    bool withReadings = false,
  });

  /// The sentence of the spine section named [sectionHref] that comes before
  /// [cfi], or the section's last sentence when [cfi] is null.
  ///
  /// Throws [ReadAloudSectionTextException] when the renderer cannot read the
  /// section or the position, and [BridgeNoReplyException] when it does
  /// not answer.
  Future<ReadAloudSentenceBeforeEntity> getReadAloudSentenceBefore({
    required String sectionHref,
    required String? cfi,
  });

  /// The read range of each element of the spine section named [sectionHref]
  /// whose id is in [elementIds], one entry per id in the same order; null
  /// for an id the section does not have, or an element with nothing to read.
  /// Its positions compare with the section's sentence positions.
  ///
  /// Throws [ReadAloudSectionTextException] when the renderer cannot read the
  /// section, and [BridgeNoReplyException] when it does not answer.
  Future<List<ReadAloudElementRangeEntity?>> getElementRanges({
    required String sectionHref,
    required List<String> elementIds,
  });

  /// How many read characters of the spine section named [sectionHref] lie
  /// from [startCfi] (included) up to [cfi] (left out), counted as
  /// [ReadAloudElementRangeEntity.length] is: 0 when [cfi] is at or
  /// before [startCfi], and no more than the count up to [endCfi].
  ///
  /// Throws [ReadAloudSectionTextException] when the renderer cannot read the
  /// section or a position, and [BridgeNoReplyException] when it does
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
  /// Throws [BridgeNoReplyException] when the renderer does not answer,
  /// or as soon as the reader closes; the next call asks again.
  Future<ReadAloudSpineEntity> getSpine();

  /// The first of [sectionHrefs], in their order, that has text a voice speaks
  /// (the renderer finds a sentence in it), so a cover page before the first
  /// chapter is passed over. Null when none has text. Each section is asked of
  /// the renderer once per session.
  ///
  /// Throws [ReadAloudSectionTextException] at a section the renderer cannot
  /// lay out, which is not passed over (it has text no voice can get), and
  /// [BridgeNoReplyException] when the renderer does not answer; either way,
  /// the next call asks again.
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
  /// With a [readFromCfi], the voice reads only the rest of it from there on,
  /// so the page is brought there instead of to the start. Null when it is read
  /// from the start.
  ///
  /// With an [elementId], the element of that id in the sentence's section is
  /// highlighted whole instead, and its page turns are measured over the
  /// element's text; an id the section does not have leaves the sentence
  /// highlighted. Null for a voice that reads sentences, not elements.
  Future<void> readAloudHighlight({
    required String startCfi,
    required String endCfi,
    required String? elementId,
    required String? readFromCfi,
  });

  /// Removes the highlight [readAloudHighlight] drew.
  Future<void> readAloudClearHighlight();

  /// The measure of each [readAloudHighlight] not replaced or cleared before
  /// it landed.
  Stream<ReadAloudPageTurnsEntity> get onReadAloudPageTurns;

  /// Emits the file name of the spine section on screen whenever it changes,
  /// in the form the book's chapter list uses. Unlike
  /// `ReadingPositionStateEntity.chapterIdentifier`, which names the TOC entry
  /// and is empty on a page no entry covers, this always names the section
  /// shown.
  Stream<String> get onCurrentSection;
}
