// The wire shape of [ReaderReadAloudSentencesDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_dto.dart';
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
}
