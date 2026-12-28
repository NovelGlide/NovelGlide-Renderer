// The code table of [ReaderZhReadingModeConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_zh_reading_mode_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_zh_reading_mode_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';

import '../../../../helpers/enum_code_table_contract.dart';

void main() {
  const ReaderZhReadingModeConverter zhReadingMode =
      ReaderZhReadingModeConverter();
  final Matcher refusesTheMessage = throwsA(
    isA<ReaderBridgeUnknownCodeException>(),
  );

  group('ReaderZhReadingModeConverter', () {
    verifyEnumCodeTable<ReaderZhReadingModeEnum>(
      values: ReaderZhReadingModeEnum.values,
      codes: const <ReaderZhReadingModeEnum, String>{
        ReaderZhReadingModeEnum.auto: 'auto',
        ReaderZhReadingModeEnum.taiwanZhuyin: 'taiwanZhuyin',
        ReaderZhReadingModeEnum.hanyuPinyin: 'hanyuPinyin',
      },
      encode: zhReadingMode.toJson,
      decode: zhReadingMode.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });
}
