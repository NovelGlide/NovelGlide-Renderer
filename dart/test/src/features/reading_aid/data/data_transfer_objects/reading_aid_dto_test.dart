import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_dto.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_language_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';

/// Seam-contract tests for [ReadingAidDto] — the outbound DTO that
/// the Dart side encodes and sends to the renderer via the `setReadingAid`
/// bridge route. The DTO is encode-only, so `toJson` is its whole contract.
///
/// **What this file pins:**
/// 1. `toJson` writes the two enum fields as the renderer's string codes,
///    under the keys the renderer reads.
/// 2. `toneSandhi` reaches the wire as a real bool under the key
///    `"toneSandhi"` — the renderer's `data?.toneSandhi !== false` contract
///    reads an absent key as true, which would mask a flip-to-false.
///
/// **Test design techniques:**
/// - Equivalence partitioning (toneSandhi=true / false; the enum members
///   the app sends).
/// - Mutation sensitivity: a renamed field or a swapped enum slot changes
///   the pinned map. A dropped converter annotation does not — each code
///   equals its member name — so that one is caught by
///   `invariants/reader_bridge_enum_converter_coverage_test.dart`.
///
/// Risk hypothesis: JS-Flutter bridge schema drift.
void main() {
  group('ReadingAidDto.toJson — the setReadingAid payload', () {
    test('TC-DTO-RA-03 [Mutation]: toJson emits "toneSandhi" key with value '
        'false', () {
      const ReadingAidDto dto = ReadingAidDto(
        enabled: true,
        zhReadingMode: ReadingAidZhReadingModeEnum.hanyuPinyin,
        language: ReadingAidLanguageEnum.auto,
        toneSandhi: false,
      );

      final Map<String, dynamic> json = dto.toJson();

      expect(json.containsKey('toneSandhi'), isTrue);
      expect(json['toneSandhi'], isFalse);
    });

    test('TC-DTO-RA-04 [Mutation]: toJson emits "toneSandhi" key with value '
        'true', () {
      const ReadingAidDto dto = ReadingAidDto(
        enabled: true,
        zhReadingMode: ReadingAidZhReadingModeEnum.hanyuPinyin,
        language: ReadingAidLanguageEnum.auto,
        toneSandhi: true,
      );

      final Map<String, dynamic> json = dto.toJson();

      expect(json.containsKey('toneSandhi'), isTrue);
      expect(json['toneSandhi'], isTrue);
    });

    test('TC-DTO-RA-05: hanyuPinyin / auto / sandhi=true → the whole payload, '
        'enums as their string codes', () {
      const ReadingAidDto dto = ReadingAidDto(
        enabled: true,
        zhReadingMode: ReadingAidZhReadingModeEnum.hanyuPinyin,
        language: ReadingAidLanguageEnum.auto,
        toneSandhi: true,
      );

      expect(dto.toJson(), <String, dynamic>{
        'enabled': true,
        'zhReadingMode': 'hanyuPinyin',
        'language': 'auto',
        'toneSandhi': true,
      });
    });

    test('TC-DTO-RA-06: taiwanZhuyin / chinese / sandhi=false → '
        'zhReadingMode "taiwanZhuyin", language "chinese"', () {
      const ReadingAidDto dto = ReadingAidDto(
        enabled: false,
        zhReadingMode: ReadingAidZhReadingModeEnum.taiwanZhuyin,
        language: ReadingAidLanguageEnum.chinese,
        toneSandhi: false,
      );

      expect(dto.toJson(), <String, dynamic>{
        'enabled': false,
        'zhReadingMode': 'taiwanZhuyin',
        'language': 'chinese',
        'toneSandhi': false,
      });
    });

    test('TC-DTO-RA-07: language=japanese → language "japanese" (the '
        'reading-aid language override)', () {
      const ReadingAidDto dto = ReadingAidDto(
        enabled: true,
        zhReadingMode: ReadingAidZhReadingModeEnum.hanyuPinyin,
        language: ReadingAidLanguageEnum.japanese,
        toneSandhi: true,
      );

      expect(dto.toJson()['language'], equals('japanese'));
    });
  });
}
