// The wire shape of [ReadAloudElementRangesRequestDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// A tag in a test name names the behaviour it pins:
// - [D7] readAloudElementRanges is written with requestId, sectionHref and
//   elementIds.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_element_ranges_request_dto.dart';

void main() {
  group('ReadAloudElementRangesRequestDto', () {
    test('[D7] writes exactly requestId, sectionHref and elementIds', () {
      const ReadAloudElementRangesRequestDto request =
          ReadAloudElementRangesRequestDto(
            requestId: '7',
            sectionHref: 'Text/ch 1.xhtml',
            elementIds: <String>['p1', 'p2'],
          );

      expect(request.toJson(), <String, dynamic>{
        'requestId': '7',
        'sectionHref': 'Text/ch 1.xhtml',
        'elementIds': <String>['p1', 'p2'],
      });
    });

    test('[D7] writes no ids as an empty list', () {
      const ReadAloudElementRangesRequestDto request =
          ReadAloudElementRangesRequestDto(
            requestId: '7',
            sectionHref: 'a.xhtml',
            elementIds: <String>[],
          );

      expect(request.toJson()['elementIds'], <String>[]);
    });
  });
}
