// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_search_result_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderSearchResultDataDto _$ReaderSearchResultDataDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderSearchResultDataDto(
  destination: json['cfi'] as String,
  excerpt: json['excerpt'] as String,
);

Map<String, dynamic> _$ReaderSearchResultDataDtoToJson(
  _ReaderSearchResultDataDto instance,
) => <String, dynamic>{
  'cfi': instance.destination,
  'excerpt': instance.excerpt,
};
