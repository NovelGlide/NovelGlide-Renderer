// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_aloud_page_turns_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReadAloudPageTurnsDto _$ReadAloudPageTurnsDtoFromJson(
  Map<String, dynamic> json,
) => _ReadAloudPageTurnsDto(
  startCfi: json['startCfi'] as String,
  endCfi: json['endCfi'] as String,
  length: (json['length'] as num).toInt(),
  turns: (json['turns'] as List<dynamic>)
      .map((e) => ReadAloudPageTurnDto.fromJson(e as Map<String, dynamic>))
      .toList(),
);
