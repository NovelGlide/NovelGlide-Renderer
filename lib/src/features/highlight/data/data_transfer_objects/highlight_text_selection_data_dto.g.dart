// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'highlight_text_selection_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_HighlightTextSelectionDataDto _$HighlightTextSelectionDataDtoFromJson(
  Map<String, dynamic> json,
) => _HighlightTextSelectionDataDto(
  startCfi: const BridgeEpubCfiConverter().fromJson(json['startCfi'] as String),
  endCfi: const BridgeEpubCfiConverter().fromJson(json['endCfi'] as String),
  text: json['text'] as String,
);

Map<String, dynamic> _$HighlightTextSelectionDataDtoToJson(
  _HighlightTextSelectionDataDto instance,
) => <String, dynamic>{
  'startCfi': const BridgeEpubCfiConverter().toJson(instance.startCfi),
  'endCfi': const BridgeEpubCfiConverter().toJson(instance.endCfi),
  'text': instance.text,
};
