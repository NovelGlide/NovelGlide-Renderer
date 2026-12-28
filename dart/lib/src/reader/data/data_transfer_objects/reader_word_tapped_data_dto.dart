import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_epub_cfi_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_rect_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_ruby_run_dto.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_word_language_converter.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_word_sentence_dto.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_rect_entity.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_language_enum.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_tapped_entity.dart';

part 'reader_word_tapped_data_dto.freezed.dart';
part 'reader_word_tapped_data_dto.g.dart';

/// Wire shape of the WebView bridge's `onWordTapped` message; mapped to the
/// [ReaderWordTappedEntity] domain entity by [toDomain].
@freezed
abstract class ReaderWordTappedDataDto with _$ReaderWordTappedDataDto {
  const factory ReaderWordTappedDataDto({
    required String surface,
    @ReaderEpubCfiConverter() required EpubCfiEntity cfi,

    /// Null when the message names no language this app knows: a renderer
    /// built against a different language set.
    @ReaderWordLanguageConverter() required ReaderWordLanguageEnum? lang,
    required ReaderRectDto rect,
    @Default(<String>[]) List<String> readingPerChar,
    @Default('') String reading,
    @Default(<ReaderRubyRunDto>[]) List<ReaderRubyRunDto> runs,
    @Default('') String compound,
    @Default(<String>[]) List<String> wordsBefore,
    @Default(<String>[]) List<String> wordsAfter,
    ReaderWordSentenceDto? sentence,
  }) = _ReaderWordTappedDataDto;

  const ReaderWordTappedDataDto._();

  factory ReaderWordTappedDataDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderWordTappedDataDtoFromJson(json);

  /// The tapped word, or null when [lang] names no language this app knows:
  /// no dictionary can look such a word up.
  ReaderWordTappedEntity? toDomain() {
    final ReaderWordLanguageEnum? language = lang;
    if (language == null) {
      return null;
    }
    return _toEntity(language);
  }

  ReaderWordTappedEntity _toEntity(ReaderWordLanguageEnum language) =>
      ReaderWordTappedEntity(
        surface: surface,
        cfi: cfi,
        lang: language,
        readingPerChar: readingPerChar,
        reading: reading,
        runs: runs.map((ReaderRubyRunDto run) => run.toDomain()).toList(),
        compound: compound,
        wordsBefore: wordsBefore,
        wordsAfter: wordsAfter,
        sentence: sentence?.toDomain(),
        rect: ReaderRectEntity(
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        ),
      );
}
