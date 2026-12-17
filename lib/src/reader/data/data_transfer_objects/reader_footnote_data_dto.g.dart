// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_footnote_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderFootnoteDataDto _$ReaderFootnoteDataDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderFootnoteDataDto(
  text: json['text'] as String,
  href: json['href'] as String,
  isTargetOnPage: json['isTargetOnPage'] as bool,
);

Map<String, dynamic> _$ReaderFootnoteDataDtoToJson(
  _ReaderFootnoteDataDto instance,
) => <String, dynamic>{
  'text': instance.text,
  'href': instance.href,
  'isTargetOnPage': instance.isTargetOnPage,
};
