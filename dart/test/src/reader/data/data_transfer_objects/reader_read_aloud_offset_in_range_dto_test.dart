// The wire shape of [ReaderReadAloudOffsetInRangeDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// A tag in a test name names the behaviour it pins:
// - [D8] the reply to readAloudOffsetInRange is read into requestId and
//   offset.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_dto.dart';

void main() {
  group('ReaderReadAloudOffsetInRangeDto', () {
    test('[D8] reads the requestId and the offset', () {
      final ReaderReadAloudOffsetInRangeDto reply =
          ReaderReadAloudOffsetInRangeDto.fromJson(<String, dynamic>{
            'requestId': '8',
            'offset': 5,
          });

      expect(
        reply,
        const ReaderReadAloudOffsetInRangeDto(requestId: '8', offset: 5),
      );
    });
  });
}
