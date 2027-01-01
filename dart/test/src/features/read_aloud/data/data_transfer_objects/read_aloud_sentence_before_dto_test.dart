// The wire shape of [ReadAloudSentenceBeforeDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentence_before_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_before_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_sentence_entity.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:3)';

const Map<String, dynamic> _sentenceJson = <String, dynamic>{
  'text': '他問。',
  'startCfi': _startCfi,
  'endCfi': _endCfi,
  'readings': <Map<String, dynamic>>[],
};

const ReadAloudSentenceEntity _sentence = ReadAloudSentenceEntity(
  text: '他問。',
  startCfi: _startCfi,
  endCfi: _endCfi,
);

void main() {
  group('ReadAloudSentenceBeforeDto', () {
    test('reads a sentence', () {
      final ReadAloudSentenceBeforeDto reply =
          ReadAloudSentenceBeforeDto.fromJson(<String, dynamic>{
            'requestId': 'r-2',
            'sentence': _sentenceJson,
            'isSectionStart': true,
          });

      expect(reply.requestId, 'r-2');
      expect(
        reply.toDomain(),
        const ReadAloudSentenceBeforeEntity(
          sentence: _sentence,
          isSectionStart: true,
        ),
      );
    });

    test('reads a null sentence', () {
      final ReadAloudSentenceBeforeDto reply =
          ReadAloudSentenceBeforeDto.fromJson(<String, dynamic>{
            'requestId': 'r-3',
            'sentence': null,
            'isSectionStart': false,
          });

      expect(reply.requestId, 'r-3');
      expect(
        reply.toDomain(),
        const ReadAloudSentenceBeforeEntity(
          sentence: null,
          isSectionStart: false,
        ),
      );
    });
  });
}
