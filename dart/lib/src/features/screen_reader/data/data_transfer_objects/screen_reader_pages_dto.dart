import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/data/data_transfer_objects/screen_reader_page_dto.dart';
import 'package:novel_glide_renderer/src/features/screen_reader/domain/entities/screen_reader_page_entity.dart';

part 'screen_reader_pages_dto.freezed.dart';
part 'screen_reader_pages_dto.g.dart';

/// Wire shape of the WebView bridge's `screenReaderPages` message.
@freezed
abstract class ScreenReaderPagesDto with _$ScreenReaderPagesDto {
  const factory ScreenReaderPagesDto({
    required List<ScreenReaderPageDto> pages,
  }) = _ScreenReaderPagesDto;

  const ScreenReaderPagesDto._();

  factory ScreenReaderPagesDto.fromJson(Map<String, dynamic> json) =>
      _$ScreenReaderPagesDtoFromJson(json);

  List<ScreenReaderPageEntity> toDomain() => <ScreenReaderPageEntity>[
    for (final ScreenReaderPageDto page in pages) page.toDomain(),
  ];
}
