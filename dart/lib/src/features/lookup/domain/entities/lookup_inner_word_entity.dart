import 'package:equatable/equatable.dart';

/// A shorter word inside a tapped Chinese word that covers the tapped
/// character (一張: 張), to look up when the dictionary lacks the whole word.
class LookupInnerWordEntity extends Equatable {
  const LookupInnerWordEntity({
    required this.start,
    required this.text,
    this.forms = const <String>[],
    this.readingPerChar = const <String>[],
    this.interchangeForms = const <String>[],
  });

  /// Where it starts in the tapped word, in UTF-16 units.
  final int start;

  final String text;

  /// The spellings in standard characters to look [text] up by; empty when it
  /// is looked up as it is.
  final List<String> forms;

  /// The reading of each of its characters; empty when unresolved.
  final List<String> readingPerChar;

  /// The characters it also stands for besides its own meanings (鈔: 抄).
  final List<String> interchangeForms;

  @override
  List<Object?> get props => <Object?>[
    start,
    text,
    forms,
    readingPerChar,
    interchangeForms,
  ];
}
