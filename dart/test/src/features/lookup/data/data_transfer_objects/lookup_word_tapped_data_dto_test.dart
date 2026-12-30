// Seam-contract tests for RubyRunDto and LookupWordTappedDataDto — the
// wire shapes of the WebView bridge's `onWordTapped` message. Neither DTO had
// prior test coverage; this file is their first, driven by the per-kanji
// furigana alignment feature's new `runs` field (Phase C).
//
// Behavior contract extracted from source:
//   - RubyRunDto.reading @Default('') — the renderer sends
//     `reading: null` on kana runs (no ruby); an absent key reads the
//     same. The DTO must fold both to '' so
//     toDomain's RubyRunEntity matches the "no ruby" convention used
//     throughout the aligner (empty reading = bare segment).
//   - LookupWordTappedDataDto.runs @Default(<RubyRunDto>[]) — older
//     renderers (or a lang == 'zh' payload, which never emits runs) omit the
//     key entirely; must default to [], never throw.
//   - toDomain maps every DTO field to the entity 1:1, including the `lang`
//     wire-tag -> LookupWordLanguageEnum mapping ('ja' -> ja, 'en' -> en, anything
//     else on this route -> zh) and the nested runs list via each run's own toDomain.
//
// Technique index:
//   EP  — equivalence partitioning
//   BVA — boundary value analysis
//   DT  — decision table
//   MUT — mutation sensitivity
//
// Risk hypothesis: #2 (JS <-> Flutter bridge contract drift) — a renderer
// that omits `reading` or `runs` must not crash or silently reinterpret the
// payload; #6 (boundary) — the default-vs-explicit-empty distinction on a
// list field is exactly the shape that regresses silently.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/ruby/data/data_transfer_objects/ruby_run_dto.dart';
import 'package:novel_glide_renderer/src/core/ruby/domain/entities/ruby_run_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_word_tapped_data_dto.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_book_word_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_inner_word_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_language_enum.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_sentence_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_tapped_entity.dart';

const String _cfiString = 'epubcfi(/6/4[chapter_03.xhtml]!/4/2/1:0)';

Map<String, dynamic> _buildRectJson() => <String, dynamic>{
  'x': 10.0,
  'y': 20.0,
  'width': 30.0,
  'height': 12.0,
};

