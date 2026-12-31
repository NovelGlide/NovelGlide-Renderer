// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'wide_content_click_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_WideContentClickDto _$WideContentClickDtoFromJson(Map<String, dynamic> json) =>
    _WideContentClickDto(
      kind: const WideContentKindConverter().fromJson(json['kind']),
      markup: json['markup'] as String,
    );

Map<String, dynamic> _$WideContentClickDtoToJson(
  _WideContentClickDto instance,
) => <String, dynamic>{
  'kind': const WideContentKindConverter().toJson(instance.kind),
  'markup': instance.markup,
};
