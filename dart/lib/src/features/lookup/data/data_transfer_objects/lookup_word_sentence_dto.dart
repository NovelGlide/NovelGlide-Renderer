import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/lookup/domain/entities/lookup_word_sentence_entity.dart';

part 'lookup_word_sentence_dto.freezed.dart';
part 'lookup_word_sentence_dto.g.dart';

/// Wire shape of the `sentence` in the WebView bridge's `onWordTapped`
/// message.
@freezed
abstract class LookupWordSentenceDto with _$LookupWordSentenceDto {
  const factory LookupWordSentenceDto({
    required String text,
    required int wordStart,
    required int wordLength,
  }) = _LookupWordSentenceDto;

  const LookupWordSentenceDto._();

  factory LookupWordSentenceDto.fromJson(Map<String, dynamic> json) =>
      _$LookupWordSentenceDtoFromJson(json);

  LookupWordSentenceEntity toDomain() => LookupWordSentenceEntity(
    text: text,
    wordStart: wordStart,
    wordLength: wordLength,
  );
}
