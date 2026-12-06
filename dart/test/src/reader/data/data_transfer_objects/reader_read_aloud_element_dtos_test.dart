// The wire shapes of the two element messages
// (lib/src/reader/data/data_transfer_objects/reader_read_aloud_element_*
// and reader_read_aloud_offset_in_range_*), key for key as renderer/src/read-aloud/dto
// parses and writes them, and the entities the ranges map to.
//
// A tag in a test name names the behaviour it pins:
// - [D7] readAloudElementRanges is written with requestId, sectionHref and
//   elementIds; its reply is read into one entity or null per asked id, in
//   order.
// - [D8] readAloudOffsetInRange is written with requestId, sectionHref and
//   the three positions; its reply is read into requestId and offset.
//
// Techniques: contract (one literal wire object per message), boundary
// values (no ids, every range null).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_element_ranges_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_offset_in_range_request_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_element_range_entity.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';
const String _endCfi = 'epubcfi(/6/4!/4/2/1:11)';

Map<String, dynamic> _buildRangeWire(String elementId) => <String, dynamic>{
  'elementId': elementId,
  'startCfi': _startCfi,
  'endCfi': _endCfi,
  'length': 11,
};

ReaderReadAloudElementRangeEntity _buildRange(String elementId) =>
    ReaderReadAloudElementRangeEntity(
      elementId: elementId,
      startCfi: _startCfi,
      endCfi: _endCfi,
      length: 11,
    );

void main() {
  group('ReaderReadAloudElementRangesRequestDto', () {
    test('[D7] writes exactly requestId, sectionHref and elementIds', () {
      const ReaderReadAloudElementRangesRequestDto request =
          ReaderReadAloudElementRangesRequestDto(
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
      const ReaderReadAloudElementRangesRequestDto request =
          ReaderReadAloudElementRangesRequestDto(
            requestId: '7',
            sectionHref: 'a.xhtml',
            elementIds: <String>[],
          );

      expect(request.toJson()['elementIds'], <String>[]);
    });
  });

  group('ReaderReadAloudElementRangesDto', () {
    test('[D7] reads each range, and a null in its place, in order, and maps '
        'them onto entities', () {
      final ReaderReadAloudElementRangesDto reply =
          ReaderReadAloudElementRangesDto.fromJson(<String, dynamic>{
            'requestId': '7',
            'ranges': <Map<String, dynamic>?>[
              _buildRangeWire('p1'),
              null,
              _buildRangeWire('p3'),
            ],
          });

      expect(reply.requestId, '7');
      expect(reply.ranges, const <ReaderReadAloudElementRangeDto?>[
        ReaderReadAloudElementRangeDto(
          elementId: 'p1',
          startCfi: _startCfi,
          endCfi: _endCfi,
          length: 11,
        ),
        null,
        ReaderReadAloudElementRangeDto(
          elementId: 'p3',
          startCfi: _startCfi,
          endCfi: _endCfi,
          length: 11,
        ),
      ]);
      expect(reply.toDomain(), <ReaderReadAloudElementRangeEntity?>[
        _buildRange('p1'),
        null,
        _buildRange('p3'),
      ]);
    });

    test('[D7] reads a reply whose every range is null', () {
      final ReaderReadAloudElementRangesDto reply =
          ReaderReadAloudElementRangesDto.fromJson(<String, dynamic>{
            'requestId': '7',
            'ranges': <Object?>[null, null],
          });

      expect(reply.toDomain(), <ReaderReadAloudElementRangeEntity?>[
        null,
        null,
      ]);
    });

    test('[D7] reads a reply with no ranges', () {
      final ReaderReadAloudElementRangesDto reply =
          ReaderReadAloudElementRangesDto.fromJson(<String, dynamic>{
            'requestId': '7',
            'ranges': <Object?>[],
          });

      expect(reply.toDomain(), isEmpty);
    });
  });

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
