import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_state_entity.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_viewport_size_entity.dart';

/// Tells where in the book the reader is, and when the page in view has
/// settled there.
abstract class ReadingPositionRepository {
  Stream<ReadingPositionStateEntity> get onSetState;

  Stream<bool> get onSetWritingMode;

  /// Emits the CFI of the page in view once a navigation is over: a page turn,
  /// a voice's follow, a tapped link's jump, a `PageNavigationRepository.goTo`,
  /// the opening of a book, or a scroll of the browser's own to text a screen
  /// reader moved to. One that failed emits too, with the page then in
  /// view; `PageNavigationRepository.onNavigationFailed` also tells of a failed
  /// `goTo` or link, or a book opened at a lost place. A book that fails to
  /// open emits none. The WebView may not have drawn the page yet; a picture of
  /// it waits for that by itself. Use as the gate signal for post-nav overlay
  /// clear / recapture.
  Stream<String> get onNavigationLanded;

  /// Emits once the viewport has stopped resizing and the page is laid out
  /// again, with the size it is laid out for: while a window is dragged, a size
  /// other than the WebView's own means another layout is still to come. A
  /// setting that lays the page out again emits too. Separate from [onNavigationLanded]
  /// because the two carry opposite cache policies: a navigation must not
  /// clobber a fresher cached frame, a resize invalidates every cached frame.
  Stream<ReadingPositionViewportSizeEntity> get onLayoutSettled;
}
