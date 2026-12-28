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
  final String markup;

  @override
  List<Object?> get props => <Object?>[kind, markup];
}
