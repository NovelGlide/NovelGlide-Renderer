import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/column_layout/data/data_transfer_objects/column_layout_spread_mode_converter.dart';
import 'package:novel_glide_renderer/src/features/column_layout/domain/entities/column_layout_spread_mode_enum.dart';

part 'column_layout_spread_mode_dto.freezed.dart';
part 'column_layout_spread_mode_dto.g.dart';

/// Outbound payload for the `setSpreadMode` renderer route. Encode-only: the
/// app never receives this message, so the type has no `fromJson`.
@Freezed(fromJson: false, toJson: true)
abstract class ColumnLayoutSpreadModeDto with _$ColumnLayoutSpreadModeDto {
  const factory ColumnLayoutSpreadModeDto({
    @ColumnLayoutSpreadModeConverter() required ColumnLayoutSpreadModeEnum mode,
  }) = _ColumnLayoutSpreadModeDto;
}
