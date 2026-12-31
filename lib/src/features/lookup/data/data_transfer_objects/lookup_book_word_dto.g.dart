// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'lookup_book_word_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_LookupBookWordDto _$LookupBookWordDtoFromJson(Map<String, dynamic> json) =>
    _LookupBookWordDto(
      text: json['text'] as String,
      forms:
          (json['forms'] as List<dynamic>?)?.map((e) => e as String).toList() ??
          const <String>[],
    );

Map<String, dynamic> _$LookupBookWordDtoToJson(_LookupBookWordDto instance) =>
    <String, dynamic>{'text': instance.text, 'forms': instance.forms};
