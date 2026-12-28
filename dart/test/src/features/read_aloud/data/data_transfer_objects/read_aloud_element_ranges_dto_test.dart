// The wire shape of [ReadAloudElementRangesDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// A tag in a test name names the behaviour it pins:
// - [D7] the reply to readAloudElementRanges is read into one entity or null
//   per asked id, in order.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_element_range_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/data/data_transfer_objects/read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_element_range_entity.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:11)';

Map<String, dynamic> _buildRangeWire(String elementId) => <String, dynamic>{
  'elementId': elementId,
  'startCfi': _startCfi,
  'endCfi': _endCfi,
  'length': 11,
};

ReadAloudElementRangeEntity _buildRange(String elementId) =>
    ReadAloudElementRangeEntity(
      elementId: elementId,
      startCfi: _startCfi,
      endCfi: _endCfi,
      length: 11,
    );

void main() {
  group('ReadAloudElementRangesDto', () {
    test('[D7] reads each range, and a null in its place, in order, and maps '
        'them onto entities', () {
      final ReadAloudElementRangesDto reply =
          ReadAloudElementRangesDto.fromJson(<String, dynamic>{
            'requestId': '7',
            'ranges': <Map<String, dynamic>?>[
              _buildRangeWire('p1'),
              null,
              _buildRangeWire('p3'),
            ],
          });

      expect(reply.requestId, '7');
      expect(reply.ranges, const <ReadAloudElementRangeDto?>[
        ReadAloudElementRangeDto(
          elementId: 'p1',
          startCfi: _startCfi,
          endCfi: _endCfi,
          length: 11,
        ),
        null,
        ReadAloudElementRangeDto(
          elementId: 'p3',
          startCfi: _startCfi,
          endCfi: _endCfi,
          length: 11,
        ),
      ]);
      expect(reply.toDomain(), <ReadAloudElementRangeEntity?>[
        _buildRange('p1'),
        null,
        _buildRange('p3'),
      ]);
    });

    test('[D7] reads a reply whose every range is null', () {
      final ReadAloudElementRangesDto reply =
          ReadAloudElementRangesDto.fromJson(<String, dynamic>{
            'requestId': '7',
            'ranges': <Object?>[null, null],
          });

      expect(reply.toDomain(), <ReadAloudElementRangeEntity?>[null, null]);
    });

    test('[D7] reads a reply with no ranges', () {
      final ReadAloudElementRangesDto reply =
          ReadAloudElementRangesDto.fromJson(<String, dynamic>{
            'requestId': '7',
            'ranges': <Object?>[],
          });

      expect(reply.toDomain(), isEmpty);
    });
  });
}
