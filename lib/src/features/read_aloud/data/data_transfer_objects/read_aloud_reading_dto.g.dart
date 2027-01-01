// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_aloud_reading_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReadAloudReadingDto _$ReadAloudReadingDtoFromJson(Map<String, dynamic> json) =>
    _ReadAloudReadingDto(
      start: (json['start'] as num).toInt(),
      length: (json['length'] as num).toInt(),
      reading: json['reading'] as String,
      isFromBook: json['isFromBook'] as bool,
    );
