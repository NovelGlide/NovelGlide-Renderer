// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_text_selection_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderTextSelectionDataDto _$ReaderTextSelectionDataDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderTextSelectionDataDto(
  startCfi: const ReaderEpubCfiConverter().fromJson(json['startCfi'] as String),
  endCfi: const ReaderEpubCfiConverter().fromJson(json['endCfi'] as String),
  text: json['text'] as String,
);

Map<String, dynamic> _$ReaderTextSelectionDataDtoToJson(
  _ReaderTextSelectionDataDto instance,
) => <String, dynamic>{
  'startCfi': const ReaderEpubCfiConverter().toJson(instance.startCfi),
  'endCfi': const ReaderEpubCfiConverter().toJson(instance.endCfi),
  'text': instance.text,
};
