// The wire shape of [ReadAloudSentencesDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_reading_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentence_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentences_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_reading_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentences_entity.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:3)';

const Map<String, dynamic> _sentenceJson = <String, dynamic>{
  'text': '他問。',
  'startCfi': _startCfi,
  'endCfi': _endCfi,
  'readings': <Map<String, dynamic>>[
    <String, dynamic>{
      'start': 1,
      'length': 1,
      'reading': 'wen4',
      'isFromBook': true,
    },
  ],
};

const ReadAloudSentenceEntity _sentence = ReadAloudSentenceEntity(
  text: '他問。',
  startCfi: _startCfi,
  endCfi: _endCfi,
  readings: <ReadAloudReadingEntity>[
    ReadAloudReadingEntity(
      start: 1,
      length: 1,
      reading: 'wen4',
      isFromBook: true,
    ),
  ],
);

void main() {
  group('ReadAloudSentencesDto', () {
    test('reads the reply', () {
      final ReadAloudSentencesDto reply = ReadAloudSentencesDto.fromJson(
        <String, dynamic>{
          'requestId': 'r-1',
          'sentences': <Map<String, dynamic>>[_sentenceJson],
          'readFromOffset': 2,
          'isSectionStart': false,
          'isSectionEnd': true,
        },
      );

      expect(reply.requestId, 'r-1');
      expect(reply.sentences, const <ReadAloudSentenceDto>[
        ReadAloudSentenceDto(
          text: '他問。',
          startCfi: _startCfi,
          endCfi: _endCfi,
          readings: <ReadAloudReadingDto>[
            ReadAloudReadingDto(
              start: 1,
              length: 1,
              reading: 'wen4',
              isFromBook: true,
            ),
          ],
        ),
      ]);
      expect(reply.readFromOffset, 2);
      expect(reply.isSectionStart, isFalse);
      expect(reply.isSectionEnd, isTrue);
      expect(
        reply.toDomain(),
        const ReadAloudSentencesEntity(
          sentences: <ReadAloudSentenceEntity>[_sentence],
          readFromOffset: 2,
          isSectionStart: false,
          isSectionEnd: true,
        ),
      );
    });
  });
}
