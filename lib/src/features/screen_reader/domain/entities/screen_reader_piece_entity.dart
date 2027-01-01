import 'dart:ui';

import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_kind_enum.dart';

/// One thing a screen reader stops at: a paragraph as far as a page shows it, a
/// link, a picture.
class ScreenReaderPieceEntity extends Equatable {
  const ScreenReaderPieceEntity({
    required this.key,
    required this.kind,
    required this.text,
    required this.language,
    required this.rect,
  });

  /// Names the piece among all of the book's, the same each time its page comes
  /// out alike.
  final String key;

  final ScreenReaderPieceKindEnum kind;

  /// What is read; empty for a picture or a formula the book gives no words for.
  final String text;

  /// The language tag the book gives [text]; empty when it gives none.
  final String language;

  /// Where it is in the WebView once its page is in view.
  final Rect rect;

  @override
  List<Object?> get props => <Object?>[key, kind, text, language, rect];
}
