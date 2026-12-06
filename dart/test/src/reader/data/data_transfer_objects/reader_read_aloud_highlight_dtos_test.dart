// The wire shapes of the read-aloud highlight messages
// (lib/src/reader/data/data_transfer_objects/reader_read_aloud_*), key
// for key as renderer/src/read-aloud/dto parses and writes them, and the entities the
// page turns map to.
//
// A tag in a test name names the behaviour it pins:
// - [D1] readAloudHighlight is written with the keys startCfi and endCfi,
//   and elementId only when there is one.
// - [D3] readAloudPageTurns is read into ReaderReadAloudPageTurnsEntity.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_highlight_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turn_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turns_entity.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';
const String _endCfi = 'epubcfi(/6/4!/4/2/1:11)';

void main() {
  group('ReaderReadAloudHighlightDto', () {
    test('[D1] writes exactly the keys startCfi and endCfi', () {
      const ReaderReadAloudHighlightDto highlight = ReaderReadAloudHighlightDto(
        startCfi: _startCfi,
        endCfi: _endCfi,
      );

      expect(highlight.toJson(), <String, dynamic>{
        'startCfi': _startCfi,
        'endCfi': _endCfi,
      });
    });

    test('[D1] writes the elementId beside the two positions when there is '
        'one', () {
      const ReaderReadAloudHighlightDto highlight = ReaderReadAloudHighlightDto(
        startCfi: _startCfi,
        endCfi: _endCfi,
        elementId: 'p1',
      );

      expect(highlight.toJson(), <String, dynamic>{
        'startCfi': _startCfi,
        'endCfi': _endCfi,
        'elementId': 'p1',
      });
    });
  });

  group('ReaderReadAloudPageTurnsDto', () {
    test('[D3] reads the message and maps it, turn for turn, onto the '
        'entity', () {
      final ReaderReadAloudPageTurnsDto message =
          ReaderReadAloudPageTurnsDto.fromJson(<String, dynamic>{
            'startCfi': _startCfi,
            'endCfi': _endCfi,
            'length': 11,
            'turns': <Map<String, dynamic>>[
              <String, dynamic>{
                'offset': 4,
                'pageStartCfi': 'epubcfi(/6/4!/4/2/1:4)',
              },
              <String, dynamic>{
                'offset': 8,
                'pageStartCfi': 'epubcfi(/6/4!/4/2/1:8)',
              },
            ],
          });

      expect(message.startCfi, _startCfi);
      expect(message.endCfi, _endCfi);
      expect(message.length, 11);
      expect(message.turns, const <ReaderReadAloudPageTurnDto>[
        ReaderReadAloudPageTurnDto(
          offset: 4,
          pageStartCfi: 'epubcfi(/6/4!/4/2/1:4)',
        ),
        ReaderReadAloudPageTurnDto(
          offset: 8,
          pageStartCfi: 'epubcfi(/6/4!/4/2/1:8)',
        ),
      ]);
      expect(
        message.toDomain(),
        const ReaderReadAloudPageTurnsEntity(
          startCfi: _startCfi,
          endCfi: _endCfi,
          length: 11,
          turns: <ReaderReadAloudPageTurnEntity>[
            ReaderReadAloudPageTurnEntity(
              offset: 4,
              pageStartCfi: 'epubcfi(/6/4!/4/2/1:4)',
            ),
            ReaderReadAloudPageTurnEntity(
              offset: 8,
              pageStartCfi: 'epubcfi(/6/4!/4/2/1:8)',
            ),
          ],
        ),
      );
    });

    test('[D3] reads a sentence measured nowhere: length 0, no turns', () {
      final ReaderReadAloudPageTurnsDto message =
          ReaderReadAloudPageTurnsDto.fromJson(<String, dynamic>{
            'startCfi': _startCfi,
            'endCfi': _endCfi,
            'length': 0,
            'turns': <Map<String, dynamic>>[],
          });

      expect(
        message.toDomain(),
        const ReaderReadAloudPageTurnsEntity(
          startCfi: _startCfi,
          endCfi: _endCfi,
          length: 0,
          turns: <ReaderReadAloudPageTurnEntity>[],
        ),
      );
    });
  });

  group('ReaderReadAloudPageTurnDto', () {
    test('[D3] reads the offset and the page start, and maps them onto the '
        'entity', () {
      final ReaderReadAloudPageTurnDto turn =
          ReaderReadAloudPageTurnDto.fromJson(<String, dynamic>{
            'offset': 2,
            'pageStartCfi': 'epubcfi(/6/4!/4/2/1:6)',
          });

      expect(turn.offset, 2);
      expect(turn.pageStartCfi, 'epubcfi(/6/4!/4/2/1:6)');
      expect(
        turn.toDomain(),
        const ReaderReadAloudPageTurnEntity(
          offset: 2,
          pageStartCfi: 'epubcfi(/6/4!/4/2/1:6)',
        ),
      );
    });
  });
}
