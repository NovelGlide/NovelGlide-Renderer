import 'package:freezed_annotation/freezed_annotation.dart';

part 'lookup_rect_dto.freezed.dart';
part 'lookup_rect_dto.g.dart';

/// Wire shape of the tapped token's viewport bounding box.
@freezed
abstract class LookupRectDto with _$LookupRectDto {
  const factory LookupRectDto({
    required double x,
    required double y,
    required double width,
    required double height,
  }) = _LookupRectDto;

  factory LookupRectDto.fromJson(Map<String, dynamic> json) =>
      _$LookupRectDtoFromJson(json);
}
