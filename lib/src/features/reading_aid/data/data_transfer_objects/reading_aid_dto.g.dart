// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reading_aid_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Map<String, dynamic> _$ReadingAidDtoToJson(_ReadingAidDto instance) =>
    <String, dynamic>{
      'enabled': instance.enabled,
      'zhReadingMode': const ReadingAidZhReadingModeConverter().toJson(
        instance.zhReadingMode,
      ),
      'language': const ReadingAidLanguageConverter().toJson(instance.language),
      'toneSandhi': instance.toneSandhi,
    };
