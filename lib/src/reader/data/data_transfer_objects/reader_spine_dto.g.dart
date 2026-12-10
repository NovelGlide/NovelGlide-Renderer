// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_spine_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderSpineDto _$ReaderSpineDtoFromJson(Map<String, dynamic> json) =>
    _ReaderSpineDto(
      sections:
          (json['sections'] as List<dynamic>?)
              ?.map(
                (e) =>
                    ReaderSpineSectionDto.fromJson(e as Map<String, dynamic>),
              )
              .toList() ??
          const <ReaderSpineSectionDto>[],
    );
