// The wire shape of [ReaderReadAloudSentencesFailedDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_failed_dto.dart';

void main() {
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
}
