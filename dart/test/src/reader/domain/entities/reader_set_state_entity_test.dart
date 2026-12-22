// Unit tests for ReaderSetStateEntity — props (all 10 constructor fields) and
// copyWith (all 10 `?? this.field` fallback / override branches).
// (lib/src/reader/domain/entities/reader_set_state_entity.dart)
//
// This is the renderer's `onSetState` payload: ten fields, several of
// them same-typed neighbours (chapterCurrentPage / chapterTotalPage,
// atStart / atEnd), which is exactly the shape a props-list or copyWith
// mutant can slip through unnoticed by swapping two fields with each
// other. Every field therefore gets its own isolated mutation case in both
// groups below (domain entities are Equatable + const).
//
// The constructor itself is already exercised through a non-const call
// site elsewhere (`ReaderSetStateDataDto.toDomain()`), so this file is
// scoped to `props` and `copyWith`. Equal-value pairs are built through a
// non-const helper — two `const` literals of the same field values would
// canonicalize to one instance and let `Equatable.==` short-circuit on
// `identical()` before `props` ever ran.
//
// Technique: Mutation sensitivity — one field isolated per case.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_set_state_entity.dart';

EpubCfi _buildCfi(String suffix) => EpubCfi(
  cfiString: 'epubcfi(/6/4[chapter_01.xhtml]!/4/2/1:$suffix)',
  chapterIdRef: 'chapter_$suffix',
);

ReaderSetStateEntity _build({
  String? breadcrumb = 'Chapter 1 > Section A',
  String? chapterIdentifier = 'chapter_01',
  EpubCfi? startCfi,
  int? chapterCurrentPage = 3,
  int? chapterTotalPage = 10,
  bool? atStart = false,
  bool? atEnd = false,
  int? actualColumnCount = 1,
  bool? canSpread = true,
  double? bookFraction = 0.25,
  List<EpubCfi>? pageCfis,
  bool isFixedLayout = false,
  bool isRtl = false,
}) {
  return ReaderSetStateEntity(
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
    pageCfis: pageCfis ?? <EpubCfi>[_buildCfi('1')],
    isFixedLayout: isFixedLayout,
    isRtl: isRtl,
  );
}

