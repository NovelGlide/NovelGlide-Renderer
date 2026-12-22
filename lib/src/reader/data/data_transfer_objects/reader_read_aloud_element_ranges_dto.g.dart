// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_read_aloud_element_ranges_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderReadAloudElementRangesDto _$ReaderReadAloudElementRangesDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderReadAloudElementRangesDto(
  requestId: json['requestId'] as String,
  ranges: (json['ranges'] as List<dynamic>)
      .map(
        (e) => e == null
            ? null
            : ReaderReadAloudElementRangeDto.fromJson(
                e as Map<String, dynamic>,
              ),
      )
      .toList(),
);
