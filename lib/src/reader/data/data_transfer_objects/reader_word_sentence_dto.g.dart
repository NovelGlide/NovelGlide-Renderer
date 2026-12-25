// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_word_sentence_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderWordSentenceDto _$ReaderWordSentenceDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderWordSentenceDto(
  text: json['text'] as String,
  wordStart: (json['wordStart'] as num).toInt(),
  wordLength: (json['wordLength'] as num).toInt(),
);

Map<String, dynamic> _$ReaderWordSentenceDtoToJson(
  _ReaderWordSentenceDto instance,
) => <String, dynamic>{
  'text': instance.text,
  'wordStart': instance.wordStart,
  'wordLength': instance.wordLength,
};
