// The wire shape of [ReaderReadAloudPageTurnsDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// A tag in a test name names the behaviour it pins:
// - [D3] readAloudPageTurns is read into ReaderReadAloudPageTurnsEntity.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turn_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turns_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turns_entity.dart';

const String _startCfi = 'epubcfi(/6/4!/4/2/1:0)';

const String _endCfi = 'epubcfi(/6/4!/4/2/1:11)';

void main() {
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
}
