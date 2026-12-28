// The code table of [ReadingAidZhReadingModeConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_zh_reading_mode_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_zh_reading_mode_enum.dart';

import '../../../../../helpers/enum_code_table_contract.dart';

void main() {
  const ReadingAidZhReadingModeConverter zhReadingMode =
      ReadingAidZhReadingModeConverter();
  final Matcher refusesTheMessage = throwsA(isA<BridgeUnknownCodeException>());

  group('ReadingAidZhReadingModeConverter', () {
    verifyEnumCodeTable<ReadingAidZhReadingModeEnum>(
      values: ReadingAidZhReadingModeEnum.values,
      codes: const <ReadingAidZhReadingModeEnum, String>{
        ReadingAidZhReadingModeEnum.auto: 'auto',
        ReadingAidZhReadingModeEnum.taiwanZhuyin: 'taiwanZhuyin',
        ReadingAidZhReadingModeEnum.hanyuPinyin: 'hanyuPinyin',
      },
      encode: zhReadingMode.toJson,
      decode: zhReadingMode.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });
}
