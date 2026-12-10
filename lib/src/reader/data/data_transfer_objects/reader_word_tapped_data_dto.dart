import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/epub_cfi/epub_cfi.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_epub_cfi_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_rect_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_ruby_run_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_rect_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';

part 'reader_word_tapped_data_dto.freezed.dart';
part 'reader_word_tapped_data_dto.g.dart';

/// Wire shape of the WebView bridge's `onWordTapped` message; mapped to the
/// [ReaderWordTappedEntity] domain entity by [toDomain].
@freezed
abstract class ReaderWordTappedDataDto with _$ReaderWordTappedDataDto {
  const factory ReaderWordTappedDataDto({
    required String surface,
    @ReaderEpubCfiConverter() required EpubCfi cfi,
    required String lang,
    required ReaderRectDto rect,
    @Default(<String>[]) List<String> readingPerChar,
    @Default('') String reading,
    @Default(<ReaderRubyRunDto>[]) List<ReaderRubyRunDto> runs,
  }) = _ReaderWordTappedDataDto;

  const ReaderWordTappedDataDto._();

  factory ReaderWordTappedDataDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderWordTappedDataDtoFromJson(json);

  ReaderWordTappedEntity toDomain() => ReaderWordTappedEntity(
    surface: surface,
    cfi: cfi,
    // The renderer only ever emits 'ja' / 'zh' on this route; map the wire
    // tag to the language at the data boundary.
    lang: lang == 'ja'
        ? ReaderWordLanguage.japanese
        : ReaderWordLanguage.chinese,
    readingPerChar: readingPerChar,
    reading: reading,
    runs: runs.map((ReaderRubyRunDto run) => run.toDomain()).toList(),
    rect: ReaderRectEntity(
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    ),
  );
}
