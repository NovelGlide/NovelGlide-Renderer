import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spread_mode_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spread_mode_enum.dart';

// The `setSpreadMode` payload. The DTO is encode-only, so `toJson` is its
// whole contract. Technique: decision table over the two members.
void main() {
  group('ReaderSpreadModeDto', () {
    for (final (ReaderSpreadModeEnum mode, String code)
        in <(ReaderSpreadModeEnum, String)>[
          (ReaderSpreadModeEnum.single, 'single'),
          (ReaderSpreadModeEnum.spread, 'spread'),
        ]) {
      test('[DT] toJson writes $mode as {mode: "$code"} and nothing else', () {
        expect(ReaderSpreadModeDto(mode: mode).toJson(), <String, dynamic>{
          'mode': code,
        });
      });
    }
  });
}
