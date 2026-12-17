// Seam-contract tests for ReaderFootnoteDataDto — the wire shape of the
// WebView bridge's `footnoteClick` message, `{text, href, isTargetOnPage}`.
//
// 〈閱讀器〉註腳: the panel offers "go to" only while the note's content is
// still on the page. The renderer decides that (`isTargetOnPage`, required);
// the message carries no `type`.
//
// The tests read the DTO only through its wire map (`fromJson` / `toJson`)
// and the entity through equality, so they hold for any field layout.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_footnote_data_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_footnote_entity.dart';

Map<String, dynamic> _buildMessage({required bool isTargetOnPage}) =>
    <String, dynamic>{
      'text': 'the note body',
      'href': 'notes.xhtml#fn1',
      'isTargetOnPage': isTargetOnPage,
    };

void main() {
  group('ReaderFootnoteDataDto', () {
    test(
      '[S2] [S5] isTargetOnPage survives the wire round trip, both ways',
      () {
        for (final bool onPage in <bool>[true, false]) {
          final Map<String, dynamic> json = ReaderFootnoteDataDto.fromJson(
            _buildMessage(isTargetOnPage: onPage),
          ).toJson();

          expect(json['isTargetOnPage'], onPage);
          expect(json['text'], 'the note body');
          expect(json['href'], 'notes.xhtml#fn1');
        }
      },
    );

    test('[S2] a message without isTargetOnPage is rejected, never read as '
        'either answer', () {
      expect(
        () => ReaderFootnoteDataDto.fromJson(<String, dynamic>{
          'text': 'the note body',
          'href': 'notes.xhtml#fn1',
        }),
        throwsA(isA<TypeError>()),
      );
    });

    test(
      '[S2] the message carries no type: a type key sent anyway is dropped',
      () {
        final Map<String, dynamic> json = ReaderFootnoteDataDto.fromJson(
          <String, dynamic>{
            ..._buildMessage(isTargetOnPage: false),
            'type': 'footnote',
          },
        ).toJson();

        expect(json.keys.toSet(), <String>{'text', 'href', 'isTargetOnPage'});
      },
    );

    test(
      '[S2] [S5] the entity keeps the answer: a note on the page and one off '
      'it are different notes',
      () {
        final ReaderFootnoteEntity onPage = ReaderFootnoteDataDto.fromJson(
          _buildMessage(isTargetOnPage: true),
        ).toDomain();
        final ReaderFootnoteEntity offPage = ReaderFootnoteDataDto.fromJson(
          _buildMessage(isTargetOnPage: false),
        ).toDomain();

        expect(onPage, isNot(equals(offPage)));
        expect(
          onPage,
          ReaderFootnoteDataDto.fromJson(
            _buildMessage(isTargetOnPage: true),
          ).toDomain(),
        );
      },
    );

    test('[S2] the entity does not depend on a type: with or without one, the '
        'same note', () {
      final ReaderFootnoteEntity withType = ReaderFootnoteDataDto.fromJson(
        <String, dynamic>{
          ..._buildMessage(isTargetOnPage: true),
          'type': 'endnote',
        },
      ).toDomain();
      final ReaderFootnoteEntity withoutType = ReaderFootnoteDataDto.fromJson(
        _buildMessage(isTargetOnPage: true),
      ).toDomain();

      expect(withType, withoutType);
    });
  });
}
