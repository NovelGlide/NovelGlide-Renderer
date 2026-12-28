// The code table of [ReadingAidLanguageConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_language_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_language_enum.dart';

import '../../../../../helpers/enum_code_table_contract.dart';

void main() {
  const ReadingAidLanguageConverter readingAidLanguage =
      ReadingAidLanguageConverter();
  final Matcher refusesTheMessage = throwsA(isA<BridgeUnknownCodeException>());

  group('ReadingAidLanguageConverter', () {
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
