// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'lookup_word_sentence_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_LookupWordSentenceDto _$LookupWordSentenceDtoFromJson(
  Map<String, dynamic> json,
) => _LookupWordSentenceDto(
  text: json['text'] as String,
  wordStart: (json['wordStart'] as num).toInt(),
  wordLength: (json['wordLength'] as num).toInt(),
);

Map<String, dynamic> _$LookupWordSentenceDtoToJson(
  _LookupWordSentenceDto instance,
) => <String, dynamic>{
  'text': instance.text,
  'wordStart': instance.wordStart,
  'wordLength': instance.wordLength,
};
