// The code table of [ReaderWordLanguageConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), error guessing for what no
// member owns.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_word_language_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language_enum.dart';

import '../../../../helpers/log_capture.dart';

void main() {
  const ReaderWordLanguageConverter wordLanguage =
      ReaderWordLanguageConverter();

  group('ReaderWordLanguageConverter', () {
    const Map<ReaderWordLanguageEnum, String> codes =
        <ReaderWordLanguageEnum, String>{
          ReaderWordLanguageEnum.japanese: 'ja',
          ReaderWordLanguageEnum.chinese: 'zh',
          ReaderWordLanguageEnum.english: 'en',
        };
    late LogCapture logs;

    setUp(() => logs = LogCapture()..start());
    tearDown(() => logs.stop());

    test('[Census] the code table names every member, each code once', () {
      expect(codes.keys.toSet(), equals(ReaderWordLanguageEnum.values.toSet()));
      expect(
        codes.values.toSet(),
        hasLength(ReaderWordLanguageEnum.values.length),
      );
    });

    test('[DT] toJson writes each member as its pinned code', () {
      codes.forEach((ReaderWordLanguageEnum member, String code) {
        expect(wordLanguage.toJson(member), equals(code), reason: '$member');
      });
    });

    test('[BVA] toJson writes no language as null', () {
      expect(wordLanguage.toJson(null), isNull);
    });

    test('[DT] fromJson reads each pinned code back as its member', () {
      codes.forEach((ReaderWordLanguageEnum member, String code) {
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
}
