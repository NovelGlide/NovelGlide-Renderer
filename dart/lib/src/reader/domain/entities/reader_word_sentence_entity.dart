import 'package:equatable/equatable.dart';

/// The sentence a tapped word is in, as one line of [text]. The word, as the
/// book writes it, is the [wordLength] UTF-16 units from [wordStart].
class ReaderWordSentenceEntity extends Equatable {
  const ReaderWordSentenceEntity({
    required this.text,
    required this.wordStart,
    required this.wordLength,
  });

  final String text;
  final int wordStart;
  final int wordLength;

  @override
  List<Object?> get props => <Object?>[text, wordStart, wordLength];
}
