import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:novel_glide_renderer/src/core/bridge/data/data_transfer_objects/bridge_epub_cfi_converter.dart';
import 'package:novel_glide_renderer/src/core/epub_cfi/domain/entities/epub_cfi_entity.dart';
import 'package:novel_glide_renderer/src/features/highlight/domain/entities/highlight_text_selection_entity.dart';

part 'highlight_text_selection_data_dto.freezed.dart';
part 'highlight_text_selection_data_dto.g.dart';

/// Wire shape of the WebView bridge's `onTextSelected` message; mapped
/// to the [HighlightTextSelectionEntity] domain entity by [toDomain].
@freezed
abstract class HighlightTextSelectionDataDto
    with _$HighlightTextSelectionDataDto {
  const factory HighlightTextSelectionDataDto({
    @BridgeEpubCfiConverter() required EpubCfiEntity startCfi,
    @BridgeEpubCfiConverter() required EpubCfiEntity endCfi,
    required String text,
  }) = _HighlightTextSelectionDataDto;

  const HighlightTextSelectionDataDto._();

  factory HighlightTextSelectionDataDto.fromJson(Map<String, dynamic> json) =>
      _$HighlightTextSelectionDataDtoFromJson(json);

  HighlightTextSelectionEntity toDomain() => HighlightTextSelectionEntity(
    startCfi: startCfi,
    endCfi: endCfi,
    text: text,
  );
}
