// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_reader_piece_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ScreenReaderPieceDto _$ScreenReaderPieceDtoFromJson(
  Map<String, dynamic> json,
) => _ScreenReaderPieceDto(
  key: json['key'] as String,
  kind: const ScreenReaderPieceKindConverter().fromJson(json['kind']),
  text: json['text'] as String,
  language: json['language'] as String,
  left: (json['left'] as num).toDouble(),
  top: (json['top'] as num).toDouble(),
  width: (json['width'] as num).toDouble(),
  height: (json['height'] as num).toDouble(),
);

Map<String, dynamic> _$ScreenReaderPieceDtoToJson(
  _ScreenReaderPieceDto instance,
) => <String, dynamic>{
  'key': instance.key,
  'kind': const ScreenReaderPieceKindConverter().toJson(instance.kind),
  'text': instance.text,
  'language': instance.language,
  'left': instance.left,
  'top': instance.top,
  'width': instance.width,
  'height': instance.height,
};
