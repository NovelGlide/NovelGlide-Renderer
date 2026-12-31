import 'package:equatable/equatable.dart';

/// One word of the book, the tapped one or one beside it: its [text], and the
/// [forms] it can also be read as (the dictionary form of a Japanese word,
/// なっ: なる; the standard spellings of a Chinese word with variant
/// characters, 机: 几, 機), empty for most words.
class LookupBookWordEntity extends Equatable {
  const LookupBookWordEntity({
    required this.text,
    this.forms = const <String>[],
  });

  final String text;
  final List<String> forms;

  @override
  List<Object?> get props => <Object?>[text, forms];
}
