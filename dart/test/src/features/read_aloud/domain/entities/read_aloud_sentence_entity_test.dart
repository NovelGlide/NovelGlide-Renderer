// The equality of [ReadAloudSentenceEntity].
//
// Technique: equivalence partitioning (one row per field).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_reading_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:3)';

const ReadAloudSentenceEntity _sentence = ReadAloudSentenceEntity(
  text: '他問。',
  startCfi: _startCfi,
  endCfi: _endCfi,
);

void main() {
  group('ReadAloudSentenceEntity', () {
    test('equal, hash code included, when text, startCfi and endCfi are '
        'equal', () {
      // Built at run time so it is not the canonical `_sentence` instance:
      // `Equatable.==` short-circuits on `identical()` before `props` runs.
      final ReadAloudSentenceEntity same = ReadAloudSentenceEntity(
        text: String.fromCharCodes('他問。'.codeUnits),
        startCfi: _startCfi,
        endCfi: _endCfi,
      );

      expect(same, _sentence);
      expect(same.hashCode, _sentence.hashCode);
    });

    for (final MapEntry<String, ReadAloudSentenceEntity> row
        in <String, ReadAloudSentenceEntity>{
          'text': const ReadAloudSentenceEntity(
            text: '我說。',
            startCfi: _startCfi,
            endCfi: _endCfi,
          ),
          'startCfi': const ReadAloudSentenceEntity(
            text: '他問。',
            startCfi: 'epubcfi(/6/4!/4/2/1:1)',
            endCfi: _endCfi,
          ),
          'endCfi': const ReadAloudSentenceEntity(
            text: '他問。',
            startCfi: _startCfi,
            endCfi: 'epubcfi(/6/4!/4/2/1:4)',
          ),
          'readings': const ReadAloudSentenceEntity(
            text: '他問。',
            startCfi: _startCfi,
            endCfi: _endCfi,
            readings: <ReadAloudReadingEntity>[
              ReadAloudReadingEntity(start: 1, length: 1, reading: 'wen4'),
            ],
          ),
        }.entries) {
      test('unequal when only ${row.key} differs', () {
        expect(row.value, isNot(_sentence));
      });
    }

    test('a reading the book prints is unequal to one it does not', () {
      expect(
        const ReadAloudReadingEntity(start: 1, length: 1, reading: 'wen4'),
        isNot(
          const ReadAloudReadingEntity(
            start: 1,
            length: 1,
            reading: 'wen4',
            isFromBook: true,
          ),
        ),
      );
    });
  });
}
