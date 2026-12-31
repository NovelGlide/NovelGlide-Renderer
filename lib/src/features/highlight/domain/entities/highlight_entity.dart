import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_style_enum.dart';

/// One highlight as the renderer needs it: where it sits, how it is drawn.
///
/// A consumer keeps richer records of its own and hands the renderer only these
/// five fields.
class HighlightEntity extends Equatable {
  const HighlightEntity({
    required this.id,
    required this.cfi,
    required this.endCfi,
    required this.color,
    required this.style,
  });

  /// Identifies the highlight in the renderer's overlay and in tap events.
  final String id;

  /// The start of the highlighted range.
  final EpubCfiEntity cfi;

  /// The end of the highlighted range.
  final EpubCfiEntity endCfi;

  /// The highlight colour as a 32-bit ARGB value (`0xAARRGGBB`).
  final int color;

  /// How the range is drawn.
  final HighlightStyleEnum style;

  @override
  List<Object?> get props => <Object?>[id, cfi, endCfi, color, style];
}
