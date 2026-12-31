// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_aloud_element_ranges_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReadAloudElementRangesDto _$ReadAloudElementRangesDtoFromJson(
  Map<String, dynamic> json,
) => _ReadAloudElementRangesDto(
  requestId: json['requestId'] as String,
  ranges: (json['ranges'] as List<dynamic>)
      .map(
        (e) => e == null
            ? null
            : ReadAloudElementRangeDto.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
);
