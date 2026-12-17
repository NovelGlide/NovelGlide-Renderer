import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';
import 'package:novel_glide_renderer/src/highlight/highlight_style.dart';

/// One highlight as the renderer needs it: where it sits, how it is drawn.
///
/// A consumer keeps richer records of its own and hands the renderer only these
/// five fields.
class ReaderHighlightEntity extends Equatable {
  const ReaderHighlightEntity({
    required this.id,
    required this.cfi,
    required this.endCfi,
    required this.color,
    required this.style,
  });

  /// Identifies the highlight in the renderer's overlay and in tap events.
  final String id;

  /// The start of the highlighted range.
  final EpubCfi cfi;

  /// The end of the highlighted range.
  final EpubCfi endCfi;

  /// The highlight colour as a 32-bit ARGB value (`0xAARRGGBB`).
  final int color;

  /// How the range is drawn.
  final HighlightStyle style;

  @override
  List<Object?> get props => <Object?>[id, cfi, endCfi, color, style];
}
