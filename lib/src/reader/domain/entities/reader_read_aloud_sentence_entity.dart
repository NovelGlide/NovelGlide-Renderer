import 'package:equatable/equatable.dart';

/// One sentence a read-aloud voice speaks, as the renderer cut it from a
/// block of the section; a sentence never spans two blocks.
class ReaderReadAloudSentenceEntity extends Equatable {
  const ReaderReadAloudSentenceEntity({
    required this.text,
    required this.startCfi,
    required this.endCfi,
  });

  /// The cleaned text, character for character the text the voice is sent.
  final String text;

  /// The position of the sentence's first character.
  final String startCfi;

  /// The position just after its last character.
  final String endCfi;

  @override
  List<Object?> get props => <Object?>[text, startCfi, endCfi];
}
