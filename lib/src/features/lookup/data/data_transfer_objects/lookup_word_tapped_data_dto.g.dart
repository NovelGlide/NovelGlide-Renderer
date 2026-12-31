// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'lookup_word_tapped_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_LookupWordTappedDataDto _$LookupWordTappedDataDtoFromJson(
  Map<String, dynamic> json,
) => _LookupWordTappedDataDto(
  surface: json['surface'] as String,
  cfi: const BridgeEpubCfiConverter().fromJson(json['cfi'] as String),
  lang: const LookupWordLanguageConverter().fromJson(json['lang']),
  rect: LookupRectDto.fromJson(json['rect'] as Map<String, dynamic>),
  readingPerChar:
      (json['readingPerChar'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList() ??
      const <String>[],
  reading: json['reading'] as String? ?? '',
  runs:
      (json['runs'] as List<dynamic>?)
          ?.map((e) => RubyRunDto.fromJson(e as Map<String, dynamic>))
          .toList() ??
      const <RubyRunDto>[],
  compound: json['compound'] as String? ?? '',
  words:
      (json['words'] as List<dynamic>?)
          ?.map((e) => LookupBookWordDto.fromJson(e as Map<String, dynamic>))
          .toList() ??
      const <LookupBookWordDto>[],
  tappedIndex: (json['tappedIndex'] as num?)?.toInt() ?? 0,
  sentence: json['sentence'] == null
      ? null
      : LookupWordSentenceDto.fromJson(
          json['sentence'] as Map<String, dynamic>,
        ),
  standardForms:
      (json['standardForms'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList() ??
      const <String>[],
  interchangeForms:
      (json['interchangeForms'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList() ??
      const <String>[],
  innerWords:
      (json['innerWords'] as List<dynamic>?)
          ?.map((e) => LookupInnerWordDto.fromJson(e as Map<String, dynamic>))
          .toList() ??
      const <LookupInnerWordDto>[],
);

Map<String, dynamic> _$LookupWordTappedDataDtoToJson(
  _LookupWordTappedDataDto instance,
) => <String, dynamic>{
  'surface': instance.surface,
  'cfi': const BridgeEpubCfiConverter().toJson(instance.cfi),
  'lang': const LookupWordLanguageConverter().toJson(instance.lang),
  'rect': instance.rect,
  'readingPerChar': instance.readingPerChar,
  'reading': instance.reading,
  'runs': instance.runs,
  'compound': instance.compound,
  'words': instance.words,
  'tappedIndex': instance.tappedIndex,
  'sentence': instance.sentence,
  'standardForms': instance.standardForms,
  'interchangeForms': instance.interchangeForms,
  'innerWords': instance.innerWords,
};
