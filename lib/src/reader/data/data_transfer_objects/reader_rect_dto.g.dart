// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_rect_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderRectDto _$ReaderRectDtoFromJson(Map<String, dynamic> json) =>
    _ReaderRectDto(
      x: (json['x'] as num).toDouble(),
      y: (json['y'] as num).toDouble(),
      width: (json['width'] as num).toDouble(),
      height: (json['height'] as num).toDouble(),
    );

Map<String, dynamic> _$ReaderRectDtoToJson(_ReaderRectDto instance) =>
    <String, dynamic>{
      'x': instance.x,
      'y': instance.y,
      'width': instance.width,
      'height': instance.height,
    };
