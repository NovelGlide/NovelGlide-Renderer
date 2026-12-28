// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_read_aloud_sentences_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderReadAloudSentencesDto _$ReaderReadAloudSentencesDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderReadAloudSentencesDto(
  requestId: json['requestId'] as String,
  sentences: (json['sentences'] as List<dynamic>)
      .map(
        (e) => ReaderReadAloudSentenceDto.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  readFromOffset: (json['readFromOffset'] as num).toInt(),
  isSectionStart: json['isSectionStart'] as bool,
  isSectionEnd: json['isSectionEnd'] as bool,
);
