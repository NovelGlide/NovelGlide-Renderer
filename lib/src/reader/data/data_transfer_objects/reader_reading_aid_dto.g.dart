// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_reading_aid_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Map<String, dynamic> _$ReaderReadingAidDtoToJson(
  _ReaderReadingAidDto instance,
) => <String, dynamic>{
  'enabled': instance.enabled,
  'zhReadingMode': const ReaderZhReadingModeConverter().toJson(
    instance.zhReadingMode,
  ),
  'language': const ReaderReadingAidLanguageConverter().toJson(
    instance.language,
  ),
  'toneSandhi': instance.toneSandhi,
};
