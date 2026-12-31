// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'footnote_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_FootnoteDataDto _$FootnoteDataDtoFromJson(Map<String, dynamic> json) =>
    _FootnoteDataDto(
      runs: (json['runs'] as List<dynamic>)
          .map((e) => RubyRunDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      href: json['href'] as String,
      isTargetOnPage: json['isTargetOnPage'] as bool,
    );

Map<String, dynamic> _$FootnoteDataDtoToJson(_FootnoteDataDto instance) =>
    <String, dynamic>{
      'runs': instance.runs,
      'href': instance.href,
      'isTargetOnPage': instance.isTargetOnPage,
    };