void main() {
  group('RubyRunDto — reading default + toDomain', () {
    // TC-DTO-RR-01 (EP): explicit reading is carried through unchanged.
    test('TC-DTO-RR-01 (EP): fromJson with explicit reading -> dto.reading '
        'carries the value', () {
      final RubyRunDto dto = RubyRunDto.fromJson(<String, dynamic>{
        'text': '行',
        'reading': 'ゆ',
      });

      expect(dto.reading, 'ゆ');
    });

    // TC-DTO-RR-02 (BVA): absent `reading` key -> defaults to '', the
    // same as `reading: null`.
    test('TC-DTO-RR-02 (BVA): fromJson with `reading` key omitted -> defaults '
        'to \'\'', () {
      final RubyRunDto dto = RubyRunDto.fromJson(<String, dynamic>{
        'text': 'く',
      });

      expect(dto.reading, '');
    });

    // TC-DTO-RR-06 (BVA): `reading: null` -> defaults to ''. This is the
    // shape the renderer sends for a kana run that carries no ruby.
    test('TC-DTO-RR-06 (BVA): fromJson with `reading: null` -> defaults to '
        '\'\'', () {
      final RubyRunDto dto = RubyRunDto.fromJson(<String, dynamic>{
        'text': 'く',
        'reading': null,
      });

      expect(dto.reading, '');
    });

    // TC-DTO-RR-03 (MUT): toDomain maps text/reading 1:1 into RubyRunEntity —
    // a field-name typo or swapped-argument mutation flips this red.
    test('TC-DTO-RR-03 (MUT): toDomain maps text + reading onto RubyRunEntity '
        'verbatim', () {
      const RubyRunDto dto = RubyRunDto(text: '行', reading: 'ゆ');

      expect(dto.toDomain(), const RubyRunEntity(text: '行', reading: 'ゆ'));
    });

    // TC-DTO-RR-04: round-trip toJson/fromJson is lossless for both the
    // explicit-reading and defaulted-empty-reading shapes.
    test('TC-DTO-RR-04: toJson/fromJson round-trip preserves an explicit '
        'reading', () {
      const RubyRunDto original = RubyRunDto(text: '行', reading: 'ゆ');

      final RubyRunDto decoded = RubyRunDto.fromJson(original.toJson());

      expect(decoded, original);
    });

    test('TC-DTO-RR-05: toJson/fromJson round-trip preserves the defaulted '
        'empty reading (kana run)', () {
      const RubyRunDto original = RubyRunDto(text: 'く');

      final RubyRunDto decoded = RubyRunDto.fromJson(original.toJson());

      expect(decoded, original);
      expect(decoded.reading, '');
    });
  });

  group('LookupWordTappedDataDto.runs — default + boundary shapes', () {
    // TC-DTO-WT-01 (BVA): the `runs` key entirely absent (older renderer, or
    // a zh payload which never emits runs) -> defaults to [], no throw.
    test('TC-DTO-WT-01 (BVA): payload with `runs` key absent -> dto.runs '
        'defaults to empty list', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'surface': '茶',
        'cfi': _cfiString,
        'lang': 'zh',
        'rect': _buildRectJson(),
      };

      expect(() => LookupWordTappedDataDto.fromJson(payload), returnsNormally);
      final LookupWordTappedDataDto dto = LookupWordTappedDataDto.fromJson(
        payload,
      );
      expect(dto.runs, isEmpty);
    });

    // TC-DTO-WT-02 (BVA/EP): `runs` present with a mix of a ruby-bearing run
    // and a reading-omitted (kana) run — both elements decode with the
    // per-element default applied independently.
    test(
      'TC-DTO-WT-02 (BVA/EP): `runs` array with one ruby run + one '
      'reading-omitted kana run -> both decode correctly, order preserved',
      () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'surface': '行く',
          'cfi': _cfiString,
          'lang': 'ja',
          'rect': _buildRectJson(),
          'runs': <Map<String, dynamic>>[
            <String, dynamic>{'text': '行', 'reading': 'ゆ'},
            <String, dynamic>{'text': 'く'},
          ],
        };

        final LookupWordTappedDataDto dto = LookupWordTappedDataDto.fromJson(
          payload,
        );

        expect(dto.runs, hasLength(2));
        expect(dto.runs[0].text, '行');
        expect(dto.runs[0].reading, 'ゆ');
        expect(dto.runs[1].text, 'く');
        expect(dto.runs[1].reading, '');
      },
    );

    // TC-DTO-WT-03 (MUT): toDomain maps every dto.runs element through its
    // own toDomain(), preserving order — a mutation that drops the .map or
    // swaps element order flips this red.
    test('TC-DTO-WT-03 (MUT): toDomain maps dto.runs to entity.runs via each '
        'element\'s toDomain(), order preserved', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'surface': '行く',
        'cfi': _cfiString,
        'lang': 'ja',
        'rect': _buildRectJson(),
        'runs': <Map<String, dynamic>>[
          <String, dynamic>{'text': '行', 'reading': 'ゆ'},
          <String, dynamic>{'text': 'く'},
        ],
      };

      final LookupWordTappedEntity domain = LookupWordTappedDataDto.fromJson(
        payload,
      ).toDomain()!;

      expect(
        domain.runs,
        equals(const <RubyRunEntity>[
          RubyRunEntity(text: '行', reading: 'ゆ'),
          RubyRunEntity(text: 'く', reading: ''),
        ]),
      );
    });

    // TC-DTO-WT-04 (Boundary): toDomain with runs absent -> entity.runs is
    // empty, not null and not a crash (mirrors TC-DTO-WT-01 through the
    // domain mapping seam rather than just the raw DTO field).
    test('TC-DTO-WT-04 (Boundary): toDomain with `runs` absent -> entity.runs '
        'is empty', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'surface': '茶',
        'cfi': _cfiString,
        'lang': 'zh',
        'rect': _buildRectJson(),
      };

      final LookupWordTappedEntity domain = LookupWordTappedDataDto.fromJson(
        payload,
      ).toDomain()!;

      expect(domain.runs, isEmpty);
    });
  });

  group('LookupWordTappedDataDto.toDomain — full-field mapping', () {
    // TC-DTO-WT-05 (DT): lang wire-tag two-arm mapping — 'ja' -> LookupWordLanguageEnum.japanese.
    test(
      "TC-DTO-WT-05 (DT): lang 'ja' maps to LookupWordLanguageEnum.japanese",
      () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'surface': '行く',
          'cfi': _cfiString,
          'lang': 'ja',
          'rect': _buildRectJson(),
        };

        expect(
          LookupWordTappedDataDto.fromJson(payload).toDomain()!.lang,
          LookupWordLanguageEnum.japanese,
        );
      },
    );

    // TC-DTO-WT-06 (DT): every other wire tag on this route (only 'zh' is
    // documented) maps to LookupWordLanguageEnum.chinese.
    test(
      "TC-DTO-WT-06 (DT): lang 'zh' maps to LookupWordLanguageEnum.chinese",
      () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'surface': '茶',
          'cfi': _cfiString,
          'lang': 'zh',
          'rect': _buildRectJson(),
        };

        expect(
          LookupWordTappedDataDto.fromJson(payload).toDomain()!.lang,
          LookupWordLanguageEnum.chinese,
        );
      },
    );

    // TC-DTO-WT-08 (DT): 'en' maps to LookupWordLanguageEnum.english, with the
    // compound and the words of the sentence forwarded as sent.
    test("TC-DTO-WT-08 (DT): lang 'en' maps to LookupWordLanguageEnum.english "
        'with its compound and context words', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'surface': 'known',
        'cfi': _cfiString,
        'lang': 'en',
        'rect': _buildRectJson(),
        'compound': 'well-known',
        'words': <Map<String, dynamic>>[
          <String, dynamic>{'text': 'a', 'forms': <String>[]},
          <String, dynamic>{'text': 'known', 'forms': <String>[]},
          <String, dynamic>{'text': 'man'},
        ],
        'tappedIndex': 1,
      };

      final LookupWordTappedEntity domain = LookupWordTappedDataDto.fromJson(
        payload,
      ).toDomain()!;

      expect(domain.lang, LookupWordLanguageEnum.english);
      expect(domain.surface, 'known');
      expect(domain.compound, 'well-known');
      expect(domain.words, const <LookupBookWordEntity>[
        LookupBookWordEntity(text: 'a'),
        LookupBookWordEntity(text: 'known'),
        LookupBookWordEntity(text: 'man'),
      ]);
      expect(domain.tappedIndex, 1);
    });

    test('a Japanese word carries the words beside it, each with its '
        'dictionary form', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'surface': 'なる',
        'cfi': _cfiString,
        'lang': 'ja',
        'rect': _buildRectJson(),
        'words': <Map<String, dynamic>>[
          <String, dynamic>{'text': '気', 'forms': <String>[]},
          <String, dynamic>{'text': 'に', 'forms': <String>[]},
          <String, dynamic>{
            'text': 'なっ',
            'forms': <String>['なる'],
          },
        ],
        'tappedIndex': 2,
      };

      final LookupWordTappedEntity domain = LookupWordTappedDataDto.fromJson(
        payload,
      ).toDomain()!;

      expect(domain.words, const <LookupBookWordEntity>[
        LookupBookWordEntity(text: '気'),
        LookupBookWordEntity(text: 'に'),
        LookupBookWordEntity(text: 'なっ', forms: <String>['なる']),
      ]);
      expect(domain.tappedIndex, 2);
    });

    // TC-DTO-WT-10 (EG): a language this build does not know, or none, is
    // never looked up in another language's dictionary.
    for (final Object? lang in <Object?>['ko', 'ZH', '', 42, null]) {
      test('TC-DTO-WT-10 (EG): lang ${lang is String ? "'$lang'" : lang} '
          'maps to no word', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'surface': 'word',
          'cfi': _cfiString,
          'lang': lang,
          'rect': _buildRectJson(),
        };

        expect(LookupWordTappedDataDto.fromJson(payload).toDomain(), isNull);
      });
    }

    // TC-DTO-WT-09 (EP): a Chinese or Japanese payload carries no compound
    // or context words; they default to empty.
    test('TC-DTO-WT-09 (EP): compound and context words default to empty', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'surface': '茶',
        'cfi': _cfiString,
        'lang': 'zh',
        'rect': _buildRectJson(),
      };

      final LookupWordTappedEntity domain = LookupWordTappedDataDto.fromJson(
        payload,
      ).toDomain()!;

      expect(domain.compound, isEmpty);
      expect(domain.words, isEmpty);
      expect(domain.tappedIndex, 0);
      expect(domain.sentence, isNull);
      expect(domain.standardForms, isEmpty);
      expect(domain.interchangeForms, isEmpty);
      expect(domain.innerWords, isEmpty);
    });

    // TC-DTO-WT-11 (EP): a word the book prints with variant characters
    // carries the forms to look it up by, in the order sent.
    test('TC-DTO-WT-11 (EP): standardForms and interchangeForms are forwarded '
        'as sent', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'surface': '机',
        'cfi': _cfiString,
        'lang': 'zh',
        'rect': _buildRectJson(),
        'standardForms': <String>['几', '機'],
        'interchangeForms': <String>['抄'],
      };

      final LookupWordTappedEntity domain = LookupWordTappedDataDto.fromJson(
        payload,
      ).toDomain()!;

      expect(domain.surface, '机');
      expect(domain.standardForms, <String>['几', '機']);
      expect(domain.interchangeForms, <String>['抄']);
    });

    test('innerWords: the shorter words of a tapped word are forwarded in the '
        'order sent', () {
      final LookupWordTappedEntity domain = LookupWordTappedDataDto.fromJson(
        <String, dynamic>{
          'surface': '一張机',
          'cfi': _cfiString,
          'lang': 'zh',
          'rect': _buildRectJson(),
          'innerWords': <Map<String, dynamic>>[
            <String, dynamic>{
              'start': 1,
              'text': '張机',
              'forms': <String>['張機'],
              'readingPerChar': <String>['ㄓㄤ', 'ㄐㄧ'],
              'interchangeForms': <String>[],
            },
            <String, dynamic>{'start': 2, 'text': '机'},
          ],
        },
      ).toDomain()!;

      expect(domain.innerWords, const <LookupInnerWordEntity>[
        LookupInnerWordEntity(
          start: 1,
          text: '張机',
          forms: <String>['張機'],
          readingPerChar: <String>['ㄓㄤ', 'ㄐㄧ'],
        ),
        LookupInnerWordEntity(start: 2, text: '机'),
      ]);
    });

    // TC-DTO-WT-07: every renderer-supplied field is forwarded to the domain
    // entity in one full payload — no field silently dropped across the
    // seam (mirrors the ReadingPositionStateDataDto convention for this class of
    // bridge DTO).
    test('TC-DTO-WT-07: full payload -> every field forwarded to the domain '
        'entity, including rect + readingPerChar + reading + runs', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'surface': '行く',
        'cfi': _cfiString,
        'lang': 'ja',
        'rect': _buildRectJson(),
        'readingPerChar': <String>['ギョウ'],
        'reading': 'いく',
        'runs': <Map<String, dynamic>>[
          <String, dynamic>{'text': '行', 'reading': 'い'},
          <String, dynamic>{'text': 'く'},
        ],
        'sentence': <String, dynamic>{
          'text': '学校に行った。',
          'wordStart': 3,
          'wordLength': 2,
        },
      };

      final LookupWordTappedEntity domain = LookupWordTappedDataDto.fromJson(
        payload,
      ).toDomain()!;

      expect(
        domain.sentence,
        const LookupWordSentenceEntity(
          text: '学校に行った。',
          wordStart: 3,
          wordLength: 2,
        ),
      );
      expect(domain.surface, '行く');
      expect(domain.cfi.cfiString, _cfiString);
      expect(domain.cfi.chapterIdRef, 'chapter_03.xhtml');
      expect(domain.lang, LookupWordLanguageEnum.japanese);
      expect(domain.rect.x, 10.0);
      expect(domain.rect.y, 20.0);
      expect(domain.rect.width, 30.0);
      expect(domain.rect.height, 12.0);
      expect(domain.readingPerChar, <String>['ギョウ']);
      expect(domain.reading, 'いく');
      expect(
        domain.runs,
        equals(const <RubyRunEntity>[
          RubyRunEntity(text: '行', reading: 'い'),
          RubyRunEntity(text: 'く', reading: ''),
        ]),
      );
    });
  });
}
