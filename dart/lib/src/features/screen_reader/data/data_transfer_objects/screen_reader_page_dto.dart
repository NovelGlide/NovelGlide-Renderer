import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/data/data_transfer_objects/screen_reader_piece_dto.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_page_entity.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_piece_entity.dart';

part 'screen_reader_page_dto.freezed.dart';
part 'screen_reader_page_dto.g.dart';

/// Wire shape of one page in `screenReaderPages`.
@freezed
abstract class ScreenReaderPageDto with _$ScreenReaderPageDto {
  const factory ScreenReaderPageDto({
    required int offset,
    required int sectionIndex,
    required int page,
    required List<ScreenReaderPieceDto> pieces,
  }) = _ScreenReaderPageDto;

  const ScreenReaderPageDto._();

  factory ScreenReaderPageDto.fromJson(Map<String, dynamic> json) =>
      _$ScreenReaderPageDtoFromJson(json);

  ScreenReaderPageEntity toDomain() => ScreenReaderPageEntity(
    offset: offset,
    sectionIndex: sectionIndex,
    page: page,
    pieces: <ScreenReaderPieceEntity>[
      for (final ScreenReaderPieceDto piece in pieces) piece.toDomain(),
    ],
  );
}
