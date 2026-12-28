// The code table of [HighlightStyleConverter], against a table written out by
// literal.
//
// Techniques: decision table (one row per member), round trip, error guessing
// for what no member owns.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/highlight/data/data_transfer_objects/highlight_style_converter.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_style_enum.dart';

import '../../../../../helpers/enum_code_table_contract.dart';

void main() {
  const HighlightStyleConverter highlightStyle = HighlightStyleConverter();
  final Matcher refusesTheMessage = throwsA(isA<BridgeUnknownCodeException>());

  group('HighlightStyleConverter', () {
    verifyEnumCodeTable<HighlightStyleEnum>(
      values: HighlightStyleEnum.values,
      codes: const <HighlightStyleEnum, String>{
        HighlightStyleEnum.highlight: 'highlight',
        HighlightStyleEnum.underline: 'underline',
        HighlightStyleEnum.squiggly: 'squiggly',
        HighlightStyleEnum.strikethrough: 'strikethrough',
      },
      encode: highlightStyle.toJson,
      decode: highlightStyle.fromJson,
      unknownOutcome: refusesTheMessage,
      unknownThrows: true,
    );
  });
}
