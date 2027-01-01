import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_reading_entity.dart';

/// One sentence a read-aloud voice speaks, as the renderer cut it from a
/// block of the section; a sentence never spans two blocks.
class ReadAloudSentenceEntity extends Equatable {
  const ReadAloudSentenceEntity({
    required this.text,
    required this.startCfi,
    required this.endCfi,
    this.readings = const <ReadAloudReadingEntity>[],
  });

  /// The cleaned text, character for character the text the voice is sent.
  final String text;

  /// The position of the sentence's first character.
  final String startCfi;

  /// The position just after its last character.
  final String endCfi;

  /// How a voice must read parts of [text], in order; empty when nothing
  /// needs telling, or when the sentence was asked for without readings.
  final List<ReadAloudReadingEntity> readings;

  @override
  List<Object?> get props => <Object?>[text, startCfi, endCfi, readings];
}
