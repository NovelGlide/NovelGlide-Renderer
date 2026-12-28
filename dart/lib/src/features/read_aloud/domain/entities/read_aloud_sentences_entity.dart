import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';

/// A run of consecutive sentences of one section, from the place a
/// read-aloud voice asked for.
class ReadAloudSentencesEntity extends Equatable {
  const ReadAloudSentencesEntity({
    required this.sentences,
    required this.readFromOffset,
    required this.isSectionStart,
    required this.isSectionEnd,
  });

  /// In reading order; empty when the section has nothing to read from the
  /// asked place on.
  final List<ReadAloudSentenceEntity> sentences;

  /// Where reading starts in the first sentence: the UTF-16 offset, in its
  /// text, of the first character at or after the asked position. 0 when the
  /// run starts at a sentence's start.
  final int readFromOffset;

  /// Whether the first sentence is the section's first.
  final bool isSectionStart;

  /// Whether no sentence of the section comes after the last one.
  final bool isSectionEnd;

  @override
  List<Object?> get props => <Object?>[
    sentences,
    readFromOffset,
    isSectionStart,
    isSectionEnd,
  ];
}
