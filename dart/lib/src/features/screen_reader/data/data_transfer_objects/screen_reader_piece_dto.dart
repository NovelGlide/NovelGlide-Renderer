import 'dart:ui';

import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/data/data_transfer_objects/screen_reader_piece_kind_converter.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_entity.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_kind_enum.dart';

part 'screen_reader_piece_dto.freezed.dart';
part 'screen_reader_piece_dto.g.dart';

/// Wire shape of one piece of a page in `screenReaderPages`.
@freezed
abstract class ScreenReaderPieceDto with _$ScreenReaderPieceDto {
  const factory ScreenReaderPieceDto({
    required String key,

    /// Null when the message names no kind this package knows.
    @ScreenReaderPieceKindConverter() required ScreenReaderPieceKindEnum? kind,
    required String text,
    required String language,
    required double left,
    required double top,
    required double width,
    required double height,
  }) = _ScreenReaderPieceDto;

  const ScreenReaderPieceDto._();

  factory ScreenReaderPieceDto.fromJson(Map<String, dynamic> json) =>
      _$ScreenReaderPieceDtoFromJson(json);

  /// A piece of a [kind] this package doesn't know is read as text: nothing of
  /// the page goes missing.
  ScreenReaderPieceEntity toDomain() => ScreenReaderPieceEntity(
    key: key,
    kind: kind ?? ScreenReaderPieceKindEnum.text,
    text: text,
    language: language,
    rect: Rect.fromLTWH(left, top, width, height),
  );
}
