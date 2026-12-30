// Unit tests for LookupWordTappedEntity's new `runs` field (per-kanji
// furigana alignment feature, Phase C). The entity's pre-existing fields
// (surface / cfi / lang / rect / readingPerChar / reading) are already
// exercised end-to-end via LookupWordTappedDataDto.toDomain mapping tests;
// this file is risk-scoped to the one thing a DTO-mapping test can't catch
// on its own — a forgotten `props` entry silently breaking equality for the
// new field.
//
// Technique index:
//   BVA — boundary value analysis
//   MUT — mutation sensitivity
//
// Risk hypothesis: #6 (boundary) for the default; a props-omission bug is a
// silent-equality-drift risk that surfaces nowhere else (a DTO mapping test
// only checks field VALUES land correctly, not that Equatable actually
// compares them).

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_book_word_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_rect_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_language_enum.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_tapped_entity.dart';

const EpubCfiEntity _cfi = EpubCfiEntity(
  cfiString: 'epubcfi(/6/4!/4)',
  chapterIdRef: '',
);
const LookupRectEntity _rect = LookupRectEntity(
  x: 0,
  y: 0,
  width: 1,
  height: 1,
);

LookupWordTappedEntity _buildData({
  List<RubyRunEntity> runs = const <RubyRunEntity>[],
  List<String> standardForms = const <String>[],
  List<String> interchangeForms = const <String>[],
  List<LookupBookWordEntity> words = const <LookupBookWordEntity>[],
  int tappedIndex = 0,
}) {
  return LookupWordTappedEntity(
    surface: '行く',
    cfi: _cfi,
    lang: LookupWordLanguageEnum.japanese,
    rect: _rect,
    runs: runs,
    standardForms: standardForms,
    interchangeForms: interchangeForms,
    words: words,
    tappedIndex: tappedIndex,
  );
}

void main() {
  group('LookupWordTappedEntity.runs', () {
    // TC-RWTD-01 (BVA): default runs is empty when omitted at construction —
    // the zh / no-runs-emitted path relies on this default.
    test('TC-RWTD-01 (BVA): default runs is an empty list', () {
      const LookupWordTappedEntity data = LookupWordTappedEntity(
        surface: '茶',
        cfi: _cfi,
        lang: LookupWordLanguageEnum.chinese,
        rect: _rect,
      );

      expect(data.runs, isEmpty);
    });

    // TC-RWTD-02 (EP): a supplied runs list is carried through verbatim.
    test(
      'TC-RWTD-02 (EP): constructed with a non-empty runs list preserves it',
      () {
        final LookupWordTappedEntity data = _buildData(
          runs: const <RubyRunEntity>[
            RubyRunEntity(text: '行', reading: 'ゆ'),
            RubyRunEntity(text: 'く', reading: ''),
          ],
        );

        expect(
          data.runs,
          equals(const <RubyRunEntity>[
            RubyRunEntity(text: '行', reading: 'ゆ'),
            RubyRunEntity(text: 'く', reading: ''),
          ]),
        );
      },
    );

    // TC-RWTD-03 (MUT): two instances differing ONLY in runs must NOT be
    // equal — pins that `runs` is wired into Equatable.props. If a future
    // edit adds a field and forgets to extend props, this is the test that
    // catches it for `runs` specifically.
    test(
      'TC-RWTD-03 (MUT): instances differing only in runs are not equal',
      () {
        final LookupWordTappedEntity withRuns = _buildData(
          runs: const <RubyRunEntity>[RubyRunEntity(text: '行', reading: 'ゆ')],
        );
        final LookupWordTappedEntity withoutRuns = _buildData();

        expect(withRuns, isNot(equals(withoutRuns)));
      },
    );
  });

  test('instances differing only in the words beside the tapped one are not '
      'equal', () {
    final LookupWordTappedEntity plain = _buildData(
      words: const <LookupBookWordEntity>[LookupBookWordEntity(text: 'なっ')],
    );

    expect(_buildData(), isNot(equals(plain)));
    expect(
      _buildData(
        words: const <LookupBookWordEntity>[
          LookupBookWordEntity(text: 'なっ', forms: <String>['なる']),
        ],
      ),
      isNot(equals(plain)),
    );
    expect(_buildData(tappedIndex: 1), isNot(equals(_buildData())));
  });

  test('instances differing only in standardForms or interchangeForms are not '
      'equal', () {
    final LookupWordTappedEntity plain = _buildData();

    expect(
      _buildData(standardForms: const <String>['什麼']),
      isNot(equals(plain)),
    );
    expect(
      _buildData(interchangeForms: const <String>['抄']),
      isNot(equals(plain)),
    );
  });
}
