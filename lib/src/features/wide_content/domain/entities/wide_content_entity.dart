import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_kind_enum.dart';

/// Something the page had to shrink to its width, and the reader tapped.
class WideContentEntity extends Equatable {
  const WideContentEntity({required this.kind, required this.markup});

  final WideContentKindEnum kind;

  /// The content as HTML that stands on its own: its elements, the columns and
  /// rows its cells span, bold, italic, raised and lowered text, and its
  /// pictures as `data:` URLs. None of the book's other styles are in it, nor
  /// its links.
  ///
  /// A formula, by itself or in a table, is an empty `span` that says how to draw
  /// it, in `em` of the text around it: `data-formula-width` and
  /// `data-formula-height` are its box, `data-formula-depth` how far that is
  /// moved from the baseline (negative: down), and `data-formula-bleed` how far
  /// the pictures reach past the box at each side. `data-formula-image` is an SVG
  /// to be painted in the text's colour, and `data-formula-colors`, when the book
  /// gives parts of the formula other colours, one to be painted over it, but
  /// only where the image is: it reaches a little further. A colour the book
  /// gives all of the formula is the `span`'s own.
  final String markup;

  @override
  List<Object?> get props => <Object?>[kind, markup];
}
