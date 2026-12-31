import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';

/// Turns pages and jumps to a place in the book.
abstract class PageNavigationRepository {
  Future<void> goTo({String? pageIdentifier, EpubCfiEntity? cfi});

  /// Turns to the next page in reading order. A host maps left and right to it
  /// with `ReadingPositionStateEntity.isRtl`.
  Future<void> goToNextPage();

  /// Turns to the previous page in reading order. A host maps left and right to
  /// it with `ReadingPositionStateEntity.isRtl`.
  Future<void> goToPreviousPage();

  /// Tells whether the reader is turning a page: a finger holds it, or its
  /// animation still plays. A read-aloud voice moves no page meanwhile, or the one
  /// the turn leads to would be swapped; it brings the reader back at the next
  /// sentence or page break after the turn. Call it only when [isTurning] changes.
  void setPageTurning({required bool isTurning});

  /// Emits when a place can't be found: the target of a [goTo] or of a tapped
  /// in-text link, which leaves the page in view, or the place a book was to
  /// open at, which opens at the start of its chapter, or of the book when no
  /// file holds the place, and emits once the book is open. Carries no payload;
  /// the UI tells the reader. Distinct from an initial-load failure, which
  /// surfaces as a thrown `ReaderRenderFailedException` from
  /// `ReaderCoreRepository.initialize`.
  Stream<void> get onNavigationFailed;

  /// Emits when the reader is about to leave the page on screen for another
  /// place in the book: [goTo] was called, or a link in the text was tapped,
  /// which the renderer follows by itself. Each start is answered with one
  /// [onJumpEnded]. A footnote link that opens the note's sheet is no jump.
  Stream<void> get onJumpStarted;

  /// Emits when a jump told of by [onJumpStarted] is over: at its target, or on
  /// the page it started from when the target can't be reached. It comes after
  /// the new page's `ReadingPositionRepository.onSetState` and
  /// `onNavigationLanded`.
  Stream<void> get onJumpEnded;
}
