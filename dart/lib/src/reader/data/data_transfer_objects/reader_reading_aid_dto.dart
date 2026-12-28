import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_reading_aid_language_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_zh_reading_mode_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_zh_reading_mode_enum.dart';
import 'package:novel_glide_renderer/src/reading_aid/domain/entities/reading_aid_language_enum.dart';

part 'reader_reading_aid_dto.freezed.dart';
part 'reader_reading_aid_dto.g.dart';

/// Outbound payload for the `setReadingAid` renderer route. Encode-only: the
/// app never receives this message, so the type has no `fromJson`.
///
/// The renderer reads `enabled` (toggle the furigana / pinyin overlay),
/// `zhReadingMode` (the RESOLVED Chinese notation — never
/// [ReaderZhReadingModeEnum.auto], which the cubit resolves before sending),
/// `language` (the per-book reading-aid language override;
/// [ReadingAidLanguageEnum.auto] lets the renderer detect from the book's
/// `dc:language`), and `toneSandhi` (apply spoken 口語變調 for 一 / 不 —
/// absent on the renderer side defaults to true).
@Freezed(fromJson: false, toJson: true)
abstract class ReaderReadingAidDto with _$ReaderReadingAidDto {
  const factory ReaderReadingAidDto({
    required bool enabled,
    @ReaderZhReadingModeConverter()
    required ReaderZhReadingModeEnum zhReadingMode,
    @ReaderReadingAidLanguageConverter()
    required ReadingAidLanguageEnum language,
    required bool toneSandhi,
  }) = _ReaderReadingAidDto;
}
