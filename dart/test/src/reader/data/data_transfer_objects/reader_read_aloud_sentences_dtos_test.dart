// The wire shapes of the three read-sentence messages
// (lib/src/reader/data/data_transfer_objects/reader_read_aloud_*), key
// for key as renderer/src/read-aloud/dto writes and parses them, and the sentence
// entity they map to.
//
// Techniques: decision table (one row per request shape), equivalence
// partitioning for the entity's equality.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentences_entity.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';
const String _endCfi = 'epubcfi(/6/4!/4/2/1:3)';

const Map<String, dynamic> _sentenceJson = <String, dynamic>{
  'text': '他問。',
  'startCfi': _startCfi,
  'endCfi': _endCfi,
};

const ReaderReadAloudSentenceEntity _sentence = ReaderReadAloudSentenceEntity(
  text: '他問。',
  startCfi: _startCfi,
  endCfi: _endCfi,
);

void main() {
  group('ReaderReadAloudSentencesRequestDto', () {
    test('writes the wire keys from the section start, cfi written out '
        'as null', () {
      const ReaderReadAloudSentencesRequestDto request =
          ReaderReadAloudSentencesRequestDto(
            requestId: 'r-1',
            sectionHref: 'OEBPS/ch1.xhtml',
            cfi: null,
            count: 40,
          );

      expect(request.toJson(), <String, dynamic>{
        'requestId': 'r-1',
        'sectionHref': 'OEBPS/ch1.xhtml',
        'cfi': null,
        'count': 40,
      });
    });

    test('writes the wire keys from a position', () {
      const ReaderReadAloudSentencesRequestDto request =
          ReaderReadAloudSentencesRequestDto(
            requestId: 'r-1',
            sectionHref: 'OEBPS/ch1.xhtml',
            cfi: _endCfi,
            count: 2,
          );

      expect(request.toJson(), <String, dynamic>{
        'requestId': 'r-1',
        'sectionHref': 'OEBPS/ch1.xhtml',
        'cfi': _endCfi,
        'count': 2,
      });
    });
  });

  group('ReaderReadAloudSentenceBeforeRequestDto', () {
    test('writes the wire keys before a position', () {
      const ReaderReadAloudSentenceBeforeRequestDto request =
          ReaderReadAloudSentenceBeforeRequestDto(
            requestId: 'r-2',
            sectionHref: 'OEBPS/ch2.xhtml',
            cfi: 'epubcfi(/6/6!/4/2/1:0)',
          );

      expect(request.toJson(), <String, dynamic>{
        'requestId': 'r-2',
        'sectionHref': 'OEBPS/ch2.xhtml',
        'cfi': 'epubcfi(/6/6!/4/2/1:0)',
      });
    });

    test('writes the wire keys for the section end, cfi written out as '
        'null', () {
      const ReaderReadAloudSentenceBeforeRequestDto request =
          ReaderReadAloudSentenceBeforeRequestDto(
            requestId: 'r-2',
            sectionHref: 'OEBPS/ch2.xhtml',
            cfi: null,
          );

      expect(request.toJson(), <String, dynamic>{
        'requestId': 'r-2',
        'sectionHref': 'OEBPS/ch2.xhtml',
        'cfi': null,
      });
    });
  });

  group('ReaderReadAloudSentencesDto', () {
    test('reads the reply', () {
      final ReaderReadAloudSentencesDto reply =
          ReaderReadAloudSentencesDto.fromJson(<String, dynamic>{
            'requestId': 'r-1',
            'sentences': <Map<String, dynamic>>[_sentenceJson],
            'readFromOffset': 2,
            'isSectionStart': false,
            'isSectionEnd': true,
          });

      expect(reply.requestId, 'r-1');
      expect(reply.sentences, const <ReaderReadAloudSentenceDto>[
        ReaderReadAloudSentenceDto(
          text: '他問。',
          startCfi: _startCfi,
          endCfi: _endCfi,
        ),
      ]);
      expect(reply.readFromOffset, 2);
      expect(reply.isSectionStart, isFalse);
      expect(reply.isSectionEnd, isTrue);
      expect(
        reply.toDomain(),
        const ReaderReadAloudSentencesEntity(
          sentences: <ReaderReadAloudSentenceEntity>[_sentence],
          readFromOffset: 2,
          isSectionStart: false,
          isSectionEnd: true,
        ),
      );
    });
  });

  group('ReaderReadAloudSentenceBeforeDto', () {
    test('reads a sentence', () {
      final ReaderReadAloudSentenceBeforeDto reply =
          ReaderReadAloudSentenceBeforeDto.fromJson(<String, dynamic>{
            'requestId': 'r-2',
            'sentence': _sentenceJson,
            'isSectionStart': true,
          });

      expect(reply.requestId, 'r-2');
      expect(
        reply.toDomain(),
        const ReaderReadAloudSentenceBeforeEntity(
          sentence: _sentence,
          isSectionStart: true,
        ),
      );
    });

    test('reads a null sentence', () {
      final ReaderReadAloudSentenceBeforeDto reply =
          ReaderReadAloudSentenceBeforeDto.fromJson(<String, dynamic>{
            'requestId': 'r-3',
            'sentence': null,
            'isSectionStart': false,
          });

      expect(reply.requestId, 'r-3');
      expect(
        reply.toDomain(),
        const ReaderReadAloudSentenceBeforeEntity(
          sentence: null,
          isSectionStart: false,
        ),
      );
    });
  });

  group('ReaderReadAloudSentencesFailedDto', () {
    test('reads the requestId', () {
      expect(
        ReaderReadAloudSentencesFailedDto.fromJson(<String, dynamic>{
          'requestId': 'r-4',
        }).requestId,
        'r-4',
      );
    });
  });

  group('ReaderReadAloudSentenceEntity', () {
    test('equal, hash code included, when text, startCfi and endCfi are '
        'equal', () {
      // Built at run time so it is not the canonical `_sentence` instance:
      // `Equatable.==` short-circuits on `identical()` before `props` runs.
      final ReaderReadAloudSentenceEntity same = ReaderReadAloudSentenceEntity(
        text: String.fromCharCodes('他問。'.codeUnits),
        startCfi: _startCfi,
        endCfi: _endCfi,
      );

      expect(same, _sentence);
      expect(same.hashCode, _sentence.hashCode);
    });

    for (final MapEntry<String, ReaderReadAloudSentenceEntity> row
        in <String, ReaderReadAloudSentenceEntity>{
          'text': const ReaderReadAloudSentenceEntity(
            text: '我說。',
            startCfi: _startCfi,
            endCfi: _endCfi,
          ),
          'startCfi': const ReaderReadAloudSentenceEntity(
            text: '他問。',
            startCfi: 'epubcfi(/6/4!/4/2/1:1)',
            endCfi: _endCfi,
          ),
          'endCfi': const ReaderReadAloudSentenceEntity(
            text: '他問。',
            startCfi: _startCfi,
            endCfi: 'epubcfi(/6/4!/4/2/1:4)',
          ),
        }.entries) {
      test('unequal when only ${row.key} differs', () {
        expect(row.value, isNot(_sentence));
      });
    }
  });
}
