// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'lookup_rect_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_LookupRectDto _$LookupRectDtoFromJson(Map<String, dynamic> json) =>
    _LookupRectDto(
      x: (json['x'] as num).toDouble(),
      y: (json['y'] as num).toDouble(),
      width: (json['width'] as num).toDouble(),
      height: (json['height'] as num).toDouble(),
    );

Map<String, dynamic> _$LookupRectDtoToJson(_LookupRectDto instance) =>
    <String, dynamic>{
      'x': instance.x,
      'y': instance.y,
      'width': instance.width,
      'height': instance.height,
    };
