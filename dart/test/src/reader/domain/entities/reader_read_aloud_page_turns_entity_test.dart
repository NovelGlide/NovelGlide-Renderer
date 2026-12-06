// [D5] ReaderReadAloudPageTurnsEntity
// (lib/src/reader/domain/entities/reader_read_aloud_page_turns_entity.dart):
// its equality, and the arithmetic on a measurement.
//
// Values are built through a non-const helper so each gets a distinct
// identity; `Equatable.==` short-circuits on `identical()` before `props` runs.
//
// Techniques: mutation sensitivity — one field changed per case, so a `props`
// missing any field flips an assertion; boundary values for the arithmetic —
// no turns, a fraction just short of a turn, exactly at one, at and past the
// last.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turns_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';

ReaderReadAloudPageTurnsEntity _build({
  String startCfi = 'epubcfi(/6/4!/4/2/1:4)',
  String endCfi = 'epubcfi(/6/4!/4/2/1:8)',
  int length = 4,
  int turnOffset = 2,
}) => ReaderReadAloudPageTurnsEntity(
  startCfi: startCfi,
  endCfi: endCfi,
  length: length,
  turns: <ReaderReadAloudPageTurnEntity>[
    ReaderReadAloudPageTurnEntity(
      offset: turnOffset,
      pageStartCfi: 'epubcfi(/6/4!/4/2/1:6)',
    ),
  ],
);

/// The sentence [_build] measures by default.
const ReaderReadAloudSentenceEntity _measuredSentence =
    ReaderReadAloudSentenceEntity(
      text: '他問我。',
      startCfi: 'epubcfi(/6/4!/4/2/1:4)',
      endCfi: 'epubcfi(/6/4!/4/2/1:8)',
    );

/// A sentence measured to stay on one page.
const ReaderReadAloudPageTurnsEntity _noTurns = ReaderReadAloudPageTurnsEntity(
  startCfi: 'epubcfi(/6/4!/4/2/1:4)',
  endCfi: 'epubcfi(/6/4!/4/2/1:8)',
  length: 4,
  turns: <ReaderReadAloudPageTurnEntity>[],
);

/// A measurement 4 code units long with turns at offsets 1 and 3: at a
/// quarter and at three quarters of the sentence.
const ReaderReadAloudPageTurnsEntity _twoTurns = ReaderReadAloudPageTurnsEntity(
  startCfi: 'epubcfi(/6/4!/4/2/1:4)',
  endCfi: 'epubcfi(/6/4!/4/2/1:8)',
  length: 4,
  turns: <ReaderReadAloudPageTurnEntity>[
    ReaderReadAloudPageTurnEntity(
      offset: 1,
      pageStartCfi: 'epubcfi(/6/4!/4/2/1:5)',
    ),
    ReaderReadAloudPageTurnEntity(
      offset: 3,
      pageStartCfi: 'epubcfi(/6/4!/4/2/1:7)',
    ),
  ],
);

void main() {
  test('[D5] equal, hash code included, when every field is equal', () {
    final ReaderReadAloudPageTurnsEntity first = _build();
    final ReaderReadAloudPageTurnsEntity second = _build();

    expect(identical(first, second), isFalse);
    expect(first, second);
    expect(first.hashCode, second.hashCode);
  });

  test('[D5] unequal when only startCfi differs', () {
    expect(_build(), isNot(_build(startCfi: 'epubcfi(/6/4!/4/2/1:0)')));
  });

  test('[D5] unequal when only endCfi differs', () {
    expect(_build(), isNot(_build(endCfi: 'epubcfi(/6/4!/4/2/1:11)')));
  });

  test('[D5] unequal when only length differs', () {
    expect(_build(), isNot(_build(length: 0)));
  });

  test('[D5] unequal when only the turns differ', () {
    expect(_build(), isNot(_build(turnOffset: 3)));
  });

  group('isMeasurementOf', () {
    test('is true for the sentence whose start and end it names', () {
      expect(_build().isMeasurementOf(_measuredSentence), isTrue);
    });

    test('is false for a sentence with another start', () {
      expect(
        _build(
          startCfi: 'epubcfi(/6/4!/4/2/1:0)',
        ).isMeasurementOf(_measuredSentence),
        isFalse,
      );
    });

    test('is false for a sentence with another end', () {
      expect(
        _build(
          endCfi: 'epubcfi(/6/4!/4/2/1:11)',
        ).isMeasurementOf(_measuredSentence),
        isFalse,
      );
    });
  });

  group('computeReadFraction', () {
    test('read from the start, is the share played', () {
      expect(
        _twoTurns.computeReadFraction(readFromOffset: 0, playedFraction: 0.5),
        0.5,
      );
    });

    test('read from inside, counts the text before it as read and scales '
        'what is played to the rest', () {
      // 1 of 4 before; half of the other 3 played: (1 + 1.5) / 4.
      expect(
        _twoTurns.computeReadFraction(readFromOffset: 1, playedFraction: 0.5),
        0.625,
      );
      expect(
        _twoTurns.computeReadFraction(readFromOffset: 1, playedFraction: 0),
        0.25,
      );
    });

    test('with the measured text no longer than where reading starts, is '
        'past every turn', () {
      expect(
        _twoTurns.computeReadFraction(readFromOffset: 4, playedFraction: 0),
        1,
      );
      expect(
        _twoTurns.computeReadFraction(readFromOffset: 6, playedFraction: 0.5),
        greaterThanOrEqualTo(1),
      );
    });
  });

  group('computeFraction', () {
    test('is the turn offset over the length measured', () {
      expect(_twoTurns.computeFraction(_twoTurns.turns[0]), 0.25);
      expect(_twoTurns.computeFraction(_twoTurns.turns[1]), 0.75);
    });
  });

  group('countTurnsPassedAt', () {
    test('is 0 for a sentence that stays on one page, read whole', () {
      expect(_noTurns.countTurnsPassedAt(1), 0);
    });

    test('is 0 before the first turn', () {
      expect(_twoTurns.countTurnsPassedAt(0), 0);
      expect(_twoTurns.countTurnsPassedAt(0.24), 0);
    });

    test('counts a turn the fraction is exactly at', () {
      expect(_twoTurns.countTurnsPassedAt(0.25), 1);
    });

    test('counts only the turns reached, between two', () {
      expect(_twoTurns.countTurnsPassedAt(0.5), 1);
    });

    test('counts every turn at the last one and past it', () {
      expect(_twoTurns.countTurnsPassedAt(0.75), 2);
      expect(_twoTurns.countTurnsPassedAt(1), 2);
    });
  });
}
