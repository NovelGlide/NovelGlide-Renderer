// The five enum code tables of the reader's WebView bridge
// (lib/src/reader/data/data_transfer_objects/), each against a table
// written out by literal, then against the corpus the renderer suite reads.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/highlight/highlight_style.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_chapter_load_failure_cause_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_highlight_style_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_reading_aid_language_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spread_mode_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_word_language_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_zh_reading_mode_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_chapter_load_failure_cause.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_zh_reading_mode.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/spread_mode.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/reading_aid/reading_aid_language.dart';

import '../../../../helpers/enum_code_table_contract.dart';
import '../../../../helpers/log_capture.dart';
import '../../../../helpers/renderer_corpora.dart';

void main() {
  const ReaderZhReadingModeConverter zhReadingMode =
      ReaderZhReadingModeConverter();
  const ReaderReadingAidLanguageConverter readingAidLanguage =
      ReaderReadingAidLanguageConverter();
  const ReaderHighlightStyleConverter highlightStyle =
      ReaderHighlightStyleConverter();
  const ReaderSpreadModeConverter spreadMode = ReaderSpreadModeConverter();
  const ReaderChapterLoadFailureCauseConverter failureCause =
      ReaderChapterLoadFailureCauseConverter();
  const ReaderWordLanguageConverter wordLanguage =
      ReaderWordLanguageConverter();

  final Matcher refusesTheMessage = throwsA(
    isA<ReaderBridgeUnknownCodeException>(),
  );

  group('ReaderZhReadingModeConverter', () {
    verifyEnumCodeTable<ReaderZhReadingMode>(
      values: ReaderZhReadingMode.values,
      codes: const <ReaderZhReadingMode, String>{
        ReaderZhReadingMode.auto: 'auto',
        ReaderZhReadingMode.taiwanZhuyin: 'taiwanZhuyin',
        ReaderZhReadingMode.hanyuPinyin: 'hanyuPinyin',
      },
      encode: zhReadingMode.toJson,
      decode: zhReadingMode.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });

  group('ReaderReadingAidLanguageConverter', () {
    verifyEnumCodeTable<ReadingAidLanguage>(
      values: ReadingAidLanguage.values,
      codes: const <ReadingAidLanguage, String>{
        ReadingAidLanguage.auto: 'auto',
        ReadingAidLanguage.japanese: 'japanese',
        ReadingAidLanguage.chinese: 'chinese',
      },
      encode: readingAidLanguage.toJson,
      decode: readingAidLanguage.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });

  group('ReaderHighlightStyleConverter', () {
    verifyEnumCodeTable<HighlightStyle>(
      values: HighlightStyle.values,
      codes: const <HighlightStyle, String>{
        HighlightStyle.highlight: 'highlight',
        HighlightStyle.underline: 'underline',
        HighlightStyle.squiggly: 'squiggly',
        HighlightStyle.strikethrough: 'strikethrough',
      },
      encode: highlightStyle.toJson,
      decode: highlightStyle.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });

  group('ReaderSpreadModeConverter', () {
    verifyEnumCodeTable<SpreadMode>(
      values: SpreadMode.values,
      codes: const <SpreadMode, String>{
        SpreadMode.single: 'single',
        SpreadMode.spread: 'spread',
      },
      encode: spreadMode.toJson,
      decode: spreadMode.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });

  // The one table read from the WebView: it takes any JSON value and gives
  // null for what no member owns, so it has its own cases rather than the
  // shared contract's string-in, string-out shape.
  group('ReaderChapterLoadFailureCauseConverter', () {
    const Map<ReaderChapterLoadFailureCause, String> codes =
        <ReaderChapterLoadFailureCause, String>{
          ReaderChapterLoadFailureCause.tooLarge: 'tooLarge',
          ReaderChapterLoadFailureCause.unsupportedCompression:
              'unsupportedCompression',
          ReaderChapterLoadFailureCause.damaged: 'damaged',
          ReaderChapterLoadFailureCause.unreadable: 'unreadable',
        };
    late LogCapture logs;

    setUp(() => logs = LogCapture()..start());
    tearDown(() => logs.stop());

    test('[Census] the code table names every member, each code once', () {
      expect(
        codes.keys.toSet(),
        equals(ReaderChapterLoadFailureCause.values.toSet()),
      );
      expect(
        codes.values.toSet(),
        hasLength(ReaderChapterLoadFailureCause.values.length),
      );
    });

    test('[DT] toJson writes each member as its pinned code', () {
      codes.forEach((ReaderChapterLoadFailureCause member, String code) {
        expect(failureCause.toJson(member), equals(code), reason: '$member');
      });
    });

    test('[BVA] toJson writes no cause as null', () {
      expect(failureCause.toJson(null), isNull);
    });

    test('[DT] fromJson reads each pinned code back as its member', () {
      codes.forEach((ReaderChapterLoadFailureCause member, String code) {
        expect(failureCause.fromJson(code), equals(member), reason: code);
      });
    });

    test('[Round trip] every member survives toJson then fromJson', () {
      for (final ReaderChapterLoadFailureCause member
          in ReaderChapterLoadFailureCause.values) {
        expect(failureCause.fromJson(failureCause.toJson(member)), member);
      }
    });

    for (final Object? unreadable in <Object?>[
      null,
      'melted',
      '',
      'TooLarge',
      42,
      true,
      <String>['tooLarge'],
      <String, dynamic>{'cause': 'tooLarge'},
    ]) {
      test('[EG] fromJson reads ${jsonEncode(unreadable)} as no cause, '
          'without throwing or logging', () {
        expect(failureCause.fromJson(unreadable), isNull);
        expect(logs.messages, isEmpty);
      });
    }
  });

  group('ReaderWordLanguageConverter', () {
    const Map<ReaderWordLanguage, String> codes = <ReaderWordLanguage, String>{
      ReaderWordLanguage.japanese: 'ja',
      ReaderWordLanguage.chinese: 'zh',
      ReaderWordLanguage.english: 'en',
    };
    late LogCapture logs;

    setUp(() => logs = LogCapture()..start());
    tearDown(() => logs.stop());

    test('[Census] the code table names every member, each code once', () {
      expect(codes.keys.toSet(), equals(ReaderWordLanguage.values.toSet()));
      expect(codes.values.toSet(), hasLength(ReaderWordLanguage.values.length));
    });

    test('[DT] toJson writes each member as its pinned code', () {
      codes.forEach((ReaderWordLanguage member, String code) {
        expect(wordLanguage.toJson(member), equals(code), reason: '$member');
      });
    });

    test('[BVA] toJson writes no language as null', () {
      expect(wordLanguage.toJson(null), isNull);
    });

    test('[DT] fromJson reads each pinned code back as its member', () {
      codes.forEach((ReaderWordLanguage member, String code) {
        expect(wordLanguage.fromJson(code), equals(member), reason: code);
      });
    });

    for (final Object? unreadable in <Object?>[
      null,
      'ko',
      '',
      'JA',
      'japanese',
      42,
      <String>['ja'],
    ]) {
      test('[EG] fromJson reads ${jsonEncode(unreadable)} as no language, '
          'without throwing or logging', () {
        expect(wordLanguage.fromJson(unreadable), isNull);
        expect(logs.messages, isEmpty);
      });
    }
  });

  // The renderer compares these codes as literals of its own. The corpus is
  // the one list both suites read: this half pins the converters to it, and
  // the renderer's own tests feed the same codes to the branches that handle
  // them. The corpus is the renderer's vocabulary, so it names two enums
  // without the `Reader` this package puts on them for their folder; the keys
  // below are the corpus's.
  group('shared corpus corpora/reader_bridge_codes/codes.json', () {
    final Map<String, List<Object?>> written = <String, List<Object?>>{
      'ZhReadingMode': ReaderZhReadingMode.values
          .map(zhReadingMode.toJson)
          .toList(),
      'ReadingAidLanguage': ReadingAidLanguage.values
          .map(readingAidLanguage.toJson)
          .toList(),
      'HighlightStyle': HighlightStyle.values
          .map(highlightStyle.toJson)
          .toList(),
      'SpreadMode': SpreadMode.values.map(spreadMode.toJson).toList(),
      'ChapterLoadFailureCause': ReaderChapterLoadFailureCause.values
          .map(failureCause.toJson)
          .toList(),
      'WordLanguage': ReaderWordLanguage.values
          .map(wordLanguage.toJson)
          .toList(),
    };
    final Map<String, dynamic> fixture = _loadFixtureEnums();

    test('lists exactly the enums that cross the bridge', () {
      expect(fixture.keys.toSet(), equals(written.keys.toSet()));
    });

    for (final MapEntry<String, List<Object?>> table in written.entries) {
      test('${table.key}: the converter writes exactly the listed codes', () {
        expect(
          table.value,
          unorderedEquals(_readStringsAt(fixture, table.key, 'codes')),
        );
      });
    }

    test('names ReaderZhReadingMode\'s "auto" as the only code Dart owns '
        'and never sends', () {
      expect(
        <String, List<String>>{
          for (final String enumName in fixture.keys)
            enumName: _readStringsAt(fixture, enumName, 'neverSent'),
        },
        <String, List<String>>{
          'ZhReadingMode': <String>['auto'],
          'ReadingAidLanguage': <String>[],
          'HighlightStyle': <String>[],
          'SpreadMode': <String>[],
          'ChapterLoadFailureCause': <String>[],
          'WordLanguage': <String>[],
        },
      );
    });
  });
}

/// The corpus's `enums` object, read from the repository's `test/fixtures/`.
Map<String, dynamic> _loadFixtureEnums() {
  final Object? document = jsonDecode(
    RendererCorpora()
        .openFile('reader_bridge_codes/codes.json')
        .readAsStringSync(),
  );
  return (document as Map<String, dynamic>)['enums'] as Map<String, dynamic>;
}

List<String> _readStringsAt(
  Map<String, dynamic> enums,
  String enumName,
  String key,
) {
  final Map<String, dynamic> entry = enums[enumName] as Map<String, dynamic>;
  return (entry[key] as List<dynamic>).cast<String>();
}
