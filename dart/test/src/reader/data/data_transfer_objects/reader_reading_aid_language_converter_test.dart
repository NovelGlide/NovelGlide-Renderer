// The code table of [ReaderReadingAidLanguageConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_reading_aid_language_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_language_enum.dart';

import '../../../../helpers/enum_code_table_contract.dart';

void main() {
  const ReaderReadingAidLanguageConverter readingAidLanguage =
      ReaderReadingAidLanguageConverter();
  final Matcher refusesTheMessage = throwsA(
    isA<ReaderBridgeUnknownCodeException>(),
  );

  group('ReaderReadingAidLanguageConverter', () {
    verifyEnumCodeTable<ReadingAidLanguageEnum>(
      values: ReadingAidLanguageEnum.values,
      codes: const <ReadingAidLanguageEnum, String>{
        ReadingAidLanguageEnum.auto: 'auto',
        ReadingAidLanguageEnum.japanese: 'japanese',
        ReadingAidLanguageEnum.chinese: 'chinese',
      },
      encode: readingAidLanguage.toJson,
      decode: readingAidLanguage.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });
}
