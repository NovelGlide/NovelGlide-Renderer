// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'search_result_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_SearchResultDataDto _$SearchResultDataDtoFromJson(Map<String, dynamic> json) =>
    _SearchResultDataDto(
      destination: json['cfi'] as String,
      excerpt: json['excerpt'] as String,
    );

Map<String, dynamic> _$SearchResultDataDtoToJson(
  _SearchResultDataDto instance,
) => <String, dynamic>{
  'cfi': instance.destination,
  'excerpt': instance.excerpt,
};
