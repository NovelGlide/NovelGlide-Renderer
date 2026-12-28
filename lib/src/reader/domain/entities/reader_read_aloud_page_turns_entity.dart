import 'package:equatable/equatable.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';

/// Where a highlighted sentence crosses onto following pages, as the renderer
/// measured it after bringing the page to the sentence (in the page then in
/// view, when that failed), whether or not the highlight could be drawn.
class ReaderReadAloudPageTurnsEntity extends Equatable {
  const ReaderReadAloudPageTurnsEntity({
    required this.startCfi,
    required this.endCfi,
    required this.length,
    required this.turns,
  });

  /// The position of the highlighted sentence's first character; with
  /// [endCfi] it names the highlight this answers.
  final String startCfi;

  /// The position just after the sentence's last character.
  final String endCfi;

  /// The UTF-16 length of the text the renderer measured; 0 when it measured
  /// nothing.
  final int length;

  /// The page turns in reading order; empty when the sentence stays on one
  /// page.
  final List<ReaderReadAloudPageTurnEntity> turns;

  /// Whether this measures [sentence]: an answer for a sentence no longer
  /// read arrives after the next one is highlighted.
  bool isMeasurementOf(ReaderReadAloudSentenceEntity sentence) =>
      sentence.startCfi == startCfi && sentence.endCfi == endCfi;

  /// How far into the sentence [turn], one of [turns], lies. A turn lies
  /// inside the text measured, so there is none to ask about when [length]
  /// is 0.
  double computeFraction(ReaderReadAloudPageTurnEntity turn) =>
      turn.offset / length;

  /// How much of the whole sentence has been read, on the scale of
  /// [computeFraction], by a voice that reads it from [readFromOffset] (the
  /// page opened inside it) and has spoken [playedFraction] of that part.
  ///
  /// A new layout can hide text before [readFromOffset], leaving nothing to
  /// read from there on. The formula needs no case of its own for that: at a
  /// [length] equal to [readFromOffset] it is 1, and below it at least 1 for
  /// any [playedFraction] from 0 to 1, past every turn, as the whole sentence
  /// read would be. At a [length] of 0 it divides by zero, but then there
  /// are no [turns] to compare it with.
  double computeReadFraction({
    required int readFromOffset,
    required double playedFraction,
  }) => (readFromOffset + playedFraction * (length - readFromOffset)) / length;

  /// How many of [turns], which are in order, reading [fraction] of the
  /// sentence has reached.
  int countTurnsPassedAt(double fraction) {
    int passedCount = 0;
    while (passedCount < turns.length &&
        fraction >= computeFraction(turns[passedCount])) {
      passedCount++;
    }
    return passedCount;
  }

  @override
  List<Object?> get props => <Object?>[startCfi, endCfi, length, turns];
}
