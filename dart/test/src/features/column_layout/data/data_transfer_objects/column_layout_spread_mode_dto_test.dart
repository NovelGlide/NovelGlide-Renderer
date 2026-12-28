import 'package:flutter_test/flutter_test.dart';
import 'package:novel_glide_renderer/src/features/column_layout/data/data_transfer_objects/column_layout_spread_mode_dto.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';

// The `setSpreadMode` payload. The DTO is encode-only, so `toJson` is its
// whole contract. Technique: decision table over the two members.
void main() {
  group('ColumnLayoutSpreadModeDto', () {
    for (final (ColumnLayoutSpreadModeEnum mode, String code)
        in <(ColumnLayoutSpreadModeEnum, String)>[
          (ColumnLayoutSpreadModeEnum.single, 'single'),
          (ColumnLayoutSpreadModeEnum.spread, 'spread'),
        ]) {
      test('[DT] toJson writes $mode as {mode: "$code"} and nothing else', () {
        expect(
          ColumnLayoutSpreadModeDto(mode: mode).toJson(),
          <String, dynamic>{'mode': code},
        );
      });
    }
  });
}
