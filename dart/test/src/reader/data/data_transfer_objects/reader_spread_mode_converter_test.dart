// The code table of [ReaderSpreadModeConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spread_mode_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spread_mode_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/exceptions/reader_bridge_unknown_code_exception.dart';

import '../../../../helpers/enum_code_table_contract.dart';

void main() {
  const ReaderSpreadModeConverter spreadMode = ReaderSpreadModeConverter();
  final Matcher refusesTheMessage = throwsA(
    isA<ReaderBridgeUnknownCodeException>(),
  );

  group('ReaderSpreadModeConverter', () {
    verifyEnumCodeTable<ReaderSpreadModeEnum>(
      values: ReaderSpreadModeEnum.values,
      codes: const <ReaderSpreadModeEnum, String>{
        ReaderSpreadModeEnum.single: 'single',
        ReaderSpreadModeEnum.spread: 'spread',
      },
      encode: spreadMode.toJson,
      decode: spreadMode.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });
}
