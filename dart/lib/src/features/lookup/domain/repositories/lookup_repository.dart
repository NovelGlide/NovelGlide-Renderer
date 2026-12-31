import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_tapped_entity.dart';

/// Tells of the word the reader taps to look up, and highlights it.
abstract class LookupRepository {
  /// Fill color (ARGB) for the transient tap-to-lookup selection highlight;
  /// drawn as a pale fill under the word, by what is behind it, so it reads as
  /// 「選取中」.
  set lookupHighlightColor(int argb);

  /// Sets how far the highlight of the word tapped at [cfi] reaches
  /// once it has been looked up: over [wordsBefore] and [wordsAfter] of the
  /// words around it (a phrase or a longer word, counted in the words the tap
  /// was sent with), or over the whole hyphenated English word it is part of
  /// when [isCompound], or over the shorter word at [innerWordIndex] in the
  /// tapped word's `innerWords` alone.
  /// None of them covers the word alone, as the tap left it. The page drops
  /// it when that word is no longer the one highlighted.
  void setLookupHighlightExtent({
    required EpubCfiEntity cfi,
    int wordsBefore = 0,
    int wordsAfter = 0,
    bool isCompound = false,
    int? innerWordIndex,
  });

  /// Removes the transient tap-to-lookup selection highlight (popover
  /// dismissed).
  void clearLookupHighlight();

  /// Looks the highlighted word up again, which [onWordTapped] then tells of.
  /// For when the reading file of the book's notation, or the word list of a
  /// Chinese book, arrived after the tap: without them the tap finds one
  /// character, with them the word around it. Does
  /// nothing when no word is highlighted.
  void lookUpAgain();

  /// Emits when the user single-taps a CJK word, carrying the resolved
  /// lookup surface, CFI, book language, and anchor rect for the
  /// dictionary-lookup popover. A tap is distinct from a text selection
  /// (which flows through `HighlightRepository.onTextSelected`).
  Stream<LookupWordTappedEntity> get onWordTapped;

  /// Emits when the user taps the page while the lookup popover is open: the
  /// tap closes the popover instead of looking up the word under it.
  Stream<void> get onLookupDismissRequested;
}
