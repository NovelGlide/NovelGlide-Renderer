// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'text_mark_repainted_pages_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TextMarkRepaintedPagesDto _$TextMarkRepaintedPagesDtoFromJson(
  Map<String, dynamic> json,
) => _TextMarkRepaintedPagesDto(
  sectionCfi: json['sectionCfi'] as String,
  pages: (json['pages'] as List<dynamic>)
      .map((e) => (e as num).toInt())
      .toList(),
);
