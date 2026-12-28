import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';

/// The sentence of a section that comes before a position.
class ReaderReadAloudSentenceBeforeEntity extends Equatable {
  const ReaderReadAloudSentenceBeforeEntity({
    required this.sentence,
    required this.isSectionStart,
  });

  /// The last sentence ending at or before the position, or the one that
  /// straddles it; null when the section has none before it.
  final ReaderReadAloudSentenceEntity? sentence;

  /// Whether [sentence] is the section's first; false when there is none.
  final bool isSectionStart;

  @override
  List<Object?> get props => <Object?>[sentence, isSectionStart];
}
