// The code table of [ColumnLayoutSpreadModeConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/column_layout/data/data_transfer_objects/column_layout_spread_mode_converter.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';

import '../../../../../helpers/enum_code_table_contract.dart';

void main() {
  const ColumnLayoutSpreadModeConverter spreadMode =
      ColumnLayoutSpreadModeConverter();
  final Matcher refusesTheMessage = throwsA(isA<BridgeUnknownCodeException>());

  group('ColumnLayoutSpreadModeConverter', () {
    verifyEnumCodeTable<ColumnLayoutSpreadModeEnum>(
      values: ColumnLayoutSpreadModeEnum.values,
      codes: const <ColumnLayoutSpreadModeEnum, String>{
        ColumnLayoutSpreadModeEnum.single: 'single',
        ColumnLayoutSpreadModeEnum.spread: 'spread',
      },
      encode: spreadMode.toJson,
      decode: spreadMode.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });
}
