import 'package:freezed_annotation/freezed_annotation.dart';

part 'reader_rect_dto.freezed.dart';
part 'reader_rect_dto.g.dart';

/// Wire shape of the tapped token's viewport bounding box.
@freezed
abstract class ReaderRectDto with _$ReaderRectDto {
  const factory ReaderRectDto({
    required double x,
    required double y,
    required double width,
    required double height,
  }) = _ReaderRectDto;

  factory ReaderRectDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderRectDtoFromJson(json);
}
