// The code table of [ReadingAidNotationConverter], against a table written out
// by literal.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_notation_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_notation_enum.dart';

import '../../../../../helpers/enum_code_table_contract.dart';

void main() {
  const ReadingAidNotationConverter notation = ReadingAidNotationConverter();

  group('ReadingAidNotationConverter', () {
    verifyEnumCodeTable<ReadingAidNotationEnum>(
      values: ReadingAidNotationEnum.values,
      codes: const <ReadingAidNotationEnum, String>{
        ReadingAidNotationEnum.taiwanZhuyin: 'taiwanZhuyin',
        ReadingAidNotationEnum.hanyuPinyin: 'hanyuPinyin',
        ReadingAidNotationEnum.furigana: 'furigana',
      },
      encode: notation.toJson,
      decode: notation.fromJson,
      unknownOutcome: throwsA(isA<BridgeUnknownCodeException>()),
      unknownThrows: true,
    );
  });
}
