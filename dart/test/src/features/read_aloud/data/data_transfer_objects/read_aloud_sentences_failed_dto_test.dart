// The wire shape of [ReadAloudSentencesFailedDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentences_failed_dto.dart';

void main() {
  group('ReadAloudSentencesFailedDto', () {
    test('reads the requestId', () {
      expect(
        ReadAloudSentencesFailedDto.fromJson(<String, dynamic>{
          'requestId': 'r-4',
        }).requestId,
        'r-4',
      );
    });
  });
}
