// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'screen_reader_page_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ScreenReaderPageDto _$ScreenReaderPageDtoFromJson(Map<String, dynamic> json) =>
    _ScreenReaderPageDto(
      offset: (json['offset'] as num).toInt(),
      sectionIndex: (json['sectionIndex'] as num).toInt(),
      page: (json['page'] as num).toInt(),
      pieces: (json['pieces'] as List<dynamic>)
          .map((e) => ScreenReaderPieceDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ScreenReaderPageDtoToJson(
  _ScreenReaderPageDto instance,
) => <String, dynamic>{
  'offset': instance.offset,
  'sectionIndex': instance.sectionIndex,
  'page': instance.page,
  'pieces': instance.pieces,
};
