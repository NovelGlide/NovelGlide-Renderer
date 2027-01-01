import 'package:equatable/equatable.dart';

/// How a voice must read a part of a sentence to read it as the book does.
class ReadAloudReadingEntity extends Equatable {
  const ReadAloudReadingEntity({
    required this.start,
    required this.length,
    required this.reading,
    this.isFromBook = false,
  });

  /// Where the part starts in the sentence's text, in UTF-16 code units.
  final int start;

  /// How long it is, in UTF-16 code units.
  final int length;

  /// Numbered pinyin for one character of a Traditional Chinese book
  /// (`zhang3`, `lü4`); kana in a Japanese one.
  final String reading;

  /// Whether the book prints this reading itself, as ruby; any other is the
  /// reading data's judgement, which newer data may change.
  final bool isFromBook;

  @override
  List<Object?> get props => <Object?>[start, length, reading, isFromBook];
}
