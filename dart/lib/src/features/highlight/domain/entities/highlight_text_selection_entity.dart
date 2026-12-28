import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';

/// Data sent from the WebView when the user completes a text selection.
class HighlightTextSelectionEntity extends Equatable {
  const HighlightTextSelectionEntity({
    required this.startCfi,
    required this.endCfi,
    required this.text,
  });

  /// The EPUB CFI at the start of the selection.
  final EpubCfiEntity startCfi;

  /// The EPUB CFI at the end of the selection.
  final EpubCfiEntity endCfi;

  /// The selected text content.
  final String text;

  @override
  List<Object?> get props => <Object?>[startCfi, endCfi, text];
}
