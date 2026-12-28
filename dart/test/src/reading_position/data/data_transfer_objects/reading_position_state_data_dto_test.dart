import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/reading_position/data/data_transfer_objects/reading_position_state_data_dto.dart';
import 'package:novel_glide_renderer/src/reading_position/domain/entities/reading_position_state_entity.dart';

/// Seam-contract tests for `ReadingPositionStateDataDto` JSON round-trip and
/// the DTO -> domain mapping — per QA plan Shared-fixture note SF-1
/// and BUG-PROC-03. Retargeted from the original
/// `reader_set_state_data_test.dart` after commit `c36bda33` split the
/// freezed-in-domain entity into a pure Equatable
/// [ReadingPositionStateEntity] in `lib/src/reader/domain/entities/` and
/// a freezed [ReadingPositionStateDataDto] in
/// `lib/src/reader/data/data_transfer_objects/`. The JSON contract
/// now belongs to the DTO; the domain entity has no JSON.
///
/// The renderer (foliate-js, TypeScript) emits `setState` messages and
/// the Dart side deserializes via `ReadingPositionStateDataDto.fromJson`, then
/// maps to the domain entity via [ReadingPositionStateDataDto.toDomain]. A new
/// `actualColumnCount` field was added in the tablet-reading v1 feature;
/// older renderers (or future renderers that rename the field) will not
/// emit it. The freezed `@JsonKey(defaultValue: 1)` annotation is the
/// forward-compat contract — this test file pins the contract so any
/// future refactor that drops the default value surfaces immediately.
///
/// Technique: Equivalence partitioning (missing key / explicit 1 /
/// explicit 2 / null) + boundary analysis (0 / 1 / 2 / huge) + error
/// guessing (extra unknown keys for forward-compat). Risk hypothesis
/// #1 (JS-Flutter bridge schema drift). Traces to AC-11 / AC-12.
void main() {
  group('ReadingPositionStateDataDto.fromJson — actualColumnCount '
      'forward-compat', () {
    test('TC-DTO-SETSTATE-01a: missing `actualColumnCount` key — defaults to 1 '
        '(forward-compat with renderers that never emit the field)', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'breadcrumb': 'Chapter 1',
        'chapterIdentifier': 'chapter01.xhtml',
        'chapterCurrentPage': 1,
        'chapterTotalPage': 10,
        'atStart': true,
        'atEnd': false,
        // actualColumnCount: intentionally absent.
      };

      final ReadingPositionStateDataDto dto =
          ReadingPositionStateDataDto.fromJson(payload);

      expect(dto.actualColumnCount, equals(1));
      // toDomain mapping must honour the @JsonKey defaulting.
      expect(dto.toDomain().actualColumnCount, equals(1));
    });

    test('TC-DTO-SETSTATE-01b: explicit `actualColumnCount: 1` — preserved '
        '(single-column spread-fallback path)', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'chapterCurrentPage': 5,
        'chapterTotalPage': 24,
        'actualColumnCount': 1,
      };

      final ReadingPositionStateDataDto dto =
          ReadingPositionStateDataDto.fromJson(payload);

      expect(dto.actualColumnCount, equals(1));
      expect(dto.toDomain().actualColumnCount, equals(1));
    });

    test('TC-DTO-SETSTATE-01c: explicit `actualColumnCount: 2` — preserved '
        '(two-column spread path)', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'chapterCurrentPage': 7,
        'chapterTotalPage': 24,
        'actualColumnCount': 2,
      };

      final ReadingPositionStateDataDto dto =
          ReadingPositionStateDataDto.fromJson(payload);

      expect(dto.actualColumnCount, equals(2));
      expect(dto.toDomain().actualColumnCount, equals(2));
    });

    test('TC-DTO-SETSTATE-01d: `actualColumnCount: null` — treated as missing, '
        'defaults to 1 (freezed `@JsonKey(defaultValue: 1)` kicks in for both '
        'null and absent)', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'chapterCurrentPage': 1,
        'actualColumnCount': null,
      };

      final ReadingPositionStateDataDto dto =
          ReadingPositionStateDataDto.fromJson(payload);

      expect(dto.actualColumnCount, equals(1));
      expect(dto.toDomain().actualColumnCount, equals(1));
    });

    test('TC-DTO-SETSTATE-01e: numeric wire-types — renderer may emit '
        'the field as num (JS number), Dart must coerce to int '
        '(foliate-js sometimes emits floats from CSS column math)', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'actualColumnCount': 2.0,
      };

      final ReadingPositionStateDataDto dto =
          ReadingPositionStateDataDto.fromJson(payload);

      expect(dto.actualColumnCount, equals(2));
    });
  });

  group(
    'ReadingPositionStateDataDto — round-trip toJson/fromJson lossless',
    () {
      test('TC-DTO-SETSTATE-01f: round-trip preserves all fields including '
          'missing-key default (encode → decode → re-encode equality)', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'breadcrumb': 'Prologue',
          'chapterIdentifier': 'chap00.xhtml',
          'chapterCurrentPage': 1,
          'chapterTotalPage': 1,
          'atStart': true,
          'atEnd': true,
          // actualColumnCount absent; default 1 will be populated.
        };

        final ReadingPositionStateDataDto decoded =
            ReadingPositionStateDataDto.fromJson(payload);
        final Map<String, dynamic> reEncoded = decoded.toJson();
        final ReadingPositionStateDataDto reDecoded =
            ReadingPositionStateDataDto.fromJson(reEncoded);

        expect(reDecoded, equals(decoded));
        expect(reDecoded.actualColumnCount, equals(1));
      });

      test('TC-DTO-SETSTATE-01g: round-trip lossless for explicit '
          '`actualColumnCount: 2` (spread path pins) — start from a payload '
          'so the freezed defaults for `atStart` / `atEnd` are already '
          'applied on decode #1 and the JSON ↔ object cycle is stable', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'chapterCurrentPage': 7,
          'chapterTotalPage': 24,
          'atStart': false,
          'atEnd': false,
          'actualColumnCount': 2,
        };
        final ReadingPositionStateDataDto firstDecoded =
            ReadingPositionStateDataDto.fromJson(payload);

        final Map<String, dynamic> encoded = firstDecoded.toJson();
        final ReadingPositionStateDataDto secondDecoded =
            ReadingPositionStateDataDto.fromJson(encoded);

        expect(secondDecoded, equals(firstDecoded));
        expect(secondDecoded.actualColumnCount, equals(2));
      });
    },
  );

  // ── Amendment 9 — canSpread forward-compat ─────────────────────────────
  //
  // Plan amendment 9 added a `canSpread: bool?` capability bit to every
  // `setState` event. Older renderers (before the renderer-side amendment
  // 9 ships, or future renderers that rename the field) will not emit it.
  // Unlike `actualColumnCount`, `canSpread` defaults to **null** when
  // absent — null is the documented pre-data sentinel
  // (a caller treats it as conservative-enabled). Pinning the null-default
  // here forces the
  // DTO contract: missing key → null, never `false` or `true`.
  group(
    'ReadingPositionStateDataDto.fromJson — canSpread forward-compat (amendment '
    '9)',
    () {
      test('TC-DTO-SETSTATE-A9-01: missing `canSpread` key — defaults to null '
          '(forward-compat with renderers shipped before amendment 9). '
          'Mutation pin: changing the field default to `false` flips this '
          'red AND breaks the conservative-enable contract.', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'breadcrumb': 'Chapter 1',
          'chapterIdentifier': 'chapter01.xhtml',
          'chapterCurrentPage': 1,
          'chapterTotalPage': 10,
          'actualColumnCount': 1,
          // canSpread: intentionally absent.
        };

        final ReadingPositionStateDataDto dto =
            ReadingPositionStateDataDto.fromJson(payload);

        expect(dto.canSpread, isNull);
        expect(dto.toDomain().canSpread, isNull);
      });

      test('TC-DTO-SETSTATE-A9-02: explicit `canSpread: true` — preserved '
          '(renderer confirms two-column feasibility)', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'chapterCurrentPage': 5,
          'chapterTotalPage': 24,
          'actualColumnCount': 2,
          'canSpread': true,
          'pageCfis': <String>['epubcfi(/6/8[p3])', 'epubcfi(/6/10[p4])'],
        };

        final ReadingPositionStateDataDto dto =
            ReadingPositionStateDataDto.fromJson(payload);

        expect(dto.canSpread, isTrue);
        expect(dto.toDomain().canSpread, isTrue);
      });

      test('TC-DTO-SETSTATE-A9-03: explicit `canSpread: false` — preserved '
          '(renderer denies two-column feasibility — Samsung S25+ portrait, '
          'split-screen, foldable-half-open path)', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'chapterCurrentPage': 5,
          'chapterTotalPage': 24,
          'actualColumnCount': 1,
          'canSpread': false,
        };

        final ReadingPositionStateDataDto dto =
            ReadingPositionStateDataDto.fromJson(payload);

        expect(dto.canSpread, isFalse);
        expect(dto.toDomain().canSpread, isFalse);
      });

      test('TC-DTO-SETSTATE-A9-04: explicit `canSpread: null` — preserved as '
          'null (the renderer may explicitly emit null while computing the '
          'capability; freezed must not coerce to false)', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'chapterCurrentPage': 1,
          'canSpread': null,
        };

        final ReadingPositionStateDataDto dto =
            ReadingPositionStateDataDto.fromJson(payload);

        expect(dto.canSpread, isNull);
      });

      test('TC-DTO-SETSTATE-A9-05: round-trip lossless for canSpread=true '
          '(toJson → fromJson preserves the explicit-true wire shape)', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'chapterCurrentPage': 7,
          'chapterTotalPage': 24,
          'atStart': false,
          'atEnd': false,
          'actualColumnCount': 2,
          'canSpread': true,
          'pageCfis': <String>['epubcfi(/6/8[p3])', 'epubcfi(/6/10[p4])'],
        };
        final ReadingPositionStateDataDto firstDecoded =
            ReadingPositionStateDataDto.fromJson(payload);

        final Map<String, dynamic> encoded = firstDecoded.toJson();
        final ReadingPositionStateDataDto secondDecoded =
            ReadingPositionStateDataDto.fromJson(encoded);

        expect(secondDecoded, equals(firstDecoded));
        expect(secondDecoded.canSpread, isTrue);
      });

      test(
        'TC-DTO-SETSTATE-A9-06: round-trip lossless for canSpread=false',
        () {
          final Map<String, dynamic> payload = <String, dynamic>{
            'chapterCurrentPage': 1,
            'chapterTotalPage': 1,
            'actualColumnCount': 1,
            'canSpread': false,
          };
          final ReadingPositionStateDataDto firstDecoded =
              ReadingPositionStateDataDto.fromJson(payload);

          final Map<String, dynamic> encoded = firstDecoded.toJson();
          final ReadingPositionStateDataDto secondDecoded =
              ReadingPositionStateDataDto.fromJson(encoded);

          expect(secondDecoded, equals(firstDecoded));
          expect(secondDecoded.canSpread, isFalse);
        },
      );

      test('TC-DTO-SETSTATE-A9-07: payload with both `actualColumnCount` and '
          '`canSpread` set independently (the renderer-side contract — they '
          'are computed separately, with `canSpread` answering "would two '
          'columns fit IF requested" and `actualColumnCount` answering "how '
          'many ARE rendered now"; e.g. user has alwaysSingle + canSpread '
          'true)', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'chapterCurrentPage': 1,
          'actualColumnCount': 1,
          'canSpread': true,
        };

        final ReadingPositionStateDataDto dto =
            ReadingPositionStateDataDto.fromJson(payload);

        expect(dto.actualColumnCount, equals(1));
        expect(dto.canSpread, isTrue);
        final ReadingPositionStateEntity domain = dto.toDomain();
        expect(domain.actualColumnCount, equals(1));
        expect(domain.canSpread, isTrue);
      });
    },
  );

  group(
    'ReadingPositionStateDataDto.fromJson — unknown-key forward-compat',
    () {
      test('TC-DTO-SETSTATE-01h: payload with an extra unknown key — does NOT '
          'throw (forward-compat with future renderer schema additions)', () {
        final Map<String, dynamic> payload = <String, dynamic>{
          'chapterCurrentPage': 1,
          'chapterTotalPage': 10,
          'actualColumnCount': 2,
          // A field that the current DTO doesn't know about. Generated
          // fromJson must tolerate it without crashing — this protects
          // old app builds that read newer renderer output.
          'futureFieldThatDoesNotExistYet': 'some value',
          'nestedFutureObject': <String, dynamic>{
            'foo': 1,
            'bar': <String>['a', 'b'],
          },
        };

        expect(
          () => ReadingPositionStateDataDto.fromJson(payload),
          returnsNormally,
        );
        final ReadingPositionStateDataDto dto =
            ReadingPositionStateDataDto.fromJson(payload);
        expect(dto.actualColumnCount, equals(2));
        expect(dto.chapterCurrentPage, equals(1));
        expect(dto.chapterTotalPage, equals(10));
      });
    },
  );

  // ── toDomain — null-coalescing fallback, bypassing JsonKey defaults ────
  //
  // `fromJson` already normalises a missing/null `atStart` / `atEnd` /
  // `actualColumnCount` via `@JsonKey(defaultValue: ...)`, so every test
  // above reaches `toDomain()` with those fields already non-null. The
  // `?? false` / `?? 1` fallbacks inside `toDomain()` itself only matter
  // for a DTO built directly (constructor, not `fromJson`) — construct
  // one here so the fallback and the true-value path are both pinned.
  group('ReadingPositionStateDataDto.toDomain — null-coalescing fallback '
      '(direct construction, bypassing fromJson defaults)', () {
    test('TC-DTO-SETSTATE-NC-01: atStart: true is forwarded as-is (pins '
        'the fallback is only used when null, never overriding a real '
        'value)', () {
      const ReadingPositionStateDataDto dto = ReadingPositionStateDataDto(
        atStart: true,
      );

      expect(dto.toDomain().atStart, isTrue);
    });

    test('TC-DTO-SETSTATE-NC-02: atStart: null falls back to false (pins '
        'the fallback itself — without it the domain entity would carry '
        'null)', () {
      const ReadingPositionStateDataDto dto = ReadingPositionStateDataDto(
        atStart: null,
      );

      expect(dto.toDomain().atStart, isFalse);
    });

    test('TC-DTO-SETSTATE-NC-03: atEnd: null falls back to false', () {
      const ReadingPositionStateDataDto dto = ReadingPositionStateDataDto(
        atEnd: null,
      );

      expect(dto.toDomain().atEnd, isFalse);
    });

    test('TC-DTO-SETSTATE-NC-04: actualColumnCount: null falls back to 1', () {
      const ReadingPositionStateDataDto dto = ReadingPositionStateDataDto(
        actualColumnCount: null,
      );

      expect(dto.toDomain().actualColumnCount, equals(1));
    });
  });

  // ── DTO → domain mapping seam ─────────────────────────────────────────
  //
  // The DTO is the wire shape; the domain entity is what consumers see.
  // [ReadingPositionStateDataDto.toDomain] is the only correct path from JSON
  // to a [ReadingPositionStateEntity] consumer (cubit, use case, widget). These
  // tests pin the mapping so a future field rename / add / drop doesn't
  // silently lose data at the boundary.
  group('ReadingPositionStateDataDto.toDomain — wire-to-domain mapping', () {
    test('TC-DTO-SETSTATE-MAP-01: every renderer-supplied field is forwarded '
        'to the domain entity (full payload — no field is silently dropped '
        'across the seam)', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'breadcrumb': 'Part I › Chapter 3',
        'chapterIdentifier': 'chapter03.xhtml',
        'chapterCurrentPage': 4,
        'chapterTotalPage': 12,
        'atStart': false,
        'atEnd': false,
        'actualColumnCount': 2,
        'canSpread': true,
        'pageCfis': <String>['epubcfi(/6/8[p3])', 'epubcfi(/6/10[p4])'],
        'isFixedLayout': true,
        'isRtl': true,
      };

      final ReadingPositionStateEntity domain =
          ReadingPositionStateDataDto.fromJson(payload).toDomain();

      expect(domain.breadcrumb, equals('Part I › Chapter 3'));
      expect(domain.chapterIdentifier, equals('chapter03.xhtml'));
      expect(domain.chapterCurrentPage, equals(4));
      expect(domain.chapterTotalPage, equals(12));
      expect(domain.atStart, isFalse);
      expect(domain.atEnd, isFalse);
      expect(domain.actualColumnCount, equals(2));
      expect(domain.canSpread, isTrue);
      expect(
        domain.pageCfis.map((EpubCfiEntity cfi) => cfi.cfiString),
        <String>['epubcfi(/6/8[p3])', 'epubcfi(/6/10[p4])'],
      );
      expect(<bool>[domain.isFixedLayout, domain.isRtl], <bool>[true, true]);
    });

    test('TC-DTO-SETSTATE-MAP-02: a payload with no `pageCfis` (a reflowed '
        'book, or an older renderer) lists no page', () {
      final ReadingPositionStateEntity domain =
          ReadingPositionStateDataDto.fromJson(<String, dynamic>{
            'chapterIdentifier': 'chapter03.xhtml',
          }).toDomain();

      expect(domain.pageCfis, isEmpty);
    });

    test(
      'TC-DTO-SETSTATE-MAP-04: a payload with no `isFixedLayout` or '
      '`isRtl` (an older renderer) is a reflowed file read left to right',
      () {
        final ReadingPositionStateEntity domain =
            ReadingPositionStateDataDto.fromJson(<String, dynamic>{
              'chapterIdentifier': 'chapter03.xhtml',
            }).toDomain();

        expect(
          <bool>[domain.isFixedLayout, domain.isRtl],
          <bool>[false, false],
        );
      },
    );

    test('TC-DTO-SETSTATE-MAP-03: `pageCfis` round-trips as CFI strings', () {
      final Map<String, dynamic> payload = <String, dynamic>{
        'pageCfis': <String>['epubcfi(/6/8[p3])'],
      };

      final Map<String, dynamic> json = ReadingPositionStateDataDto.fromJson(
        payload,
      ).toJson();

      expect(json['pageCfis'], <String>['epubcfi(/6/8[p3])']);
    });
  });
}
