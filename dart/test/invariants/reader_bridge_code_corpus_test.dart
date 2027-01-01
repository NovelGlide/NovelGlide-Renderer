// Every enum code table of the reader's WebView bridge, against the corpus the
// renderer suite reads.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/column_layout/data/data_transfer_objects/column_layout_spread_mode_converter.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/features/highlight/data/data_transfer_objects/highlight_style_converter.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_style_enum.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_word_language_converter.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_language_enum.dart';
import 'package:novel_glide_renderer/src/features/reader/data/data_transfer_objects/reader_chapter_load_failure_cause_converter.dart';
import 'package:novel_glide_renderer/src/features/reader/domain/entities/reader_chapter_load_failure_cause_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_language_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_notation_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_word_list_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_zh_reading_mode_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_language_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/data/data_transfer_objects/screen_reader_piece_kind_converter.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_kind_enum.dart';
import 'package:novel_glide_renderer/src/features/wide_content/data/data_transfer_objects/wide_content_kind_converter.dart';
import 'package:novel_glide_renderer/src/features/wide_content/domain/entities/wide_content_kind_enum.dart';

import '../helpers/renderer_corpora.dart';

void main() {
  const ReadingAidZhReadingModeConverter zhReadingMode =
      ReadingAidZhReadingModeConverter();
  const ReadingAidNotationConverter readingNotation =
      ReadingAidNotationConverter();
  const ReadingAidWordListConverter wordList = ReadingAidWordListConverter();
  const ReadingAidLanguageConverter readingAidLanguage =
      ReadingAidLanguageConverter();
  const HighlightStyleConverter highlightStyle = HighlightStyleConverter();
  const ColumnLayoutSpreadModeConverter spreadMode =
      ColumnLayoutSpreadModeConverter();
  const ReaderChapterLoadFailureCauseConverter failureCause =
      ReaderChapterLoadFailureCauseConverter();
  const LookupWordLanguageConverter wordLanguage =
      LookupWordLanguageConverter();
  const WideContentKindConverter wideContentKind = WideContentKindConverter();
  const ScreenReaderPieceKindConverter screenReaderPieceKind =
      ScreenReaderPieceKindConverter();

  // The renderer compares these codes as literals of its own. The corpus is
  // the one list both suites read: this half pins the converters to it, and
  // the renderer's own tests feed the same codes to the branches that handle
  // them. The corpus is the renderer's vocabulary, so it names an enum
  // without the feature prefix and the `Enum` this package puts on it; the keys below are
  // the corpus's.
  group('shared corpus corpora/reader_bridge_codes/codes.json', () {
    final Map<String, List<Object?>> written = <String, List<Object?>>{
      'ZhReadingMode': ReadingAidZhReadingModeEnum.values
          .map(zhReadingMode.toJson)
          .toList(),
      'ReadingNotation': ReadingAidNotationEnum.values
          .map(readingNotation.toJson)
          .toList(),
      'WordList': ReadingAidWordListEnum.values.map(wordList.toJson).toList(),
      'ReadingAidLanguage': ReadingAidLanguageEnum.values
          .map(readingAidLanguage.toJson)
          .toList(),
      'HighlightStyle': HighlightStyleEnum.values
          .map(highlightStyle.toJson)
          .toList(),
      'SpreadMode': ColumnLayoutSpreadModeEnum.values
          .map(spreadMode.toJson)
          .toList(),
      'ChapterLoadFailureCause': ReaderChapterLoadFailureCauseEnum.values
          .map(failureCause.toJson)
          .toList(),
      'WordLanguage': LookupWordLanguageEnum.values
          .map(wordLanguage.toJson)
          .toList(),
      'WideContentKind': WideContentKindEnum.values
          .map(wideContentKind.toJson)
          .toList(),
      'ScreenReaderPieceKind': ScreenReaderPieceKindEnum.values
          .map(screenReaderPieceKind.toJson)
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

    test(
      'names ReadingAidZhReadingModeEnum\'s "auto" as the only code Dart owns '
      'and never sends',
      () {
        expect(
          <String, List<String>>{
            for (final String enumName in fixture.keys)
              enumName: _readStringsAt(fixture, enumName, 'neverSent'),
          },
          <String, List<String>>{
            'ZhReadingMode': <String>['auto'],
            'ReadingNotation': <String>[],
            'WordList': <String>[],
            'ReadingAidLanguage': <String>[],
            'HighlightStyle': <String>[],
            'SpreadMode': <String>[],
            'ChapterLoadFailureCause': <String>[],
            'WordLanguage': <String>[],
            'WideContentKind': <String>[],
            'ScreenReaderPieceKind': <String>[],
          },
        );
      },
    );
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
