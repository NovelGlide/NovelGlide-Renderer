// Unit tests for ReaderWordTappedEntity's new `runs` field (per-kanji
// furigana alignment feature, Phase C). The entity's pre-existing fields
// (surface / cfi / lang / rect / readingPerChar / reading) are already
// exercised end-to-end via ReaderWordTappedDataDto.toDomain mapping tests;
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
import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_rect_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';

const EpubCfiEntity _cfi = EpubCfiEntity(
  cfiString: 'epubcfi(/6/4!/4)',
  chapterIdRef: '',
);
const ReaderRectEntity _rect = ReaderRectEntity(
  x: 0,
  y: 0,
  width: 1,
  height: 1,
);

ReaderWordTappedEntity _buildData({
  List<ReaderRubyRunEntity> runs = const <ReaderRubyRunEntity>[],
}) {
  return ReaderWordTappedEntity(
    surface: '行く',
    cfi: _cfi,
    lang: ReaderWordLanguageEnum.japanese,
    rect: _rect,
    runs: runs,
  );
}

void main() {
  group('ReaderWordTappedEntity.runs', () {
    // TC-RWTD-01 (BVA): default runs is empty when omitted at construction —
    // the zh / no-runs-emitted path relies on this default.
    test('TC-RWTD-01 (BVA): default runs is an empty list', () {
      const ReaderWordTappedEntity data = ReaderWordTappedEntity(
        surface: '茶',
        cfi: _cfi,
        lang: ReaderWordLanguageEnum.chinese,
        rect: _rect,
      );

      expect(data.runs, isEmpty);
    });

    // TC-RWTD-02 (EP): a supplied runs list is carried through verbatim.
    test(
      'TC-RWTD-02 (EP): constructed with a non-empty runs list preserves it',
      () {
        final ReaderWordTappedEntity data = _buildData(
          runs: const <ReaderRubyRunEntity>[
            ReaderRubyRunEntity(text: '行', reading: 'ゆ'),
            ReaderRubyRunEntity(text: 'く', reading: ''),
          ],
        );

        expect(
          data.runs,
          equals(const <ReaderRubyRunEntity>[
            ReaderRubyRunEntity(text: '行', reading: 'ゆ'),
            ReaderRubyRunEntity(text: 'く', reading: ''),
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
        final ReaderWordTappedEntity withRuns = _buildData(
          runs: const <ReaderRubyRunEntity>[
            ReaderRubyRunEntity(text: '行', reading: 'ゆ'),
          ],
        );
        final ReaderWordTappedEntity withoutRuns = _buildData();

        expect(withRuns, isNot(equals(withoutRuns)));
      },
    );
  });
}