void main() {
  group('ReaderSetStateEntity — props / equality contract', () {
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
        _build(pageCfis: <EpubCfi>[_buildCfi('1')]),
        isNot(
          equals(_build(pageCfis: <EpubCfi>[_buildCfi('1'), _buildCfi('2')])),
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

  group('ReaderSetStateEntity.copyWith', () {
    ReaderSetStateEntity buildOriginal() => _build();

    test('TC-RSSD-13 [EP]: copyWith() with no args keeps every field — all '
        'ten `?? this.field` fallback branches', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith();

      expect(copy, equals(base));
    });

    test('TC-RSSD-14 [Mutation]: copyWith(breadcrumb:) overrides only '
        'breadcrumb', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(
        breadcrumb: 'New Breadcrumb',
      );

      expect(copy.breadcrumb, 'New Breadcrumb');
      expect(copy.bookFraction, base.bookFraction);
    });

    test('TC-RSSD-15 [Mutation]: copyWith(chapterIdentifier:) overrides '
        'only chapterIdentifier', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(
        chapterIdentifier: 'chapter_02',
      );

      expect(copy.chapterIdentifier, 'chapter_02');
      expect(copy.bookFraction, base.bookFraction);
    });

    test('TC-RSSD-16 [Mutation]: copyWith(startCfi:) overrides only '
        'startCfi', () {
      final ReaderSetStateEntity base = buildOriginal();
      final EpubCfi nextCfi = _buildCfi('9');

      final ReaderSetStateEntity copy = base.copyWith(startCfi: nextCfi);

      expect(copy.startCfi, nextCfi);
      expect(copy.bookFraction, base.bookFraction);
    });

    test('TC-RSSD-17 [Mutation]: copyWith(chapterCurrentPage:) overrides '
        'only chapterCurrentPage, not chapterTotalPage (kills a swapped-'
        'field mutant)', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(chapterCurrentPage: 7);

      expect(copy.chapterCurrentPage, 7);
      expect(copy.chapterTotalPage, base.chapterTotalPage);
    });

    test('TC-RSSD-18 [Mutation]: copyWith(chapterTotalPage:) overrides only '
        'chapterTotalPage, not chapterCurrentPage (kills a swapped-field '
        'mutant)', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(chapterTotalPage: 20);

      expect(copy.chapterTotalPage, 20);
      expect(copy.chapterCurrentPage, base.chapterCurrentPage);
    });

    test('TC-RSSD-20 [Mutation]: copyWith(atStart:) overrides only atStart, '
        'not atEnd (kills a swapped-field mutant)', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(atStart: true);

      expect(copy.atStart, isTrue);
      expect(copy.atEnd, base.atEnd);
    });

    test('TC-RSSD-21 [Mutation]: copyWith(atEnd:) overrides only atEnd, not '
        'atStart (kills a swapped-field mutant)', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(atEnd: true);

      expect(copy.atEnd, isTrue);
      expect(copy.atStart, base.atStart);
    });

    test('TC-RSSD-22 [Mutation]: copyWith(actualColumnCount:) overrides '
        'only actualColumnCount', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(actualColumnCount: 2);

      expect(copy.actualColumnCount, 2);
      expect(copy.bookFraction, base.bookFraction);
    });

    test('TC-RSSD-23 [Mutation]: copyWith(canSpread:) overrides only '
        'canSpread', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(canSpread: false);

      expect(copy.canSpread, isFalse);
      expect(copy.bookFraction, base.bookFraction);
    });

    test('TC-RSSD-24 [Mutation]: copyWith(bookFraction:) overrides only '
        'bookFraction', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(bookFraction: 0.75);

      expect(copy.bookFraction, 0.75);
      expect(copy.breadcrumb, base.breadcrumb);
    });

    test('TC-RSSD-25 [Mutation]: copyWith(pageCfis:) overrides only '
        'pageCfis', () {
      final ReaderSetStateEntity base = buildOriginal();
      final List<EpubCfi> pair = <EpubCfi>[_buildCfi('1'), _buildCfi('2')];

      final ReaderSetStateEntity copy = base.copyWith(pageCfis: pair);

      expect(copy.pageCfis, pair);
      expect(copy.startCfi, base.startCfi);
    });

    test('TC-RSSD-26 [EP]: copyWith() keeps pageCfis', () {
      final ReaderSetStateEntity base = _build(
        pageCfis: <EpubCfi>[_buildCfi('1'), _buildCfi('2')],
      );

      expect(base.copyWith().pageCfis, base.pageCfis);
    });

    test('TC-RSSD-27 [EP]: a state built without pageCfis lists no page', () {
      expect(const ReaderSetStateEntity().pageCfis, isEmpty);
    });

    test('TC-RSSD-28 [Mutation]: copyWith(isFixedLayout:, isRtl:) overrides '
        'only those', () {
      final ReaderSetStateEntity base = buildOriginal();

      final ReaderSetStateEntity copy = base.copyWith(
        isFixedLayout: true,
        isRtl: true,
      );

      expect(<bool>[copy.isFixedLayout, copy.isRtl], <bool>[true, true]);
      expect(copy.pageCfis, base.pageCfis);
    });

    test('TC-RSSD-29 [EP]: copyWith() keeps isFixedLayout and isRtl', () {
      final ReaderSetStateEntity base = _build(
        isFixedLayout: true,
        isRtl: true,
      );

      final ReaderSetStateEntity copy = base.copyWith();

      expect(<bool>[copy.isFixedLayout, copy.isRtl], <bool>[true, true]);
    });

    test('TC-RSSD-30 [EP]: a state built without them is a reflowed file '
        'read left to right', () {
      const ReaderSetStateEntity state = ReaderSetStateEntity();

      expect(<bool>[state.isFixedLayout, state.isRtl], <bool>[false, false]);
    });
  });
}
