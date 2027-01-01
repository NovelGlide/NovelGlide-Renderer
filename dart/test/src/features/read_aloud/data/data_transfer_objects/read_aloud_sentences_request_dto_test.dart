// The wire shape of [ReadAloudSentencesRequestDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_sentences_request_dto.dart';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:3)';

void main() {
  group('ReadAloudSentencesRequestDto', () {
    test('writes the wire keys from the section start, cfi written out '
        'as null', () {
      const ReadAloudSentencesRequestDto request = ReadAloudSentencesRequestDto(
        requestId: 'r-1',
        sectionHref: 'OEBPS/ch1.xhtml',
        cfi: null,
        count: 40,
        withReadings: false,
      );

      expect(request.toJson(), <String, dynamic>{
        'requestId': 'r-1',
        'sectionHref': 'OEBPS/ch1.xhtml',
        'cfi': null,
        'count': 40,
        'withReadings': false,
      });
    });

    test('writes the wire keys from a position', () {
      const ReadAloudSentencesRequestDto request = ReadAloudSentencesRequestDto(
        requestId: 'r-1',
        sectionHref: 'OEBPS/ch1.xhtml',
        cfi: _endCfi,
        count: 2,
        withReadings: true,
      );

      expect(request.toJson(), <String, dynamic>{
        'requestId': 'r-1',
        'sectionHref': 'OEBPS/ch1.xhtml',
        'cfi': _endCfi,
        'count': 2,
        'withReadings': true,
      });
    });
  });
}
