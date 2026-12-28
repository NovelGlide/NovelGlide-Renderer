import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_spread_mode_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_spread_mode_enum.dart';

part 'reader_spread_mode_dto.freezed.dart';
part 'reader_spread_mode_dto.g.dart';

/// Outbound payload for the `setSpreadMode` renderer route. Encode-only: the
/// app never receives this message, so the type has no `fromJson`.
@Freezed(fromJson: false, toJson: true)
abstract class ReaderSpreadModeDto with _$ReaderSpreadModeDto {
  const factory ReaderSpreadModeDto({
    @ReaderSpreadModeConverter() required ReaderSpreadModeEnum mode,
  }) = _ReaderSpreadModeDto;
}
