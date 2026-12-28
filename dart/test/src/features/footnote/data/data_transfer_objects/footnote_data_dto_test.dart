// Seam-contract tests for FootnoteDataDto — the wire shape of the
// WebView bridge's `footnoteContent` message, `{runs, href, isTargetOnPage}`.
//
// 〈閱讀器〉註腳: the panel offers "go to" only while the note's content is
// still on the page. The renderer decides that (`isTargetOnPage`, required);
// the message carries no `type`.
//
// The tests read the DTO only through its wire map (`fromJson` / `toJson`)
// and the entity through equality, so they hold for any field layout.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/features/footnote/data/data_transfer_objects/footnote_data_dto.dart';
import 'package:novel_glide_renderer/src/features/footnote/domain/entities/footnote_entity.dart';

Map<String, dynamic> _buildMessage({required bool isTargetOnPage}) =>
    <String, dynamic>{
      'runs': <Map<String, dynamic>>[
        <String, dynamic>{'text': 'the note body', 'reading': null},
      ],
      'href': 'notes.xhtml#fn1',
      'isTargetOnPage': isTargetOnPage,
    };

/// An off-page note whose one run is `漢字` under [reading].
FootnoteEntity _readNoteWithReading(String? reading) =>
    FootnoteDataDto.fromJson(<String, dynamic>{
      ..._buildMessage(isTargetOnPage: false),
      'runs': <Map<String, dynamic>>[
        <String, dynamic>{'text': '漢字', 'reading': reading},
      ],
    }).toDomain();

void main() {
  group('FootnoteDataDto', () {
    test(
      '[S2] [S5] isTargetOnPage survives the wire round trip, both ways',
      () {
        for (final bool onPage in <bool>[true, false]) {
          final FootnoteDataDto dto = FootnoteDataDto.fromJson(
            _buildMessage(isTargetOnPage: onPage),
          );
          final Map<String, dynamic> json = dto.toJson();

          expect(json['isTargetOnPage'], onPage);
          expect(dto.toDomain().text, 'the note body');
          expect(json['href'], 'notes.xhtml#fn1');
        }
      },
    );

    test('[S2] a message without isTargetOnPage is rejected, never read as '
        'either answer', () {
      expect(
        () => FootnoteDataDto.fromJson(<String, dynamic>{
          'runs': <Map<String, dynamic>>[],
          'href': 'notes.xhtml#fn1',
        }),
        throwsA(isA<TypeError>()),
      );
    });

    test(
      '[S2] the message carries no type: a type key sent anyway is dropped',
      () {
        final Map<String, dynamic> json = FootnoteDataDto.fromJson(
          <String, dynamic>{
            ..._buildMessage(isTargetOnPage: false),
            'type': 'footnote',
          },
        ).toJson();

        expect(json.keys.toSet(), <String>{'runs', 'href', 'isTargetOnPage'});
      },
    );

    test(
      '[S2] [S5] the entity keeps the answer: a note on the page and one off '
      'it are different notes',
      () {
        final FootnoteEntity onPage = FootnoteDataDto.fromJson(
          _buildMessage(isTargetOnPage: true),
        ).toDomain();
        final FootnoteEntity offPage = FootnoteDataDto.fromJson(
          _buildMessage(isTargetOnPage: false),
        ).toDomain();

        expect(onPage, isNot(equals(offPage)));
        expect(
          onPage,
          FootnoteDataDto.fromJson(
            _buildMessage(isTargetOnPage: true),
          ).toDomain(),
        );
      },
    );

    test('[S2] the entity does not depend on a type: with or without one, the '
        'same note', () {
      final FootnoteEntity withType = FootnoteDataDto.fromJson(
        <String, dynamic>{
          ..._buildMessage(isTargetOnPage: true),
          'type': 'endnote',
        },
      ).toDomain();
      final FootnoteEntity withoutType = FootnoteDataDto.fromJson(
        _buildMessage(isTargetOnPage: true),
      ).toDomain();

      expect(withType, withoutType);
    });

    test('the runs keep their order and readings; a null reading is empty, '
        'and the text joins the runs without readings', () {
      final FootnoteEntity note = FootnoteDataDto.fromJson(<String, dynamic>{
        ..._buildMessage(isTargetOnPage: true),
        'runs': <Map<String, dynamic>>[
          <String, dynamic>{'text': 'これは', 'reading': null},
          <String, dynamic>{'text': '漢字', 'reading': 'かんじ'},
          <String, dynamic>{'text': '\n', 'reading': null},
          <String, dynamic>{'text': 'です', 'reading': null},
        ],
      }).toDomain();

      expect(note.runs, const <RubyRunEntity>[
        RubyRunEntity(text: 'これは', reading: ''),
        RubyRunEntity(text: '漢字', reading: 'かんじ'),
        RubyRunEntity(text: '\n', reading: ''),
        RubyRunEntity(text: 'です', reading: ''),
      ]);
      expect(note.text, 'これは漢字\nです');
    });

    test('notes with the same text and different readings are not equal', () {
      expect(_readNoteWithReading('かんじ'), _readNoteWithReading('かんじ'));
      expect(
        _readNoteWithReading('かんじ'),
        isNot(equals(_readNoteWithReading('カンジ'))),
      );
      expect(
        _readNoteWithReading('かんじ'),
        isNot(equals(_readNoteWithReading(null))),
      );
    });
  });
}
