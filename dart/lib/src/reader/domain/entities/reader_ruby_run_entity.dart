import 'package:equatable/equatable.dart';

/// One run of ruby text, in a tapped word or a footnote: a segment of the
/// text and the reading that annotates it.
///
/// An empty [reading] means the segment carries no annotation (a word's kana
/// annotates itself).
class ReaderRubyRunEntity extends Equatable {
  const ReaderRubyRunEntity({required this.text, required this.reading});

  /// The surface segment (one or more glyphs).
  final String text;

  /// The reading above [text]; empty when there is none.
  final String reading;

  @override
  List<Object?> get props => <Object?>[text, reading];
}
