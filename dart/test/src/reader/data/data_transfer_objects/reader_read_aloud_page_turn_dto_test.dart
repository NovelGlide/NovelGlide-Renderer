// The wire shape of [ReaderReadAloudPageTurnDto], key for key as the renderer's
// `read-aloud` feature reads or writes it.
//
// A tag in a test name names the behaviour it pins:
// - [D3] readAloudPageTurns is read into ReaderReadAloudPageTurnsEntity.
//
// Technique: contract (one literal wire object per message).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_read_aloud_page_turn_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_read_aloud_page_turn_entity.dart';

void main() {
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
