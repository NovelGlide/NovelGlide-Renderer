// The wire shape of [ReaderReadAloudSentenceBeforeRequestDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_sentence_before_request_dto.dart';

void main() {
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
}
