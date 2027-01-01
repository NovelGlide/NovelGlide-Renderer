// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'read_aloud_spine_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReadAloudSpineDto _$ReadAloudSpineDtoFromJson(Map<String, dynamic> json) =>
    _ReadAloudSpineDto(
      sections:
          (json['sections'] as List<dynamic>?)
              ?.map(
                (e) => ReadAloudSpineSectionDto.fromJson(
                  e as Map<String, dynamic>,
                ),
              )
              .toList() ??
          const <ReadAloudSpineSectionDto>[],
    );
