import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/reader/data/data_transfer_objects/reader_epub_cfi_converter.dart';
import 'package:novel_glide_renderer/src/reader/domain/entities/reader_text_selection_entity.dart';

part 'reader_text_selection_data_dto.freezed.dart';
part 'reader_text_selection_data_dto.g.dart';

/// Wire shape of the WebView bridge's `onTextSelected` message; mapped
/// to the [ReaderTextSelectionEntity] domain entity by [toDomain].
@freezed
abstract class ReaderTextSelectionDataDto with _$ReaderTextSelectionDataDto {
  const factory ReaderTextSelectionDataDto({
    @ReaderEpubCfiConverter() required EpubCfiEntity startCfi,
    @ReaderEpubCfiConverter() required EpubCfiEntity endCfi,
    required String text,
  }) = _ReaderTextSelectionDataDto;

  const ReaderTextSelectionDataDto._();

  factory ReaderTextSelectionDataDto.fromJson(Map<String, dynamic> json) =>
      _$ReaderTextSelectionDataDtoFromJson(json);

  ReaderTextSelectionEntity toDomain() =>
      ReaderTextSelectionEntity(startCfi: startCfi, endCfi: endCfi, text: text);
}
