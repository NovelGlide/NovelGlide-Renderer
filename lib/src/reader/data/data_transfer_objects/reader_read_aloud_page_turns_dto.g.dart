// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_read_aloud_page_turns_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderReadAloudPageTurnsDto _$ReaderReadAloudPageTurnsDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderReadAloudPageTurnsDto(
  startCfi: json['startCfi'] as String,
  endCfi: json['endCfi'] as String,
  length: (json['length'] as num).toInt(),
  turns: (json['turns'] as List<dynamic>)
      .map(
        (e) => ReaderReadAloudPageTurnDto.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
);
