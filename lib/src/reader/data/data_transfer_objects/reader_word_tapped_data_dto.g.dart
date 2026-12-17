// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_word_tapped_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderWordTappedDataDto _$ReaderWordTappedDataDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderWordTappedDataDto(
  surface: json['surface'] as String,
  cfi: const ReaderEpubCfiConverter().fromJson(json['cfi'] as String),
  lang: json['lang'] as String,
  rect: ReaderRectDto.fromJson(json['rect'] as Map<String, dynamic>),
  readingPerChar:
      (json['readingPerChar'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList() ??
      const <String>[],
  reading: json['reading'] as String? ?? '',
  runs:
      (json['runs'] as List<dynamic>?)
          ?.map((e) => ReaderRubyRunDto.fromJson(e as Map<String, dynamic>))
          .toList() ??
      const <ReaderRubyRunDto>[],
);

Map<String, dynamic> _$ReaderWordTappedDataDtoToJson(
  _ReaderWordTappedDataDto instance,
) => <String, dynamic>{
  'surface': instance.surface,
  'cfi': const ReaderEpubCfiConverter().toJson(instance.cfi),
  'lang': instance.lang,
  'rect': instance.rect,
  'readingPerChar': instance.readingPerChar,
  'reading': instance.reading,
  'runs': instance.runs,
};
