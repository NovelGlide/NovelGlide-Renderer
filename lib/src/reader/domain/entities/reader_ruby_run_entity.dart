import 'package:equatable/equatable.dart';

/// One run of a ruby annotation on a tapped word: a segment of the word's
/// surface and the reading that annotates it.
///
/// An empty [reading] means the segment carries no annotation (kana annotates
/// itself).
class ReaderRubyRunEntity extends Equatable {
  const ReaderRubyRunEntity({required this.text, required this.reading});

  /// The surface segment (one or more glyphs).
  final String text;

  /// The reading above [text]; empty when there is none.
  final String reading;

  @override
  List<Object?> get props => <Object?>[text, reading];
}
