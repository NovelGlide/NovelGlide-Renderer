// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_aloud_sentence_before_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReadAloudSentenceBeforeDto _$ReadAloudSentenceBeforeDtoFromJson(
  Map<String, dynamic> json,
) => _ReadAloudSentenceBeforeDto(
  requestId: json['requestId'] as String,
  sentence: json['sentence'] == null
      ? null
      : ReadAloudSentenceDto.fromJson(json['sentence'] as Map<String, dynamic>),
  isSectionStart: json['isSectionStart'] as bool,
);
