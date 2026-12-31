import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';

/// The sentence of a section that comes before a position.
class ReadAloudSentenceBeforeEntity extends Equatable {
  const ReadAloudSentenceBeforeEntity({
    required this.sentence,
    required this.isSectionStart,
  });

  /// The last sentence ending at or before the position, or the one that
  /// straddles it; null when the section has none before it.
  final ReadAloudSentenceEntity? sentence;

  /// Whether [sentence] is the section's first; false when there is none.
  final bool isSectionStart;

  @override
  List<Object?> get props => <Object?>[sentence, isSectionStart];
}
