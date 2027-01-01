// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_aloud_sentence_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReadAloudSentenceDto _$ReadAloudSentenceDtoFromJson(
  Map<String, dynamic> json,
) => _ReadAloudSentenceDto(
  text: json['text'] as String,
  startCfi: json['startCfi'] as String,
  endCfi: json['endCfi'] as String,
  readings: (json['readings'] as List<dynamic>)
      .map((e) => ReadAloudReadingDto.fromJson(e as Map<String, dynamic>))
      .toList(),
);
