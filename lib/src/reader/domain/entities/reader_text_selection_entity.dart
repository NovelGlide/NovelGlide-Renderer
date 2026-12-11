import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';

/// Data sent from the WebView when the user completes a text selection.
class ReaderTextSelectionEntity extends Equatable {
  const ReaderTextSelectionEntity({
    required this.startCfi,
    required this.endCfi,
    required this.text,
  });

  /// The EPUB CFI at the start of the selection.
  final EpubCfi startCfi;

  /// The EPUB CFI at the end of the selection.
  final EpubCfi endCfi;

  /// The selected text content.
  final String text;

  @override
  List<Object?> get props => <Object?>[startCfi, endCfi, text];
}
