// The wire shape of [ReaderReadAloudSentenceBeforeDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_sentence_entity.dart';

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
}
