// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_read_aloud_sentence_before_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderReadAloudSentenceBeforeDto _$ReaderReadAloudSentenceBeforeDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderReadAloudSentenceBeforeDto(
  requestId: json['requestId'] as String,
  sentence: json['sentence'] == null
      ? null
      : ReaderReadAloudSentenceDto.fromJson(
          json['sentence'] as Map<String, dynamic>,
        ),
  isSectionStart: json['isSectionStart'] as bool,
);
