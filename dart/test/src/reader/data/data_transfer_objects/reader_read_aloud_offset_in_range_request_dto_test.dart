// The wire shape of [ReaderReadAloudOffsetInRangeRequestDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// A tag in a test name names the behaviour it pins:
// - [D8] readAloudOffsetInRange is written with requestId, sectionHref and
//   the three positions.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_request_dto.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:11)';

void main() {
  group('ReaderReadAloudOffsetInRangeRequestDto', () {
    test('[D8] writes exactly requestId, sectionHref and the three '
        'positions', () {
      const ReaderReadAloudOffsetInRangeRequestDto request =
          ReaderReadAloudOffsetInRangeRequestDto(
            requestId: '8',
            sectionHref: 'a.xhtml',
            startCfi: _startCfi,
            endCfi: _endCfi,
            cfi: 'epubcfi(/6/4!/4/2/1:5)',
          );

      expect(request.toJson(), <String, dynamic>{
        'requestId': '8',
        'sectionHref': 'a.xhtml',
        'startCfi': _startCfi,
        'endCfi': _endCfi,
        'cfi': 'epubcfi(/6/4!/4/2/1:5)',
      });
    });
  });
}
