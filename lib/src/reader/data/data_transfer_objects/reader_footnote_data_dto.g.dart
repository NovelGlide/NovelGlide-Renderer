// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_footnote_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderFootnoteDataDto _$ReaderFootnoteDataDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderFootnoteDataDto(
  runs: (json['runs'] as List<dynamic>)
      .map((e) => ReaderRubyRunDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  href: json['href'] as String,
  isTargetOnPage: json['isTargetOnPage'] as bool,
);

Map<String, dynamic> _$ReaderFootnoteDataDtoToJson(
  _ReaderFootnoteDataDto instance,
) => <String, dynamic>{
  'runs': instance.runs,
  'href': instance.href,
  'isTargetOnPage': instance.isTargetOnPage,
};
