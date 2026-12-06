// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'reader_chapter_load_failure_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_ReaderChapterLoadFailureDto _$ReaderChapterLoadFailureDtoFromJson(
  Map<String, dynamic> json,
) => _ReaderChapterLoadFailureDto(
  cause: const ReaderChapterLoadFailureCauseConverter().fromJson(json['cause']),
);

Map<String, dynamic> _$ReaderChapterLoadFailureDtoToJson(
  _ReaderChapterLoadFailureDto instance,
) => <String, dynamic>{
  'cause': const ReaderChapterLoadFailureCauseConverter().toJson(
    instance.cause,
  ),
};
