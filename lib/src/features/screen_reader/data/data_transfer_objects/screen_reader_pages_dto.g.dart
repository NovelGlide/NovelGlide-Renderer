// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_reader_pages_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ScreenReaderPagesDto _$ScreenReaderPagesDtoFromJson(
  Map<String, dynamic> json,
) => _ScreenReaderPagesDto(
  pages: (json['pages'] as List<dynamic>)
      .map((e) => ScreenReaderPageDto.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ScreenReaderPagesDtoToJson(
  _ScreenReaderPagesDto instance,
) => <String, dynamic>{'pages': instance.pages};
