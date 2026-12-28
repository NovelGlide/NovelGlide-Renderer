// The wire shape of [ReaderReadAloudSentencesRequestDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentences_request_dto.dart';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:3)';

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
}
