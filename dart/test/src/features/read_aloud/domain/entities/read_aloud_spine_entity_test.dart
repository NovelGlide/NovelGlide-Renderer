import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_entity.dart';
import 'package:novel_glide_renderer/src/features/read_aloud/domain/entities/read_aloud_spine_section_entity.dart';

import '../../../../../helpers/reader_fixtures.dart';

/// The join rule between the renderer's chapter identifier and a section
/// href — the hazard it guards: a literal-equality join would silently match
/// no chapter for every book whose renderer reports a base-dir-prefixed
/// container path.
///
/// Both sides are decoded file names: the renderer's `SharedSectionHrefResolver` decodes the
/// identifier, novel_glide_epub the chapter href.
void main() {
  group('ReadAloudSpineEntity.findIndexOf — the match rule', () {
    test('TC-CHM-1 [EP]: an exact-equal chapterIdentifier matches', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'chapter_002.xhtml',
        ]).findIndexOf('chapter_002.xhtml'),
        0,
      );
    });

    test('TC-CHM-2 [EP — the case the rule exists for]: a base-dir-'
        'prefixed chapterIdentifier matches the relative href at the `/` '
        'boundary', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'chapter_002.xhtml',
        ]).findIndexOf('OPS/chapter_002.xhtml'),
        0,
      );
    });

    test('TC-CHM-3 [Boundary]: a file name carrying `&`, `#` and `?` is '
        'compared whole — the `#` is part of the name, not a fragment', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'a&b#c?d.xhtml',
        ]).findIndexOf('OPS/a&b#c?d.xhtml'),
        0,
      );
      expect(
        buildLinearReadAloudSpine(<String>[
          'a&b',
        ]).findIndexOf('OPS/a&b#c?d.xhtml'),
        -1,
      );
    });

    test('TC-CHM-4 [EP]: a CJK file name matches unchanged', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          '第一章.xhtml',
        ]).findIndexOf('OPS/第一章.xhtml'),
        0,
      );
    });

    test(
      'TC-CHM-5 [Negative]: a genuinely different chapter does not match',
      () {
        expect(
          buildLinearReadAloudSpine(<String>[
            'chapter_002.xhtml',
          ]).findIndexOf('OPS/chapter_003.xhtml'),
          -1,
        );
      },
    );

    test('TC-CHM-6 [Boundary / Mutation]: a raw substring match WITHOUT a `/` '
        'boundary must NOT match — proves the join is `endsWith(\'/\$href\')`, '
        'not bare `endsWith(href)`', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'chapter_002.xhtml',
        ]).findIndexOf('xchapter_002.xhtml'),
        -1,
      );
    });

    test('TC-CHM-10 [Intentional-behavior pin]: a suffix-of-a-suffix '
        'collision matches — `OPS/sub/ch1.html` matches the flat href '
        '`ch1.html` when no longer href does, since it IS a `/`-bounded '
        'suffix; disambiguation is by the longest match', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'ch1.html',
        ]).findIndexOf('OPS/sub/ch1.html'),
        0,
      );
    });
  });

  group('ReadAloudSpineEntity.findIndexOf — which section', () {
    test('[2.1] the longest matching href wins, wherever it sits', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'ch.xhtml',
          'part2/ch.xhtml',
          'end.xhtml',
        ]).findIndexOf('OPS/part2/ch.xhtml'),
        1,
      );
      expect(
        buildLinearReadAloudSpine(<String>[
          'part2/ch.xhtml',
          'ch.xhtml',
        ]).findIndexOf('OPS/part2/ch.xhtml'),
        0,
      );
    });

    test('[2.1] a flat href is found when no longer one matches', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'part2/ch.xhtml',
          'ch.xhtml',
        ]).findIndexOf('OPS/ch.xhtml'),
        1,
      );
    });

    test('[2.1] no match, or an empty spine, answers -1', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'a.xhtml',
        ]).findIndexOf('OPS/b.xhtml'),
        -1,
      );
      expect(
        buildLinearReadAloudSpine(<String>[]).findIndexOf('OPS/b.xhtml'),
        -1,
      );
    });

    test('[2.1] of two equally long matches the first is kept', () {
      expect(
        buildLinearReadAloudSpine(<String>[
          'a.xhtml',
          'a.xhtml',
        ]).findIndexOf('a.xhtml'),
        0,
      );
    });
  });

  group('ReadAloudSpineEntity.listChaptersOfRun', () {
    const ReadAloudSpineEntity spine = ReadAloudSpineEntity(
      sections: <ReadAloudSpineSectionEntity>[
        ReadAloudSpineSectionEntity(href: 'OPS/ch1.xhtml', isLinear: true),
        ReadAloudSpineSectionEntity(href: 'OPS/notes1.xhtml', isLinear: false),
        ReadAloudSpineSectionEntity(href: 'OPS/ch2.xhtml', isLinear: true),
        ReadAloudSpineSectionEntity(href: 'OPS/notes2.xhtml', isLinear: false),
        ReadAloudSpineSectionEntity(href: 'OPS/ch3.xhtml', isLinear: true),
      ],
    );

    test('started on a linear chapter, the run passes over the non-linear '
        'sections, as a forward page turn does', () {
      expect(spine.listChaptersOfRun('OPS/ch2.xhtml').hrefs, <String>[
        'OPS/ch1.xhtml',
        'OPS/ch2.xhtml',
        'OPS/ch3.xhtml',
      ]);
    });

    test('started on a non-linear section, the run reads it, then goes on '
        'into the linear sections after it (〈朗讀〉六．2)', () {
      expect(
        spine.listChaptersOfRun('OPS/notes1.xhtml'),
        const ReadAloudSpineEntity(
          sections: <ReadAloudSpineSectionEntity>[
            ReadAloudSpineSectionEntity(
              href: 'OPS/notes1.xhtml',
              isLinear: false,
            ),
            ReadAloudSpineSectionEntity(href: 'OPS/ch2.xhtml', isLinear: true),
            ReadAloudSpineSectionEntity(href: 'OPS/ch3.xhtml', isLinear: true),
          ],
        ),
      );
    });

    test('a non-linear section is found by the suffix match, and the run '
        'names it as the spine does', () {
      expect(
        const ReadAloudSpineEntity(
          sections: <ReadAloudSpineSectionEntity>[
            ReadAloudSpineSectionEntity(href: 'notes.xhtml', isLinear: false),
            ReadAloudSpineSectionEntity(href: 'ch1.xhtml', isLinear: true),
          ],
        ).listChaptersOfRun('OPS/notes.xhtml').hrefs,
        <String>['notes.xhtml', 'ch1.xhtml'],
      );
    });

    test('a non-linear section last in the spine is the whole run', () {
      expect(
        const ReadAloudSpineEntity(
          sections: <ReadAloudSpineSectionEntity>[
            ReadAloudSpineSectionEntity(href: 'OPS/ch1.xhtml', isLinear: true),
            ReadAloudSpineSectionEntity(
              href: 'OPS/notes.xhtml',
              isLinear: false,
            ),
          ],
        ).listChaptersOfRun('OPS/notes.xhtml').hrefs,
        <String>['OPS/notes.xhtml'],
      );
    });

    test('with no chapter on screen, the run is the linear sections', () {
      expect(spine.listChaptersOfRun(null).hrefs, <String>[
        'OPS/ch1.xhtml',
        'OPS/ch2.xhtml',
        'OPS/ch3.xhtml',
      ]);
    });

    test('a chapter the spine does not hold is the whole run, as is any '
        'chapter with no spine', () {
      expect(spine.listChaptersOfRun('OPS/other.xhtml').hrefs, <String>[
        'OPS/other.xhtml',
      ]);
      expect(
        buildLinearReadAloudSpine(
          <String>[],
        ).listChaptersOfRun('OPS/ch1.xhtml').hrefs,
        <String>['OPS/ch1.xhtml'],
      );
    });
  });
}
