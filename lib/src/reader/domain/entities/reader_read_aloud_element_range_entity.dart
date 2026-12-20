import 'package:equatable/equatable.dart';

/// The read text of one element of a section, as the renderer measured it:
/// written with the same positions as the section's sentences, so a sentence
/// lies in the element when it starts at or after [startCfi] and ends at or
/// before [endCfi].
class ReaderReadAloudElementRangeEntity extends Equatable {
  const ReaderReadAloudElementRangeEntity({
    required this.elementId,
    required this.startCfi,
    required this.endCfi,
    required this.length,
  });

  /// The element's id in the section's document.
  final String elementId;

  /// The position of the element's first read character.
  final String startCfi;

  /// The position just after its last read character.
  final String endCfi;

  /// The number of read characters, counted as a sentence's text is: UTF-16
  /// code units of the cleaned text, hidden text left out.
  final int length;

  @override
  List<Object?> get props => <Object?>[elementId, startCfi, endCfi, length];
}
