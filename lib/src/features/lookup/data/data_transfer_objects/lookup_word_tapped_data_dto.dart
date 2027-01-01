import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_epub_cfi_converter.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/core/ruby/data/data_transfer_objects/ruby_run_dto.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_book_word_dto.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_inner_word_dto.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_rect_dto.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_word_language_converter.dart';
import 'package:novel_glide_renderer/src/features/lookup/data/data_transfer_objects/lookup_word_sentence_dto.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_rect_entity.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_language_enum.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_tapped_entity.dart';

part 'lookup_word_tapped_data_dto.freezed.dart';
part 'lookup_word_tapped_data_dto.g.dart';

/// Wire shape of the WebView bridge's `onWordTapped` message; mapped to the
/// [LookupWordTappedEntity] domain entity by [toDomain].
@freezed
abstract class LookupWordTappedDataDto with _$LookupWordTappedDataDto {
  const factory LookupWordTappedDataDto({
    required String surface,
    @BridgeEpubCfiConverter() required EpubCfiEntity cfi,

    /// Null when the message names no language this app knows: a renderer
    /// built against a different language set.
    @LookupWordLanguageConverter() required LookupWordLanguageEnum? lang,
    required LookupRectDto rect,
    @Default(<String>[]) List<String> readingPerChar,
    @Default('') String reading,
    @Default(<RubyRunDto>[]) List<RubyRunDto> runs,
    @Default('') String compound,
    @Default(<LookupBookWordDto>[]) List<LookupBookWordDto> words,
    @Default(0) int tappedIndex,
    LookupWordSentenceDto? sentence,
    @Default(<String>[]) List<String> standardForms,
    @Default(<String>[]) List<String> interchangeForms,
    @Default(<LookupInnerWordDto>[]) List<LookupInnerWordDto> innerWords,
  }) = _LookupWordTappedDataDto;

  const LookupWordTappedDataDto._();

  factory LookupWordTappedDataDto.fromJson(Map<String, dynamic> json) =>
      _$LookupWordTappedDataDtoFromJson(json);

  /// The tapped word, or null when [lang] names no language this app knows:
  /// no dictionary can look such a word up.
  LookupWordTappedEntity? toDomain() {
    final LookupWordLanguageEnum? language = lang;
    if (language == null) {
      return null;
    }
    return _toEntity(language);
  }

  LookupWordTappedEntity _toEntity(LookupWordLanguageEnum language) =>
      LookupWordTappedEntity(
        surface: surface,
        cfi: cfi,
        lang: language,
        readingPerChar: readingPerChar,
        reading: reading,
        runs: runs.map((RubyRunDto run) => run.toDomain()).toList(),
        compound: compound,
        words: words.map((LookupBookWordDto word) => word.toDomain()).toList(),
        tappedIndex: tappedIndex,
        sentence: sentence?.toDomain(),
        standardForms: standardForms,
        interchangeForms: interchangeForms,
        innerWords: innerWords
            .map((LookupInnerWordDto word) => word.toDomain())
            .toList(),
        rect: LookupRectEntity(
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        ),
      );
}
