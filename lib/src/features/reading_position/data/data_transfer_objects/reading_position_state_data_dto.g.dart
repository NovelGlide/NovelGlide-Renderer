// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reading_position_state_data_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReadingPositionStateDataDto _$ReadingPositionStateDataDtoFromJson(
  Map<String, dynamic> json,
) => _ReadingPositionStateDataDto(
  breadcrumb: json['breadcrumb'] as String?,
  chapterIdentifier: json['chapterIdentifier'] as String?,
  startCfi: _$JsonConverterFromJson<String, EpubCfiEntity>(
    json['startCfi'],
    const BridgeEpubCfiConverter().fromJson,
  ),
  chapterCurrentPage: (json['chapterCurrentPage'] as num?)?.toInt(),
  chapterTotalPage: (json['chapterTotalPage'] as num?)?.toInt(),
  atStart: json['atStart'] as bool? ?? false,
  atEnd: json['atEnd'] as bool? ?? false,
  actualColumnCount: (json['actualColumnCount'] as num?)?.toInt() ?? 1,
  canSpread: json['canSpread'] as bool?,
  bookFraction: (json['bookFraction'] as num?)?.toDouble(),
  pageCfis: (json['pageCfis'] as List<dynamic>?)
      ?.map((e) => const BridgeEpubCfiConverter().fromJson(e as String))
      .toList(),
  isFixedLayout: json['isFixedLayout'] as bool? ?? false,
  isRtl: json['isRtl'] as bool? ?? false,
);

Map<String, dynamic> _$ReadingPositionStateDataDtoToJson(
  _ReadingPositionStateDataDto instance,
) => <String, dynamic>{
  'breadcrumb': instance.breadcrumb,
  'chapterIdentifier': instance.chapterIdentifier,
  'startCfi': _$JsonConverterToJson<String, EpubCfiEntity>(
    instance.startCfi,
    const BridgeEpubCfiConverter().toJson,
  ),
  'chapterCurrentPage': instance.chapterCurrentPage,
  'chapterTotalPage': instance.chapterTotalPage,
  'atStart': instance.atStart,
  'atEnd': instance.atEnd,
  'actualColumnCount': instance.actualColumnCount,
  'canSpread': instance.canSpread,
  'bookFraction': instance.bookFraction,
  'pageCfis': instance.pageCfis
      ?.map(const BridgeEpubCfiConverter().toJson)
      .toList(),
  'isFixedLayout': instance.isFixedLayout,
  'isRtl': instance.isRtl,
};

Value? _$JsonConverterFromJson<Json, Value>(
  Object? json,
  Value? Function(Json json) fromJson,
) => json == null ? null : fromJson(json as Json);

Json? _$JsonConverterToJson<Json, Value>(
  Value? value,
  Json? Function(Value value) toJson,
) => value == null ? null : toJson(value);
