// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_aloud_sentences_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReadAloudSentencesDto _$ReadAloudSentencesDtoFromJson(
  Map<String, dynamic> json,
) => _ReadAloudSentencesDto(
  requestId: json['requestId'] as String,
  sentences: (json['sentences'] as List<dynamic>)
      .map((e) => ReadAloudSentenceDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  readFromOffset: (json['readFromOffset'] as num).toInt(),
  isSectionStart: json['isSectionStart'] as bool,
  isSectionEnd: json['isSectionEnd'] as bool,
);
