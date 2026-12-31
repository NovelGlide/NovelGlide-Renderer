// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'lookup_inner_word_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_LookupInnerWordDto _$LookupInnerWordDtoFromJson(Map<String, dynamic> json) =>
    _LookupInnerWordDto(
      start: (json['start'] as num).toInt(),
      text: json['text'] as String,
      forms:
          (json['forms'] as List<dynamic>?)?.map((e) => e as String).toList() ??
          const <String>[],
      readingPerChar:
          (json['readingPerChar'] as List<dynamic>?)
              ?.map((e) => e as String)
              .toList() ??
          const <String>[],
      interchangeForms:
          (json['interchangeForms'] as List<dynamic>?)
              ?.map((e) => e as String)
              .toList() ??
          const <String>[],
    );

Map<String, dynamic> _$LookupInnerWordDtoToJson(_LookupInnerWordDto instance) =>
    <String, dynamic>{
      'start': instance.start,
      'text': instance.text,
      'forms': instance.forms,
      'readingPerChar': instance.readingPerChar,
      'interchangeForms': instance.interchangeForms,
    };
