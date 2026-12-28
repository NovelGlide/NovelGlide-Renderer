// Unit tests for ReadingPositionStateEntity — props (every constructor field) and the
// constructor's defaults.
// (lib/src/features/reading_position/domain/entities/reading_position_state_entity.dart)
//
// This is the renderer's `onSetState` payload: several of its fields are
// same-typed neighbours (chapterCurrentPage / chapterTotalPage,
// atStart / atEnd), which is exactly the shape a props-list mutant can slip
// through unnoticed by swapping two fields with each other. Every field
// therefore gets its own isolated mutation case (domain entities are
// Equatable + const).
//
// Equal-value pairs are built through a non-const helper — two `const`
// literals of the same field values would canonicalize to one instance and
// let `Equatable.==` short-circuit on `identical()` before `props` ever ran.
//
// Technique: Mutation sensitivity — one field isolated per case.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/reading_position/domain/entities/reading_position_state_entity.dart';

EpubCfiEntity _buildCfi(String suffix) => EpubCfiEntity(
  cfiString: 'epubcfi(/6/4[chapter_01.xhtml]!/4/2/1:$suffix)',
  chapterIdRef: 'chapter_$suffix',
);

ReadingPositionStateEntity _build({
  String? breadcrumb = 'Chapter 1 > Section A',
  String? chapterIdentifier = 'chapter_01',
  EpubCfiEntity? startCfi,
  int? chapterCurrentPage = 3,
  int? chapterTotalPage = 10,
  bool? atStart = false,
  bool? atEnd = false,
  int? actualColumnCount = 1,
  bool? canSpread = true,
  double? bookFraction = 0.25,
  List<EpubCfiEntity>? pageCfis,
  bool isFixedLayout = false,
  bool isRtl = false,
}) {
  return ReadingPositionStateEntity(
    breadcrumb: breadcrumb,
    chapterIdentifier: chapterIdentifier,
    startCfi: startCfi ?? _buildCfi('1'),
    chapterCurrentPage: chapterCurrentPage,
    chapterTotalPage: chapterTotalPage,
    atStart: atStart,
    atEnd: atEnd,
    actualColumnCount: actualColumnCount,
    canSpread: canSpread,
    bookFraction: bookFraction,
    pageCfis: pageCfis ?? <EpubCfiEntity>[_buildCfi('1')],
    isFixedLayout: isFixedLayout,
    isRtl: isRtl,
  );
}

void main() {
  group('ReadingPositionStateEntity — props / equality contract', () {
    test('TC-RSSD-01 [EP]: instances built from the same field values are '
        'equal and share hashCode', () {
      expect(_build(), equals(_build()));
      expect(_build().hashCode, _build().hashCode);
    });

    test('TC-RSSD-02 [Mutation]: differing only in breadcrumb makes '
        'instances unequal', () {
      expect(_build(breadcrumb: 'a'), isNot(equals(_build(breadcrumb: 'b'))));
    });

    test('TC-RSSD-03 [Mutation]: differing only in chapterIdentifier makes '
        'instances unequal', () {
      expect(
        _build(chapterIdentifier: 'chapter_a'),
        isNot(equals(_build(chapterIdentifier: 'chapter_b'))),
      );
    });

    test('TC-RSSD-04 [Mutation]: differing only in startCfi makes instances '
        'unequal', () {
      expect(
        _build(startCfi: _buildCfi('1')),
        isNot(equals(_build(startCfi: _buildCfi('9')))),
      );
    });

    test('TC-RSSD-05 [Mutation]: differing only in chapterCurrentPage makes '
        'instances unequal (kills a chapterCurrentPage/chapterTotalPage '
        'props swap mutant)', () {
      expect(
        _build(chapterCurrentPage: 1),
        isNot(equals(_build(chapterCurrentPage: 2))),
      );
    });

    test('TC-RSSD-06 [Mutation]: differing only in chapterTotalPage makes '
        'instances unequal (kills a chapterCurrentPage/chapterTotalPage '
        'props swap mutant)', () {
      expect(
        _build(chapterTotalPage: 10),
        isNot(equals(_build(chapterTotalPage: 20))),
      );
    });

    test('TC-RSSD-08 [Mutation]: differing only in atStart makes instances '
        'unequal (kills an atStart/atEnd props swap mutant)', () {
      expect(_build(atStart: false), isNot(equals(_build(atStart: true))));
    });

    test('TC-RSSD-09 [Mutation]: differing only in atEnd makes instances '
        'unequal (kills an atStart/atEnd props swap mutant)', () {
      expect(_build(atEnd: false), isNot(equals(_build(atEnd: true))));
    });

    test('TC-RSSD-10 [Mutation]: differing only in actualColumnCount makes '
        'instances unequal', () {
      expect(
        _build(actualColumnCount: 1),
        isNot(equals(_build(actualColumnCount: 2))),
      );
    });

    test('TC-RSSD-11 [Mutation]: differing only in canSpread makes '
        'instances unequal', () {
      expect(_build(canSpread: true), isNot(equals(_build(canSpread: false))));
    });

    test('TC-RSSD-12 [Mutation]: differing only in bookFraction makes '
        'instances unequal', () {
      expect(
        _build(bookFraction: 0.1),
        isNot(equals(_build(bookFraction: 0.9))),
      );
    });

    test('TC-RSSD-12b [Mutation]: differing only in pageCfis makes '
        'instances unequal', () {
      expect(
        _build(pageCfis: <EpubCfiEntity>[_buildCfi('1')]),
        isNot(
          equals(
            _build(pageCfis: <EpubCfiEntity>[_buildCfi('1'), _buildCfi('2')]),
          ),
        ),
      );
    });

    test('TC-RSSD-12c [Mutation]: differing only in isFixedLayout makes '
        'instances unequal', () {
      expect(_build(isFixedLayout: true), isNot(equals(_build())));
    });

    test('TC-RSSD-12d [Mutation]: differing only in isRtl makes instances '
        'unequal', () {
      expect(_build(isRtl: true), isNot(equals(_build())));
    });
  });

  group('ReadingPositionStateEntity — constructor defaults', () {
    test('TC-RSSD-27 [EP]: a state built without pageCfis lists no page', () {
      expect(const ReadingPositionStateEntity().pageCfis, isEmpty);
    });

    test('TC-RSSD-30 [EP]: a state built without them is a reflowed file '
        'read left to right', () {
      const ReadingPositionStateEntity state = ReadingPositionStateEntity();

      expect(<bool>[state.isFixedLayout, state.isRtl], <bool>[false, false]);
    });
  });
}
