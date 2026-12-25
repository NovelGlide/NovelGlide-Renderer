import 'package:equatable/equatable.dart';

/// The content of a tapped footnote, sent by the WebView once it has laid
/// the note out.
class ReaderFootnoteEntity extends Equatable {
  const ReaderFootnoteEntity({
    required this.text,
    required this.href,
    required this.isTargetOnPage,
  });

  /// The plain-text content of the footnote.
  final String text;

  /// The href of the footnote target within the book.
  final String href;

  /// Whether the footnote target is still displayed on the page. A target
  /// the book marks as a footnote is hidden, so there is nothing to go to.
  final bool isTargetOnPage;

  @override
  List<Object?> get props => <Object?>[text, href, isTargetOnPage];
}
