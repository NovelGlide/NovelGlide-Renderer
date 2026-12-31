// The code table of [ReadingAidWordListConverter], against a table written out
// by literal.

import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/core/bridge/domain/exceptions/bridge_unknown_code_exception.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/data/data_transfer_objects/reading_aid_word_list_converter.dart';
import 'package:novel_glide_renderer/src/features/reading_aid/domain/entities/reading_aid_word_list_enum.dart';

import '../../../../../helpers/enum_code_table_contract.dart';

void main() {
  const ReadingAidWordListConverter wordList = ReadingAidWordListConverter();

  group('ReadingAidWordListConverter', () {
    verifyEnumCodeTable<ReadingAidWordListEnum>(
      values: ReadingAidWordListEnum.values,
      codes: const <ReadingAidWordListEnum, String>{
        ReadingAidWordListEnum.traditionalChinese: 'hant',
        ReadingAidWordListEnum.simplifiedChinese: 'hans',
      },
      encode: wordList.toJson,
      decode: wordList.fromJson,
      unknownOutcome: throwsA(isA<BridgeUnknownCodeException>()),
      unknownThrows: true,
    );
  });
}
