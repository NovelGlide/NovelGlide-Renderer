import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_word_sentence_entity.dart';

part 'reader_word_sentence_dto.freezed.dart';
part 'reader_word_sentence_dto.g.dart';

/// Wire shape of the `sentence` in the WebView bridge's `onWordTapped`
/// message.
@freezed
abstract class ReaderWordSentenceDto with _$ReaderWordSentenceDto {
  const factory ReaderWordSentenceDto({
    required String text,
    required int wordStart,
    required int wordLength,
  }) = _ReaderWordSentenceDto;

  const ReaderWordSentenceDto._();

  factory ReaderWordSentenceDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderWordSentenceDtoFromJson(json);

  ReaderWordSentenceEntity toDomain() => ReaderWordSentenceEntity(
    text: text,
    wordStart: wordStart,
    wordLength: wordLength,
  );
}
